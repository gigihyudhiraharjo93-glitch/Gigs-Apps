import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-[#EE6C2D] font-semibold text-white transition-colors hover:bg-[#D45619] whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-3.5 py-1.5 text-xs' : 'px-4 py-2 text-sm'
        }`}
      >
        <Download className="h-4 w-4 shrink-0" />
        Pasang di HP
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-[#1D3C85] bg-white font-semibold text-[#1D3C85] transition-colors hover:bg-[#EFF3FB] whitespace-nowrap shrink-0 cursor-pointer ${
            compact ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm'
          }`}
        >
          <Download className="h-4 w-4 shrink-0" />
          Pasang Aplikasi
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="text-base font-bold text-slate-900">
                Pasang ke Layar Utama
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">
                1. Ketuk tombol <strong>Bagikan (Share)</strong> pada browser.<br />
                2. Pilih <strong>Tambahkan ke Layar Utama</strong>.<br />
                3. Setelah terpasang, aplikasi dapat dibuka penuh dan tetap berjalan offline.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 min-h-[44px] w-full rounded-lg bg-[#1D3C85] py-2 text-sm font-semibold text-white hover:bg-[#142A60] cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
