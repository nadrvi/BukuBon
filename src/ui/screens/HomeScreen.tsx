import React, { useMemo, useState } from "react";
import { Customer, DebtEntry, Store } from "../../data/models";
import { StatusBadge } from "../components/StatusBadge";
import { formatRupiah } from "../../features/logic/moneyFormatter";
import { calculateBalanceFromRemaining } from "../../features/logic/balanceCalculator";
import {
  getCustomerOverallStatus,
  getOverdueDays,
  getTodayDateString,
  formatIndonesianDate,
} from "../../features/logic/debtStatus";
import {
  TrendingUp,
  AlertCircle,
  Clock,
  Search,
  UserPlus,
  ArrowRight,
  Filter,
  Users,
  ChevronRight,
  BookCheck,
  Plus,
} from "lucide-react";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Badge } from "../../components/ui/badge";

interface HomeScreenProps {
  store: Store;
  customers: Customer[];
  allDebts: DebtEntry[];
  onSelectCustomer: (customer: Customer) => void;
  onAddCustomerClick: () => void;
  onRecordDebtClick: () => void;
  onQuickRecordDebt?: (customer: Customer) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  store,
  customers,
  allDebts,
  onSelectCustomer,
  onAddCustomerClick,
  onRecordDebtClick,
  onQuickRecordDebt,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [hideZeroBalance, setHideZeroBalance] = useState(true);
  const [activeQuickFilter, setActiveQuickFilter] = useState<
    "all" | "telat" | "jatuh_tempo"
  >("all");

  const today = getTodayDateString();

  // Active debts calculation
  const activeDebts = useMemo(() => {
    return allDebts.filter((d) => !d.voided && d.remaining > 0);
  }, [allDebts]);

  // Total receivables (Total Piutang)
  const totalReceivables = useMemo(() => {
    return calculateBalanceFromRemaining(activeDebts);
  }, [activeDebts]);

  // Overdue stats (Telat)
  const overdueDebts = useMemo(() => {
    return activeDebts.filter((d) => d.dueDate < today);
  }, [activeDebts, today]);

  const totalOverdueAmount = useMemo(() => {
    return calculateBalanceFromRemaining(overdueDebts);
  }, [overdueDebts]);

  // Due today stats (Jatuh tempo hari ini)
  const dueTodayDebts = useMemo(() => {
    return activeDebts.filter((d) => d.dueDate === today);
  }, [activeDebts, today]);

  const totalDueTodayAmount = useMemo(() => {
    return calculateBalanceFromRemaining(dueTodayDebts);
  }, [dueTodayDebts]);

  // Enriched customer data
  const enrichedCustomers = useMemo(() => {
    return customers.map((c) => {
      const cDebts = allDebts.filter((d) => d.customerId === c.id && !d.voided);
      const balance = calculateBalanceFromRemaining(cDebts);
      const status = getCustomerOverallStatus(cDebts, today);

      let maxOverdueDays = 0;
      let oldestOverdueDate = "";

      for (const d of cDebts) {
        if (d.remaining > 0 && d.dueDate < today) {
          const days = getOverdueDays(d.dueDate, today);
          if (days > maxOverdueDays) {
            maxOverdueDays = days;
            oldestOverdueDate = d.dueDate;
          }
        }
      }

      return {
        customer: c,
        balance,
        status,
        maxOverdueDays,
        oldestOverdueDate,
      };
    });
  }, [customers, allDebts, today]);

  // Top 5 customers with oldest overdue debt (PRD Requirement Section 3.11)
  const top5OverdueCustomers = useMemo(() => {
    return enrichedCustomers
      .filter((item) => item.maxOverdueDays > 0 && item.balance > 0)
      .sort(
        (a, b) => b.maxOverdueDays - a.maxOverdueDays || b.balance - a.balance,
      )
      .slice(0, 5);
  }, [enrichedCustomers]);

  // Filtered customer list for main view
  const displayCustomers = useMemo(() => {
    let list = enrichedCustomers;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (i) =>
          i.customer.name.toLowerCase().includes(q) ||
          i.customer.whatsapp.includes(q),
      );
    }

    if (hideZeroBalance) {
      list = list.filter((i) => i.balance > 0);
    }

    if (activeQuickFilter === "telat") {
      list = list.filter((i) => i.status === "telat");
    } else if (activeQuickFilter === "jatuh_tempo") {
      list = list.filter((i) => i.status === "jatuh_tempo");
    }

    // Default sort by largest balance
    return [...list].sort((a, b) => b.balance - a.balance);
  }, [enrichedCustomers, searchQuery, hideZeroBalance, activeQuickFilter]);

  return (
    <div className="p-4 md:p-6 space-y-5 max-w-md sm:max-w-3xl lg:max-w-6xl mx-auto w-full pb-mobile-nav lg:pb-16 animate-fade-in">
      {/* Shop Welcome Banner */}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-slate-900">Ringkasan</h2>

        <Button
          type="button"
          variant="outline"
          size="default"
          onClick={onAddCustomerClick}
          aria-label="Tambah Pelanggan"
          className="h-10 rounded-xl border-emerald-200 bg-emerald-50 px-3.5 text-xs font-bold text-emerald-800 shadow-xs transition-all hover:bg-emerald-100 hover:scale-[1.02] active:scale-95"
        >
          <UserPlus className="w-4 h-4" />
          <span>Tambah Pelanggan</span>
        </Button>
      </div>

      {/* Main Receivables Stats (Responsive Grid on Tablet/Desktop) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {/* Total Piutang Card */}
        <div className="bg-gradient-to-br from-emerald-700 to-teal-800 text-white rounded-3xl p-5 shadow-lg shadow-emerald-900/15 space-y-3 card-hover md:col-span-1">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-300" />
              <span className="text-xs font-semibold tracking-wider text-emerald-100 uppercase">
                Total Piutang
              </span>
            </div>
            <span className="text-[11px] bg-white/20 px-2 py-0.5 rounded-full text-white font-medium">
              {activeDebts.length} Bon Aktif
            </span>
          </div>

          <div>
            <div className="text-2xl md:text-3xl font-black tracking-tight text-white">
              {formatRupiah(totalReceivables)}
            </div>
            <p className="text-xs text-emerald-200 mt-1">
              Uang modal warung di pelanggan
            </p>
          </div>
        </div>

        {/* Telat Card */}
        <button
          type="button"
          onClick={() =>
            setActiveQuickFilter(
              activeQuickFilter === "telat" ? "all" : "telat",
            )
          }
          className={`p-5 rounded-3xl text-left border transition-all card-hover ${
            activeQuickFilter === "telat"
              ? "bg-red-50 border-red-300 shadow-md ring-2 ring-red-400"
              : "bg-white border-slate-200 hover:border-red-200 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-bold text-red-700 uppercase tracking-wider">
              <AlertCircle className="w-4 h-4 text-red-600 animate-pulse" />
              Utang Telat
            </span>
            <span className="text-xs font-extrabold px-2 py-0.5 rounded-full bg-red-100 text-red-800">
              {overdueDebts.length} bon
            </span>
          </div>
          <div className="text-2xl font-black text-slate-900 mt-3">
            {formatRupiah(totalOverdueAmount)}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {activeQuickFilter === "telat"
              ? "Menampilkan kasbon telat (klik reset)"
              : "Lewat tanggal jatuh tempo"}
          </p>
        </button>

        {/* Jatuh Tempo Hari Ini Card */}
        <button
          type="button"
          onClick={() =>
            setActiveQuickFilter(
              activeQuickFilter === "jatuh_tempo" ? "all" : "jatuh_tempo",
            )
          }
          className={`p-5 rounded-3xl text-left border transition-all card-hover ${
            activeQuickFilter === "jatuh_tempo"
              ? "bg-amber-50 border-amber-300 shadow-md ring-2 ring-amber-400"
              : "bg-white border-slate-200 hover:border-amber-200 shadow-xs"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-bold text-amber-700 uppercase tracking-wider">
              <Clock className="w-4 h-4 text-amber-600" />
              Tempo Hari Ini
            </span>
            <span className="text-xs font-extrabold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
              {dueTodayDebts.length} bon
            </span>
          </div>
          <div className="text-2xl font-black text-slate-900 mt-3">
            {formatRupiah(totalDueTodayAmount)}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {activeQuickFilter === "jatuh_tempo"
              ? "Menampilkan tempo hari ini (klik reset)"
              : "Bisa ditagih hari ini"}
          </p>
        </button>
      </div>

      {/* Main Content Layout: Responsive 2-Column on Desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Customer Kasbon List (Takes 8 cols on desktop) */}
        <div
          className={`space-y-3.5 ${
            top5OverdueCustomers.length > 0 ? "lg:col-span-8" : "lg:col-span-12"
          }`}
        >
          {/* Customer List Header with Search & Filter */}
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-base text-slate-900 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-emerald-700" />
              <span>Daftar Kasbon Pelanggan</span>
            </h3>

            <Button
              type="button"
              variant={hideZeroBalance ? "secondary" : "outline"}
              size="sm"
              onClick={() => setHideZeroBalance(!hideZeroBalance)}
              className={`h-9 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                hideZeroBalance
                  ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                  : "bg-white text-slate-600 border-slate-200"
              }`}
            >
              <Filter className="w-3 h-3" />
              <span>{hideZeroBalance ? "Hanya Bersaldo" : "Semua"}</span>
            </Button>
          </div>

          {/* Search input */}
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
              <Search className="w-4 h-4" />
            </div>
            <Input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama atau nomor WA pelanggan..."
              className="h-11 w-full rounded-xl bg-white pl-9 pr-3 text-sm shadow-xs transition-all focus-visible:ring-emerald-500"
            />
          </div>

          {/* Quick filter pill if active */}
          {activeQuickFilter !== "all" && (
            <div className="flex items-center justify-between bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200 text-xs">
              <span className="text-emerald-900 font-semibold">
                Filter aktif:{" "}
                <strong>
                  {activeQuickFilter === "telat"
                    ? "Utang Telat"
                    : "Tempo Hari Ini"}
                </strong>
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setActiveQuickFilter("all")}
                className="h-8 text-xs font-bold text-emerald-700 hover:underline"
              >
                Reset Filter ✕
              </Button>
            </div>
          )}

          {/* Customer Cards Grid (1 col on mobile, 2 cols on md+) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {displayCustomers.length === 0 ? (
              <div className="md:col-span-2 text-center py-10 bg-white rounded-2xl border border-slate-200 p-6 space-y-2">
                <BookCheck className="w-8 h-8 text-emerald-600 mx-auto" />
                <p className="text-sm font-bold text-slate-700">
                  {hideZeroBalance && totalReceivables === 0
                    ? "Semua kasbon sudah lunas!"
                    : "Tidak ada data pelanggan yang sesuai"}
                </p>
                <p className="text-xs text-slate-400">
                  {customers.length === 0
                    ? "Mulai dengan menambah pelanggan pertama warung Anda."
                    : "Gunakan tombol di bawah untuk mencatat kasbon baru."}
                </p>
                {customers.length === 0 && (
                  <Button
                    type="button"
                    size="default"
                    onClick={onAddCustomerClick}
                    className="mt-3 rounded-xl text-xs font-bold text-white"
                  >
                    + Tambah Pelanggan
                  </Button>
                )}
              </div>
            ) : (
              displayCustomers.map((item) => (
                <button
                  key={item.customer.id}
                  onClick={() => onSelectCustomer(item.customer)}
                  className="w-full bg-white rounded-2xl p-4 border border-slate-200/90 shadow-xs hover:border-slate-300 hover:shadow-md card-hover active:scale-[0.99] transition-all flex items-center justify-between text-left min-h-[60px]"
                >
                  <div className="min-w-0 pr-3">
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-slate-900 text-base leading-tight truncate">
                        {item.customer.name}
                      </h4>
                    </div>

                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs text-slate-500 truncate">
                        {item.customer.whatsapp || "Tanpa WA"}
                      </span>
                      {item.maxOverdueDays > 0 && item.balance > 0 && (
                        <Badge variant="outline" className="h-auto shrink-0 rounded border-red-100 bg-red-50 px-1.5 py-0.5 text-[11px] font-bold text-red-600">
                          Telat {item.maxOverdueDays} hari
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <div
                        className={`font-black text-base leading-tight ${
                          item.balance > 0
                            ? "text-slate-900"
                            : "text-emerald-600 font-bold"
                        }`}
                      >
                        {formatRupiah(item.balance)}
                      </div>
                      <div className="mt-1">
                        <StatusBadge status={item.status} size="sm" />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (onQuickRecordDebt) {
                          onQuickRecordDebt(item.customer);
                        }
                      }}
                      title={`Catat utang cepat untuk ${item.customer.name}`}
                      className="p-2 ml-0.5 bg-emerald-50 hover:bg-emerald-100 active:scale-90 text-emerald-700 border border-emerald-200 rounded-xl flex items-center justify-center transition-all shadow-xs shrink-0"
                    >
                      <Plus className="w-4 h-4 stroke-[3]" />
                    </button>

                    <ChevronRight className="w-4 h-4 text-slate-300" />
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Right Column: Top 5 Oldest Overdue Customers (Takes 4 cols on desktop) */}
        {top5OverdueCustomers.length > 0 && (
          <div className="lg:col-span-4 space-y-3">
            <div className="bg-red-50/70 border border-red-200/90 rounded-2xl p-4 space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold text-red-900">
                  <AlertCircle className="w-4 h-4 text-red-600" />
                  <span>Prioritas Tagih: 5 Pelanggan Paling Telat</span>
                </div>
                <span className="text-[10px] text-red-700 bg-red-100 font-bold px-1.5 py-0.5 rounded-sm">
                  Mendesak
                </span>
              </div>

              <div className="divide-y divide-red-200/60">
                {top5OverdueCustomers.map((item, idx) => (
                  <button
                    key={item.customer.id}
                    onClick={() => onSelectCustomer(item.customer)}
                    className="w-full py-2.5 flex items-center justify-between text-left hover:bg-red-100/50 rounded-lg px-1 transition-colors group"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="flex items-center gap-1.5">
                        <span className="w-4 h-4 rounded-full bg-red-200 text-red-800 text-[10px] font-bold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <span className="font-bold text-sm text-slate-900 truncate group-hover:text-red-900">
                          {item.customer.name}
                        </span>
                      </div>
                      <div className="text-[11px] text-red-700 font-semibold pl-5">
                        Telat {item.maxOverdueDays} hari • Tempo:{" "}
                        {formatIndonesianDate(item.oldestOverdueDate)}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-black text-sm text-slate-900">
                        {formatRupiah(item.balance)}
                      </div>
                      <span className="text-[10px] text-emerald-700 font-bold group-hover:underline">
                        Tagih WA →
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
