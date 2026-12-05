import { db } from './db';
import { Customer, DebtEntry, Payment, PaymentAllocation, Reminder, Store } from './models';
import { generatePortalToken } from './repositories/customerRepository';
import { getTodayDateString } from '../features/logic/debtStatus';

export async function seedRealisticData(): Promise<void> {
  const today = new Date();

  // Helper to format YYYY-MM-DD
  const formatOffsetDate = (daysOffset: number): string => {
    const d = new Date(today);
    d.setDate(d.getDate() + daysOffset);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  await db.transaction(
    'rw',
    [
      db.stores,
      db.customers,
      db.debts,
      db.payments,
      db.paymentAllocations,
      db.reminders,
      db.confirmations,
      db.auditLogs,
      db.consentLogs,
    ],
    async () => {
      // Clear existing
      await db.stores.clear();
      await db.customers.clear();
      await db.debts.clear();
      await db.payments.clear();
      await db.paymentAllocations.clear();
      await db.reminders.clear();
      await db.confirmations.clear();
      await db.auditLogs.clear();
      await db.consentLogs.clear();

      // 1. Store
      const storeId = crypto.randomUUID();
      const store: Store = {
        id: storeId,
        name: 'Warung Berkah Bu Rina',
        timezone: 'Asia/Jakarta',
        defaultDueDays: 7,
        defaultCreditLimit: 500000,
        onboardingDone: true,
        enableConfirmation: true,
        createdAt: new Date().toISOString(),
      };
      await db.stores.add(store);

      // 2. Customers
      const customersData: Array<{
        id: string;
        name: string;
        whatsapp: string;
        creditLimit: number | null;
        consent: boolean;
        optOut: boolean;
        portalToken: string;
        notes?: string;
      }> = [
        {
          id: 'cust-1',
          name: 'Pak Andi',
          whatsapp: '+6281234567801',
          creditLimit: 500000,
          consent: true,
          optOut: false,
          portalToken: 'token-andi-128bit-demo-key-01',
          notes: 'Rumah di RT 03 samping pos ronda, langganan beras & gas 3kg',
        },
        {
          id: 'cust-2',
          name: 'Bu Siti (Katering)',
          whatsapp: '+6281345678902',
          creditLimit: 1000000,
          consent: true,
          optOut: false,
          portalToken: 'token-siti-128bit-demo-key-02',
          notes: 'Katering pesanan arisan dan snack box',
        },
        {
          id: 'cust-3',
          name: 'Mas Dimas (Mahasiswa)',
          whatsapp: '+6285712345603',
          creditLimit: 150000,
          consent: true,
          optOut: false,
          portalToken: 'token-dimas-128bit-demo-key-03',
          notes: 'Anak kos Griya Mulia no. 12',
        },
        {
          id: 'cust-4',
          name: 'Mbak Rina (Kasir Bank)',
          whatsapp: '+6287812345604',
          creditLimit: 500000,
          consent: true,
          optOut: false,
          portalToken: 'token-rina-128bit-demo-key-04',
          notes: 'Selalu bayar tepat waktu tiap gajian tanggal 25',
        },
        {
          id: 'cust-5',
          name: 'Pak Joko (Ojek)',
          whatsapp: '+6282112345605',
          creditLimit: 150000, // Over limit
          consent: true,
          optOut: false,
          portalToken: 'token-joko-128bit-demo-key-05',
          notes: 'Pangkalan ojek depan gang',
        },
        {
          id: 'cust-6',
          name: 'Kak Sarah',
          whatsapp: '+6289612345606',
          creditLimit: 300000,
          consent: true,
          optOut: false,
          portalToken: 'token-sarah-128bit-demo-key-06',
          notes: 'Menyanggah catatan belanja minyak',
        },
        {
          id: 'cust-7',
          name: 'Pak Tejo (Tukang)',
          whatsapp: '', // Tanpa WA
          creditLimit: null,
          consent: false,
          optOut: false,
          portalToken: 'token-tejo-128bit-demo-key-07',
          notes: 'Tidak punya WhatsApp, tagih langsung saat mampir',
        },
        {
          id: 'cust-8',
          name: 'Bu Dewi (Pensiunan)',
          whatsapp: '+6281298765408',
          creditLimit: 400000,
          consent: false,
          optOut: true, // Opted out
          portalToken: 'token-dewi-128bit-demo-key-08',
          notes: 'Minta tidak dikirimi WA otomatis (opt-out)',
        },
      ];

      for (const c of customersData) {
        await db.customers.add({
          ...c,
          createdAt: new Date().toISOString(),
        });
      }

      // 3. Debts
      // Cust 1 (Pak Andi): Telat 12 hari & 5 hari (Total 350.000)
      const d1: DebtEntry = {
        id: 'debt-101',
        customerId: 'cust-1',
        amount: 200000,
        remaining: 200000,
        debtDate: formatOffsetDate(-19),
        dueDate: formatOffsetDate(-12), // Telat 12 hari
        note: 'Beras 10kg + Minyak Goreng 2L',
        confirmationStatus: 'confirmed',
        voided: false,
        createdAt: new Date(Date.now() - 19 * 86400000).toISOString(),
      };
      const d2: DebtEntry = {
        id: 'debt-102',
        customerId: 'cust-1',
        amount: 150000,
        remaining: 150000,
        debtDate: formatOffsetDate(-12),
        dueDate: formatOffsetDate(-5), // Telat 5 hari
        note: 'Gula pasir 2kg, Telur 2kg, Teh celup',
        confirmationStatus: 'confirmed',
        voided: false,
        createdAt: new Date(Date.now() - 12 * 86400000).toISOString(),
      };

      // Cust 2 (Bu Siti): Jatuh Tempo Hari Ini (Total 125.000)
      const d3: DebtEntry = {
        id: 'debt-201',
        customerId: 'cust-2',
        amount: 125000,
        remaining: 125000,
        debtDate: formatOffsetDate(-7),
        dueDate: formatOffsetDate(0), // Hari H (Jatuh Tempo)
        note: 'Bumbu dapur, Cabai 1kg, Bawang merah 1kg',
        confirmationStatus: 'confirmed',
        voided: false,
        createdAt: new Date(Date.now() - 7 * 86400000).toISOString(),
      };

      // Cust 3 (Mas Dimas): Belum Jatuh Tempo (Total 45.000)
      const d4: DebtEntry = {
        id: 'debt-301',
        customerId: 'cust-3',
        amount: 45000,
        remaining: 45000,
        debtDate: formatOffsetDate(-2),
        dueDate: formatOffsetDate(5), // 5 hari lagi
        note: 'Mie instan 10 bks + Kopi sachet 1 renceng',
        confirmationStatus: 'unconfirmed',
        voided: false,
        createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
      };

      // Cust 4 (Mbak Rina): Lunas (Total 0)
      const d5: DebtEntry = {
        id: 'debt-401',
        customerId: 'cust-4',
        amount: 80000,
        remaining: 0, // Fully paid
        debtDate: formatOffsetDate(-15),
        dueDate: formatOffsetDate(-8),
        note: 'Sabun cuci + Pembersih lantai',
        confirmationStatus: 'confirmed',
        voided: false,
        createdAt: new Date(Date.now() - 15 * 86400000).toISOString(),
      };

      // Cust 5 (Pak Joko): Over limit! Limit 150.000, Utang 180.000 (Telat 4 hari)
      const d6: DebtEntry = {
        id: 'debt-501',
        customerId: 'cust-5',
        amount: 180000,
        remaining: 180000,
        debtDate: formatOffsetDate(-11),
        dueDate: formatOffsetDate(-4),
        note: 'Rokok 5 bungkus + Kopi',
        confirmationStatus: 'unconfirmed',
        voided: false,
        createdAt: new Date(Date.now() - 11 * 86400000).toISOString(),
      };

      // Cust 6 (Kak Sarah): Disanggah (Total 60.000)
      const d7: DebtEntry = {
        id: 'debt-601',
        customerId: 'cust-6',
        amount: 60000,
        remaining: 60000,
        debtDate: formatOffsetDate(-3),
        dueDate: formatOffsetDate(4),
        note: 'Minyak Goreng 2L + Telur 1/2 kg',
        confirmationStatus: 'disputed',
        voided: false,
        createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
      };

      // Cust 7 (Pak Tejo): Tanpa WA (Total 95.000)
      const d8: DebtEntry = {
        id: 'debt-701',
        customerId: 'cust-7',
        amount: 95000,
        remaining: 95000,
        debtDate: formatOffsetDate(-5),
        dueDate: formatOffsetDate(2),
        note: 'Paku, Semen 1 sak, Rokok',
        confirmationStatus: 'unconfirmed',
        voided: false,
        createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
      };

      // Cust 8 (Bu Dewi): Opted out (Total 75.000)
      const d9: DebtEntry = {
        id: 'debt-801',
        customerId: 'cust-8',
        amount: 75000,
        remaining: 75000,
        debtDate: formatOffsetDate(-8),
        dueDate: formatOffsetDate(-1), // Telat 1 hari
        note: 'Telur 2kg + Margarin',
        confirmationStatus: 'confirmed',
        voided: false,
        createdAt: new Date(Date.now() - 8 * 86400000).toISOString(),
      };

      for (const debt of [d1, d2, d3, d4, d5, d6, d7, d8, d9]) {
        await db.debts.add(debt);
      }

      // 4. Payment for Cust 4 (Mbak Rina) to make her Lunas
      const p1: Payment = {
        id: 'pay-401',
        customerId: 'cust-4',
        amount: 80000,
        method: 'transfer',
        date: formatOffsetDate(-8),
        note: 'Transfer BCA gajian',
        voided: false,
        createdAt: new Date(Date.now() - 8 * 86400000).toISOString(),
      };
      await db.payments.add(p1);

      const alloc1: PaymentAllocation = {
        id: 'alloc-401',
        paymentId: p1.id,
        debtId: d5.id,
        amount: 80000,
        createdAt: p1.createdAt,
      };
      await db.paymentAllocations.add(alloc1);

      // 5. Dispute confirmation record for Kak Sarah
      await db.confirmations.add({
        id: crypto.randomUUID(),
        debtId: d7.id,
        customerId: 'cust-6',
        result: 'disputed',
        reason: 'Kemarin beli minyak 1 botol bukan 2 botol, mohon dicek kembali Bu',
        at: new Date(Date.now() - 2 * 86400000).toISOString(),
      });

      // 6. Pre-generate some sample reminders
      await db.reminders.add({
        id: crypto.randomUUID(),
        debtId: d1.id,
        customerId: 'cust-1',
        toneLevel: 'firm',
        scheduledAt: formatOffsetDate(0) + 'T09:00:00.000Z',
        status: 'scheduled',
        channel: 'auto',
        notes: 'Jadwal otomatis H+3 tegas',
        createdAt: new Date().toISOString(),
      });

      await db.reminders.add({
        id: crypto.randomUUID(),
        debtId: d3.id,
        customerId: 'cust-2',
        toneLevel: 'due',
        scheduledAt: formatOffsetDate(0) + 'T09:00:00.000Z',
        status: 'scheduled',
        channel: 'auto',
        notes: 'Jadwal otomatis hari H jatuh tempo',
        createdAt: new Date().toISOString(),
      });

      // 7. Audit log sample
      await db.auditLogs.add({
        id: crypto.randomUUID(),
        action: 'SEED_DATA',
        entity: 'System',
        entityId: storeId,
        oldValue: '',
        newValue: '8 customers seeded',
        reason: 'Inisialisasi data contoh warung',
        actor: 'Sistem Demo',
        at: new Date().toISOString(),
      });
    }
  );
}
