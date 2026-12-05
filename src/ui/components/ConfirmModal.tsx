import React, { useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Card } from '../../components/ui/card';
import { Input } from '../../components/ui/input';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isDangerous?: boolean;
  requiresReason?: boolean;
  reasonPlaceholder?: string;
  onConfirm: (reason?: string) => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  title,
  description,
  confirmLabel = 'Lanjutkan',
  cancelLabel = 'Batal',
  isDangerous = false,
  requiresReason = false,
  reasonPlaceholder = 'Contoh: Salah ketik nominal',
  onConfirm,
  onCancel,
}) => {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleConfirm = () => {
    if (requiresReason && !reason.trim()) {
      setError('Alasan wajib diisi');
      return;
    }
    onConfirm(reason);
    setReason('');
    setError('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <Card className="flex max-w-sm w-full flex-col gap-4 rounded-3xl border-slate-100 bg-white p-5 shadow-2xl animate-scale-in">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 text-amber-600">
            <div className={`p-2 rounded-xl ${isDangerous ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-600'}`}>
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 leading-tight">
              {title}
            </h3>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onCancel}
            aria-label="Tutup"
            className="h-8 w-8 rounded-lg p-1 text-slate-400 hover:text-slate-600"
          >
            <X className="w-5 h-5" />
          </Button>
        </div>

        <p className="break-words text-sm text-slate-600 leading-relaxed whitespace-pre-line">
          {description}
        </p>

        {requiresReason && (
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-700">
              Alasan Pembatalan / Koreksi <span className="text-red-500">*</span>
            </label>
            <Input
              type="text"
              value={reason}
              onChange={e => {
                setReason(e.target.value);
                if (error) setError('');
              }}
              placeholder={reasonPlaceholder}
              className="h-auto w-full rounded-xl border-slate-300 px-3 py-2 text-sm focus-visible:ring-emerald-500"
              autoFocus
            />
            {error && <p className="text-xs text-red-600 font-medium">{error}</p>}
          </div>
        )}

        <div className="flex gap-2.5 pt-2">
          <Button
            type="button"
            variant="outline"
            size="default"
            onClick={onCancel}
            className="h-auto min-h-[44px] flex-1 rounded-xl border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 transition-all hover:bg-slate-50 active:scale-98"
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={isDangerous ? 'destructive' : 'default'}
            size="default"
            onClick={handleConfirm}
            className={`h-auto min-h-[44px] flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold text-white active:scale-98 transition-all shadow-sm ${
              isDangerous
                ? 'bg-red-600 hover:bg-red-700 shadow-red-600/20'
                : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20'
            }`}
          >
            {confirmLabel}
          </Button>
        </div>
      </Card>
    </div>
  );
};
