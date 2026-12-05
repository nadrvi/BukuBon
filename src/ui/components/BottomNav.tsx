import React from 'react';
import { Plus } from 'lucide-react';
import { navigationItems } from './navigationItems';
import type { NavTab } from './navigationItems';
import { Button } from '../../components/ui/button';
export type { NavTab } from './navigationItems';

interface BottomNavProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  onRecordDebtClick: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onTabChange,
  onRecordDebtClick,
}) => {
  const renderNavItem = ({ id, mobileLabel, ariaLabel, icon: Icon }: typeof navigationItems[number]) => {
    const isActive = activeTab === id;
    return (
      <Button
        key={id}
        type="button"
        variant="ghost"
        onClick={() => onTabChange(id)}
        aria-label={ariaLabel}
        aria-current={isActive ? 'page' : undefined}
        className={`h-auto min-h-[48px] min-w-0 flex-col gap-1 rounded-none transition-colors ${
          isActive
            ? 'text-emerald-700 font-semibold'
            : 'text-slate-500 hover:text-slate-800'
        }`}
      >
        <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5]' : 'stroke-2'}`} />
        <span className="text-[10px] leading-none">{mobileLabel}</span>
      </Button>
    );
  };

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-slate-200 shadow-md pb-[env(safe-area-inset-bottom)] lg:hidden">
      <div className="max-w-md mx-auto grid grid-cols-5 h-16">
        {navigationItems.slice(0, 2).map(renderNavItem)}
        <Button
          type="button"
          variant="ghost"
          onClick={onRecordDebtClick}
          aria-label="Catat Utang Baru"
          className="h-auto min-h-[48px] min-w-0 flex-col gap-0.5 rounded-none font-semibold text-emerald-700"
        >
          <span className="flex items-center justify-center w-8 h-8 rounded-xl bg-emerald-600 text-white shadow-sm">
            <Plus className="w-5 h-5 stroke-[2.5]" />
          </span>
          <span className="text-[10px] leading-none">Catat</span>
        </Button>
        {navigationItems.slice(2).map(renderNavItem)}
      </div>
    </nav>
  );
};
