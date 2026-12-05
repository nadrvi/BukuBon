import React, { useState, useEffect } from 'react';
import { Customer, DebtEntry, Reminder, Store } from '../../data/models';
import { reminderRepository } from '../../data/repositories/reminderRepository';
import { customerRepository } from '../../data/repositories/customerRepository';
import { debtRepository } from '../../data/repositories/debtRepository';
import { Header } from '../components/Header';
import { formatRupiah } from '../../features/logic/moneyFormatter';
import { formatIndonesianDate } from '../../features/logic/debtStatus';
import {
  renderReminderMessage,
  validateReminderEligibility,
  REMINDER_START_HOUR,
  REMINDER_END_HOUR,
} from '../../features/logic/reminderScheduler';
import { defaultWhatsAppAdapter, buildWhatsAppChatUrl } from '../../features/adapters/whatsappAdapter';
import {
  Bell,
  Play,
  Send,
  CheckCircle2,
  AlertCircle,
  Clock,
  XCircle,
  Phone,
  RefreshCw,
  ExternalLink,
  MessageSquare,
} from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';

interface RemindersScreenProps {
  store: Store;
  customers: Customer[];
  allDebts: DebtEntry[];
  onShowSnackbar: (msg: string, type?: 'success' | 'error') => void;
}

export const RemindersScreen: React.FC<RemindersScreenProps> = ({
  store,
  customers,
  allDebts,
  onShowSnackbar,
}) => {
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSimulating, setIsSimulating] = useState(false);
  const [selectedTab, setSelectedTab] = useState<'pending' | 'sent' | 'templates'>('pending');

  const loadReminders = async () => {
    try {
      const list = await reminderRepository.getAllReminders();
      setReminders(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReminders();
  }, []);

  const scheduledReminders = reminders.filter(r => r.status === 'scheduled');
  const sentReminders = reminders.filter(r => r.status === 'sent');

  // Run automated reminder check & simulation
  const handleRunSimulation = async () => {
    setIsSimulating(true);
    let sentCount = 0;
    let skippedCount = 0;

    const currentHour = new Date().getHours();

    for (const rem of scheduledReminders) {
      const customer = customers.find(c => c.id === rem.customerId);
      const debt = allDebts.find(d => d.id === rem.debtId);

      if (!customer || !debt) continue;

      // Count sent today for this customer
      const todayDate = new Date().toISOString().split('T')[0];
      const sentTodayCount = reminders.filter(
        r =>
          r.customerId === customer.id &&
          r.status === 'sent' &&
          r.sentAt?.startsWith(todayDate)
      ).length;

      // Total sent for this debt
      const totalSentForDebt = reminders.filter(
        r => r.debtId === debt.id && r.status === 'sent'
      ).length;

      const eligibility = validateReminderEligibility({
        customerConsent: customer.consent,
        customerOptOut: customer.optOut,
        debtRemaining: debt.remaining,
        sentCountForDebt: totalSentForDebt,
        sentTodayCountForCustomer: sentTodayCount,
        currentHour,
        isManualOverride: true, // Simulation forces execution
      });

      if (eligibility.eligible && customer.whatsapp) {
        const portalLink = `${window.location.origin}/#/p/${customer.portalToken}`;
        const message = renderReminderMessage(rem.toneLevel, {
          customerName: customer.name,
          shopName: store.name,
          amount: debt.remaining,
          portalLink,
        });

        // Send via WhatsApp Adapter
        const result = await defaultWhatsAppAdapter.sendTemplateMessage(customer.whatsapp, message);
        if (result.success) {
          await reminderRepository.updateReminderStatus(
            rem.id,
            'sent',
            `Terkirim via WhatsApp Mock Adapter (${result.messageId})`
          );
          sentCount++;
        }
      } else {
        // Cancel or skip
        if (debt.remaining === 0) {
          await reminderRepository.updateReminderStatus(rem.id, 'cancelled', 'Utang sudah lunas');
        } else if (customer.optOut) {
          await reminderRepository.updateReminderStatus(rem.id, 'cancelled', 'Pelanggan telah opt-out');
        }
        skippedCount++;
      }
    }

    await loadReminders();
    setIsSimulating(false);
    onShowSnackbar(
      `Pengecekan selesai: ${sentCount} pengingat terkirim, ${skippedCount} dilewati/dibatalkan.`
    );
  };

  // Manual Trigger via WhatsApp
  const handleManualSendNow = async (rem: Reminder) => {
    const customer = customers.find(c => c.id === rem.customerId);
    const debt = allDebts.find(d => d.id === rem.debtId);
    if (!customer || !debt || !customer.whatsapp) {
      onShowSnackbar('Nomor WhatsApp pelanggan tidak valid', 'error');
      return;
    }

    const portalLink = `${window.location.origin}/#/p/${customer.portalToken}`;
    const message = renderReminderMessage(rem.toneLevel, {
      customerName: customer.name,
      shopName: store.name,
      amount: debt.remaining,
      portalLink,
    });

    const url = buildWhatsAppChatUrl(customer.whatsapp, message);
    window.open(url, '_blank');

    await reminderRepository.updateReminderStatus(
      rem.id,
      'sent',
      'Dikirim manual oleh pemilik lewat WhatsApp'
    );
    await loadReminders();
    onShowSnackbar('Pengingat ditandai telah terkirim');
  };

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-md sm:max-w-3xl lg:max-w-6xl mx-auto w-full pb-mobile-nav lg:pb-16 animate-fade-in">
      {/* Header Info Banner */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 leading-tight">
                Pengingat Tagihan WhatsApp
              </h2>
            </div>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={loadReminders}
            aria-label="Muat ulang pengingat"
            className="text-slate-400 hover:text-slate-600"
          >
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>

        {/* Run Simulator Button */}
        <Button
          type="button"
          size="default"
          onClick={handleRunSimulation}
          disabled={isSimulating || scheduledReminders.length === 0}
          className="h-11 w-full rounded-xl px-4 text-xs font-bold text-white shadow-xs transition-all hover:bg-emerald-700 active:scale-98"
        >
          {isSimulating ? (
            <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
          ) : (
            <Play className="w-4 h-4 fill-white" />
          )}
          <span>
            {isSimulating
              ? 'Memproses Pengiriman Pengingat...'
              : `Jalankan Pengiriman Pengingat (${scheduledReminders.length} Antrean)`}
          </span>
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200">
        <Button
          type="button"
          variant={selectedTab === 'pending' ? 'default' : 'ghost'}
          size="default"
          onClick={() => setSelectedTab('pending')}
          aria-pressed={selectedTab === 'pending'}
          className={`h-11 flex-1 rounded-none border-b-2 text-center text-xs font-bold transition-colors ${
            selectedTab === 'pending'
              ? 'border-emerald-600 text-emerald-800'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Antrean ({scheduledReminders.length})
        </Button>
        <Button
          type="button"
          variant={selectedTab === 'sent' ? 'default' : 'ghost'}
          size="default"
          onClick={() => setSelectedTab('sent')}
          aria-pressed={selectedTab === 'sent'}
          className={`h-11 flex-1 rounded-none border-b-2 text-center text-xs font-bold transition-colors ${
            selectedTab === 'sent'
              ? 'border-emerald-600 text-emerald-800'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Riwayat Terkirim ({sentReminders.length})
        </Button>
        <Button
          type="button"
          variant={selectedTab === 'templates' ? 'default' : 'ghost'}
          size="default"
          onClick={() => setSelectedTab('templates')}
          aria-pressed={selectedTab === 'templates'}
          className={`h-11 flex-1 rounded-none border-b-2 text-center text-xs font-bold transition-colors ${
            selectedTab === 'templates'
              ? 'border-emerald-600 text-emerald-800'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Template Pesan
        </Button>
      </div>

      {/* Tab: Antrean Terjadwal */}
      {selectedTab === 'pending' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {scheduledReminders.length === 0 ? (
            <div className="col-span-full text-center py-12 bg-white rounded-2xl border border-slate-200 p-6 space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
              <p className="text-sm font-bold text-slate-700">Tidak ada antrean pengingat</p>
              <p className="text-xs text-slate-400">
                Pengingat akan dijadwalkan otomatis saat mencatat kasbon baru untuk pelanggan yang memiliki nomor WhatsApp.
              </p>
            </div>
          ) : (
            scheduledReminders.map(rem => {
              const customer = customers.find(c => c.id === rem.customerId);
              const debt = allDebts.find(d => d.id === rem.debtId);

              return (
                <div
                  key={rem.id}
                  className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-slate-900 text-sm">
                          {customer?.name || 'Pelanggan'}
                        </h4>
                        <Badge variant="outline" className="h-auto rounded-full border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                          {rem.toneLevel === 'friendly'
                            ? 'Ramah (H-1)'
                            : rem.toneLevel === 'due'
                            ? 'Hari H (Tempo)'
                            : 'Tegas (H+3)'}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {customer?.whatsapp || 'Tanpa no WA'} • Sisa: {debt ? formatRupiah(debt.remaining) : '-'}
                      </p>
                    </div>

                    <div className="text-right">
                      <span className="text-[11px] text-slate-400 font-medium">
                        Jadwal: {formatIndonesianDate(rem.scheduledAt.split('T')[0])}
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-[11px] text-slate-500 italic">
                      {rem.notes || 'Dijadwalkan otomatis'}
                    </span>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleManualSendNow(rem)}
                      className="h-9 rounded-lg border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-emerald-800 transition-all hover:bg-emerald-100 active:scale-95"
                    >
                      <Send className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Kirim Sekarang</span>
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Tab: Riwayat Terkirim */}
      {selectedTab === 'sent' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {sentReminders.length === 0 ? (
            <div className="col-span-full text-center py-12 bg-white rounded-2xl border border-slate-200 p-6 space-y-2">
              <Clock className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm font-bold text-slate-700">Belum ada riwayat pengingat terkirim</p>
              <p className="text-xs text-slate-400">
                Gunakan tombol "Jalankan Pengiriman" di atas atau tombol "Tagih WA" dari halaman pelanggan.
              </p>
            </div>
          ) : (
            sentReminders.map(rem => {
              const customer = customers.find(c => c.id === rem.customerId);
              return (
                <div
                  key={rem.id}
                  className="bg-white rounded-xl p-3.5 border border-slate-200 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-sm">
                      {customer?.name || 'Pelanggan'}
                    </span>
                    <Badge variant="outline" className="h-auto rounded-full border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                      <CheckCircle2 className="w-3 h-3" /> Terkirim
                    </Badge>
                  </div>

                  <div className="flex items-center justify-between text-slate-500 text-[11px]">
                    <span>Kanal: {rem.channel === 'auto' ? 'Otomatis' : 'Manual (Owner)'}</span>
                    <span>Waktu: {rem.sentAt ? new Date(rem.sentAt).toLocaleString('id-ID') : '-'}</span>
                  </div>

                  {rem.notes && (
                    <p className="text-[11px] text-slate-600 bg-slate-50 p-2 rounded-lg border border-slate-100">
                      {rem.notes}
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Tab: Template Pesan */}
      {selectedTab === 'templates' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800">
              1. Bukti Catatan Kasbon (Konfirmasi)
            </h4>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 font-sans text-xs text-slate-800 whitespace-pre-line leading-relaxed">
              {renderReminderMessage('confirmation', {
                customerName: 'Budi',
                shopName: store.name,
                amount: 35000,
                portalLink: 'https://bukubon.app/p/contoh-token',
              })}
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800">
              2. Pengingat Ramah (H-1 Jatuh Tempo)
            </h4>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 font-sans text-xs text-slate-800 whitespace-pre-line leading-relaxed">
              {renderReminderMessage('friendly', {
                customerName: 'Budi',
                shopName: store.name,
                amount: 35000,
                portalLink: 'https://bukubon.app/p/contoh-token',
              })}
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-amber-800">
              3. Hari Jatuh Tempo (Hari H)
            </h4>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 font-sans text-xs text-slate-800 whitespace-pre-line leading-relaxed">
              {renderReminderMessage('due', {
                customerName: 'Budi',
                shopName: store.name,
                amount: 35000,
                portalLink: 'https://bukubon.app/p/contoh-token',
              })}
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-slate-200 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-red-800">
              4. Pengingat Tegas (H+3 Telat)
            </h4>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 font-sans text-xs text-slate-800 whitespace-pre-line leading-relaxed">
              {renderReminderMessage('firm', {
                customerName: 'Budi',
                shopName: store.name,
                amount: 35000,
                portalLink: 'https://bukubon.app/p/contoh-token',
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
