import { db } from '../db';
import { Payment, PaymentAllocation, AuditLog, PaymentMethod } from '../models';
import { debtRepository } from './debtRepository';

export interface IPaymentRepository {
  getPaymentsByCustomer(customerId: string, includeVoided?: boolean): Promise<Payment[]>;
  getAllPayments(includeVoided?: boolean): Promise<Payment[]>;
  createPaymentWithFIFO(
    data: {
      customerId: string;
      amount: number;
      method: PaymentMethod;
      date: string;
      note?: string;
    },
    actor?: string
  ): Promise<{ payment: Payment; allocations: PaymentAllocation[]; remainingCustomerBalance: number }>;
  voidPayment(id: string, reason: string, actor: string): Promise<void>;
  getAllocationsByPayment(paymentId: string): Promise<PaymentAllocation[]>;
}

export class PaymentRepository implements IPaymentRepository {
  async getPaymentsByCustomer(customerId: string, includeVoided = false): Promise<Payment[]> {
    const payments = await db.payments.where('customerId').equals(customerId).toArray();
    const filtered = includeVoided ? payments : payments.filter(p => !p.voided);
    return filtered.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }

  async getAllPayments(includeVoided = false): Promise<Payment[]> {
    const payments = await db.payments.toArray();
    return includeVoided ? payments : payments.filter(p => !p.voided);
  }

  async getAllocationsByPayment(paymentId: string): Promise<PaymentAllocation[]> {
    return await db.paymentAllocations.where('paymentId').equals(paymentId).toArray();
  }

  async createPaymentWithFIFO(
    data: {
      customerId: string;
      amount: number;
      method: PaymentMethod;
      date: string;
      note?: string;
    },
    _actor = 'Pemilik Warung'
  ): Promise<{ payment: Payment; allocations: PaymentAllocation[]; remainingCustomerBalance: number }> {
    return await db.transaction('rw', db.debts, db.payments, db.paymentAllocations, db.reminders, async () => {
      // 1. Fetch active unpaid debts sorted FIFO (oldest debtDate first)
      const activeDebts = (await db.debts.where('customerId').equals(data.customerId).toArray())
        .filter(d => !d.voided && d.remaining > 0)
        .sort((a, b) => new Date(a.debtDate).getTime() - new Date(b.debtDate).getTime() || a.createdAt.localeCompare(b.createdAt));

      const totalUnpaid = activeDebts.reduce((sum, d) => sum + d.remaining, 0);

      // Business rule: Reject overpayment with clear message
      if (data.amount > totalUnpaid) {
        throw new Error(`Nominal pembayaran (Rp${data.amount.toLocaleString('id-ID')}) melebihi total utang aktif (Rp${totalUnpaid.toLocaleString('id-ID')}).`);
      }

      const paymentId = crypto.randomUUID();
      const createdAt = new Date().toISOString();

      const payment: Payment = {
        id: paymentId,
        customerId: data.customerId,
        amount: data.amount,
        method: data.method,
        date: data.date,
        note: data.note,
        voided: false,
        createdAt,
      };

      await db.payments.add(payment);

      // 2. Allocate FIFO
      let unallocated = data.amount;
      const createdAllocations: PaymentAllocation[] = [];

      for (const debt of activeDebts) {
        if (unallocated <= 0) break;
        const allocAmount = Math.min(debt.remaining, unallocated);

        debt.remaining -= allocAmount;
        unallocated -= allocAmount;

        const allocation: PaymentAllocation = {
          id: crypto.randomUUID(),
          paymentId: payment.id,
          debtId: debt.id,
          amount: allocAmount,
          createdAt,
        };

        await db.paymentAllocations.add(allocation);
        await db.debts.update(debt.id, { remaining: debt.remaining });
        createdAllocations.push(allocation);

        // If debt is fully paid, cancel any scheduled reminders for this debt
        if (debt.remaining === 0) {
          const scheduledReminders = await db.reminders
            .where('debtId')
            .equals(debt.id)
            .filter(r => r.status === 'scheduled')
            .toArray();
          for (const rem of scheduledReminders) {
            await db.reminders.update(rem.id, { status: 'cancelled', notes: 'Utang telah lunas' });
          }
        }
      }

      const remainingCustomerBalance = totalUnpaid - data.amount;

      // If customer balance hits 0, mark as lunas & stop all pending reminders
      if (remainingCustomerBalance === 0) {
        const customerReminders = await db.reminders
          .where('customerId')
          .equals(data.customerId)
          .filter(r => r.status === 'scheduled')
          .toArray();
        for (const rem of customerReminders) {
          await db.reminders.update(rem.id, { status: 'cancelled', notes: 'Pelanggan telah lunas total' });
        }
      }

      return {
        payment,
        allocations: createdAllocations,
        remainingCustomerBalance,
      };
    });
  }

  async voidPayment(id: string, reason: string, actor: string): Promise<void> {
    await db.transaction('rw', db.debts, db.payments, db.paymentAllocations, db.auditLogs, async () => {
      const payment = await db.payments.get(id);
      if (!payment) throw new Error('Pembayaran tidak ditemukan');
      if (payment.voided) throw new Error('Pembayaran sudah pernah dibatalkan');

      const oldValue = JSON.stringify(payment);
      await db.payments.update(id, { voided: true });

      // Re-run FIFO allocation for customer
      await debtRepository.recalculateCustomerAllocations(payment.customerId);

      // Restore scheduled reminders that were cancelled due to payment if still in the future
      const nowIso = new Date().toISOString();
      const cancelledReminders = await db.reminders
        .where('customerId')
        .equals(payment.customerId)
        .filter(r => r.status === 'cancelled')
        .toArray();
      for (const rem of cancelledReminders) {
        if (rem.scheduledAt >= nowIso) {
          await db.reminders.update(rem.id, {
            status: 'scheduled',
            notes: 'Dipulihkan kembali setelah pembayaran dibatalkan',
          });
        }
      }

      // Write audit log
      const auditLog: AuditLog = {
        id: crypto.randomUUID(),
        action: 'VOID_PAYMENT',
        entity: 'Payment',
        entityId: id,
        oldValue,
        newValue: JSON.stringify({ voided: true }),
        reason,
        actor,
        at: new Date().toISOString(),
      };
      await db.auditLogs.add(auditLog);
    });
  }
}

export const paymentRepository = new PaymentRepository();
