import React from 'react';
import { AlertCircle, X, type LucideIcon } from 'lucide-react';
import { Button } from '../../components/ui/button';

interface InlineErrorProps {
  message: string;
  icon?: LucideIcon;
  onDismiss?: () => void;
}

export const InlineError: React.FC<InlineErrorProps> = ({
  message,
  icon: Icon = AlertCircle,
  onDismiss,
}) => (
  <div
    role="alert"
    className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm flex items-start gap-2"
  >
    <Icon className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
    <span className="flex-1">{message}</span>
    {onDismiss && (
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={onDismiss}
        aria-label="Tutup pesan"
        className="text-red-600 hover:bg-red-100 hover:text-red-700"
      >
        <X className="w-4 h-4" />
      </Button>
    )}
  </div>
);
