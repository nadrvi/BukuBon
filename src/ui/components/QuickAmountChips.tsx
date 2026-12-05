import React from 'react';
import { RotateCcw } from 'lucide-react';
import { Button } from '../../components/ui/button';

interface QuickAmountChipsProps {
  onAddAmount: (amount: number) => void;
  onResetAmount?: () => void;
}

export const QuickAmountChips: React.FC<QuickAmountChipsProps> = ({
  onAddAmount,
  onResetAmount,
}) => {
  const chips = [
    { label: '+5rb', value: 5000 },
    { label: '+10rb', value: 10000 },
    { label: '+20rb', value: 20000 },
    { label: '+50rb', value: 50000 },
    { label: '+100rb', value: 100000 },
  ];

  return (
    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 py-1">
      {chips.map(chip => (
        <Button
          key={chip.value}
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onAddAmount(chip.value)}
          className="h-auto min-h-[40px] w-full whitespace-nowrap rounded-xl border-emerald-200 bg-emerald-50 px-2 py-1.5 text-xs font-bold text-emerald-800 shadow-xs transition-all hover:bg-emerald-100 active:scale-95"
        >
          {chip.label}
        </Button>
      ))}

      {onResetAmount && (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={onResetAmount}
          title="Reset nominal ke 0"
          className="h-auto min-h-[40px] w-full whitespace-nowrap rounded-xl border border-slate-200 px-2 py-1.5 text-xs font-semibold text-slate-600 transition-all hover:bg-slate-200 active:scale-95"
        >
          <RotateCcw className="w-3 h-3 text-slate-500" />
          <span>Reset</span>
        </Button>
      )}
    </div>
  );
};
