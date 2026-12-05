import { db } from '../db';
import { Customer, ConsentLog } from '../models';

export interface ICustomerRepository {
  getAllCustomers(): Promise<Customer[]>;
  getCustomerById(id: string): Promise<Customer | null>;
  getCustomerByToken(token: string): Promise<Customer | null>;
  checkDuplicateWhatsapp(whatsapp: string, excludeId?: string): Promise<boolean>;
  createCustomer(data: Omit<Customer, 'id' | 'portalToken' | 'createdAt'>): Promise<Customer>;
  updateCustomer(id: string, data: Partial<Customer>): Promise<Customer>;
  regeneratePortalToken(id: string): Promise<string>;
  toggleOptOut(id: string, optOut: boolean, source?: string): Promise<void>;
  deleteCustomer(id: string): Promise<void>;
}

export function generatePortalToken(): string {
  // 128-bit random token (32 hex characters)
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
  }
  return Math.random().toString(36).substring(2) + Math.random().toString(36).substring(2);
}

export class CustomerRepository implements ICustomerRepository {
  async getAllCustomers(): Promise<Customer[]> {
    return await db.customers.toArray();
  }

  async getCustomerById(id: string): Promise<Customer | null> {
    const customer = await db.customers.get(id);
    return customer || null;
  }

  async getCustomerByToken(token: string): Promise<Customer | null> {
    const customer = await db.customers.where('portalToken').equals(token).first();
    return customer || null;
  }

  async checkDuplicateWhatsapp(whatsapp: string, excludeId?: string): Promise<boolean> {
    if (!whatsapp.trim()) return false;
    const cleanWhatsapp = whatsapp.trim();
    const existing = await db.customers.where('whatsapp').equals(cleanWhatsapp).first();
    if (!existing) return false;
    if (excludeId && existing.id === excludeId) return false;
    return true;
  }

  async createCustomer(data: Omit<Customer, 'id' | 'portalToken' | 'createdAt'>): Promise<Customer> {
    const id = crypto.randomUUID();
    const portalToken = generatePortalToken();
    const createdAt = new Date().toISOString();

    const customer: Customer = {
      ...data,
      id,
      portalToken,
      createdAt,
    };

    await db.customers.add(customer);

    // Record initial consent log
    if (customer.whatsapp) {
      const consentLog: ConsentLog = {
        id: crypto.randomUUID(),
        customerId: id,
        type: customer.consent ? 'opt_in' : 'opt_out',
        source: 'customer_registration',
        at: createdAt,
      };
      await db.consentLogs.add(consentLog);
    }

    return customer;
  }

  async updateCustomer(id: string, data: Partial<Customer>): Promise<Customer> {
    await db.customers.update(id, data);
    const updated = await this.getCustomerById(id);
    if (!updated) throw new Error('Customer not found');
    return updated;
  }

  async regeneratePortalToken(id: string): Promise<string> {
    const newToken = generatePortalToken();
    await db.customers.update(id, { portalToken: newToken });
    return newToken;
  }

  async toggleOptOut(id: string, optOut: boolean, source = 'settings'): Promise<void> {
    await db.customers.update(id, { optOut, consent: !optOut });
    const log: ConsentLog = {
      id: crypto.randomUUID(),
      customerId: id,
      type: optOut ? 'opt_out' : 'opt_in',
      source,
      at: new Date().toISOString(),
    };
    await db.consentLogs.add(log);
  }

  async deleteCustomer(id: string): Promise<void> {
    await db.transaction('rw', [db.customers, db.debts, db.payments, db.paymentAllocations, db.reminders], async () => {
      await db.customers.delete(id);
      await db.debts.where('customerId').equals(id).delete();
      await db.payments.where('customerId').equals(id).delete();
      await db.reminders.where('customerId').equals(id).delete();
    });
  }
}

export const customerRepository = new CustomerRepository();
