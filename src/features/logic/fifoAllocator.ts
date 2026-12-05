export interface AllocatableDebt {
  id: string;
  amount: number;
  remaining: number;
  debtDate: string;
  createdAt: string;
  voided?: boolean;
}

export interface AllocationResult {
  allocations: Array<{
    debtId: string;
    amount: number;
  }>;
  updatedDebts: Array<{
    id: string;
    remaining: number;
  }>;
  totalAllocated: number;
}

/**
 * Allocates a payment amount across debts using FIFO (First-In, First-Out).
 * Oldest debt (by debtDate, then createdAt) is paid off first.
 * Rejects overpayment if paymentAmount > total unpaid debt.
 */
export function allocatePaymentFIFO(
  debts: AllocatableDebt[],
  paymentAmount: number
): AllocationResult {
  if (paymentAmount <= 0) {
    throw new Error('Nominal pembayaran harus lebih besar dari 0.');
  }

  // Filter active debts with remaining balance > 0
  const activeDebts = debts
    .filter(d => !d.voided && d.remaining > 0)
    .sort((a, b) => {
      const dateComparison = new Date(a.debtDate).getTime() - new Date(b.debtDate).getTime();
      if (dateComparison !== 0) return dateComparison;
      return a.createdAt.localeCompare(b.createdAt);
    });

  const totalRemaining = activeDebts.reduce((sum, d) => sum + d.remaining, 0);

  if (paymentAmount > totalRemaining) {
    throw new Error(
      `Nominal pembayaran (Rp${paymentAmount.toLocaleString('id-ID')}) melebihi total utang aktif (Rp${totalRemaining.toLocaleString('id-ID')}).`
    );
  }

  let unallocated = paymentAmount;
  const allocations: Array<{ debtId: string; amount: number }> = [];
  const updatedDebts: Array<{ id: string; remaining: number }> = [];

  for (const debt of activeDebts) {
    if (unallocated <= 0) break;

    const allocAmount = Math.min(debt.remaining, unallocated);
    const newRemaining = debt.remaining - allocAmount;
    unallocated -= allocAmount;

    allocations.push({
      debtId: debt.id,
      amount: allocAmount,
    });

    updatedDebts.push({
      id: debt.id,
      remaining: newRemaining,
    });
  }

  return {
    allocations,
    updatedDebts,
    totalAllocated: paymentAmount - unallocated,
  };
}
