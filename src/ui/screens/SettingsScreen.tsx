import React, { useState, useEffect } from 'react';
import { AuditLog, Store } from '../../data/models';
import { storeRepository } from '../../data/repositories/storeRepository';
import { auditRepository } from '../../data/repositories/auditRepository';
import { seedRealisticData } from '../../data/seedData';
import { db } from '../../data/db';
import { formatRupiah, parseRupiahInput } from '../../features/logic/moneyFormatter';
import { ConfirmModal } from '../components/ConfirmModal';
import {
  Store as StoreIcon,
  Database,
  Trash2,
  RefreshCw,
  Shield,
  Clock,
  Sparkles,
  CheckCircle2,
  Sliders,
  Send,
} from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Card } from '../../components/ui/card';
import { Badge } from '../../components/ui/badge';

interface SettingsScreenProps {
  store: Store;
  onStoreUpdated: (store: Store) => void;
  onDataReloadNeeded: () => void;
  onShowSnackbar: (msg: string, type?: 'success' | 'error') => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  store,
  onStoreUpdated,
  onDataReloadNeeded,
  onShowSnackbar,
}) => {
  const [shopName, setShopName] = useState(store.name);
  const [defaultDueDays, setDefaultDueDays] = useState(store.defaultDueDays || 7);
  const [defaultCreditLimitInput, setDefaultCreditLimitInput] = useState(
    store.defaultCreditLimit ? store.defaultCreditLimit.toString() : ''
  );
  const [enableConfirmation, setEnableConfirmation] = useState(store.enableConfirmation ?? true);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);

  // Reset confirmation modal
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const loadAuditLogs = async () => {
    const logs = await auditRepository.getAuditLogs();
    setAuditLogs(logs.slice(0, 15));
  };

  useEffect(() => {
    loadAuditLogs();
  }, []);

  const handleSaveStoreSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopName.trim()) {
      onShowSnackbar('Nama warung tidak boleh kosong', 'error');
      return;
    }

    setIsSaving(true);
    try {
      const parsedLimit = parseRupiahInput(defaultCreditLimitInput);
      const updatedData: Partial<Store> = {
        name: shopName.trim(),
        defaultDueDays: Number(defaultDueDays) || 7,
        defaultCreditLimit: parsedLimit > 0 ? parsedLimit : null,
        enableConfirmation,
      };

      await storeRepository.updateStore(updatedData);
      const updated = await storeRepository.getStore();
      if (updated) {
        onStoreUpdated(updated);
        onShowSnackbar('Pengaturan warung berhasil disimpan!');
      }
    } finally {
      setIsSaving(false);
    }
  };

  // Seed Data Handler
  const handleSeedData = async () => {
    setIsSeeding(true);
    try {
      await seedRealisticData();
      const updatedStore = await storeRepository.getStore();
      if (updatedStore) {
        onStoreUpdated(updatedStore);
      }
      onDataReloadNeeded();
      await loadAuditLogs();
      onShowSnackbar('8 data pelanggan contoh berhasil dimuat!');
    } catch (err: unknown) {
      onShowSnackbar(err instanceof Error ? err.message : 'Gagal memuat data contoh', 'error');
    } finally {
      setIsSeeding(false);
    }
  };

  // Reset All Data Handler
  const handleResetData = async () => {
    try {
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
          await db.customers.clear();
          await db.debts.clear();
          await db.payments.clear();
          await db.paymentAllocations.clear();
          await db.reminders.clear();
          await db.confirmations.clear();
          await db.auditLogs.clear();
          await db.consentLogs.clear();
        }
      );

      setShowResetConfirm(false);
      onDataReloadNeeded();
      await loadAuditLogs();
      onShowSnackbar('Semua data kasbon telah dibersihkan.');
    } catch (err: unknown) {
      onShowSnackbar('Gagal mereset data', 'error');
    }
  };

  return (
    <div className="p-4 md:p-6 space-y-5 max-w-md sm:max-w-3xl lg:max-w-5xl mx-auto w-full pb-mobile-nav lg:pb-16 animate-fade-in">
      {/* Pengaturan Toko / Warung Form */}
      <form
        onSubmit={handleSaveStoreSettings}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <StoreIcon className="w-5 h-5 text-emerald-600" />
          <h3 className="font-bold text-base text-slate-900">Pengaturan Warung</h3>
        </div>

        {/* Nama Warung */}
        <div className="space-y-1">
          <label htmlFor="settingsShopName" className="block text-xs font-semibold text-slate-700">
            Nama Warung / Toko
          </label>
          <Input
            id="settingsShopName"
            type="text"
            value={shopName}
            onChange={e => setShopName(e.target.value)}
            className="h-10 w-full rounded-xl border-slate-300 px-3 py-2 text-sm font-medium focus-visible:ring-emerald-500"
          />
        </div>

        {/* Jatuh Tempo Bawaan */}
        <div className="space-y-1">
          <label htmlFor="settingsDueDays" className="block text-xs font-semibold text-slate-700">
            Batas Waktu Bayar Standar (Hari)
          </label>
          <div className="flex gap-2">
            {[3, 7, 14, 30].map(d => (
              <Button
                key={d}
                type="button"
                variant={defaultDueDays === d ? 'default' : 'outline'}
                size="sm"
                onClick={() => setDefaultDueDays(d)}
                className={`h-10 flex-1 rounded-lg text-xs font-bold transition-colors ${
                  defaultDueDays === d
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {d} Hari
              </Button>
            ))}
          </div>
        </div>

        {/* Batas Kasbon Standar Warung */}
        <div className="space-y-1">
          <label htmlFor="settingsCreditLimit" className="block text-xs font-semibold text-slate-700">
            Batas Maksimal Kasbon Standar (Rp)
          </label>
          <Input
            id="settingsCreditLimit"
            type="text"
            inputMode="numeric"
            value={defaultCreditLimitInput ? formatRupiah(parseRupiahInput(defaultCreditLimitInput)) : ''}
            onChange={e => {
              const num = parseRupiahInput(e.target.value);
              setDefaultCreditLimitInput(num > 0 ? num.toString() : '');
            }}
            placeholder="Tanpa batas"
            className="h-10 w-full rounded-xl border-slate-300 px-3 py-2 text-sm font-semibold focus-visible:ring-emerald-500"
          />
          <p className="text-[11px] text-slate-400">
            Akan muncul peringatan jika kasbon pelanggan melebihi nominal ini.
          </p>
        </div>

        {/* Konfirmasi Pesan WhatsApp */}
        <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
          <div>
            <h4 className="text-xs font-semibold text-slate-800">Tawarkan Kirim Bukti Kasbon</h4>
            <p className="text-[11px] text-slate-400">Tampilkan pilihan kirim WA setelah catat utang</p>
          </div>
          <input
            type="checkbox"
            checked={enableConfirmation}
            onChange={e => setEnableConfirmation(e.target.checked)}
            className="w-5 h-5 rounded-md text-emerald-600 focus:ring-emerald-500"
          />
        </div>

        <Button
          type="submit"
          disabled={isSaving}
          size="default"
          className="h-11 w-full rounded-xl text-xs font-bold text-white transition-all hover:bg-emerald-700 active:scale-98"
        >
          {isSaving ? 'Menyimpan...' : 'Simpan Pengaturan'}
        </Button>
      </form>

      {/* Demo Seed Data Section */}
      <Card className="space-y-3 border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Sparkles className="w-5 h-5 text-emerald-600" />
          <h3 className="font-bold text-base text-slate-900">Data Contoh (Demo Seed)</h3>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          Muat 8 data pelanggan contoh dengan berbagai status realistis (Telat, Jatuh tempo hari ini, Belum jatuh tempo, Lunas, Disanggah, dan Over limit) untuk mencoba seluruh alur BukuBon.
        </p>

        <Button
          type="button"
          variant="outline"
          size="default"
          onClick={handleSeedData}
          disabled={isSeeding}
          className="h-11 w-full rounded-xl border-emerald-200 bg-emerald-50 py-3 text-xs font-bold text-emerald-800 transition-all hover:bg-emerald-100 active:scale-98"
        >
          {isSeeding ? (
            <div className="animate-spin w-4 h-4 border-2 border-emerald-600 border-t-transparent rounded-full" />
          ) : (
            <RefreshCw className="w-4 h-4 text-emerald-600" />
          )}
          <span>Muat Data Contoh (8 Pelanggan)</span>
        </Button>
      </Card>

      {/* WhatsApp Adapter Info */}
      <Card className="space-y-2.5 border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Send className="w-5 h-5 text-emerald-600" />
          <h3 className="font-bold text-base text-slate-900">Pengiriman WhatsApp</h3>
        </div>

        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-600 font-medium">Status Fitur:</span>
          <Badge variant="outline" className="h-auto rounded-full border-emerald-200 bg-emerald-50 px-2 py-0.5 font-bold text-emerald-700">
            Siap Digunakan
          </Badge>
        </div>

        <p className="text-[11px] text-slate-500 leading-relaxed">
          Tombol "Tagih WA" langsung membuka aplikasi WhatsApp resmi pemilik warung dengan pesan sopan otomatis. Pengingat terjadwal disimulasikan secara lokal dan siap disambungkan ke WhatsApp Business resmi.
        </p>
      </Card>

      {/* Audit Log Viewer */}
      <Card className="space-y-3 border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-slate-700" />
            <h3 className="font-bold text-base text-slate-900">Riwayat Koreksi & Pembatalan</h3>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={loadAuditLogs}
            aria-label="Muat ulang riwayat"
            className="text-slate-400 hover:text-slate-600"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </Button>
        </div>

        <div className="space-y-2 max-h-56 overflow-y-auto">
          {auditLogs.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-4">
              Belum ada riwayat pembatalan transaksi
            </p>
          ) : (
            auditLogs.map(log => (
              <div
                key={log.id}
                className="bg-slate-50 p-2.5 rounded-xl border border-slate-100 text-[11px] space-y-1"
              >
                <div className="flex items-center justify-between font-bold text-slate-800">
                  <span>{log.action}</span>
                  <span className="text-slate-400 font-normal">
                    {new Date(log.at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <p className="text-slate-600">Alasan: {log.reason}</p>
                <p className="text-slate-400 text-[10px]">Oleh: {log.actor}</p>
              </div>
            ))
          )}
        </div>
      </Card>

      {/* Reset Data Button */}
      <div className="pt-2">
        <Button
          type="button"
          variant="destructive"
          size="default"
          onClick={() => setShowResetConfirm(true)}
          className="h-11 w-full rounded-xl border-red-200 bg-red-50 py-3 text-xs font-bold text-red-700 shadow-none transition-all hover:bg-red-100 active:scale-98"
        >
          <Trash2 className="w-4 h-4" />
          <span>Hapus Seluruh Data Kasbon</span>
        </Button>
      </div>

      {/* Reset Confirmation Modal */}
      <ConfirmModal
        isOpen={showResetConfirm}
        title="Bersihkan Seluruh Data Kasbon?"
        description="Peringatan: Seluruh data pelanggan, utang, dan pembayaran lokal di HP ini akan dihapus permanen. Tindakan ini tidak dapat dibatalkan."
        confirmLabel="Ya, Bersihkan"
        cancelLabel="Batal"
        isDangerous
        onConfirm={handleResetData}
        onCancel={() => setShowResetConfirm(false)}
      />
    </div>
  );
};
