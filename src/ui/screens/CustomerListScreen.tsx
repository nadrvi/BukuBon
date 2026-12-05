import React, { useState, useMemo } from 'react';
import { Customer, DebtEntry, Store, CustomerDebtStatus } from '../../data/models';
import { StatusBadge } from '../components/StatusBadge';
import { formatRupiah } from '../../features/logic/moneyFormatter';
import { calculateBalanceFromRemaining } from '../../features/logic/balanceCalculator';
import { getCustomerOverallStatus, getOverdueDays } from '../../features/logic/debtStatus';
import { Search, UserPlus, ArrowUpDown, Filter, ChevronRight, Phone } from 'lucide-react';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Select } from '../../components/ui/select';
import { Badge } from '../../components/ui/badge';
import { Card } from '../../components/ui/card';

interface CustomerWithStats {
  customer: Customer;
  debts: DebtEntry[];
  balance: number;
  status: CustomerDebtStatus;
  maxOverdueDays: number;
  newestDebtDate: string;
}

interface CustomerListScreenProps {
  customers: Customer[];
  allDebts: DebtEntry[];
  store: Store;
  onSelectCustomer: (customer: Customer) => void;
  onAddCustomerClick: () => void;
}

export type SortOption = 'largest_debt' | 'most_overdue' | 'newest';

export const CustomerListScreen: React.FC<CustomerListScreenProps> = ({
  customers,
  allDebts,
  store: _store,
  onSelectCustomer,
  onAddCustomerClick,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('largest_debt');
  const [hideZeroBalance, setHideZeroBalance] = useState(false);

  // Compute stats for each customer
  const enrichedCustomers = useMemo(() => {
    return customers.map(c => {
      const customerDebts = allDebts.filter(d => d.customerId === c.id && !d.voided);
      const balance = calculateBalanceFromRemaining(customerDebts);
      const status = getCustomerOverallStatus(customerDebts);

      // Find max overdue days
      let maxOverdueDays = 0;
      let newestDebtDate = c.createdAt;

      for (const d of customerDebts) {
        if (d.remaining > 0) {
          const days = getOverdueDays(d.dueDate);
          if (days > maxOverdueDays) {
            maxOverdueDays = days;
          }
        }
        if (d.debtDate > newestDebtDate) {
          newestDebtDate = d.debtDate;
        }
      }

      return {
        customer: c,
        debts: customerDebts,
        balance,
        status,
        maxOverdueDays,
        newestDebtDate,
      };
    });
  }, [customers, allDebts]);

  // Filter and sort
  const filteredCustomers = useMemo(() => {
    let result = enrichedCustomers;

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        item =>
          item.customer.name.toLowerCase().includes(q) ||
          item.customer.whatsapp.includes(q)
      );
    }

    // Hide zero balance
    if (hideZeroBalance) {
      result = result.filter(item => item.balance > 0);
    }

    // Sort
    return [...result].sort((a, b) => {
      if (sortBy === 'largest_debt') {
        return b.balance - a.balance;
      }
      if (sortBy === 'most_overdue') {
        if (b.maxOverdueDays !== a.maxOverdueDays) {
          return b.maxOverdueDays - a.maxOverdueDays;
        }
        return b.balance - a.balance;
      }
      if (sortBy === 'newest') {
        return new Date(b.customer.createdAt).getTime() - new Date(a.customer.createdAt).getTime();
      }
      return 0;
    });
  }, [enrichedCustomers, searchQuery, hideZeroBalance, sortBy]);

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-md sm:max-w-3xl lg:max-w-6xl mx-auto w-full pb-mobile-nav lg:pb-16 animate-fade-in">
      {/* Top Search & Add Bar */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
            <Search className="w-4 h-4" />
          </div>
          <Input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Cari nama atau no. WA..."
            className="h-11 w-full rounded-xl bg-white pl-9 pr-3 text-sm shadow-xs transition-all focus-visible:ring-emerald-500"
          />
        </div>

        <Button
          type="button"
          size="default"
          onClick={onAddCustomerClick}
          aria-label="Tambah Pelanggan"
          className="h-11 shrink-0 rounded-xl px-3.5 text-xs font-bold text-white transition-all hover:bg-emerald-700 active:scale-95"
        >
          <UserPlus className="w-4 h-4" />
          <span>Tambah</span>
        </Button>
      </div>

      {/* Filter and Sort Toolbar */}
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5">
          <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
          <Select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as SortOption)}
            className="h-9 w-auto rounded-lg bg-white py-1 pl-2 pr-7 text-xs font-semibold transition-all"
          >
            <option value="largest_debt">Utang Terbesar</option>
            <option value="most_overdue">Paling Telat</option>
            <option value="newest">Pelanggan Baru</option>
          </Select>
        </div>

        <Button
          type="button"
          variant={hideZeroBalance ? 'secondary' : 'outline'}
          size="sm"
          onClick={() => setHideZeroBalance(!hideZeroBalance)}
          className={`h-9 rounded-lg px-2.5 font-medium transition-colors ${
            hideZeroBalance
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <Filter className="w-3 h-3" />
          <span>{hideZeroBalance ? 'Hanya Bersaldo' : 'Semua Saldo'}</span>
        </Button>
      </div>

      {/* Customer Count */}
      <div className="text-xs text-slate-500 font-medium px-1">
        Menampilkan {filteredCustomers.length} pelanggan
      </div>

      {/* Customer List (Responsive Grid) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {filteredCustomers.length === 0 ? (
          <Card className="col-span-full items-center space-y-3 border-slate-200 bg-white p-6 py-12 text-center">
            <div className="w-12 h-12 bg-slate-100 text-slate-400 rounded-full flex items-center justify-center mx-auto">
              <Search className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-700">Tidak ada pelanggan ditemukan</p>
              <p className="text-xs text-slate-400 mt-1">
                {searchQuery
                  ? `Tidak ada hasil pencarian untuk "${searchQuery}"`
                  : 'Mulai dengan menambahkan pelanggan pertama Anda.'}
              </p>
            </div>
            {!searchQuery && (
              <Button
                type="button"
                size="default"
                onClick={onAddCustomerClick}
                className="mt-2 rounded-xl text-xs font-bold text-white"
              >
                + Tambah Pelanggan Pertama
              </Button>
            )}
          </Card>
        ) : (
          filteredCustomers.map(({ customer, balance, status, maxOverdueDays }) => (
            <button
              key={customer.id}
              onClick={() => onSelectCustomer(customer)}
              className="w-full bg-white rounded-2xl p-4 border border-slate-200/90 shadow-xs hover:border-slate-300 hover:shadow-md card-hover active:scale-[0.99] transition-all flex items-center justify-between text-left min-h-[58px]"
            >
              <div className="min-w-0 pr-3">
                <div className="flex items-center gap-2">
                  <h4 className="font-bold text-slate-900 text-base leading-tight truncate">
                    {customer.name}
                  </h4>
                  {customer.optOut && (
                    <Badge variant="destructive" className="h-auto rounded px-1.5 py-0.5 text-[10px] font-semibold">
                      STOP
                    </Badge>
                  )}
                </div>

                <div className="flex items-center gap-2 mt-1">
                  {customer.whatsapp ? (
                    <span className="text-xs text-slate-500 flex items-center gap-1 font-mono">
                      <Phone className="w-3 h-3 text-slate-400" />
                      {customer.whatsapp}
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">Tanpa WA</span>
                  )}

                  {maxOverdueDays > 0 && balance > 0 && (
                    <Badge variant="outline" className="h-auto rounded border-red-100 bg-red-50 px-1.5 py-0.5 text-[11px] font-bold text-red-600">
                      Telat {maxOverdueDays} hari
                    </Badge>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="text-right">
                  <div
                    className={`font-black text-base leading-tight ${
                      balance > 0 ? 'text-slate-900' : 'text-emerald-600 font-bold'
                    }`}
                  >
                    {formatRupiah(balance)}
                  </div>
                  <div className="mt-1">
                    <StatusBadge status={status} size="sm" />
                  </div>
                </div>

                <ChevronRight className="w-5 h-5 text-slate-400" />
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
};
