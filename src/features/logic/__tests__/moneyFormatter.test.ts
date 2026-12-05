import { describe, it, expect } from 'vitest';
import { formatRupiah, parseRupiahInput } from '../moneyFormatter';

describe('moneyFormatter', () => {
  it('formats positive and zero integer rupiah correctly', () => {
    expect(formatRupiah(0)).toBe('Rp0');
    expect(formatRupiah(25000)).toBe('Rp25.000');
    expect(formatRupiah(1500000)).toBe('Rp1.500.000');
  });

  it('formats negative amounts correctly', () => {
    expect(formatRupiah(-50000)).toBe('-Rp50.000');
  });

  it('handles invalid numbers safely', () => {
    expect(formatRupiah(NaN)).toBe('Rp0');
    // @ts-expect-error testing null input
    expect(formatRupiah(null)).toBe('Rp0');
  });

  it('parses formatted rupiah strings into clean integers', () => {
    expect(parseRupiahInput('Rp25.000')).toBe(25000);
    expect(parseRupiahInput('1.500.000')).toBe(1500000);
    expect(parseRupiahInput('')).toBe(0);
    expect(parseRupiahInput('abc')).toBe(0);
  });

  it('clamps extremely large inputs to 11 digits to prevent integer overflow', () => {
    // 18 digits like in the user screenshot
    const hugeInput = '333131313133133300';
    const parsed = parseRupiahInput(hugeInput);
    expect(parsed).toBe(33313131313); // 11 digits clamped
    expect(Number.isSafeInteger(parsed)).toBe(true);
  });
});
