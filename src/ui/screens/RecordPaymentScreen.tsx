import React, { useState } from 'react';
import { Customer, DebtEntry, Payment, PaymentMethod, Store } from '../../data/models';
import { paymentRepository } from '../../data/repositories/paymentRepository';
import { Header } from '../components/Header';
import { InlineError } from '../components/InlineError';
import { QuickAmountChips } from '../components/QuickAmountChips';
import { formatRupiah, parseRupiahInput } from '../../features/logic/moneyFormatter';
import { calculateBalanceFromRemaining } from '../../features/logic/balanceCalculator';
import { getTodayDateString } from '../../features/logic/debtStatus';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { Select } from '../../components/ui/select';
import {
  CreditCard,
  CheckCircle2,
  AlertCircle,
  X,
  User,
  Sparkles,
} from 'lucide-react';

interface RecordPaymentScreenProps {
  initialCustomer?: Customer | null;
  isModal?: boolean;
  customers: Customer[];
  allDebts: DebtEntry[];
  store: Store;
  onSuccess: (payment: Payment, remainingBalance: number, undoCallback: () => Promise<void>) => void;
  onCancel: () => void;
}

export const RecordPaymentScreen: React.FC<RecordPaymentScreenProps> = ({
  initialCustomer,
  isModal = false,
  customers,
  allDebts,
  store: _store,
  onSuccess,
  onCancel,
}) => {
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(
    initialCustomer?.id || (customers.length > 0 ? customers[0].id : '')
  );
  const [amountInput, setAmountInput] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [paymentDate, setPaymentDate] = useState(getTodayDateString());
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedCustomer = customers.find(c => c.id === selectedCustomerId) || null;

  // Active debts for customer
  const customerActiveDebts = selectedCustomer
    ? allDebts
        .filter(d => d.customerId === selectedCustomer.id && !d.voided && d.remaining > 0)
        .sort((a, b) => new Date(a.debtDate).getTime() - new Date(b.debtDate).getTime())
    : [];

  const currentUnpaidTotal = calculateBalanceFromRemaining(customerActiveDebts);

  const enteredAmount = parseRupiahInput(amountInput);
  const willBeFullyPaid = currentUnpaidTotal > 0 && enteredAmount === currentUnpaidTotal;

  // Set to full amount
  const handleFullPayoff = () => {
    setAmountInput(currentUnpaidTotal.toString());
    if (error) setError('');
  };

  const handleAddAmount = (addVal: number) => {
    const next = enteredAmount + addVal;
    // Don't let quick-chips exceed total if total is known
    const finalVal = Math.min(next, currentUnpaidTotal > 0 ? currentUnpaidTotal : next);
    setAmountInput(finalVal.toString());
    if (error) setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) {
      setError('Silakan pilih pelanggan terlebih dahulu');
      return;
    }

    if (currentUnpaidTotal <= 0) {
      setError('Pelanggan ini tidak memiliki utang aktif');
      return;
    }

    if (enteredAmount <= 0) {
      setError('Nominal pembayaran harus lebih besar dari Rp0');
      return;
    }

    if (enteredAmount > currentUnpaidTotal) {
      setError(
        `Nominal pembayaran (${formatRupiah(enteredAmount)}) melebihi total utang aktif pelanggan (${formatRupiah(currentUnpaidTotal)}).`
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await paymentRepository.createPaymentWithFIFO(
        {
          customerId: selectedCustomer.id,
          amount: enteredAmount,
          method,
          date: paymentDate,
          note: note.trim() || undefined,
        },
        'Pemilik Warung'
      );

      const undoCallback = async () => {
        await paymentRepository.voidPayment(result.payment.id, 'Dibatalkan lewat Undo', 'Pemilik Warung');
      };

      onSuccess(result.payment, result.remainingCustomerBalance, undoCallback);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal mencatat pembayaran');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-full bg-slate-50 flex flex-col pb-6">
      <Header
        title="Catat Pembayaran"
        showBack
        showConnectionStatus={false}
        onBack={onCancel}
      />

      <form onSubmit={handleSubmit} className={`p-4 md:p-6 ${isModal ? 'pb-6' : 'pb-36 lg:pb-6'} space-y-4 max-w-md md:max-w-xl mx-auto w-full flex-1`}>
        <div className="space-y-4 animate-fade-in">
          {error && (
            <InlineError message={error} onDismiss={() => setError('')} />
          )}

          {/* Pilih Pelanggan */}
          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-slate-800">
              Pilih Pelanggan <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                <User className="w-5 h-5" />
              </div>
              <Select
                value={selectedCustomerId}
                onChange={e => {
                  setSelectedCustomerId(e.target.value);
                  setAmountInput('');
                  if (error) setError('');
                }}
                className="h-12 w-full rounded-xl border-slate-300 bg-white pl-10 pr-4 text-base font-bold text-slate-900 shadow-xs focus-visible:ring-emerald-500"
              >
                {customers.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.whatsapp ? `(${c.whatsapp})` : ''}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {/* Current Unpaid Balance Callout */}
          <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-2xl p-4 flex items-center justify-between">
            <div>
              <span className="text-xs text-emerald-800 font-semibold uppercase tracking-wider">
                Total Utang Aktif
              </span>
              <div className="text-2xl font-black text-emerald-950 mt-0.5">
                {formatRupiah(currentUnpaidTotal)}
              </div>
              <p className="text-[11px] text-emerald-700 mt-0.5">
                {customerActiveDebts.length} catatan utang belum lunas
              </p>
            </div>

            {currentUnpaidTotal > 0 && (
              <Button
                type="button"
                size="sm"
                onClick={handleFullPayoff}
                className="h-auto rounded-xl px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-all hover:bg-emerald-700 active:scale-95"
              >
                Bayar Lunas
              </Button>
            )}
          </div>

          {/* Nominal Pembayaran */}
          <Card className="space-y-2 rounded-2xl border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <label htmlFor="nominalBayar" className="block text-sm font-semibold text-slate-800">
                Nominal Pembayaran <span className="text-red-500">*</span>
              </label>
              {willBeFullyPaid && (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                  <Sparkles className="w-3.5 h-3.5" /> Lunas Total
                </span>
              )}
            </div>

            <div className="relative flex items-center">
              <span className="absolute left-4 text-2xl font-black text-slate-400 select-none pointer-events-none">
                Rp
              </span>
              <Input
                id="nominalBayar"
                type="text"
                inputMode="numeric"
                autoFocus
                placeholder="0"
                maxLength={16}
                value={amountInput ? enteredAmount.toLocaleString('id-ID') : ''}
                onChange={e => {
                  const val = parseRupiahInput(e.target.value);
                  setAmountInput(val > 0 ? val.toString() : '');
                  if (error) setError('');
                }}
                className="h-auto w-full rounded-xl border-2 border-emerald-500 py-3 pl-16 pr-4 text-2xl font-black text-slate-900 shadow-xs focus-visible:ring-emerald-500"
              />
            </div>

            {/* Quick Amount Chips */}
            <QuickAmountChips
              onAddAmount={handleAddAmount}
              onResetAmount={() => {
                setAmountInput('');
                if (error) setError('');
              }}
            />
          </Card>

          {/* Metode Pembayaran */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Metode Pembayaran
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'cash', label: 'Tunai' },
                  { id: 'transfer', label: 'Transfer' },
                  { id: 'qris', label: 'QRIS' },
                ] as const
              ).map(m => (
                <Button
                  key={m.id}
                  type="button"
                  variant={method === m.id ? 'default' : 'outline'}
                  size="default"
                  onClick={() => setMethod(m.id)}
                  className={`h-11 rounded-xl px-3 text-xs font-bold transition-all ${
                    method === m.id
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {m.label}
                </Button>
              ))}
            </div>
          </div>

          {/* Tanggal & Catatan */}
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label htmlFor="paymentDateInput" className="block text-xs font-semibold text-slate-700">
                Tanggal Pembayaran
              </label>
              <Input
                id="paymentDateInput"
                type="date"
                value={paymentDate}
                onChange={e => setPaymentDate(e.target.value)}
                className="h-auto w-full rounded-xl border-slate-300 bg-white px-3 py-2 text-xs font-medium"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="paymentNoteInput" className="block text-xs font-semibold text-slate-700">
                Catatan (Opsional)
              </label>
              <Input
                id="paymentNoteInput"
                type="text"
                value={note}
                onChange={e => setNote(e.target.value)}
                placeholder="Misal: Titip anak"
                className="h-auto w-full rounded-xl border-slate-300 bg-white px-3 py-2 text-xs"
              />
            </div>
          </div>

          {/* FIFO Allocation Preview Info */}
          {customerActiveDebts.length > 0 && (
            <div className="bg-slate-100 p-3 rounded-xl border border-slate-200 text-xs text-slate-600 space-y-1">
              <div className="flex items-center gap-1 font-semibold text-slate-700">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Aturan FIFO (Otomatis lunasi utang tertua dahulu)</span>
              </div>
              <p className="text-[11px] text-slate-500">
                Utang tertua tercatat: {customerActiveDebts[0].debtDate} (Sisa {formatRupiah(customerActiveDebts[0].remaining)})
              </p>
            </div>
          )}
        </div>

        {/* Submit Button */}
        <div className="mobile-form-actions space-y-2">
          <Button
            type="submit"
            disabled={isSubmitting || currentUnpaidTotal <= 0}
            size="lg"
            className="h-auto min-h-[52px] w-full rounded-2xl py-4 text-lg font-extrabold text-white shadow-lg shadow-emerald-700/25 transition-all hover:bg-emerald-700 active:scale-98"
          >
            <CreditCard className="w-6 h-6" />
            <span>Simpan Pembayaran</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            onClick={onCancel}
            className="h-auto w-full rounded-xl py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100"
          >
            Batal
          </Button>
        </div>
      </form>
    </div>
  );
};
