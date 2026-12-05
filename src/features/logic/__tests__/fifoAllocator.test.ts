import { describe, it, expect } from 'vitest';
import { allocatePaymentFIFO, AllocatableDebt } from '../fifoAllocator';

describe('FIFO Payment Allocator', () => {
  const getMockDebts = (): AllocatableDebt[] => [
    {
      id: 'd1_oldest',
      amount: 40000,
      remaining: 40000,
      debtDate: '2026-11-10',
      createdAt: '2026-11-10T08:00:00Z',
    },
    {
      id: 'd2_middle',
      amount: 50000,
      remaining: 50000,
      debtDate: '2026-11-15',
      createdAt: '2026-11-15T08:00:00Z',
    },
    {
      id: 'd3_newest',
      amount: 30000,
      remaining: 30000,
      debtDate: '2026-11-20',
      createdAt: '2026-11-20T08:00:00Z',
    },
  ];

  it('allocates partial payment to the oldest debt first', () => {
    const debts = getMockDebts();
    const result = allocatePaymentFIFO(debts, 25000);

    expect(result.allocations).toHaveLength(1);
    expect(result.allocations[0]).toEqual({
      debtId: 'd1_oldest',
      amount: 25000,
    });
    expect(result.updatedDebts[0]).toEqual({
      id: 'd1_oldest',
      remaining: 15000, // 40,000 - 25,000
    });
  });

  it('allocates across multiple debts in chronological FIFO order', () => {
    const debts = getMockDebts();
    // Payment of 70,000 should completely pay off d1 (40,000) and allocate 30,000 to d2
    const result = allocatePaymentFIFO(debts, 70000);

    expect(result.allocations).toHaveLength(2);
    expect(result.allocations[0]).toEqual({
      debtId: 'd1_oldest',
      amount: 40000,
    });
    expect(result.allocations[1]).toEqual({
      debtId: 'd2_middle',
      amount: 30000,
    });

    const d1Updated = result.updatedDebts.find(d => d.id === 'd1_oldest');
    const d2Updated = result.updatedDebts.find(d => d.id === 'd2_middle');

    expect(d1Updated?.remaining).toBe(0); // Fully paid
    expect(d2Updated?.remaining).toBe(20000); // 50,000 - 30,000
  });

  it('rejects overpayment with a descriptive error message', () => {
    const debts = getMockDebts();
    const totalUnpaid = 40000 + 50000 + 30000; // 120,000

    expect(() => allocatePaymentFIFO(debts, 150000)).toThrowError(
      /melebihi total utang aktif/i
    );
  });

  it('rejects negative or zero payment amount', () => {
    const debts = getMockDebts();
    expect(() => allocatePaymentFIFO(debts, 0)).toThrowError(
      /harus lebih besar dari 0/i
    );
    expect(() => allocatePaymentFIFO(debts, -10000)).toThrowError(
      /harus lebih besar dari 0/i
    );
  });
});
