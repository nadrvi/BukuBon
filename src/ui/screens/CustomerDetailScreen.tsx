import React, { useState, useEffect } from 'react';
import { Customer, DebtEntry, Payment, Store, ReminderTone } from '../../data/models';
import { debtRepository } from '../../data/repositories/debtRepository';
import { paymentRepository } from '../../data/repositories/paymentRepository';
import { reminderRepository } from '../../data/repositories/reminderRepository';
import { customerRepository } from '../../data/repositories/customerRepository';
import { Header } from '../components/Header';
import { StatusBadge } from '../components/StatusBadge';
import { ConfirmModal } from '../components/ConfirmModal';
import { formatRupiah } from '../../features/logic/moneyFormatter';
import { calculateBalanceFromRemaining } from '../../features/logic/balanceCalculator';
import { getCustomerOverallStatus, getDebtStatus, formatIndonesianDate } from '../../features/logic/debtStatus';
import { buildWhatsAppChatUrl } from '../../features/adapters/whatsappAdapter';
import { renderReminderMessage } from '../../features/logic/reminderScheduler';
import {
  Phone,
  Plus,
  CreditCard,
  Send,
  Share2,
  RefreshCw,
  ExternalLink,
  Edit2,
  Calendar,
  AlertCircle,
  Clock,
  RotateCcw,
  CheckCircle2,
  XCircle,
  FileText,
} from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Card } from '../../components/ui/card';

interface CustomerDetailScreenProps {
  customerId: string;
  store: Store;
  onBack: () => void;
  onEditCustomer: (customer: Customer) => void;
  onRecordDebt: (customer: Customer) => void;
  onRecordPayment: (customer: Customer) => void;
  onOpenPortal: (token: string) => void;
  onShowSnackbar: (msg: string, type?: 'success' | 'error') => void;
}

export const CustomerDetailScreen: React.FC<CustomerDetailScreenProps> = ({
  customerId,
  store,
  onBack,
  onEditCustomer,
  onRecordDebt,
  onRecordPayment,
  onOpenPortal,
  onShowSnackbar,
}) => {
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [debts, setDebts] = useState<DebtEntry[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [activeTab, setActiveTab] = useState<'all' | 'debts' | 'payments'>('all');
  const [loading, setLoading] = useState(true);

  // Void modal state
  const [voidModalState, setVoidModalState] = useState<{
    isOpen: boolean;
    type: 'debt' | 'payment';
    id: string;
    description: string;
  }>({
    isOpen: false,
    type: 'debt',
    id: '',
    description: '',
  });

  // Photo viewer modal
  const [viewingPhoto, setViewingPhoto] = useState<string | null>(null);

  // Manual WhatsApp Tagih modal state
  const [tagihModalStage, setTagihModalStage] = useState<
    'preview' | 'confirm_sent' | null
  >(null);
  const [pendingTagihData, setPendingTagihData] = useState<{
    oldestDebtId: string;
    tone: ReminderTone;
    message: string;
  } | null>(null);

  const loadData = async () => {
    try {
      const c = await customerRepository.getCustomerById(customerId);
      if (!c) {
        onBack();
        return;
      }
      setCustomer(c);

      const d = await debtRepository.getDebtsByCustomer(customerId, true);
      const p = await paymentRepository.getPaymentsByCustomer(customerId, true);
      setDebts(d);
      setPayments(p);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [customerId]);

  if (loading || !customer) {
    return (
      <div className="min-h-full bg-slate-50 flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full" />
      </div>
    );
  }

  const activeDebts = debts.filter(d => !d.voided);
  const activePayments = payments.filter(p => !p.voided);
  const currentBalance = calculateBalanceFromRemaining(activeDebts);
  const overallStatus = getCustomerOverallStatus(debts);
  const effectiveLimit = customer.creditLimit || store.defaultCreditLimit;

  // Prepare the reminder before opening WhatsApp so the user can review it.
  const handleTagih = () => {
    if (!customer.whatsapp) {
      onShowSnackbar('Pelanggan ini belum memiliki nomor WhatsApp', 'error');
      return;
    }
    if (customer.optOut) {
      onShowSnackbar('Pelanggan ini telah meminta berhenti menerima pengingat', 'error');
      return;
    }

    const portalLink = `${window.location.origin}/#/p/${customer.portalToken}`;
    let tone: ReminderTone = 'friendly';
    if (overallStatus === 'telat') tone = 'firm';
    else if (overallStatus === 'jatuh_tempo') tone = 'due';

    const message = renderReminderMessage(tone, {
      customerName: customer.name,
      shopName: store.name,
      amount: currentBalance,
      portalLink,
    });

    const oldestDebt = activeDebts.find(d => d.remaining > 0);
    if (!oldestDebt) {
      onShowSnackbar('Tidak ada utang aktif untuk ditagih', 'error');
      return;
    }

    setPendingTagihData({ oldestDebtId: oldestDebt.id, tone, message });
    setTagihModalStage('preview');
  };

  const handleOpenTagihWhatsApp = () => {
    if (!pendingTagihData || !customer.whatsapp) {
      onShowSnackbar('Data tagihan tidak tersedia. Silakan coba lagi.', 'error');
      setTagihModalStage(null);
      setPendingTagihData(null);
      return;
    }

    const url = buildWhatsAppChatUrl(customer.whatsapp, pendingTagihData.message);
    if (!window.open(url, '_blank')) {
      onShowSnackbar('WhatsApp tidak dapat dibuka. Periksa izin pop-up browser.', 'error');
      return;
    }

    setTagihModalStage('confirm_sent');
  };

  const handleConfirmTagihSent = async () => {
    if (pendingTagihData && customer) {
      try {
        await reminderRepository.logManualReminder(
          pendingTagihData.oldestDebtId,
          customer.id,
          pendingTagihData.tone,
          `Tagih manual dikirim ke ${customer.whatsapp}`
        );
        setTagihModalStage(null);
        setPendingTagihData(null);
        onShowSnackbar('Riwayat penagihan berhasil dicatat!');
      } catch (err: unknown) {
        onShowSnackbar(
          err instanceof Error ? err.message : 'Gagal mencatat riwayat penagihan',
          'error'
        );
      }
    }
  };

  // Regenerate public portal token
  const handleRegenerateToken = async () => {
    const newToken = await customerRepository.regeneratePortalToken(customer.id);
    setCustomer(prev => (prev ? { ...prev, portalToken: newToken } : null));
    onShowSnackbar('Link portal pelanggan berhasil diperbarui!');
  };

  // Copy portal link
  const handleCopyPortalLink = () => {
    const url = `${window.location.origin}/#/p/${customer.portalToken}`;
    navigator.clipboard.writeText(url);
    onShowSnackbar('Link pelanggan disalin ke papan klip!');
  };

  // Confirm void
  const handleConfirmVoid = async (reason?: string) => {
    try {
      if (voidModalState.type === 'debt') {
        await debtRepository.voidDebt(voidModalState.id, reason || 'Dibatalkan oleh pemilik', 'Pemilik Warung');
        onShowSnackbar('Catatan utang berhasil dibatalkan dan saldo disesuaikan');
      } else {
        await paymentRepository.voidPayment(voidModalState.id, reason || 'Dibatalkan oleh pemilik', 'Pemilik Warung');
        onShowSnackbar('Catatan pembayaran berhasil dibatalkan dan saldo disesuaikan');
      }
      setVoidModalState(prev => ({ ...prev, isOpen: false }));
      await loadData();
    } catch (err: unknown) {
      onShowSnackbar(err instanceof Error ? err.message : 'Gagal membatalkan transaksi', 'error');
    }
  };

  return (
    <div className="min-h-full bg-slate-50 flex flex-col pb-20">
      <Header
        title={customer.name}
        subtitle={customer.whatsapp || 'Tanpa WhatsApp'}
        showBack
        showConnectionStatus={false}
        onBack={onBack}
        rightAction={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => onEditCustomer(customer)}
            aria-label="Edit Pelanggan"
            className="rounded-full text-slate-600 hover:text-emerald-700 hover:bg-slate-100"
          >
            <Edit2 className="w-5 h-5" />
          </Button>
        }
      />

      <div className="p-4 md:p-6 space-y-4 max-w-md sm:max-w-3xl lg:max-w-5xl mx-auto w-full animate-fade-in">
        {/* Balance Card */}
        <Card className="space-y-3 border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Utang Kasbon
            </span>
            <StatusBadge status={overallStatus} />
          </div>

          <div className="text-3xl font-extrabold text-slate-900 tracking-tight">
            {formatRupiah(currentBalance)}
          </div>

          {/* Credit Limit Indicator */}
          {effectiveLimit && effectiveLimit > 0 && (
            <div className="pt-2 border-t border-slate-100 space-y-1.5">
              <div className="flex justify-between text-xs text-slate-600">
                <span>Batas Kasbon: {formatRupiah(effectiveLimit)}</span>
                <span className={currentBalance > effectiveLimit ? 'text-red-600 font-bold' : 'text-slate-500'}>
                  {Math.round((currentBalance / effectiveLimit) * 100)}%
                </span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    currentBalance > effectiveLimit
                      ? 'bg-red-500'
                      : currentBalance / effectiveLimit > 0.8
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.min(100, (currentBalance / effectiveLimit) * 100)}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              type="button"
              size="sm"
              onClick={() => onRecordDebt(customer)}
              className="h-9 gap-1.5 rounded-lg px-2.5 text-[11px] font-semibold text-white shadow-xs transition-all hover:bg-emerald-700 active:scale-95"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Utang</span>
            </Button>

            <Button
              type="button"
              size="sm"
              onClick={() => onRecordPayment(customer)}
              disabled={currentBalance <= 0}
              className="h-9 gap-1.5 rounded-lg bg-teal-600 px-2.5 text-[11px] font-semibold text-white shadow-xs transition-all hover:bg-teal-700 active:scale-95 disabled:opacity-40"
            >
              <CreditCard className="h-3.5 w-3.5" />
              <span>Bayar</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleTagih}
              disabled={currentBalance <= 0 || !customer.whatsapp || customer.optOut}
              className="h-9 gap-1.5 rounded-lg border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-semibold text-emerald-800 shadow-xs transition-all hover:bg-emerald-100 active:scale-95 disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5 text-emerald-600" />
              <span>Tagih WA</span>
            </Button>
          </div>

          {customer.notes && (
            <p className="text-xs text-slate-500 italic bg-slate-50 p-2.5 rounded-xl border border-slate-100">
              "{customer.notes}"
            </p>
          )}
        </Card>

        {/* Portal Link Box */}
        <div className="bg-slate-100/80 p-3.5 rounded-2xl border border-slate-200/80 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <Share2 className="w-4 h-4 text-emerald-600" />
              <span>Link Portal Pelanggan (Tanpa Login)</span>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={handleRegenerateToken}
              title="Perbarui link jika ingin mencabut link lama"
              aria-label="Perbarui link portal"
              className="text-slate-400 hover:text-slate-600"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <Input
              type="text"
              readOnly
              value={`${window.location.origin}/#/p/${customer.portalToken}`}
              className="h-10 min-w-0 flex-1 truncate rounded-lg bg-white px-2.5 py-1.5 font-mono text-xs text-slate-600"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopyPortalLink}
              className="h-10 shrink-0 rounded-lg bg-white px-2.5 text-xs font-bold text-slate-700"
            >
              Salin
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => onOpenPortal(customer.portalToken)}
              title="Buka portal pelanggan"
              aria-label="Buka portal pelanggan"
              className="h-10 w-10 shrink-0 rounded-lg border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
            >
              <ExternalLink className="w-4 h-4" />
            </Button>
          </div>
          <p className="text-[11px] text-slate-500">
            Pelanggan dapat melihat rincian belanja, nota, dan menekan konfirmasi langsung dari WhatsApp.
          </p>
        </div>

        {/* Transaction History Tabs */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h3 className="text-sm font-bold text-slate-800">Riwayat Transaksi</h3>
            <div className="flex gap-1">
              {(['all', 'debts', 'payments'] as const).map(tab => (
                <Button
                  key={tab}
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setActiveTab(tab)}
                  aria-pressed={activeTab === tab}
                  className={`h-9 rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                    activeTab === tab
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tab === 'all' ? 'Semua' : tab === 'debts' ? 'Utang' : 'Bayar'}
                </Button>
              ))}
            </div>
          </div>

          {/* Transaction List */}
          <div className="space-y-2.5">
            {debts.length === 0 && payments.length === 0 ? (
              <div className="text-center py-10 bg-white rounded-2xl border border-slate-200 text-slate-400 text-sm">
                Belum ada transaksi untuk pelanggan ini
              </div>
            ) : null}

            {/* Render Debts */}
            {(activeTab === 'all' || activeTab === 'debts') &&
              debts.map(debt => {
                const debtStatus = getDebtStatus(debt);
                return (
                  <div
                    key={debt.id}
                    className={`bg-white rounded-xl p-3.5 border transition-all ${
                      debt.voided
                        ? 'border-slate-200 opacity-60 bg-slate-50'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className={`text-sm font-bold ${debt.voided ? 'line-through text-slate-400' : 'text-slate-900'}`}>
                            {formatRupiah(debt.amount)}
                          </span>
                          {debt.voided ? (
                            <span className="text-[10px] font-bold text-red-600 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded-sm">
                              DIBATALKAN
                            </span>
                          ) : (
                            <StatusBadge status={debtStatus} size="sm" />
                          )}
                        </div>

                        {!debt.voided && debt.remaining < debt.amount && debt.remaining > 0 && (
                          <p className="text-xs text-amber-700 font-medium mt-0.5">
                            Sisa utang: {formatRupiah(debt.remaining)}
                          </p>
                        )}
                        {!debt.voided && debt.remaining === 0 && (
                          <p className="text-xs text-emerald-600 font-semibold mt-0.5 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Lunas terbayar
                          </p>
                        )}

                        {debt.note && (
                          <p className="text-xs text-slate-600 mt-1 flex items-center gap-1">
                            <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>{debt.note}</span>
                          </p>
                        )}

                        <div className="flex items-center gap-3 text-[11px] text-slate-400 mt-2">
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            Catat: {formatIndonesianDate(debt.debtDate)}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            Tempo: {formatIndonesianDate(debt.dueDate)}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-2 shrink-0">
                        {/* Confirmation Status */}
                        {debt.confirmationStatus === 'confirmed' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                            <CheckCircle2 className="w-3 h-3" /> Dikonfirmasi
                          </span>
                        )}
                        {debt.confirmationStatus === 'disputed' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full">
                            <XCircle className="w-3 h-3" /> Disanggah
                          </span>
                        )}
                        {debt.confirmationStatus === 'unconfirmed' && (
                          <span className="text-[11px] font-medium text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                            Belum dikonfirmasi
                          </span>
                        )}

                        {/* Photo Thumbnail */}
                        {debt.receiptPhoto && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setViewingPhoto(debt.receiptPhoto || null)}
                            className="h-8 text-xs font-semibold text-emerald-600 hover:underline"
                          >
                            Lihat Nota
                          </Button>
                        )}

                        {/* Void button */}
                        {!debt.voided && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setVoidModalState({
                                isOpen: true,
                                type: 'debt',
                                id: debt.id,
                                description: `Batalkan catatan utang sebesar ${formatRupiah(debt.amount)} (${formatIndonesianDate(debt.debtDate)})? Tindakan ini akan membuat transaksi pembalik dan tercatat di audit log.`,
                              })
                            }
                            className="h-8 mt-1 rounded-md px-2 text-[11px] font-medium text-red-600 transition-colors hover:bg-red-50 hover:text-red-700"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Koreksi</span>
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

            {/* Render Payments */}
            {(activeTab === 'all' || activeTab === 'payments') &&
              payments.map(payment => (
                <div
                  key={payment.id}
                  className={`bg-white rounded-xl p-3.5 border transition-all ${
                    payment.voided
                      ? 'border-slate-200 opacity-60 bg-slate-50'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`text-sm font-bold ${payment.voided ? 'line-through text-slate-400' : 'text-emerald-700'}`}>
                          +{formatRupiah(payment.amount)} (Bayar)
                        </span>
                        {payment.voided && (
                          <span className="text-[10px] font-bold text-red-600 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded-sm">
                            DIBATALKAN
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-xs text-slate-500 mt-1">
                        <span className="capitalize font-medium">Metode: {payment.method}</span>
                        <span>•</span>
                        <span>{formatIndonesianDate(payment.date)}</span>
                      </div>

                      {payment.note && (
                        <p className="text-xs text-slate-600 mt-1 italic">"{payment.note}"</p>
                      )}
                    </div>

                    {!payment.voided && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setVoidModalState({
                            isOpen: true,
                            type: 'payment',
                            id: payment.id,
                            description: `Batalkan pembayaran sebesar ${formatRupiah(payment.amount)} (${formatIndonesianDate(payment.date)})? Utang pelanggan akan otomatis dipulihkan sesuai FIFO.`,
                          })
                        }
                        className="h-8 rounded-md px-2 text-[11px] font-medium text-red-600 transition-colors hover:bg-red-50 hover:text-red-700"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Koreksi</span>
                      </Button>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </div>
      </div>

      {/* Void Modal */}
      <ConfirmModal
        isOpen={voidModalState.isOpen}
        title={`Koreksi / Batalkan ${voidModalState.type === 'debt' ? 'Utang' : 'Pembayaran'}`}
        description={voidModalState.description}
        confirmLabel="Ya, Batalkan"
        cancelLabel="Kembali"
        isDangerous
        requiresReason
        reasonPlaceholder="Alasan pembatalan (wajib, misal: salah input nominal)"
        onConfirm={handleConfirmVoid}
        onCancel={() => setVoidModalState(prev => ({ ...prev, isOpen: false }))}
      />

      {/* Manual Tagih WA Modal */}
      <ConfirmModal
        isOpen={tagihModalStage !== null}
        title={
          tagihModalStage === 'confirm_sent'
            ? 'Catat Riwayat Tagihan?'
            : 'Kirim Tagihan via WhatsApp'
        }
        description={
          tagihModalStage === 'confirm_sent'
            ? `WhatsApp telah dibuka untuk menagih ${customer.name}.\n\nApakah pesan tagihan sudah Anda kirimkan ke pelanggan?`
            : `Periksa pesan tagihan untuk ${customer.name} sebelum dikirim:\n\n${pendingTagihData?.message || ''}`
        }
        confirmLabel={
          tagihModalStage === 'confirm_sent' ? 'Ya, Sudah Terkirim' : 'Buka WhatsApp'
        }
        cancelLabel={tagihModalStage === 'confirm_sent' ? 'Belum Terkirim' : 'Batal'}
        isDangerous={false}
        onConfirm={
          tagihModalStage === 'confirm_sent'
            ? handleConfirmTagihSent
            : handleOpenTagihWhatsApp
        }
        onCancel={() => {
          setTagihModalStage(null);
          setPendingTagihData(null);
        }}
      />

      {/* Photo Preview Modal */}
      {viewingPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 backdrop-blur-xs"
          onClick={() => setViewingPhoto(null)}
        >
          <div className="max-w-md w-full bg-white rounded-2xl overflow-hidden shadow-2xl">
            <div className="p-3 bg-slate-900 text-white flex justify-between items-center text-sm font-semibold">
              <span>Foto Nota / Belanja</span>
              <button
                onClick={() => setViewingPhoto(null)}
                className="text-white hover:text-slate-300 font-bold px-2"
              >
                Tutup ✕
              </button>
            </div>
            <div className="p-2 max-h-[75vh] overflow-auto flex items-center justify-center bg-slate-950">
              <img
                src={viewingPhoto}
                alt="Nota Transaksi"
                className="max-w-full max-h-[70vh] object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
