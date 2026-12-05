/**
 * BukuBon Data Models
 * Integer rupiah for all monetary amounts
 * ISO 8601 strings for timestamps
 */

export interface Store {
  id: string;
  name: string;
  timezone: string; // e.g. "Asia/Jakarta" (WIB)
  defaultDueDays: number; // default: 7
  defaultCreditLimit: number | null; // e.g. 500000 or null
  onboardingDone: boolean;
  enableConfirmation: boolean;
  createdAt: string;
}

export interface Customer {
  id: string;
  name: string;
  whatsapp: string; // formatted e.g. +6281234567890 or ""
  creditLimit: number | null; // customer specific override, or null (uses store default)
  consent: boolean; // consent to receive WhatsApp messages
  optOut: boolean; // true if customer requested STOP
  portalToken: string; // 128-bit hex or UUID for public portal
  notes?: string;
  createdAt: string;
}

export type DebtConfirmationStatus = 'unconfirmed' | 'confirmed' | 'disputed';

export interface DebtEntry {
  id: string;
  customerId: string;
  amount: number; // original principal in integer rupiah
  remaining: number; // unpaid amount in integer rupiah
  debtDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  note?: string; // item notes, e.g. "Beras 5kg + Minyak 2L"
  receiptPhoto?: string; // base64 or URL
  confirmationStatus: DebtConfirmationStatus;
  voided: boolean;
  createdAt: string;
}

export type PaymentMethod = 'cash' | 'transfer' | 'qris';

export interface Payment {
  id: string;
  customerId: string;
  amount: number; // integer rupiah
  method: PaymentMethod;
  date: string; // YYYY-MM-DD
  note?: string;
  voided: boolean;
  createdAt: string;
}

export interface PaymentAllocation {
  id: string;
  paymentId: string;
  debtId: string;
  amount: number; // allocated portion
  createdAt: string;
}

export type ReminderTone = 'friendly' | 'due' | 'firm';
export type ReminderStatus = 'scheduled' | 'sent' | 'failed' | 'cancelled';
export type ReminderChannel = 'manual' | 'auto';

export interface Reminder {
  id: string;
  debtId: string;
  customerId: string;
  toneLevel: ReminderTone;
  scheduledAt: string; // ISO date-time or YYYY-MM-DD
  status: ReminderStatus;
  channel: ReminderChannel;
  sentAt?: string;
  notes?: string;
  createdAt: string;
}

export interface Confirmation {
  id: string;
  debtId: string;
  customerId: string;
  result: 'confirmed' | 'disputed';
  reason?: string;
  at: string;
}

export interface AuditLog {
  id: string;
  action: string; // e.g. "VOID_DEBT", "VOID_PAYMENT", "UPDATE_CUSTOMER"
  entity: string; // e.g. "DebtEntry", "Payment"
  entityId: string;
  oldValue: string;
  newValue: string;
  reason: string;
  actor: string; // e.g. "Pemilik Warung"
  at: string;
}

export interface ConsentLog {
  id: string;
  customerId: string;
  type: 'opt_in' | 'opt_out';
  source: string; // e.g. "customer_form", "portal_opt_out", "whatsapp_stop"
  at: string;
}

export type CustomerDebtStatus = 'belum_jatuh_tempo' | 'jatuh_tempo' | 'telat' | 'lunas';
