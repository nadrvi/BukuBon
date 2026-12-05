import React, { useState } from 'react';
import { Store } from '../../data/models';
import { storeRepository } from '../../data/repositories/storeRepository';
import { Store as StoreIcon, Clock, ShieldCheck, ArrowRight, Check } from 'lucide-react';
import { formatRupiah, parseRupiahInput } from '../../features/logic/moneyFormatter';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Card } from '../../components/ui/card';

interface OnboardingScreenProps {
  onComplete: (store: Store) => void;
}

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({ onComplete }) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [shopName, setShopName] = useState('');
  const [dueDays, setDueDays] = useState(7);
  const [creditLimitInput, setCreditLimitInput] = useState('500000');
  const [error, setError] = useState('');

  const handleNextStep1 = () => {
    if (!shopName.trim()) {
      setError('Silakan isi nama warung atau toko Anda');
      return;
    }
    setError('');
    setStep(2);
  };

  const handleFinish = async () => {
    const defaultLimit = parseRupiahInput(creditLimitInput);
    const store: Store = {
      id: crypto.randomUUID(),
      name: shopName.trim() || 'Warung Saya',
      timezone: 'Asia/Jakarta',
      defaultDueDays: Number(dueDays) || 7,
      defaultCreditLimit: defaultLimit > 0 ? defaultLimit : null,
      onboardingDone: true,
      enableConfirmation: true,
      createdAt: new Date().toISOString(),
    };

    await storeRepository.saveStore(store);
    onComplete(store);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between p-6 max-w-md mx-auto">
      {/* Top Stepper Indicator */}
      <div className="flex items-center justify-between gap-2 pt-2 pb-4">
        <img
          src="/brand/bukubon-logo.png"
          alt="BukuBon - Buku Kasbon Digital untuk Warung"
          className="h-auto w-[220px] max-w-[65%]"
        />
        <div className="flex items-center gap-1.5">
          {[1, 2, 3].map(s => (
            <div
              key={s}
              className={`h-2 rounded-full transition-all ${
                s === step
                  ? 'w-6 bg-emerald-600'
                  : s < step
                  ? 'w-2 bg-emerald-400'
                  : 'w-2 bg-slate-200'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Main Content Card */}
      <div className="flex-1 flex flex-col justify-center py-4">
        {step === 1 && (
          <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-200">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <StoreIcon className="w-7 h-7" />
            </div>

            <div>
              <h2 className="text-2xl font-bold text-slate-900 leading-tight">
                Selamat Datang di BukuBon
              </h2>
              <p className="text-slate-600 text-sm mt-2 leading-relaxed">
                Catat dan tagih utang kasbon pelanggan warung dalam hitungan detik. Tanpa buku hilang, tanpa rasa canggung.
              </p>
            </div>

            <div className="space-y-2">
              <label htmlFor="shopName" className="block text-sm font-semibold text-slate-800">
                Nama Warung atau Toko Anda <span className="text-red-500">*</span>
              </label>
              <Input
                id="shopName"
                type="text"
                value={shopName}
                onChange={e => {
                  setShopName(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Contoh: Warung Bu Rina"
                className="h-auto w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-3.5 text-base font-medium shadow-xs transition-colors focus-visible:border-emerald-500 focus-visible:ring-emerald-500"
                autoFocus
              />
              {error && <p className="text-xs text-red-600 font-medium">{error}</p>}
            </div>

            <p className="text-xs text-slate-400">
              * Nama ini akan muncul di pesan WhatsApp dan link konfirmasi pelanggan.
            </p>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-200">
            <div className="w-14 h-14 rounded-2xl bg-teal-100 text-teal-700 flex items-center justify-center">
              <Clock className="w-7 h-7" />
            </div>

            <div>
              <h2 className="text-2xl font-bold text-slate-900 leading-tight">
                Pengaturan Kasbon
              </h2>
              <p className="text-slate-600 text-sm mt-2 leading-relaxed">
                Tentukan batas waktu jatuh tempo dan batas maksimal utang untuk pelanggan warung Anda.
              </p>
            </div>

            <div className="space-y-3">
              <label className="block text-sm font-semibold text-slate-800">
                Bawaan Jatuh Tempo Kasbon
              </label>
              <div className="grid grid-cols-4 gap-2">
                {[3, 7, 14, 30].map(days => (
                  <Button
                    key={days}
                    type="button"
                    variant={dueDays === days ? 'default' : 'outline'}
                    size="default"
                    onClick={() => setDueDays(days)}
                    className={`h-auto rounded-xl px-2 py-2.5 text-sm font-bold transition-all ${
                      dueDays === days
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {days} Hari
                  </Button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-800">
                Batas Kasbon Standar (Opsional)
              </label>
              <div className="relative">
                <Input
                  type="text"
                  inputMode="numeric"
                  value={creditLimitInput ? formatRupiah(parseRupiahInput(creditLimitInput)) : ''}
                  onChange={e => {
                    const num = parseRupiahInput(e.target.value);
                    setCreditLimitInput(num > 0 ? num.toString() : '');
                  }}
                  placeholder="Rp500.000"
                  className="h-auto w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-3.5 text-base font-semibold shadow-xs transition-colors focus-visible:border-emerald-500 focus-visible:ring-emerald-500"
                />
              </div>
              <p className="text-xs text-slate-500">
                Aplikasi akan memberi peringatan jika kasbon pelanggan melebihi batas ini.
              </p>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-200">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <ShieldCheck className="w-7 h-7" />
            </div>

            <div>
              <h2 className="text-2xl font-bold text-slate-900 leading-tight">
                Warung Anda Siap!
              </h2>
              <p className="text-slate-600 text-sm mt-2 leading-relaxed">
                Tiga keunggulan utama BukuBon yang membantu operasional warung Anda:
              </p>
            </div>

            <div className="space-y-3">
              <Card className="flex flex-row items-start gap-3 rounded-xl border-slate-100 p-3 shadow-xs">
                <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                  <Check className="w-4 h-4 stroke-[3]" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-800">Catat Cepat 2 Ketukan</h4>
                  <p className="text-xs text-slate-500 mt-0.5">Mencatat kasbon kurang dari 10 detik, antrean warung tidak tersendat.</p>
                </div>
              </Card>

              <Card className="flex flex-row items-start gap-3 rounded-xl border-slate-100 p-3 shadow-xs">
                <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                  <Check className="w-4 h-4 stroke-[3]" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-800">Pengingat WhatsApp Sopan</h4>
                  <p className="text-xs text-slate-500 mt-0.5">Kirim pengingat otomatis atau 1-tap via WhatsApp tanpa canggung.</p>
                </div>
              </Card>

              <Card className="flex flex-row items-start gap-3 rounded-xl border-slate-100 p-3 shadow-xs">
                <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                  <Check className="w-4 h-4 stroke-[3]" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-800">100% Offline-First</h4>
                  <p className="text-xs text-slate-500 mt-0.5">Data aman tersimpan di HP, tetap lancar walau tanpa koneksi internet.</p>
                </div>
              </Card>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Action Buttons */}
      <div className="space-y-2 pt-4">
        {step === 1 && (
          <Button
            type="button"
            onClick={handleNextStep1}
            size="lg"
            className="h-auto min-h-[48px] w-full rounded-2xl py-4 font-bold text-white shadow-lg shadow-emerald-700/20 transition-all hover:bg-emerald-700 active:scale-98"
          >
            <span>Lanjutkan</span>
            <ArrowRight className="w-5 h-5" />
          </Button>
        )}

        {step === 2 && (
          <div className="flex gap-3">
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => setStep(1)}
              className="h-auto rounded-2xl border-slate-200 px-5 py-4 text-slate-700 transition-colors hover:bg-slate-100"
            >
              Kembali
            </Button>
            <Button
              type="button"
              size="lg"
              onClick={() => setStep(3)}
              className="h-auto min-h-[48px] flex-1 rounded-2xl py-4 font-bold text-white shadow-lg shadow-emerald-700/20 transition-all hover:bg-emerald-700 active:scale-98"
            >
              <span>Lanjutkan</span>
              <ArrowRight className="w-5 h-5" />
            </Button>
          </div>
        )}

        {step === 3 && (
          <Button
            type="button"
            size="lg"
            onClick={handleFinish}
            className="h-auto min-h-[48px] w-full rounded-2xl py-4 font-bold text-white shadow-lg shadow-emerald-700/20 transition-all hover:bg-emerald-700 active:scale-98"
          >
            <span>Mulai Catat Kasbon Sekarang</span>
            <ArrowRight className="w-5 h-5" />
          </Button>
        )}

        {step < 3 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleFinish}
            className="h-auto w-full py-2 text-xs font-semibold text-slate-400 transition-colors hover:text-slate-600"
          >
            Lewati dan pakai pengaturan bawaan
          </Button>
        )}
      </div>
    </div>
  );
};
