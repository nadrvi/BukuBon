import React, { useState, useEffect } from 'react';
import { Customer, DebtEntry, Payment, Store } from '../../data/models';
import { customerRepository } from '../../data/repositories/customerRepository';
import { debtRepository } from '../../data/repositories/debtRepository';
import { paymentRepository } from '../../data/repositories/paymentRepository';
import { storeRepository } from '../../data/repositories/storeRepository';
import { formatRupiah } from '../../features/logic/moneyFormatter';
import { calculateBalanceFromRemaining } from '../../features/logic/balanceCalculator';
import { StatusBadge } from '../components/StatusBadge';
import { getDebtStatus, getCustomerOverallStatus, formatIndonesianDate } from '../../features/logic/debtStatus';
import {
  Check,
  X,
  Store as StoreIcon,
  CheckCircle2,
  AlertCircle,
  FileText,
  Calendar,
  Clock,
  ExternalLink,
  ShieldCheck,
  ArrowLeft,
} from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Textarea } from '../../components/ui/textarea';

interface CustomerPortalScreenProps {
  token: string;
  onExitPortal?: () => void;
}

export const CustomerPortalScreen: React.FC<CustomerPortalScreenProps> = ({
  token,
  onExitPortal,
}) => {
  const [store, setStore] = useState<Store | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [debts, setDebts] = useState<DebtEntry[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionSuccessMessage, setActionSuccessMessage] = useState('');

  // Dispute modal state
  const [disputingDebtId, setDisputingDebtId] = useState<string | null>(null);
  const [disputeReason, setDisputeReason] = useState('');
  const [disputeError, setDisputeError] = useState('');

  // Photo viewer
  const [viewingPhoto, setViewingPhoto] = useState<string | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const s = await storeRepository.getStore();
      setStore(s);

      // Query customer by portalToken
      const c = await customerRepository.getCustomerByToken(token);
      if (!c) {
        setError('Link portal tidak valid atau telah diperbarui oleh pemilik warung.');
        return;
      }
      setCustomer(c);

      const d = await debtRepository.getDebtsByCustomer(c.id, false);
      const p = await paymentRepository.getPaymentsByCustomer(c.id, false);
      setDebts(d);
      setPayments(p);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal memuat portal pelanggan');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [token]);

  // Handle Confirm "Benar"
  const handleConfirm = async (debtId: string) => {
    try {
      await debtRepository.updateConfirmationStatus(debtId, 'confirmed');
      setActionSuccessMessage('Terima kasih! Catatan belanja telah Anda konfirmasi Benar.');
      await loadData();
      setTimeout(() => setActionSuccessMessage(''), 4000);
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Gagal mengonfirmasi');
    }
  };

  // Handle Dispute "Tidak Sesuai"
  const handleDisputeSubmit = async () => {
    if (!disputingDebtId) return;
    if (!disputeReason.trim()) {
      setDisputeError('Alasan sanggahan wajib diisi');
      return;
    }

    try {
      await debtRepository.updateConfirmationStatus(disputingDebtId, 'disputed', disputeReason.trim());
      setActionSuccessMessage('Sanggahan Anda telah tersimpan dan pemilik warung akan diberitahu.');
      setDisputingDebtId(null);
      setDisputeReason('');
      setDisputeError('');
      await loadData();
      setTimeout(() => setActionSuccessMessage(''), 4000);
    } catch (err: unknown) {
      setDisputeError(err instanceof Error ? err.message : 'Gagal mengirim sanggahan');
    }
  };

  // Handle Opt-Out
  const handleOptOutToggle = async () => {
    if (!customer) return;
    const nextState = !customer.optOut;
    await customerRepository.toggleOptOut(customer.id, nextState, 'portal_customer_button');
    setCustomer(prev => (prev ? { ...prev, optOut: nextState } : null));
    setActionSuccessMessage(
      nextState
        ? 'Anda telah berhenti menerima pengingat otomatis (Opt-Out).'
        : 'Anda telah mengaktifkan kembali penerimaan pengingat.'
    );
    setTimeout(() => setActionSuccessMessage(''), 4000);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="text-center space-y-3">
          <div className="animate-spin w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full mx-auto" />
          <p className="text-sm font-semibold text-slate-600">Memuat rincian kasbon...</p>
        </div>
      </div>
    );
  }

  if (error || !customer) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-sm w-full bg-white rounded-3xl p-6 text-center border border-slate-200 shadow-lg space-y-4">
          <div className="w-12 h-12 bg-red-100 text-red-600 rounded-2xl flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900">Link Tidak Ditemukan</h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              {error || 'Link ini sudah kadaluarsa atau tidak valid.'}
            </p>
          </div>
          {onExitPortal && (
            <Button
              type="button"
              size="default"
              onClick={onExitPortal}
              className="h-11 w-full rounded-xl bg-slate-800 text-xs font-bold text-white hover:bg-slate-700"
            >
              Kembali ke Aplikasi Utama
            </Button>
          )}
        </div>
      </div>
    );
  }

  const activeDebts = debts.filter(d => !d.voided);
  const totalBalance = calculateBalanceFromRemaining(activeDebts);
  const overallStatus = getCustomerOverallStatus(debts);

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col antialiased">
      {/* Top Banner */}
      <div className="bg-emerald-950 text-emerald-100 px-4 py-2.5 text-xs flex items-center justify-between">
        <div className="flex items-center gap-1.5 truncate">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="truncate font-semibold tracking-wide">Rincian Belanja Kasbon</span>
        </div>
        {onExitPortal && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onExitPortal}
            className="h-9 shrink-0 rounded-lg bg-emerald-800 px-2.5 text-[11px] font-bold text-white shadow-xs hover:bg-emerald-700"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Toko</span>
          </Button>
        )}
      </div>

      <div className="max-w-md mx-auto w-full flex-1 flex flex-col p-4 space-y-4 pb-16">
        {/* Success Alert */}
        {actionSuccessMessage && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-semibold flex items-center gap-2 animate-in fade-in duration-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{actionSuccessMessage}</span>
          </div>
        )}

        {/* Shop & Customer Card */}
        <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                <StoreIcon className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-extrabold text-base text-slate-900 leading-tight">
                  {store?.name || 'Warung'}
                </h2>
                <p className="text-xs text-slate-500">Catatan Kasbon Resmi</p>
              </div>
            </div>

            <StatusBadge status={overallStatus} />
          </div>

          <div>
            <span className="text-xs text-slate-500 font-medium">
              Pelanggan: <strong className="text-slate-800">{customer.name}</strong>
            </span>
            <div className="text-3xl font-black text-slate-900 tracking-tight mt-1">
              {formatRupiah(totalBalance)}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              {totalBalance === 0
                ? 'Semua catatan belanja sudah lunas. Terima kasih!'
                : 'Sisa total belanjaan yang belum terbayar'}
            </p>
          </div>
        </div>

        {/* Belanjaan yang Memerlukan Konfirmasi */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-800">
              Rincian Belanjaan ({activeDebts.length})
            </h3>
            <span className="text-[11px] text-slate-500">
              Konfirmasi jika catatan sudah sesuai
            </span>
          </div>

          <div className="space-y-3">
            {activeDebts.map(debt => {
              const status = getDebtStatus(debt);
              const isUnconfirmed = debt.confirmationStatus === 'unconfirmed';

              return (
                <div
                  key={debt.id}
                  className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-lg font-black text-slate-900">
                        {formatRupiah(debt.amount)}
                      </div>

                      {debt.note && (
                        <p className="text-xs text-slate-700 font-medium mt-1 flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{debt.note}</span>
                        </p>
                      )}

                      <div className="flex items-center gap-3 text-[11px] text-slate-400 mt-2">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          Belanja: {formatIndonesianDate(debt.debtDate)}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          Tempo: {formatIndonesianDate(debt.dueDate)}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <StatusBadge status={status} size="sm" />

                      {/* Photo Thumbnail */}
                      {debt.receiptPhoto && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setViewingPhoto(debt.receiptPhoto || null)}
                          className="h-8 text-[11px] font-bold text-emerald-600 hover:underline"
                        >
                          Lihat Foto Nota
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Confirmation Status & Action Buttons */}
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                    {debt.confirmationStatus === 'confirmed' ? (
                      <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        Telah Dikonfirmasi Benar
                      </span>
                    ) : debt.confirmationStatus === 'disputed' ? (
                      <span className="text-xs font-bold text-red-700 flex items-center gap-1">
                        <AlertCircle className="w-4 h-4 text-red-600" />
                        Disanggah oleh Anda
                      </span>
                    ) : (
                      <div className="w-full flex gap-2">
                        <Button
                          type="button"
                          onClick={() => handleConfirm(debt.id)}
                          size="default"
                          className="h-10 flex-1 rounded-xl px-3 text-xs font-bold text-white shadow-xs transition-all hover:bg-emerald-700 active:scale-95"
                        >
                          <Check className="w-4 h-4 stroke-[3]" />
                          <span>Benar</span>
                        </Button>

                        <Button
                          type="button"
                          variant="outline"
                          size="default"
                          onClick={() => {
                            setDisputingDebtId(debt.id);
                            setDisputeReason('');
                            setDisputeError('');
                          }}
                          className="h-10 flex-1 rounded-xl border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 transition-all hover:bg-slate-50 active:scale-95"
                        >
                          <X className="w-4 h-4" />
                          <span>Tidak Sesuai</span>
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Riwayat Pembayaran */}
        {payments.length > 0 && (
          <div className="space-y-2 pt-2">
            <h3 className="font-bold text-sm text-slate-800">
              Riwayat Pembayaran Anda
            </h3>
            <div className="space-y-2">
              {payments.map(p => (
                <div
                  key={p.id}
                  className="bg-white rounded-xl p-3 border border-slate-200 flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-bold text-emerald-700 text-sm">
                      -{formatRupiah(p.amount)}
                    </span>
                    <p className="text-slate-500 text-[11px] capitalize mt-0.5">
                      Metode: {p.method} • {formatIndonesianDate(p.date)}
                    </p>
                  </div>
                  <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    Diterima
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Opt-out & Privacy Footer */}
        <div className="bg-slate-200/70 rounded-2xl p-4 text-center space-y-2.5">
          <p className="text-xs text-slate-600 leading-relaxed">
            Halaman ini adalah bukti resmi catatan kasbon Anda di <strong>{store?.name}</strong>. Data terlindungi sesuai ketentuan UU PDP.
          </p>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleOptOutToggle}
            className="h-9 text-xs font-semibold text-slate-700 underline hover:text-slate-900"
          >
            {customer.optOut
              ? 'Aktifkan Kembali Pengingat WhatsApp'
              : 'Berhenti Menerima Pengingat WhatsApp (Opt-Out)'}
          </Button>
        </div>
      </div>

      {/* Dispute Reason Modal */}
      {disputingDebtId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Sanggah Catatan Belanja
              </h3>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setDisputingDebtId(null)}
                aria-label="Tutup sanggahan"
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </Button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Tuliskan alasan mengapa catatan ini tidak sesuai (misal: jumlah barang berbeda, atau sudah dibayar tunai kemarin).
            </p>

            <div className="space-y-1.5">
              <Textarea
                rows={3}
                value={disputeReason}
                onChange={e => {
                  setDisputeReason(e.target.value);
                  if (disputeError) setDisputeError('');
                }}
                placeholder="Contoh: Kemarin beli minyak 1 botol bukan 2 botol"
                className="min-h-24 w-full rounded-xl border-slate-300 p-3 text-xs focus-visible:ring-emerald-500"
                autoFocus
              />
              {disputeError && (
                <p className="text-xs text-red-600 font-medium">{disputeError}</p>
              )}
            </div>

            <div className="flex gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="default"
                onClick={() => setDisputingDebtId(null)}
                className="h-11 flex-1 rounded-xl border-slate-300 text-xs font-semibold text-slate-700"
              >
                Batal
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="default"
                onClick={handleDisputeSubmit}
                className="h-11 flex-1 rounded-xl bg-red-600 text-xs font-bold text-white hover:bg-red-700"
              >
                Kirim Sanggahan
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Photo Preview Modal */}
      {viewingPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 backdrop-blur-xs"
          onClick={() => setViewingPhoto(null)}
        >
          <div className="max-w-md w-full bg-white rounded-2xl overflow-hidden shadow-2xl">
            <div className="p-3 bg-slate-900 text-white flex justify-between items-center text-sm font-semibold">
              <span>Foto Nota Belanja</span>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setViewingPhoto(null)}
                aria-label="Tutup foto"
                className="text-white hover:text-slate-300"
              >
                ✕
              </Button>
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
