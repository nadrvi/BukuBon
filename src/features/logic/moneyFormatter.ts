/**
 * Rupiah Money Formatter
 * Stores as integer rupiah. Format as "Rp25.000", "Rp0", etc.
 */

export function formatRupiah(amount: number): string {
  if (isNaN(amount) || amount === null || amount === undefined) {
    return 'Rp0';
  }
  const integerAmount = Math.round(amount);
  const formattedNumber = Math.abs(integerAmount).toLocaleString('id-ID');
  return integerAmount < 0 ? `-Rp${formattedNumber}` : `Rp${formattedNumber}`;
}

export function parseRupiahInput(input: string): number {
  if (!input) return 0;
  // Remove non-digit characters and clamp to 11 digits (max Rp99.999.999.999) to avoid safe integer overflow
  const cleanDigits = input.replace(/\D/g, '').slice(0, 11);
  if (!cleanDigits) return 0;
  const parsed = parseInt(cleanDigits, 10);
  return isNaN(parsed) ? 0 : parsed;
}
