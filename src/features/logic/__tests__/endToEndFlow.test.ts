import { describe, it, expect } from 'vitest';
import { formatIndonesianPhoneNumber } from '../phoneFormatter';
import { allocatePaymentFIFO } from '../fifoAllocator';
import { calculateCustomerBalance, isCreditLimitExceeded } from '../balanceCalculator';
import { getDebtStatus, getCustomerOverallStatus } from '../debtStatus';
import {
  validateReminderEligibility,
  renderReminderMessage,
} from '../reminderScheduler';
import { DebtEntry, Payment } from '../../../data/models';

describe('BukuBon End-to-End Core Business Flow', () => {
  it('completes the full flow: Add Customer -> Record Debt -> Reminders -> Record Payment -> Lunas (Balance = 0)', () => {
    // 1. Add Customer: format phone and register consent
    const rawPhone = '081234567890';
    const formattedPhone = formatIndonesianPhoneNumber(rawPhone);
    expect(formattedPhone).toBe('+6281234567890');

    const customer = {
      id: 'cust-e2e-1',
      name: 'Pak Bambang',
      whatsapp: formattedPhone,
      creditLimit: 100000,
      consent: true,
      optOut: false,
      portalToken: 'portal-token-128bit-secret-value-1',
    };

    // 2. Record Debt: Rp60.000 (within credit limit of 100.000)
    const initialDebt: DebtEntry = {
      id: 'debt-e2e-1',
      customerId: customer.id,
      amount: 60000,
      remaining: 60000,
      debtDate: '2026-11-20',
      dueDate: '2026-11-27',
      note: 'Beras 5kg + Minyak 1L',
      confirmationStatus: 'unconfirmed',
      voided: false,
      createdAt: '2026-11-20T08:00:00Z',
    };

    let debts: DebtEntry[] = [initialDebt];
    let payments: Payment[] = [];

    // Check balance
    let balance = calculateCustomerBalance(debts, payments);
    expect(balance).toBe(60000);

    // Verify status on reference day (2026-11-28, past due date 2026-11-27)
    let overallStatus = getCustomerOverallStatus(debts, '2026-11-28');
    expect(overallStatus).toBe('telat');

    // 3. Credit limit test: if owner attempts to add another debt of Rp50.000
    // Current 60.000 + 50.000 = 110.000 > limit 100.000
    const wouldExceedLimit = isCreditLimitExceeded(balance, 50000, customer.creditLimit);
    expect(wouldExceedLimit).toBe(true);

    // 4. Automated Reminders: check message generation and eligibility
    const reminderMsg = renderReminderMessage('firm', {
      customerName: customer.name,
      shopName: 'Warung Barokah',
      amount: balance,
      portalLink: `https://bukubon.app/p/${customer.portalToken}`,
    });
    expect(reminderMsg).toContain('Halo Pak Bambang');
    expect(reminderMsg).toContain('Rp60.000');
    expect(reminderMsg).toContain('Ketik STOP untuk berhenti menerima pengingat ini.');

    // Eligibility check for sending today
    const eligibility = validateReminderEligibility({
      customerConsent: customer.consent,
      customerOptOut: customer.optOut,
      debtRemaining: debts[0].remaining,
      sentCountForDebt: 1,
      sentTodayCountForCustomer: 0,
      currentHour: 10, // 10:00 WIB (inside 08:00-19:00 window)
    });
    expect(eligibility.eligible).toBe(true);

    // 5. Record Partial Payment: Rp20.000
    const partialPaymentAmount = 20000;
    const allocResult1 = allocatePaymentFIFO(debts, partialPaymentAmount);
    expect(allocResult1.allocations).toEqual([
      { debtId: 'debt-e2e-1', amount: 20000 },
    ]);
    expect(allocResult1.updatedDebts[0].remaining).toBe(40000);

    // Update state with partial payment
    debts[0].remaining = allocResult1.updatedDebts[0].remaining;
    payments.push({
      id: 'pay-e2e-1',
      customerId: customer.id,
      amount: partialPaymentAmount,
      method: 'cash',
      date: '2026-11-28',
      voided: false,
      createdAt: '2026-11-28T10:00:00Z',
    });

    balance = calculateCustomerBalance(debts, payments);
    expect(balance).toBe(40000);

    // 6. Overpayment rejection check: attempting to pay Rp50.000 when remaining is Rp40.000
    expect(() => allocatePaymentFIFO(debts, 50000)).toThrowError(
      /melebihi total utang aktif/i
    );

    // 7. Record Final Payment: Rp40.000 (Balance reaches Rp0 -> Lunas!)
    const finalPaymentAmount = 40000;
    const allocResult2 = allocatePaymentFIFO(debts, finalPaymentAmount);
    expect(allocResult2.updatedDebts[0].remaining).toBe(0);

    debts[0].remaining = 0;
    payments.push({
      id: 'pay-e2e-2',
      customerId: customer.id,
      amount: finalPaymentAmount,
      method: 'transfer',
      date: '2026-11-29',
      voided: false,
      createdAt: '2026-11-29T14:00:00Z',
    });

    // Check final balance
    balance = calculateCustomerBalance(debts, payments);
    expect(balance).toBe(0);

    // Check status is now 'lunas'
    const finalStatus = getCustomerOverallStatus(debts, '2026-11-30');
    expect(finalStatus).toBe('lunas');

    // Reminders are now stopped because remaining is 0
    const postPayEligibility = validateReminderEligibility({
      customerConsent: customer.consent,
      customerOptOut: customer.optOut,
      debtRemaining: debts[0].remaining,
      sentCountForDebt: 2,
      sentTodayCountForCustomer: 0,
      currentHour: 10,
    });
    expect(postPayEligibility.eligible).toBe(false);
    expect(postPayEligibility.reason).toMatch(/lunas/i);
  });
});
