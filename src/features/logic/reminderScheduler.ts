import { ReminderTone } from '../../data/models';
import { formatRupiah } from './moneyFormatter';

export const REMINDER_START_HOUR = 8; // 08:00 WIB
export const REMINDER_END_HOUR = 19; // 19:00 WIB
export const MAX_REMINDERS_PER_DEBT = 4;
export const MAX_REMINDERS_PER_CUSTOMER_PER_DAY = 1;

export const OPT_OUT_FOOTER = '\n\nKetik STOP untuk berhenti menerima pengingat ini.';

export interface MessageTemplateParams {
  customerName: string;
  shopName: string;
  amount: number;
  portalLink: string;
}

export const TEMPLATES = {
  confirmation: (p: MessageTemplateParams) =>
    `Halo ${p.customerName}, ${p.shopName} mencatat belanja kamu sebesar ${formatRupiah(p.amount)}. Cek dan konfirmasi di sini: ${p.portalLink}. Terima kasih.${OPT_OUT_FOOTER}`,

  friendly: (p: MessageTemplateParams) =>
    `Halo ${p.customerName}, mengingatkan dengan ramah ya, utang di ${p.shopName} sebesar ${formatRupiah(p.amount)} jatuh tempo besok. Detailnya di ${p.portalLink}. Terima kasih.${OPT_OUT_FOOTER}`,

  due: (p: MessageTemplateParams) =>
    `Halo ${p.customerName}, hari ini jatuh tempo utang di ${p.shopName} sebesar ${formatRupiah(p.amount)}. Bisa dibayar kapan saja hari ini ya. Detail: ${p.portalLink}.${OPT_OUT_FOOTER}`,

  firm: (p: MessageTemplateParams) =>
    `Halo ${p.customerName}, utang di ${p.shopName} sebesar ${formatRupiah(p.amount)} sudah lewat 3 hari dari jatuh tempo. Mohon segera dilunasi atau kabari kapan bisa bayar: ${p.portalLink}.${OPT_OUT_FOOTER}`,
};

export function renderReminderMessage(
  tone: ReminderTone | 'confirmation',
  params: MessageTemplateParams
): string {
  switch (tone) {
    case 'confirmation':
      return TEMPLATES.confirmation(params);
    case 'friendly':
      return TEMPLATES.friendly(params);
    case 'due':
      return TEMPLATES.due(params);
    case 'firm':
      return TEMPLATES.firm(params);
    default:
      return TEMPLATES.friendly(params);
  }
}

/**
 * Checks if the current time falls within the permissible delivery window (08:00 - 19:00 WIB)
 */
export function isWithinSendWindow(currentHour: number): boolean {
  return currentHour >= REMINDER_START_HOUR && currentHour < REMINDER_END_HOUR;
}

/**
 * Validates whether an automated or manual reminder may be dispatched according to business rules:
 * 1. Customer has not opted out and provided consent
 * 2. Debt is not fully paid
 * 3. Not exceeding max messages per debt (max 4)
 * 4. Not exceeding max messages per customer today (max 1)
 * 5. Current hour is inside window (08:00-19:00) unless overridden manually
 */
export function validateReminderEligibility(params: {
  customerConsent: boolean;
  customerOptOut: boolean;
  debtRemaining: number;
  sentCountForDebt: number;
  sentTodayCountForCustomer: number;
  currentHour: number;
  isManualOverride?: boolean;
}): { eligible: boolean; reason?: string } {
  if (params.customerOptOut) {
    return { eligible: false, reason: 'Pelanggan telah memilih berhenti (opt-out) menerima pengingat.' };
  }

  if (!params.customerConsent) {
    return { eligible: false, reason: 'Pelanggan belum memberikan persetujuan menerima pesan pengingat.' };
  }

  if (params.debtRemaining <= 0) {
    return { eligible: false, reason: 'Utang ini sudah lunas, pengingat dihentikan.' };
  }

  if (params.sentCountForDebt >= MAX_REMINDERS_PER_DEBT) {
    return {
      eligible: false,
      reason: `Maksimal ${MAX_REMINDERS_PER_DEBT} pengingat per utang telah tercapai.`,
    };
  }

  if (params.sentTodayCountForCustomer >= MAX_REMINDERS_PER_CUSTOMER_PER_DAY) {
    return {
      eligible: false,
      reason: `Pelanggan sudah menerima ${MAX_REMINDERS_PER_CUSTOMER_PER_DAY} pengingat hari ini.`,
    };
  }

  if (!params.isManualOverride && !isWithinSendWindow(params.currentHour)) {
    return {
      eligible: false,
      reason: `Di luar jam pengiriman pengingat (${REMINDER_START_HOUR}:00 - ${REMINDER_END_HOUR}:00 WIB).`,
    };
  }

  return { eligible: true };
}
