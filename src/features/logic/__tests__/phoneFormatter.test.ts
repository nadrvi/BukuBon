import { describe, it, expect } from 'vitest';
import { formatIndonesianPhoneNumber, isValidIndonesianPhoneNumber } from '../phoneFormatter';

describe('Phone Formatter for Indonesia (+62)', () => {
  it('formats standard 08... numbers to +628...', () => {
    expect(formatIndonesianPhoneNumber('081234567890')).toBe('+6281234567890');
    expect(formatIndonesianPhoneNumber('085712345678')).toBe('+6285712345678');
  });

  it('formats numbers with spaces, dashes, and parentheses', () => {
    expect(formatIndonesianPhoneNumber('0812-3456-7890')).toBe('+6281234567890');
    expect(formatIndonesianPhoneNumber('(0812) 3456 7890')).toBe('+6281234567890');
  });

  it('formats numbers without leading 0 or country code (812...)', () => {
    expect(formatIndonesianPhoneNumber('81234567890')).toBe('+6281234567890');
  });

  it('formats numbers with 62 prefix without plus (62812...)', () => {
    expect(formatIndonesianPhoneNumber('6281234567890')).toBe('+6281234567890');
  });

  it('handles accidental double zero prefix (+6208... and 6208...)', () => {
    expect(formatIndonesianPhoneNumber('+62081234567890')).toBe('+6281234567890');
    expect(formatIndonesianPhoneNumber('62081234567890')).toBe('+6281234567890');
  });

  it('preserves already formatted +62 numbers', () => {
    expect(formatIndonesianPhoneNumber('+6281234567890')).toBe('+6281234567890');
  });

  it('handles empty input gracefully', () => {
    expect(formatIndonesianPhoneNumber('')).toBe('');
    expect(formatIndonesianPhoneNumber('   ')).toBe('');
  });

  it('validates Indonesian phone numbers accurately', () => {
    expect(isValidIndonesianPhoneNumber('081234567890')).toBe(true);
    expect(isValidIndonesianPhoneNumber('+6281234567890')).toBe(true);
    expect(isValidIndonesianPhoneNumber('+62081234567890')).toBe(true);
    expect(isValidIndonesianPhoneNumber('0812345678')).toBe(true);
    expect(isValidIndonesianPhoneNumber('12345')).toBe(false);
    expect(isValidIndonesianPhoneNumber('abc')).toBe(false);
  });
});
