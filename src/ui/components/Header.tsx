import React, { useState, useEffect } from 'react';
import { ArrowLeft, Wifi, WifiOff } from 'lucide-react';
import { Button } from '../../components/ui/button';

interface HeaderProps {
  title?: string;
  subtitle?: string;
  hideBrandOnDesktop?: boolean;
  showBack?: boolean;
  showConnectionStatus?: boolean;
  onBack?: () => void;
  rightAction?: React.ReactNode;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  subtitle,
  hideBrandOnDesktop = false,
  showBack = false,
  showConnectionStatus = true,
  onBack,
  rightAction,
}) => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    if (!showConnectionStatus) return;

    let activeProbe: AbortController | null = null;

    const checkConnection = async () => {
      activeProbe?.abort();

      if (!navigator.onLine) {
        activeProbe = null;
        setIsOnline(false);
        return;
      }

      const controller = new AbortController();
      activeProbe = controller;
      const timeoutId = window.setTimeout(() => controller.abort(), 5000);

      try {
        // navigator.onLine can be true even when the app cannot reach its host.
        await fetch(window.location.href, {
          method: 'HEAD',
          cache: 'no-store',
          signal: controller.signal,
        });
        if (activeProbe === controller) setIsOnline(true);
      } catch {
        if (activeProbe === controller) setIsOnline(false);
      } finally {
        window.clearTimeout(timeoutId);
        if (activeProbe === controller) activeProbe = null;
      }
    };

    const handleOnline = () => {
      void checkConnection();
    };
    const handleOffline = () => {
      activeProbe?.abort();
      activeProbe = null;
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const intervalId = window.setInterval(() => {
      void checkConnection();
    }, 30000);
    void checkConnection();

    return () => {
      activeProbe?.abort();
      activeProbe = null;
      window.clearInterval(intervalId);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [showConnectionStatus]);

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-3 shadow-xs transition-all duration-200">
      <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {showBack && onBack ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onBack}
              aria-label="Kembali"
              className="-ml-2 shrink-0 rounded-full text-slate-700 transition-all hover:bg-slate-100 active:scale-95"
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
          ) : null}
          <div className={`min-w-0 ${hideBrandOnDesktop ? 'lg:hidden' : ''}`}>
            <h1 className="text-lg font-bold text-slate-900 truncate leading-tight">
              {!title || title === 'BukuBon' ? (
                <img
                  src="/brand/bukubon-wordmark.png"
                  alt="BukuBon"
                  className="h-auto w-[124px]"
                />
              ) : title}
            </h1>
            {subtitle ? (
              <p className="text-xs text-slate-500 truncate leading-tight mt-0.5">
                {subtitle}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {showConnectionStatus && (
            <div
              title={isOnline ? 'Terhubung ke aplikasi' : 'Offline - Data tersimpan lokal'}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors ${
                isOnline
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-amber-50 text-amber-900 border-amber-200'
              }`}
            >
              {isOnline ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <Wifi className="w-3 h-3 text-emerald-600" />
                  <span className="hidden xs:inline">Terhubung</span>
                </>
              ) : (
                <>
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                  <WifiOff className="w-3 h-3 text-amber-600" />
                  <span>Offline</span>
                </>
              )}
            </div>
          )}

          {rightAction}
        </div>
      </div>
    </header>
  );
};
