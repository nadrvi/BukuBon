import { db } from '../db';
import { AuditLog } from '../models';

export interface IAuditRepository {
  getAuditLogs(): Promise<AuditLog[]>;
  logAudit(data: Omit<AuditLog, 'id' | 'at'>): Promise<AuditLog>;
}

export class AuditRepository implements IAuditRepository {
  async getAuditLogs(): Promise<AuditLog[]> {
    const list = await db.auditLogs.toArray();
    return list.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  }

  async logAudit(data: Omit<AuditLog, 'id' | 'at'>): Promise<AuditLog> {
    const id = crypto.randomUUID();
    const at = new Date().toISOString();
    const log: AuditLog = {
      ...data,
      id,
      at,
    };
    await db.auditLogs.add(log);
    return log;
  }
}

export const auditRepository = new AuditRepository();
