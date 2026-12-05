import { db } from '../db';
import { DebtEntry, AuditLog, Confirmation, DebtConfirmationStatus } from '../models';

export interface IDebtRepository {
  getDebtsByCustomer(customerId: string, includeVoided?: boolean): Promise<DebtEntry[]>;
  getAllDebts(includeVoided?: boolean): Promise<DebtEntry[]>;
  getDebtById(id: string): Promise<DebtEntry | null>;
  createDebt(data: Omit<DebtEntry, 'id' | 'remaining' | 'confirmationStatus' | 'voided' | 'createdAt'>): Promise<DebtEntry>;
  voidDebt(id: string, reason: string, actor: string): Promise<void>;
  updateConfirmationStatus(id: string, status: DebtConfirmationStatus, reason?: string): Promise<void>;
}

export class DebtRepository implements IDebtRepository {
  async getDebtsByCustomer(customerId: string, includeVoided = false): Promise<DebtEntry[]> {
    let collection = db.debts.where('customerId').equals(customerId);
    const debts = await collection.toArray();
    const filtered = includeVoided ? debts : debts.filter(d => !d.voided);
    // Sort oldest debt date first
    return filtered.sort((a, b) => new Date(a.debtDate).getTime() - new Date(b.debtDate).getTime());
  }

  async getAllDebts(includeVoided = false): Promise<DebtEntry[]> {
    const debts = await db.debts.toArray();
    return includeVoided ? debts : debts.filter(d => !d.voided);
  }

  async getDebtById(id: string): Promise<DebtEntry | null> {
    const debt = await db.debts.get(id);
    return debt || null;
  }

  async createDebt(
    data: Omit<DebtEntry, 'id' | 'remaining' | 'confirmationStatus' | 'voided' | 'createdAt'>
  ): Promise<DebtEntry> {
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();

    const debt: DebtEntry = {
      ...data,
      id,
      remaining: data.amount,
      confirmationStatus: 'unconfirmed',
      voided: false,
      createdAt,
    };

    await db.debts.add(debt);
    return debt;
  }

  async voidDebt(id: string, reason: string, actor: string): Promise<void> {
    await db.transaction('rw', db.debts, db.payments, db.paymentAllocations, db.auditLogs, async () => {
      const debt = await db.debts.get(id);
      if (!debt) throw new Error('Catatan utang tidak ditemukan');
      if (debt.voided) throw new Error('Catatan utang sudah pernah dibatalkan');

      // 1. Mark debt as voided
      const oldValue = JSON.stringify(debt);
      await db.debts.update(id, { voided: true, remaining: 0 });

      // 2. Remove payment allocations to this debt
      const allocations = await db.paymentAllocations.where('debtId').equals(id).toArray();
      for (const alloc of allocations) {
        await db.paymentAllocations.delete(alloc.id);
      }

      // 3. Recalculate remaining on other active debts and reallocate unvoided payments
      await this.recalculateCustomerAllocations(debt.customerId);

      // 4. Write audit log
      const auditLog: AuditLog = {
        id: crypto.randomUUID(),
        action: 'VOID_DEBT',
        entity: 'DebtEntry',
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

  async updateConfirmationStatus(id: string, status: DebtConfirmationStatus, reason?: string): Promise<void> {
    const debt = await db.debts.get(id);
    if (!debt) throw new Error('Catatan utang tidak ditemukan');

    await db.debts.update(id, { confirmationStatus: status });

    if (status === 'confirmed' || status === 'disputed') {
      const confirmation: Confirmation = {
        id: crypto.randomUUID(),
        debtId: id,
        customerId: debt.customerId,
        result: status,
        reason,
        at: new Date().toISOString(),
      };
      await db.confirmations.add(confirmation);
    }
  }

  /**
   * Recalculates FIFO allocations for all active debts & payments of a customer
   */
  async recalculateCustomerAllocations(customerId: string): Promise<void> {
    const activeDebts = (await db.debts.where('customerId').equals(customerId).toArray())
      .filter(d => !d.voided)
      .sort((a, b) => new Date(a.debtDate).getTime() - new Date(b.debtDate).getTime() || a.createdAt.localeCompare(b.createdAt));

    const activePayments = (await db.payments.where('customerId').equals(customerId).toArray())
      .filter(p => !p.voided)
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime() || a.createdAt.localeCompare(b.createdAt));

    // Reset remaining to original amounts
    for (const debt of activeDebts) {
      debt.remaining = debt.amount;
    }

    // Clear all allocations for this customer
    const existingPaymentIds = activePayments.map(p => p.id);
    for (const pid of existingPaymentIds) {
      await db.paymentAllocations.where('paymentId').equals(pid).delete();
    }

    // Allocate FIFO
    for (const payment of activePayments) {
      let unallocated = payment.amount;

      for (const debt of activeDebts) {
        if (unallocated <= 0) break;
        if (debt.remaining <= 0) continue;

        const allocAmount = Math.min(debt.remaining, unallocated);
        debt.remaining -= allocAmount;
        unallocated -= allocAmount;

        const allocation = {
          id: crypto.randomUUID(),
          paymentId: payment.id,
          debtId: debt.id,
          amount: allocAmount,
          createdAt: new Date().toISOString(),
        };
        await db.paymentAllocations.add(allocation);
      }
    }

    // Persist updated remaining
    for (const debt of activeDebts) {
      await db.debts.update(debt.id, { remaining: debt.remaining });
    }
  }
}

export const debtRepository = new DebtRepository();
