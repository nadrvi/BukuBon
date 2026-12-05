import React from 'react';
import { Plus, Store as StoreIcon, ShieldCheck } from 'lucide-react';
import { navigationItems } from './navigationItems';
import type { NavTab } from './navigationItems';
import { Store } from '../../data/models';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';

interface DesktopSidebarProps {
  store: Store;
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  onRecordDebtClick: () => void;
  overdueCount?: number;
  reminderCount?: number;
  customerCount?: number;
}

export const DesktopSidebar: React.FC<DesktopSidebarProps> = ({
  store,
  activeTab,
  onTabChange,
  onRecordDebtClick,
  overdueCount = 0,
  reminderCount = 0,
  customerCount = 0,
}) => {
  const navBadges = {
    home: overdueCount > 0
      ? { label: `${overdueCount} Telat`, className: 'bg-red-100 text-red-700 border-red-200' }
      : undefined,
    customers: customerCount > 0
      ? { label: `${customerCount}`, className: 'bg-slate-100 text-slate-700 border-slate-200' }
      : undefined,
    reminders: reminderCount > 0
      ? { label: `${reminderCount}`, className: 'bg-emerald-100 text-emerald-800 border-emerald-200' }
      : undefined,
    settings: undefined,
  } satisfies Partial<Record<NavTab, { label: string; className: string } | undefined>>;

  return (
    <aside className="hidden lg:flex w-64 bg-white border-r border-slate-200 min-h-screen flex-col justify-between p-5 select-none shrink-0 shadow-xs lg:h-screen lg:min-h-0">
      <div className="space-y-6">
        {/* Brand Header */}
        <div className="flex items-center gap-3 px-2">
          <div className="min-w-0">
            <h1 className="leading-none">
              <img
                src="/brand/bukubon-wordmark.png"
                alt="BukuBon"
                className="h-auto w-full max-w-[190px]"
              />
            </h1>
            <p className="text-xs text-emerald-700 font-bold truncate flex items-center gap-1 mt-0.5">
              <StoreIcon className="w-3 h-3" />
              <span>{store.name}</span>
            </p>
          </div>
        </div>

        {/* Quick Catat Utang Action Button */}
        <Button
          type="button"
          size="lg"
          onClick={onRecordDebtClick}
          className="h-12 w-full rounded-2xl px-4 text-sm font-bold text-white shadow-md shadow-emerald-700/20 transition-all duration-200 hover:bg-emerald-700 hover:shadow-lg active:scale-98 group"
        >
          <Plus className="w-5 h-5 stroke-[2.5] group-hover:rotate-90 transition-transform duration-200" />
          <span>Catat Utang Baru</span>
        </Button>

        {/* Navigation Items */}
        <nav className="space-y-1.5" aria-label="Menu Utama">
          {navigationItems.map(item => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const badge = navBadges[item.id];
            return (
              <Button
                key={item.id}
                type="button"
                variant="ghost"
                size="default"
                onClick={() => onTabChange(item.id)}
                className={`h-12 w-full justify-between rounded-xl px-3.5 text-sm font-bold transition-all duration-200 group ${
                  isActive
                    ? 'bg-emerald-50 text-emerald-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon
                    className={`w-5 h-5 transition-transform duration-200 group-hover:scale-110 ${
                      isActive ? 'text-emerald-700 stroke-[2.5]' : 'text-slate-400 stroke-2'
                    }`}
                  />
                  <span>{item.label}</span>
                </div>

                {badge && (
                  <Badge
                    variant="outline"
                    className={`h-auto text-[11px] font-bold ${badge.className}`}
                  >
                    {badge.label}
                  </Badge>
                )}
              </Button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Section: System Status */}
      <div className="pt-4 border-t border-slate-100 space-y-4">
        <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200 text-xs text-slate-500 space-y-1">
          <div className="flex items-center gap-1.5 text-emerald-800 font-bold">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Mode Kasir Digital</span>
          </div>
          <p className="text-[11px] text-slate-500 leading-relaxed">
            Data tersimpan 100% aman di browser tanpa perlu server internet.
          </p>
        </div>
      </div>
    </aside>
  );
};
