import { DebtEntry, Payment } from '../../data/models';

/**
 * Calculates customer balance based on active (non-voided) debts and payments.
 * Balance = sum of active debts minus sum of active payments.
 * Always returns integer >= 0.
 */
export function calculateCustomerBalance(
  debts: DebtEntry[],
  payments: Payment[]
): number {
  const activeDebtsTotal = debts
    .filter(d => !d.voided)
    .reduce((sum, d) => sum + d.amount, 0);

  const activePaymentsTotal = payments
    .filter(p => !p.voided)
    .reduce((sum, p) => sum + p.amount, 0);

  const balance = activeDebtsTotal - activePaymentsTotal;
  return Math.max(0, balance);
}

/**
 * Alternative balance calculation directly from remaining values of active debts.
 * Should match calculateCustomerBalance when allocations are up to date.
 */
export function calculateBalanceFromRemaining(debts: DebtEntry[]): number {
  return debts
    .filter(d => !d.voided)
    .reduce((sum, d) => sum + d.remaining, 0);
}

/**
 * Check if a new debt will exceed the customer's credit limit.
 * If limit is null or <= 0, no limit is enforced.
 */
export function isCreditLimitExceeded(
  currentBalance: number,
  newDebtAmount: number,
  limit: number | null | undefined
): boolean {
  if (!limit || limit <= 0) return false;
  return currentBalance + newDebtAmount > limit;
}

/**
 * Returns excess amount over credit limit, or 0 if within limit
 */
export function getExcessCreditAmount(
  currentBalance: number,
  newDebtAmount: number,
  limit: number | null | undefined
): number {
  if (!limit || limit <= 0) return 0;
  const projectedBalance = currentBalance + newDebtAmount;
  return Math.max(0, projectedBalance - limit);
}
