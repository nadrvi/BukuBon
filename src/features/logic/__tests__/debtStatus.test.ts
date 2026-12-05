import { describe, it, expect } from 'vitest';
import {
  getDebtStatus,
  getCustomerOverallStatus,
  getOverdueDays,
} from '../debtStatus';

describe('Debt Status Business Rules', () => {
  const TODAY = '2026-11-30';

  it('determines debt status based on due date relative to today', () => {
    // Due tomorrow (2026-12-01) -> Belum jatuh tempo
    expect(
      getDebtStatus({ remaining: 25000, dueDate: '2026-12-01', voided: false }, TODAY)
    ).toBe('belum_jatuh_tempo');

    // Due today (2026-11-30) -> Jatuh tempo
    expect(
      getDebtStatus({ remaining: 25000, dueDate: '2026-11-30', voided: false }, TODAY)
    ).toBe('jatuh_tempo');

    // Due yesterday (2026-11-29) -> Telat
    expect(
      getDebtStatus({ remaining: 25000, dueDate: '2026-11-29', voided: false }, TODAY)
    ).toBe('telat');

    // Remaining is 0 -> Lunas
    expect(
      getDebtStatus({ remaining: 0, dueDate: '2026-11-25', voided: false }, TODAY)
    ).toBe('lunas');

    // Voided debt -> Lunas
    expect(
      getDebtStatus({ remaining: 25000, dueDate: '2026-11-25', voided: true }, TODAY)
    ).toBe('lunas');
  });

  it('determines overall customer status based on worst-case priority', () => {
    // Mix of future and overdue -> Overall is Telat
    expect(
      getCustomerOverallStatus(
        [
          { remaining: 20000, dueDate: '2026-12-05', voided: false },
          { remaining: 15000, dueDate: '2026-11-20', voided: false }, // Overdue
        ],
        TODAY
      )
    ).toBe('telat');

    // Mix of future and due today -> Overall is Jatuh tempo
    expect(
      getCustomerOverallStatus(
        [
          { remaining: 20000, dueDate: '2026-12-05', voided: false },
          { remaining: 15000, dueDate: '2026-11-30', voided: false }, // Due today
        ],
        TODAY
      )
    ).toBe('jatuh_tempo');

    // Only future debts -> Belum jatuh tempo
    expect(
      getCustomerOverallStatus(
        [{ remaining: 20000, dueDate: '2026-12-05', voided: false }],
        TODAY
      )
    ).toBe('belum_jatuh_tempo');

    // All debts have remaining = 0 -> Lunas
    expect(
      getCustomerOverallStatus(
        [
          { remaining: 0, dueDate: '2026-11-20', voided: false },
          { remaining: 0, dueDate: '2026-11-30', voided: false },
        ],
        TODAY
      )
    ).toBe('lunas');
  });

  it('calculates overdue days count accurately', () => {
    // Due 5 days ago (2026-11-25) compared to today (2026-11-30) -> 5 days
    expect(getOverdueDays('2026-11-25', TODAY)).toBe(5);

    // Due today -> 0 days
    expect(getOverdueDays('2026-11-30', TODAY)).toBe(0);

    // Due in 3 days -> -3 days
    expect(getOverdueDays('2026-12-03', TODAY)).toBe(-3);
  });
});
