import React, { useEffect } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import { Button } from '../../components/ui/button';

export interface SnackbarMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  duration?: number;
}

interface SnackbarProps {
  snackbar: SnackbarMessage | null;
  onClose: () => void;
}

export const Snackbar: React.FC<SnackbarProps> = ({ snackbar, onClose }) => {
  useEffect(() => {
    if (!snackbar) return;
    const duration = snackbar.duration || (snackbar.onAction ? 6000 : 4000);
    const timer = setTimeout(() => {
      onClose();
    }, duration);
    return () => clearTimeout(timer);
  }, [snackbar, onClose]);

  if (!snackbar) return null;

  return (
    <div className="fixed bottom-20 left-0 right-0 z-50 flex justify-center px-4 pointer-events-none">
      <div className="w-full max-w-sm bg-slate-900 text-white px-4 py-3 rounded-xl shadow-xl flex items-center justify-between gap-3 pointer-events-auto border border-slate-700 animate-in fade-in slide-in-from-bottom-3 duration-200">
        <div className="flex items-center gap-2.5 min-w-0">
          {snackbar.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 text-amber-400 shrink-0" />
          )}
          <span className="text-sm font-medium leading-tight truncate">{snackbar.message}</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {snackbar.actionLabel && snackbar.onAction && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                snackbar.onAction?.();
                onClose();
              }}
              className="h-9 rounded-md border-slate-700 bg-slate-800 px-2.5 text-xs font-bold text-emerald-400 transition-transform hover:bg-slate-700 hover:text-emerald-300 active:scale-95"
            >
              {snackbar.actionLabel}
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            aria-label="Tutup pemberitahuan"
            className="text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
};
