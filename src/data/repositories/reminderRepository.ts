import { db } from '../db';
import { Reminder, ReminderStatus, ReminderTone, DebtEntry, Customer } from '../models';
import { getTodayDateString } from '../../features/logic/debtStatus';

export interface IReminderRepository {
  getAllReminders(): Promise<Reminder[]>;
  getRemindersByCustomer(customerId: string): Promise<Reminder[]>;
  getRemindersByDebt(debtId: string): Promise<Reminder[]>;
  createReminder(data: Omit<Reminder, 'id' | 'createdAt'>): Promise<Reminder>;
  updateReminderStatus(id: string, status: ReminderStatus, notes?: string): Promise<void>;
  logManualReminder(debtId: string, customerId: string, toneLevel: ReminderTone, notes?: string): Promise<Reminder>;
  generateAutomatedSchedule(debt: DebtEntry, customer: Customer): Promise<Reminder[]>;
}

export class ReminderRepository implements IReminderRepository {
  async getAllReminders(): Promise<Reminder[]> {
    const list = await db.reminders.toArray();
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async getRemindersByCustomer(customerId: string): Promise<Reminder[]> {
    const list = await db.reminders.where('customerId').equals(customerId).toArray();
    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async getRemindersByDebt(debtId: string): Promise<Reminder[]> {
    return await db.reminders.where('debtId').equals(debtId).toArray();
  }

  async createReminder(data: Omit<Reminder, 'id' | 'createdAt'>): Promise<Reminder> {
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();

    const reminder: Reminder = {
      ...data,
      id,
      createdAt,
    };

    await db.reminders.add(reminder);
    return reminder;
  }

  async updateReminderStatus(id: string, status: ReminderStatus, notes?: string): Promise<void> {
    const updateData: Partial<Reminder> = { status };
    if (status === 'sent') {
      updateData.sentAt = new Date().toISOString();
    }
    if (notes) {
      updateData.notes = notes;
    }
    await db.reminders.update(id, updateData);
  }

  async logManualReminder(
    debtId: string,
    customerId: string,
    toneLevel: ReminderTone,
    notes = 'Dikirim manual lewat WhatsApp'
  ): Promise<Reminder> {
    return await this.createReminder({
      debtId,
      customerId,
      toneLevel,
      scheduledAt: new Date().toISOString(),
      status: 'sent',
      channel: 'manual',
      sentAt: new Date().toISOString(),
      notes,
    });
  }

  async generateAutomatedSchedule(debt: DebtEntry, customer: Customer): Promise<Reminder[]> {
    // Check if customer gave consent and has not opted out
    if (!customer.whatsapp || !customer.consent || customer.optOut) {
      return [];
    }

    const todayStr = getTodayDateString();
    const [dueY, dueM, dueD] = debt.dueDate.split('-').map(Number);
    const dueDate = new Date(dueY, (dueM || 1) - 1, dueD || 1, 9, 0, 0);

    // H-1 (Ramah)
    const hMinus1 = new Date(dueDate);
    hMinus1.setDate(hMinus1.getDate() - 1);

    // Hari H (Jatuh tempo)
    const hariH = new Date(dueDate);

    // H+3 (Tegas)
    const hPlus3 = new Date(dueDate);
    hPlus3.setDate(hPlus3.getDate() + 3);

    const candidates: { date: Date; tone: ReminderTone; dateStr: string; note: string }[] = [
      { date: hMinus1, tone: 'friendly', dateStr: getTodayDateString(hMinus1), note: 'Jadwal H-1 (Pengingat Ramah)' },
      { date: hariH, tone: 'due', dateStr: getTodayDateString(hariH), note: 'Jadwal Hari H (Jatuh Tempo)' },
      { date: hPlus3, tone: 'firm', dateStr: getTodayDateString(hPlus3), note: 'Jadwal H+3 (Pengingat Tegas)' },
    ];

    const createdReminders: Reminder[] = [];

    for (const item of candidates) {
      // Only schedule if the date is today or in the future
      if (item.dateStr >= todayStr) {
        const rem = await this.createReminder({
          debtId: debt.id,
          customerId: customer.id,
          toneLevel: item.tone,
          scheduledAt: item.date.toISOString(),
          status: 'scheduled',
          channel: 'auto',
          notes: item.note,
        });
        createdReminders.push(rem);
      }
    }

    return createdReminders;
  }
}

export const reminderRepository = new ReminderRepository();
