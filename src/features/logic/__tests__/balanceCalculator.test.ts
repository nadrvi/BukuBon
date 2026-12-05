import { describe, it, expect } from 'vitest';
import {
  calculateCustomerBalance,
  calculateBalanceFromRemaining,
  isCreditLimitExceeded,
  getExcessCreditAmount,
} from '../balanceCalculator';
import { DebtEntry, Payment } from '../../../data/models';

describe('Balance Calculator', () => {
  const mockDebts: DebtEntry[] = [
    {
      id: 'd1',
      customerId: 'c1',
      amount: 50000,
      remaining: 20000,
      debtDate: '2026-11-20',
      dueDate: '2026-11-27',
      confirmationStatus: 'confirmed',
      voided: false,
      createdAt: '2026-11-20T10:00:00Z',
    },
    {
      id: 'd2',
      customerId: 'c1',
      amount: 30000,
      remaining: 30000,
      debtDate: '2026-11-22',
      dueDate: '2026-11-29',
      confirmationStatus: 'confirmed',
      voided: false,
      createdAt: '2026-11-22T10:00:00Z',
    },
    {
      id: 'd3_voided',
      customerId: 'c1',
      amount: 100000,
      remaining: 0,
      debtDate: '2026-11-23',
      dueDate: '2026-11-30',
      confirmationStatus: 'unconfirmed',
      voided: true, // Should be ignored in balance calculation
      createdAt: '2026-11-23T10:00:00Z',
    },
  ];

  const mockPayments: Payment[] = [
    {
      id: 'p1',
      customerId: 'c1',
      amount: 30000,
      method: 'cash',
      date: '2026-11-25',
      voided: false,
      createdAt: '2026-11-25T11:00:00Z',
    },
    {
      id: 'p2_voided',
      customerId: 'c1',
      amount: 15000,
      method: 'transfer',
      date: '2026-11-26',
      voided: true, // Should be ignored in balance calculation
      createdAt: '2026-11-26T11:00:00Z',
    },
  ];

  it('calculates balance as sum of active debts minus sum of active payments', () => {
    // Active debts: 50,000 + 30,000 = 80,000
    // Active payments: 30,000
    // Balance = 50,000
    const balance = calculateCustomerBalance(mockDebts, mockPayments);
    expect(balance).toBe(50000);
  });

  it('calculates balance correctly from remaining values of active debts', () => {
    // d1 remaining: 20,000, d2 remaining: 30,000
    // Total remaining = 50,000
    const balance = calculateBalanceFromRemaining(mockDebts);
    expect(balance).toBe(50000);
  });

  it('detects when credit limit is exceeded', () => {
    const currentBalance = 80000;
    const limit = 100000;

    // 80,000 + 15,000 = 95,000 <= 100,000 (not exceeded)
    expect(isCreditLimitExceeded(currentBalance, 15000, limit)).toBe(false);

    // 80,000 + 25,000 = 105,000 > 100,000 (exceeded)
    expect(isCreditLimitExceeded(currentBalance, 25000, limit)).toBe(true);

    // Returns excess amount
    expect(getExcessCreditAmount(currentBalance, 25000, limit)).toBe(5000);

    // When no limit is set (null or 0), it is never exceeded
    expect(isCreditLimitExceeded(currentBalance, 500000, null)).toBe(false);
    expect(isCreditLimitExceeded(currentBalance, 500000, 0)).toBe(false);
  });
});
