import React from 'react';
import { AppLogo } from './AppLogo';

export const LoadingScreen: React.FC = () => {
  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-white px-6 text-center"
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col items-center gap-5 animate-renwas-fade-in">
        <AppLogo size={88} className="shadow-lg shadow-[#1D3C85]/20 rounded-[20px]" />

        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-[#1D3C85]">
            LAPORAN RENWAS
          </h1>
          <p className="text-sm font-bold tracking-wide text-[#EE6C2D]">
            APLIKASI BUATAN GIGIH
          </p>
        </div>

        <div className="mt-2 h-1.5 w-48 overflow-hidden rounded-full bg-slate-200">
          <div className="h-full w-20 rounded-full bg-[#1D3C85] animate-renwas-progress" />
        </div>

        <p className="text-xs font-medium text-slate-500">
          Memuat penyimpanan lokal perangkat...
        </p>
      </div>
    </div>
  );
};
