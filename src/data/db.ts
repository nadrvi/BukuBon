import Dexie, { Table } from 'dexie';
import {
  Store,
  Customer,
  DebtEntry,
  Payment,
  PaymentAllocation,
  Reminder,
  Confirmation,
  AuditLog,
  ConsentLog,
} from './models';

export class BukuBonDatabase extends Dexie {
  stores!: Table<Store, string>;
  customers!: Table<Customer, string>;
  debts!: Table<DebtEntry, string>;
  payments!: Table<Payment, string>;
  paymentAllocations!: Table<PaymentAllocation, string>;
  reminders!: Table<Reminder, string>;
  confirmations!: Table<Confirmation, string>;
  auditLogs!: Table<AuditLog, string>;
  consentLogs!: Table<ConsentLog, string>;

  constructor() {
    super('BukuBonDB');
    this.version(1).stores({
      stores: 'id',
      customers: 'id, whatsapp, portalToken, createdAt',
      debts: 'id, customerId, dueDate, confirmationStatus, voided, createdAt',
      payments: 'id, customerId, date, voided, createdAt',
      paymentAllocations: 'id, paymentId, debtId',
      reminders: 'id, debtId, customerId, status, scheduledAt, createdAt',
      confirmations: 'id, debtId, customerId, at',
      auditLogs: 'id, entity, entityId, at',
      consentLogs: 'id, customerId, at',
    });
  }
}

export const db = new BukuBonDatabase();
