import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Customer, DebtEntry, Store } from "./data/models";
import { storeRepository } from "./data/repositories/storeRepository";
import { customerRepository } from "./data/repositories/customerRepository";
import { debtRepository } from "./data/repositories/debtRepository";
import { reminderRepository } from "./data/repositories/reminderRepository";
import { Header } from "./ui/components/Header";
import { BottomNav } from "./ui/components/BottomNav";
import type { NavTab } from "./ui/components/navigationItems";
import { DesktopSidebar } from "./ui/components/DesktopSidebar";
import { Snackbar, SnackbarMessage } from "./ui/components/Snackbar";
import { OnboardingScreen } from "./ui/screens/OnboardingScreen";
import { HomeScreen } from "./ui/screens/HomeScreen";
import { CustomerListScreen } from "./ui/screens/CustomerListScreen";
import { CustomerDetailScreen } from "./ui/screens/CustomerDetailScreen";
import { CustomerFormScreen } from "./ui/screens/CustomerFormScreen";
import { RecordDebtScreen } from "./ui/screens/RecordDebtScreen";
import { RecordPaymentScreen } from "./ui/screens/RecordPaymentScreen";
import { RemindersScreen } from "./ui/screens/RemindersScreen";
import { SettingsScreen } from "./ui/screens/SettingsScreen";
import { CustomerPortalScreen } from "./ui/screens/CustomerPortalScreen";
import { formatRupiah } from "./features/logic/moneyFormatter";
import { getTodayDateString } from "./features/logic/debtStatus";

export function App() {
  const [store, setStore] = useState<Store | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [allDebts, setAllDebts] = useState<DebtEntry[]>([]);
  const [loading, setLoading] = useState(true);

  // Navigation State
  const [activeTab, setActiveTab] = useState<NavTab>("home");
  const [currentView, setCurrentView] = useState<
    | "main"
    | "customer_detail"
    | "customer_form"
    | "record_debt"
    | "record_payment"
    | "portal_preview"
  >("main");

  // Context for detail/forms
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(
    null
  );
  const [activeActionModal, setActiveActionModal] = useState<
    "record_debt" | "record_payment" | null
  >(null);
  const [customerDetailRefreshKey, setCustomerDetailRefreshKey] = useState(0);
  const [portalToken, setPortalToken] = useState<string>("");

  // Global Snackbar
  const [snackbar, setSnackbar] = useState<SnackbarMessage | null>(null);

  // Stats for sidebar badges
  const today = getTodayDateString();
  const overdueCount = useMemo(() => {
    return allDebts.filter(
      (d) => !d.voided && d.remaining > 0 && d.dueDate < today
    ).length;
  }, [allDebts, today]);

  const [scheduledReminderCount, setScheduledReminderCount] = useState(0);

  // Hash route detector for customer portal (/p/:token)
  const [hashToken, setHashToken] = useState<string | null>(() => {
    const hash = window.location.hash;
    const match = hash.match(/#\/p\/([a-zA-Z0-9_-]+)/);
    return match ? match[1] : null;
  });

  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash;
      const match = hash.match(/#\/p\/([a-zA-Z0-9_-]+)/);
      setHashToken(match ? match[1] : null);
    };

    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  // Load database state
  const loadAppState = useCallback(async () => {
    try {
      const s = await storeRepository.getStore();
      setStore(s);

      const c = await customerRepository.getAllCustomers();
      setCustomers(c);

      const d = await debtRepository.getAllDebts(true);
      setAllDebts(d);

      const reminders = await reminderRepository.getAllReminders();
      setScheduledReminderCount(
        reminders.filter((r) => r.status === "scheduled").length
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAppState();
  }, [loadAppState]);

  const showSnackbar = (
    message: string,
    type: "success" | "error" | "info" = "success",
    actionLabel?: string,
    onAction?: () => void
  ) => {
    setSnackbar({
      id: crypto.randomUUID(),
      type,
      message,
      actionLabel,
      onAction,
    });
  };

  // If visiting directly via WhatsApp link #/p/:token
  if (hashToken) {
    return (
      <CustomerPortalScreen
        token={hashToken}
        onExitPortal={() => {
          window.location.hash = "";
          setHashToken(null);
        }}
      />
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="text-center space-y-3">
          <div className="animate-spin w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full mx-auto" />
          <p className="text-sm font-semibold text-slate-600">
            Memuat BukuBon...
          </p>
        </div>
      </div>
    );
  }

  // If no store or onboarding not done
  if (!store || !store.onboardingDone) {
    return (
      <OnboardingScreen
        onComplete={(newStore) => {
          setStore(newStore);
          loadAppState();
        }}
      />
    );
  }

  // Subview content renderer
  const renderCurrentView = () => {
    if (currentView === "portal_preview" && portalToken) {
      return (
        <CustomerPortalScreen
          token={portalToken}
          onExitPortal={() => setCurrentView("customer_detail")}
        />
      );
    }

    if (currentView === "customer_form") {
      return (
        <CustomerFormScreen
          customer={selectedCustomer}
          store={store}
          onSave={(saved) => {
            setSelectedCustomer(saved);
            setCurrentView("customer_detail");
            loadAppState();
            showSnackbar(
              selectedCustomer
                ? "Perubahan pelanggan berhasil disimpan!"
                : "Pelanggan baru berhasil ditambahkan!"
            );
          }}
          onCancel={() => {
            setCurrentView(selectedCustomer ? "customer_detail" : "main");
          }}
        />
      );
    }

    if (currentView === "customer_detail" && selectedCustomer) {
      return (
        <CustomerDetailScreen
          key={customerDetailRefreshKey}
          customerId={selectedCustomer.id}
          store={store}
          onBack={() => {
            setSelectedCustomer(null);
            setCurrentView("main");
            loadAppState();
          }}
          onEditCustomer={(c) => {
            setSelectedCustomer(c);
            setCurrentView("customer_form");
          }}
          onRecordDebt={(c) => {
            setSelectedCustomer(c);
            setActiveActionModal("record_debt");
          }}
          onRecordPayment={(c) => {
            setSelectedCustomer(c);
            setActiveActionModal("record_payment");
          }}
          onOpenPortal={(token) => {
            setPortalToken(token);
            setCurrentView("portal_preview");
          }}
          onShowSnackbar={(msg, type) => showSnackbar(msg, type || "success")}
        />
      );
    }

    if (currentView === "record_debt") {
      return (
        <RecordDebtScreen
          initialCustomer={selectedCustomer}
          customers={customers}
          allDebts={allDebts}
          store={store}
          onSuccess={async (debt, cust, undoCallback) => {
            await loadAppState();
            setCurrentView("main");
            showSnackbar(
              `Utang ${formatRupiah(debt.amount)} untuk ${cust.name} berhasil dicatat!`,
              "success",
              "Batalkan",
              async () => {
                await undoCallback();
                await loadAppState();
                showSnackbar("Pencatatan kasbon berhasil dibatalkan (Undo).");
              }
            );
          }}
          onCancel={() =>
            setCurrentView(selectedCustomer ? "customer_detail" : "main")
          }
        />
      );
    }

    if (currentView === "record_payment") {
      return (
        <RecordPaymentScreen
          initialCustomer={selectedCustomer}
          customers={customers}
          allDebts={allDebts}
          store={store}
          onSuccess={async (payment, remaining, undoCallback) => {
            await loadAppState();
            setCurrentView("main");
            const isLunas = remaining === 0;
            showSnackbar(
              isLunas
                ? `Pembayaran ${formatRupiah(payment.amount)} berhasil! Pelanggan telah LUNAS.`
                : `Pembayaran ${formatRupiah(payment.amount)} berhasil dicatat (Sisa ${formatRupiah(remaining)}).`,
              "success",
              "Batalkan",
              async () => {
                await undoCallback();
                await loadAppState();
                showSnackbar("Pembayaran berhasil dibatalkan (Undo).");
              }
            );
          }}
          onCancel={() =>
            setCurrentView(selectedCustomer ? "customer_detail" : "main")
          }
        />
      );
    }

    // Default: Main Tabs
    switch (activeTab) {
      case "home":
        return (
          <HomeScreen
            store={store}
            customers={customers}
            allDebts={allDebts}
            onSelectCustomer={(c) => {
              setSelectedCustomer(c);
              setCurrentView("customer_detail");
            }}
            onAddCustomerClick={() => {
              setSelectedCustomer(null);
              setCurrentView("customer_form");
            }}
            onRecordDebtClick={() => {
              setSelectedCustomer(null);
              setCurrentView("record_debt");
            }}
            onQuickRecordDebt={(c) => {
              setSelectedCustomer(c);
              setCurrentView("record_debt");
            }}
          />
        );
      case "customers":
        return (
          <CustomerListScreen
            customers={customers}
            allDebts={allDebts}
            store={store}
            onSelectCustomer={(c) => {
              setSelectedCustomer(c);
              setCurrentView("customer_detail");
            }}
            onAddCustomerClick={() => {
              setSelectedCustomer(null);
              setCurrentView("customer_form");
            }}
          />
        );
      case "reminders":
        return (
          <RemindersScreen
            store={store}
            customers={customers}
            allDebts={allDebts}
            onShowSnackbar={(msg, type) => showSnackbar(msg, type || "success")}
          />
        );
      case "settings":
        return (
          <SettingsScreen
            store={store}
            onStoreUpdated={(updated) => setStore(updated)}
            onDataReloadNeeded={loadAppState}
            onShowSnackbar={(msg, type) => showSnackbar(msg, type || "success")}
          />
        );
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex antialiased lg:h-screen lg:min-h-0 lg:overflow-hidden">
      <DesktopSidebar
        store={store}
        activeTab={activeTab}
        onTabChange={(tab) => {
          setCurrentView("main");
          setActiveTab(tab);
        }}
        onRecordDebtClick={() => {
          setSelectedCustomer(null);
          setCurrentView("record_debt");
        }}
        overdueCount={overdueCount}
        reminderCount={scheduledReminderCount}
        customerCount={customers.length}
      />

      <div className="flex-1 min-w-0 min-h-screen flex flex-col overflow-x-hidden lg:h-full lg:min-h-0">
        <Header
          title="BukuBon"
          subtitle={store.name}
          hideBrandOnDesktop
        />

        <main className="min-h-0 flex-1 overflow-y-auto">{renderCurrentView()}</main>

        {currentView === "main" && (
          <BottomNav
            activeTab={activeTab}
            onTabChange={(tab) => setActiveTab(tab)}
            onRecordDebtClick={() => {
              setSelectedCustomer(null);
              setCurrentView("record_debt");
            }}
          />
        )}

        <Snackbar snackbar={snackbar} onClose={() => setSnackbar(null)} />
      </div>

      {activeActionModal && currentView === "customer_detail" && selectedCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={
              activeActionModal === "record_debt"
                ? "Catat utang"
                : "Catat pembayaran"
            }
            className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-2xl bg-slate-50 shadow-2xl"
          >
            {activeActionModal === "record_debt" ? (
              <RecordDebtScreen
                initialCustomer={selectedCustomer}
                isModal
                customers={customers}
                allDebts={allDebts}
                store={store}
                onSuccess={async (debt, cust, undoCallback) => {
                  await loadAppState();
                  setActiveActionModal(null);
                  setCustomerDetailRefreshKey((key) => key + 1);
                  showSnackbar(
                    `Utang ${formatRupiah(debt.amount)} untuk ${cust.name} berhasil dicatat!`,
                    "success",
                    "Batalkan",
                    async () => {
                      await undoCallback();
                      await loadAppState();
                      setCustomerDetailRefreshKey((key) => key + 1);
                      showSnackbar("Pencatatan kasbon berhasil dibatalkan (Undo).");
                    }
                  );
                }}
                onCancel={() => setActiveActionModal(null)}
              />
            ) : (
              <RecordPaymentScreen
                initialCustomer={selectedCustomer}
                isModal
                customers={customers}
                allDebts={allDebts}
                store={store}
                onSuccess={async (payment, remaining, undoCallback) => {
                  await loadAppState();
                  setActiveActionModal(null);
                  setCustomerDetailRefreshKey((key) => key + 1);
                  const isLunas = remaining === 0;
                  showSnackbar(
                    isLunas
                      ? `Pembayaran ${formatRupiah(payment.amount)} berhasil! Pelanggan telah LUNAS.`
                      : `Pembayaran ${formatRupiah(payment.amount)} berhasil dicatat (Sisa ${formatRupiah(remaining)}).`,
                    "success",
                    "Batalkan",
                    async () => {
                      await undoCallback();
                      await loadAppState();
                      setCustomerDetailRefreshKey((key) => key + 1);
                      showSnackbar("Pembayaran berhasil dibatalkan (Undo).");
                    }
                  );
                }}
                onCancel={() => setActiveActionModal(null)}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
