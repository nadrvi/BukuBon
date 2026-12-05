import React, { useState, useEffect } from 'react';
import { Customer, DebtEntry, Store } from '../../data/models';
import { debtRepository } from '../../data/repositories/debtRepository';
import { reminderRepository } from '../../data/repositories/reminderRepository';
import { Header } from '../components/Header';
import { InlineError } from '../components/InlineError';
import { QuickAmountChips } from '../components/QuickAmountChips';
import { ConfirmModal } from '../components/ConfirmModal';
import { formatRupiah, parseRupiahInput } from '../../features/logic/moneyFormatter';
import { getTodayDateString } from '../../features/logic/debtStatus';
import {
  calculateBalanceFromRemaining,
  isCreditLimitExceeded,
  getExcessCreditAmount,
} from '../../features/logic/balanceCalculator';
import { renderReminderMessage } from '../../features/logic/reminderScheduler';
import { buildWhatsAppChatUrl } from '../../features/adapters/whatsappAdapter';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';
import { Input } from '../../components/ui/input';
import { Select } from '../../components/ui/select';
import {
  Calendar,
  Camera,
  Check,
  FileText,
  User,
  X,
  Share2,
} from 'lucide-react';

interface RecordDebtScreenProps {
  initialCustomer?: Customer | null;
  isModal?: boolean;
  customers: Customer[];
  allDebts: DebtEntry[];
  store: Store;
  onSuccess: (savedDebt: DebtEntry, customer: Customer, undoCallback: () => Promise<void>) => void;
  onCancel: () => void;
}

export const RecordDebtScreen: React.FC<RecordDebtScreenProps> = ({
  initialCustomer,
  isModal = false,
  customers,
  allDebts,
  store,
  onSuccess,
  onCancel,
}) => {
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(
    initialCustomer?.id || (customers.length > 0 ? customers[0].id : '')
  );
  const [amountInput, setAmountInput] = useState('');
  const [note, setNote] = useState('');
  const [receiptPhoto, setReceiptPhoto] = useState<string>('');
  const [debtDate, setDebtDate] = useState(getTodayDateString());

  // Default due date calculation: today + defaultDueDays
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + (store.defaultDueDays || 7));
    return getTodayDateString(d);
  });

  const [error, setError] = useState('');
  const [showLimitWarning, setShowLimitWarning] = useState(false);
  const [limitWarningData, setLimitWarningData] = useState<{
    limit: number;
    currentBalance: number;
    newTotal: number;
    excess: number;
  } | null>(null);

  // Post-save WhatsApp confirmation prompt
  const [savedDebtData, setSavedDebtData] = useState<{
    debt: DebtEntry;
    customer: Customer;
  } | null>(null);

  const selectedCustomer = customers.find(c => c.id === selectedCustomerId) || null;

  // Calculate current customer balance
  const currentCustomerBalance = selectedCustomer
    ? calculateBalanceFromRemaining(
        allDebts.filter(d => d.customerId === selectedCustomer.id)
      )
    : 0;

  const effectiveCreditLimit = selectedCustomer?.creditLimit || store.defaultCreditLimit;

  // Fast quick add chips
  const handleAddAmount = (addValue: number) => {
    const current = parseRupiahInput(amountInput);
    const next = current + addValue;
    setAmountInput(next.toString());
    if (error) setError('');
  };

  // Photo capture
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        setError('Ukuran foto terlalu besar (maksimal 2MB)');
        return;
      }
      const reader = new FileReader();
      reader.onload = evt => {
        setReceiptPhoto(evt.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleValidateAndSubmit = () => {
    if (!selectedCustomer) {
      setError('Silakan pilih pelanggan terlebih dahulu');
      return;
    }

    const amount = parseRupiahInput(amountInput);
    if (amount <= 0) {
      setError('Nominal utang harus lebih besar dari Rp0');
      return;
    }

    // Check credit limit warning
    if (
      effectiveCreditLimit &&
      effectiveCreditLimit > 0 &&
      isCreditLimitExceeded(currentCustomerBalance, amount, effectiveCreditLimit)
    ) {
      const excess = getExcessCreditAmount(currentCustomerBalance, amount, effectiveCreditLimit);
      setLimitWarningData({
        limit: effectiveCreditLimit,
        currentBalance: currentCustomerBalance,
        newTotal: currentCustomerBalance + amount,
        excess,
      });
      setShowLimitWarning(true);
      return;
    }

    executeSaveDebt(amount);
  };

  const executeSaveDebt = async (amount: number) => {
    if (!selectedCustomer) return;

    try {
      const createdDebt = await debtRepository.createDebt({
        customerId: selectedCustomer.id,
        amount,
        debtDate,
        dueDate,
        note: note.trim() || undefined,
        receiptPhoto: receiptPhoto || undefined,
      });

      // Schedule automated reminders if customer has WA and consent
      if (selectedCustomer.whatsapp && selectedCustomer.consent && !selectedCustomer.optOut) {
        await reminderRepository.generateAutomatedSchedule(createdDebt, selectedCustomer);
      }

      // Prepare undo action
      const undoCallback = async () => {
        await debtRepository.voidDebt(createdDebt.id, 'Dibatalkan lewat Undo', 'Pemilik Warung');
      };

      // If customer has whatsapp and confirmation is enabled in store, offer WA confirmation modal
      if (selectedCustomer.whatsapp && store.enableConfirmation) {
        setSavedDebtData({ debt: createdDebt, customer: selectedCustomer });
      } else {
        onSuccess(createdDebt, selectedCustomer, undoCallback);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal mencatat utang');
    }
  };

  const handleSendConfirmationWA = () => {
    if (!savedDebtData) return;
    const { debt, customer } = savedDebtData;

    const portalLink = `${window.location.origin}/#/p/${customer.portalToken}`;
    const text = renderReminderMessage('confirmation', {
      customerName: customer.name,
      shopName: store.name,
      amount: debt.amount,
      portalLink,
    });

    const url = buildWhatsAppChatUrl(customer.whatsapp, text);
    window.open(url, '_blank');

    onSuccess(debt, customer, async () => {
      await debtRepository.voidDebt(debt.id, 'Dibatalkan lewat Undo', 'Pemilik Warung');
    });
  };

  return (
    <div className="min-h-full bg-slate-50 flex flex-col pb-6">
      <Header
        title="Catat Utang Baru"
        showBack
        showConnectionStatus={false}
        onBack={onCancel}
      />

      <div className={`p-4 md:p-6 ${isModal ? 'pb-6' : 'pb-36 lg:pb-6'} space-y-4 max-w-md md:max-w-xl mx-auto w-full flex-1`}>
        <div className="space-y-4 animate-fade-in">
          {error && (
            <InlineError message={error} onDismiss={() => setError('')} />
          )}

          {/* 1. Pilih Pelanggan (1st Tap) */}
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

            {selectedCustomer && (
              <div className="flex items-center justify-between text-xs text-slate-500 px-1 pt-0.5">
                <span>Saldo saat ini: <strong className="text-slate-800">{formatRupiah(currentCustomerBalance)}</strong></span>
                {effectiveCreditLimit && effectiveCreditLimit > 0 && (
                  <span>Batas: {formatRupiah(effectiveCreditLimit)}</span>
                )}
              </div>
            )}
          </div>

          {/* 2. Masukkan Nominal (2nd Tap) */}
          <Card className="space-y-2 rounded-2xl border-slate-200 bg-white p-4 shadow-xs">
            <label htmlFor="nominalUtang" className="block text-sm font-semibold text-slate-800">
              Nominal Utang <span className="text-red-500">*</span>
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-4 text-2xl font-black text-slate-400 select-none pointer-events-none">
                Rp
              </span>
              <Input
                id="nominalUtang"
                type="text"
                inputMode="numeric"
                autoFocus
                placeholder="0"
                maxLength={16}
                value={amountInput ? parseRupiahInput(amountInput).toLocaleString('id-ID') : ''}
                onChange={e => {
                  const val = parseRupiahInput(e.target.value);
                  setAmountInput(val > 0 ? val.toString() : '');
                  if (error) setError('');
                }}
                className="h-auto w-full rounded-xl border-2 border-emerald-500 py-3 pl-16 pr-4 text-2xl font-black text-slate-900 shadow-xs focus-visible:ring-emerald-500"
              />
            </div>

            {/* Quick Add Chips */}
            <QuickAmountChips
              onAddAmount={handleAddAmount}
              onResetAmount={() => {
                setAmountInput('');
                if (error) setError('');
              }}
            />
          </Card>

          {/* 3. Jatuh Tempo & Tanggal Utang */}
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label htmlFor="debtDateInput" className="block text-xs font-semibold text-slate-700">
                Tanggal Belanja
              </label>
              <div className="relative">
                <Input
                  id="debtDateInput"
                  type="date"
                  value={debtDate}
                  onChange={e => setDebtDate(e.target.value)}
                  className="h-auto w-full rounded-xl border-slate-300 bg-white px-3 py-2 text-xs font-medium"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="dueDateInput" className="block text-xs font-semibold text-slate-700">
                Jatuh Tempo (Tempo)
              </label>
              <div className="relative">
                <Input
                  id="dueDateInput"
                  type="date"
                  value={dueDate}
                  onChange={e => setDueDate(e.target.value)}
                  className="h-auto w-full rounded-xl border-slate-300 bg-white px-3 py-2 text-xs font-bold text-emerald-800"
                />
              </div>
            </div>
          </div>

          {/* 4. Keterangan Barang (Opsional) */}
          <div className="space-y-1">
            <label htmlFor="itemNotesInput" className="block text-xs font-semibold text-slate-700">
              Keterangan Barang <span className="text-slate-400 font-normal">(Opsional)</span>
            </label>
            <div className="relative">
              <Input
                id="itemNotesInput"
                type="text"
                value={note}
                onChange={e => setNote(e.target.value)}
                placeholder="Contoh: Beras 5kg, Telur 1kg, Rokok 1 bks"
                className="h-auto w-full rounded-xl border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* 5. Foto Nota (Opsional) */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              Foto Nota / Bon Fisik <span className="text-slate-400 font-normal">(Opsional)</span>
            </label>
            {receiptPhoto ? (
              <div className="relative inline-block border-2 border-emerald-500 rounded-xl overflow-hidden shadow-xs">
                <img
                  src={receiptPhoto}
                  alt="Nota Preview"
                  className="w-24 h-24 object-cover"
                />
                <Button
                  type="button"
                  variant="destructive"
                  size="icon-sm"
                  onClick={() => setReceiptPhoto('')}
                  aria-label="Hapus Foto"
                  className="absolute top-1 right-1 rounded-full bg-red-600 p-1 text-white hover:bg-red-700"
                >
                  <X className="w-3 h-3" />
                </Button>
              </div>
            ) : (
              <label className="flex items-center gap-2 px-3 py-2.5 bg-white border border-dashed border-slate-300 rounded-xl cursor-pointer hover:bg-slate-50 transition-colors w-fit">
                <Camera className="w-4 h-4 text-slate-500" />
                <span className="text-xs font-semibold text-slate-700">Ambil / Unggah Foto Nota</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
            )}
          </div>
        </div>

        {/* Simpan Utang (Large Button) */}
        <div className="mobile-form-actions space-y-2">
          <Button
            type="button"
            size="lg"
            onClick={handleValidateAndSubmit}
            className="h-auto min-h-[52px] w-full rounded-2xl py-4 text-lg font-extrabold text-white shadow-lg shadow-emerald-700/25 transition-all hover:bg-emerald-700 active:scale-98"
          >
            <Check className="w-6 h-6 stroke-[3]" />
            <span>Simpan Kasbon</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="default"
            onClick={onCancel}
            className="h-auto w-full rounded-xl py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100"
          >
            Batal
          </Button>
        </div>
      </div>

      {/* Credit Limit Warning Modal */}
      {showLimitWarning && limitWarningData && (
        <ConfirmModal
          isOpen={showLimitWarning}
          title="Kasbon Melebihi Batas"
          description={`Kasbon ${selectedCustomer?.name || 'pelanggan'} sudah melewati batas kasbon yang ditentukan.\n\n• Batas kasbon: ${formatRupiah(limitWarningData.limit)}\n• Utang sekarang: ${formatRupiah(limitWarningData.currentBalance)}\n• Total setelah ini: ${formatRupiah(limitWarningData.newTotal)} (Lebih ${formatRupiah(limitWarningData.excess)})\n\nTetap mau catat kasbon ini?`}
          confirmLabel="Tetap Kasih Utang"
          cancelLabel="Batal"
          isDangerous={false}
          onConfirm={() => {
            setShowLimitWarning(false);
            executeSaveDebt(parseRupiahInput(amountInput));
          }}
          onCancel={() => setShowLimitWarning(false)}
        />
      )}

      {/* Post-Save WhatsApp Confirmation Offer Modal */}
      {savedDebtData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl space-y-4">
            <div className="w-12 h-12 bg-emerald-100 text-emerald-700 rounded-2xl flex items-center justify-center mx-auto">
              <Share2 className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="text-lg font-bold text-slate-900">
                Kirim Bukti ke WhatsApp?
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Utang sebesar <strong>{formatRupiah(savedDebtData.debt.amount)}</strong> berhasil dicatat. Ingin mengirimkan link konfirmasi kepada <strong>{savedDebtData.customer.name}</strong> sekarang?
              </p>
            </div>

            <div className="space-y-2 pt-2">
              <Button
                type="button"
                size="default"
                onClick={handleSendConfirmationWA}
                className="h-11 w-full rounded-xl text-sm font-bold text-white shadow-sm hover:bg-emerald-700 active:scale-98"
              >
                <span>Kirim Bukti via WhatsApp</span>
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="default"
                onClick={() => {
                  const { debt, customer } = savedDebtData;
                  onSuccess(debt, customer, async () => {
                    await debtRepository.voidDebt(debt.id, 'Dibatalkan lewat Undo', 'Pemilik Warung');
                  });
                }}
                className="h-10 w-full rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Selesai (Jangan Kirim)
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
