import React, { useState, useEffect } from 'react';
import { Customer, Store } from '../../data/models';
import { customerRepository } from '../../data/repositories/customerRepository';
import { Header } from '../components/Header';
import { InlineError } from '../components/InlineError';
import { formatIndonesianPhoneNumber, isValidIndonesianPhoneNumber } from '../../features/logic/phoneFormatter';
import { formatRupiah, parseRupiahInput } from '../../features/logic/moneyFormatter';
import { User, Phone, ShieldAlert, Check } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Textarea } from '../../components/ui/textarea';

interface CustomerFormScreenProps {
  customer?: Customer | null;
  store: Store;
  onSave: (customer: Customer) => void;
  onCancel: () => void;
}

export const CustomerFormScreen: React.FC<CustomerFormScreenProps> = ({
  customer,
  store,
  onSave,
  onCancel,
}) => {
  const [name, setName] = useState(customer?.name || '');
  const [whatsapp, setWhatsapp] = useState(customer?.whatsapp || '');
  const [creditLimitInput, setCreditLimitInput] = useState(
    customer?.creditLimit ? customer.creditLimit.toString() : ''
  );
  const [consent, setConsent] = useState(customer ? customer.consent : true);
  const [optOut, setOptOut] = useState(customer ? customer.optOut : false);
  const [notes, setNotes] = useState(customer?.notes || '');
  const [error, setError] = useState('');
  const [phoneWarning, setPhoneWarning] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (whatsapp) {
      if (!isValidIndonesianPhoneNumber(whatsapp)) {
        setPhoneWarning('Format nomor HP sebaiknya 08xxx atau +628xxx (10-14 digit)');
      } else {
        setPhoneWarning('');
      }
    } else {
      setPhoneWarning('');
    }
  }, [whatsapp]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Nama pelanggan wajib diisi');
      return;
    }

    const formattedPhone = whatsapp ? formatIndonesianPhoneNumber(whatsapp) : '';

    // Check duplicate phone in shop
    if (formattedPhone) {
      const isDuplicate = await customerRepository.checkDuplicateWhatsapp(
        formattedPhone,
        customer?.id
      );
      if (isDuplicate) {
        setError(`Nomor WhatsApp ${formattedPhone} sudah dipakai oleh pelanggan lain.`);
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const parsedLimit = parseRupiahInput(creditLimitInput);
      const creditLimit = parsedLimit > 0 ? parsedLimit : null;

      let saved: Customer;
      if (customer) {
        saved = await customerRepository.updateCustomer(customer.id, {
          name: name.trim(),
          whatsapp: formattedPhone,
          creditLimit,
          consent: optOut ? false : consent,
          optOut,
          notes: notes.trim(),
        });
      } else {
        saved = await customerRepository.createCustomer({
          name: name.trim(),
          whatsapp: formattedPhone,
          creditLimit,
          consent: optOut ? false : consent,
          optOut,
          notes: notes.trim(),
        });
      }

      onSave(saved);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pelanggan');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-full bg-slate-50 flex flex-col pb-6">
      <Header
        title={customer ? 'Ubah Data Pelanggan' : 'Tambah Pelanggan Baru'}
        showBack
        showConnectionStatus={false}
        onBack={onCancel}
      />

      <form onSubmit={handleSubmit} className="p-4 md:p-6 pb-36 lg:pb-6 space-y-4 max-w-md mx-auto w-full flex-1">
        <div className="space-y-4">
          {error && (
            <InlineError message={error} icon={ShieldAlert} />
          )}

          {/* Nama Pelanggan */}
          <div className="space-y-1.5">
            <label htmlFor="customerName" className="block text-sm font-semibold text-slate-800">
              Nama Pelanggan <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <User className="w-5 h-5" />
              </div>
              <Input
                id="customerName"
                type="text"
                value={name}
                onChange={e => {
                  setName(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Contoh: Pak Andi, Bu Siti, Mas Dimas"
                className="h-auto w-full rounded-xl border-slate-300 bg-white py-3 pl-11 pr-4 text-base font-medium shadow-xs focus-visible:ring-emerald-500"
                autoFocus={!customer}
              />
            </div>
          </div>

          {/* Nomor WhatsApp */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="customerWhatsapp" className="block text-sm font-semibold text-slate-800">
                Nomor WhatsApp <span className="text-slate-400 font-normal">(Opsional)</span>
              </label>
              <span className="text-xs text-slate-500">Untuk kirim tagihan</span>
            </div>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Phone className="w-5 h-5" />
              </div>
              <Input
                id="customerWhatsapp"
                type="tel"
                value={whatsapp}
                onChange={e => {
                  setWhatsapp(e.target.value);
                  if (error) setError('');
                }}
                onBlur={() => {
                  if (whatsapp) {
                    setWhatsapp(formatIndonesianPhoneNumber(whatsapp));
                  }
                }}
                placeholder="081234567890"
                className="h-auto w-full rounded-xl border-slate-300 bg-white py-3 pl-11 pr-4 text-base font-medium shadow-xs focus-visible:ring-emerald-500"
              />
            </div>
            {phoneWarning ? (
              <p className="text-xs text-amber-600 font-medium">{phoneWarning}</p>
            ) : (
              <p className="text-xs text-slate-400">
                Format otomatis: 0812... menjadi +62812...
              </p>
            )}
          </div>

          {/* Batas Kasbon Khusus Pelanggan */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block text-sm font-semibold text-slate-800">
                Batas Kasbon Khusus
              </label>
              <span className="text-xs text-slate-500">
                Bawaan warung: {store.defaultCreditLimit ? formatRupiah(store.defaultCreditLimit) : 'Tanpa batas'}
              </span>
            </div>
            <Input
              type="text"
              inputMode="numeric"
              value={creditLimitInput ? formatRupiah(parseRupiahInput(creditLimitInput)) : ''}
              onChange={e => {
                const num = parseRupiahInput(e.target.value);
                setCreditLimitInput(num > 0 ? num.toString() : '');
              }}
              placeholder="Kosongkan jika mengikuti bawaan warung"
              className="h-auto w-full rounded-xl border-slate-300 bg-white px-4 py-3 text-base font-semibold shadow-xs focus-visible:ring-emerald-500"
            />
          </div>

          {/* Catatan Tambahan */}
          <div className="space-y-1.5">
            <label className="block text-sm font-semibold text-slate-800">
              Catatan Pelanggan <span className="text-slate-400 font-normal">(Opsional)</span>
            </label>
            <Textarea
              rows={2}
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Contoh: Rumah cat hijau depan pos kamling, langganan rokok & galon"
              className="min-h-0 w-full resize-none rounded-xl border-slate-300 bg-white px-3 py-2 shadow-xs focus-visible:ring-emerald-500"
            />
          </div>

          {/* Consent Checkbox */}
          {whatsapp && (
            <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-2">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consent && !optOut}
                  disabled={optOut}
                  onChange={e => setConsent(e.target.checked)}
                  className="w-5 h-5 rounded-md text-emerald-600 focus:ring-emerald-500 mt-0.5"
                />
                <span className="text-xs text-slate-700 leading-snug">
                  Kirim rincian belanja & pengingat kasbon ke nomor WhatsApp ini.
                </span>
              </label>

              {customer && (
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-xs text-slate-600 font-medium">Pengingat WhatsApp:</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const nextOpt = !optOut;
                      setOptOut(nextOpt);
                      if (nextOpt) setConsent(false);
                    }}
                    className={`h-8 rounded-full px-2.5 text-xs font-bold transition-colors ${
                      optOut
                        ? 'bg-red-50 text-red-700 border-red-200'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                  >
                    {optOut ? 'Berhenti (Ketik STOP)' : 'Aktif Menerima WA'}
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Buttons */}
        <div className="mobile-form-actions space-y-2">
          <Button
            type="submit"
            disabled={isSubmitting}
            size="lg"
            className="h-auto min-h-[48px] w-full rounded-2xl py-4 text-base font-bold text-white shadow-lg shadow-emerald-700/20 transition-all hover:bg-emerald-700 active:scale-98"
          >
            <Check className="w-5 h-5" />
            <span>{customer ? 'Simpan Perubahan' : 'Simpan Pelanggan'}</span>
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="default"
            onClick={onCancel}
            className="h-auto w-full rounded-xl py-3 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-100"
          >
            Batal
          </Button>
        </div>
      </form>
    </div>
  );
};
