import React, { useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="w-full flex items-center justify-center gap-2 rounded-lg bg-[var(--j-accent)] px-4 py-2 text-xs font-semibold text-[var(--j-on-accent)] hover:bg-[var(--j-accent-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" />
        Install Offline App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="w-full flex items-center justify-center gap-2 rounded-lg border border-[var(--j-border)] bg-[var(--j-surface)] px-4 py-2 text-xs font-medium text-slate-200 hover:bg-[var(--j-surface-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Install on iOS
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
            <div className="w-full max-w-sm rounded-xl border border-[var(--j-border)] bg-[var(--j-surface)] p-6">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-100">
                  Install TRAVIS on iPhone or iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close guide"
                  className="p-1 text-slate-400 hover:text-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                1. Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.
                <br />
                2. Scroll down and select <strong>Add to Home Screen</strong>.
                <br />
                3. Launch from your home screen for full offline access.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-lg bg-[var(--j-accent)] py-2 text-xs font-semibold text-[var(--j-on-accent)] hover:bg-[var(--j-accent-hover)] transition-colors cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

interface OfflineBannerProps {
  forceOffline?: boolean;
  onDisableOffline?: () => void;
}

export const OfflineBanner: React.FC<OfflineBannerProps> = ({
  forceOffline = false,
  onDisableOffline,
}) => {
  const isOnline = useOnlineStatus();

  if (isOnline && !forceOffline) return null;

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--j-accent-border)] bg-[var(--j-accent-soft)] px-6 py-2 text-xs font-medium text-slate-200"
    >
      <div className="flex items-center gap-2">
        <WifiOff className="w-3.5 h-3.5 text-[var(--j-accent)] shrink-0" />
        <span>
          {!isOnline
            ? 'Offline Mode active — No internet detected. TRAVIS is running 100% locally.'
            : 'Offline Mode active — Zero-network local execution enabled (Cloud requests paused).'}
        </span>
      </div>
      {isOnline && forceOffline && onDisableOffline && (
        <button
          type="button"
          onClick={onDisableOffline}
          className="text-[var(--j-accent-text)] hover:text-white underline underline-offset-4 whitespace-nowrap cursor-pointer"
        >
          Go Online
        </button>
      )}
    </div>
  );
};
