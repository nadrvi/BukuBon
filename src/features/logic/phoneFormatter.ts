/**
 * Indonesian Phone Number Formatter
 * Formats various phone number inputs into international E.164 format for Indonesia (+62)
 * Handles:
 * - 081234567890 -> +6281234567890
 * - 81234567890 -> +6281234567890
 * - 6281234567890 -> +6281234567890
 * - +6281234567890 -> +6281234567890
 * - +62081234567890 -> +6281234567890 (handles common accidental zero after 62)
 * - 62081234567890 -> +6281234567890
 */

export function formatIndonesianPhoneNumber(input: string): string {
  if (!input) return '';

  // Remove all non-digits except leading plus
  let cleaned = input.trim().replace(/[^\d+]/g, '');
  if (!cleaned) return '';

  if (cleaned.startsWith('+')) {
    cleaned = cleaned.substring(1);
  }

  // Handle accidental double prefix: 6208... -> 628...
  if (cleaned.startsWith('6208')) {
    cleaned = '628' + cleaned.substring(4);
  } else if (cleaned.startsWith('08')) {
    // 08... -> 628...
    cleaned = '628' + cleaned.substring(2);
  } else if (cleaned.startsWith('8')) {
    // 8... -> 628...
    cleaned = '62' + cleaned;
  } else if (cleaned.startsWith('0')) {
    // Any other leading zero
    cleaned = '62' + cleaned.substring(1);
  }

  // Ensure starts with +
  return '+' + cleaned;
}

export function isValidIndonesianPhoneNumber(phone: string): boolean {
  if (!phone) return true;
  const formatted = formatIndonesianPhoneNumber(phone);
  // Indonesian numbers: +628 followed by 8-12 digits
  const idRegex = /^\+628[1-9][0-9]{7,11}$/;
  return idRegex.test(formatted);
}
