import { describe, it, expect } from 'vitest';
import {
  isWithinSendWindow,
  validateReminderEligibility,
  renderReminderMessage,
  REMINDER_START_HOUR,
  REMINDER_END_HOUR,
} from '../reminderScheduler';

describe('Reminder Scheduler Business Rules', () => {
  it('validates permissible send window (08:00 - 19:00 WIB)', () => {
    expect(isWithinSendWindow(7)).toBe(false);
    expect(isWithinSendWindow(REMINDER_START_HOUR)).toBe(true);
    expect(isWithinSendWindow(12)).toBe(true);
    expect(isWithinSendWindow(18)).toBe(true);
    expect(isWithinSendWindow(REMINDER_END_HOUR)).toBe(false); // 19:00 is end of window
    expect(isWithinSendWindow(21)).toBe(false);
  });

  it('rejects automated reminder if customer opted out', () => {
    const check = validateReminderEligibility({
      customerConsent: true,
      customerOptOut: true,
      debtRemaining: 50000,
      sentCountForDebt: 0,
      sentTodayCountForCustomer: 0,
      currentHour: 10,
    });
    expect(check.eligible).toBe(false);
    expect(check.reason).toMatch(/opt-out/i);
  });

  it('rejects reminder if customer has not provided consent', () => {
    const check = validateReminderEligibility({
      customerConsent: false,
      customerOptOut: false,
      debtRemaining: 50000,
      sentCountForDebt: 0,
      sentTodayCountForCustomer: 0,
      currentHour: 10,
    });
    expect(check.eligible).toBe(false);
    expect(check.reason).toMatch(/persetujuan/i);
  });

  it('rejects reminder if debt is already paid', () => {
    const check = validateReminderEligibility({
      customerConsent: true,
      customerOptOut: false,
      debtRemaining: 0,
      sentCountForDebt: 0,
      sentTodayCountForCustomer: 0,
      currentHour: 10,
    });
    expect(check.eligible).toBe(false);
    expect(check.reason).toMatch(/lunas/i);
  });

  it('enforces maximum 4 reminders per debt', () => {
    const check = validateReminderEligibility({
      customerConsent: true,
      customerOptOut: false,
      debtRemaining: 50000,
      sentCountForDebt: 4, // Max reached
      sentTodayCountForCustomer: 0,
      currentHour: 10,
    });
    expect(check.eligible).toBe(false);
    expect(check.reason).toMatch(/maksimal 4 pengingat/i);
  });

  it('enforces maximum 1 reminder per customer per day', () => {
    const check = validateReminderEligibility({
      customerConsent: true,
      customerOptOut: false,
      debtRemaining: 50000,
      sentCountForDebt: 1,
      sentTodayCountForCustomer: 1, // Already sent 1 today
      currentHour: 10,
    });
    expect(check.eligible).toBe(false);
    expect(check.reason).toMatch(/sudah menerima 1 pengingat hari ini/i);
  });

  it('allows manual override outside window if owner explicitly triggers it', () => {
    const checkOutsideWindow = validateReminderEligibility({
      customerConsent: true,
      customerOptOut: false,
      debtRemaining: 50000,
      sentCountForDebt: 0,
      sentTodayCountForCustomer: 0,
      currentHour: 21, // 21:00 is outside window
      isManualOverride: true,
    });
    expect(checkOutsideWindow.eligible).toBe(true);
  });

  it('renders polite Indonesian reminder templates with required tags and opt-out line', () => {
    const params = {
      customerName: 'Budi',
      shopName: 'Warung Barokah',
      amount: 45000,
      portalLink: 'https://bukubon.app/p/abc12345',
    };

    const friendlyMsg = renderReminderMessage('friendly', params);
    expect(friendlyMsg).toContain('Halo Budi');
    expect(friendlyMsg).toContain('Warung Barokah');
    expect(friendlyMsg).toContain('Rp45.000');
    expect(friendlyMsg).toContain('https://bukubon.app/p/abc12345');
    expect(friendlyMsg).toContain('Ketik STOP untuk berhenti menerima pengingat ini.');

    const dueMsg = renderReminderMessage('due', params);
    expect(dueMsg).toContain('hari ini jatuh tempo');

    const firmMsg = renderReminderMessage('firm', params);
    expect(firmMsg).toContain('sudah lewat 3 hari dari jatuh tempo');

    const confirmMsg = renderReminderMessage('confirmation', params);
    expect(confirmMsg).toContain('mencatat belanja kamu');
  });
});
