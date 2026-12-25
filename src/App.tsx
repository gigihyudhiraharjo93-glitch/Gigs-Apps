/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Home,
  ClipboardList,
  CalendarRange,
  FileDown,
  CheckCircle2,
  AlertCircle,
  Info,
} from 'lucide-react';
import type { AppSettings, AppView, MonthlyReport, PhotoRef } from './types/renwas';
import {
  deleteReportById,
  loadAllReports,
  loadReport,
  loadSettings,
  saveReport,
  saveSettings,
} from './lib/db';
import { getMonthNameUpper } from './lib/dateUtils';
import { buildSampleJune2026Report } from './lib/sampleData';
import { LoadingScreen } from './components/LoadingScreen';
import { AppLogo } from './components/AppLogo';
import { HomeView } from './components/views/HomeView';
import { LaporanHarianView } from './components/views/LaporanHarianView';
import { DocumentModuleView } from './components/views/DocumentModuleView';
import { RiwayatView, clonePlansIntoNewMonth } from './components/views/RiwayatView';
import { IdentitasView } from './components/views/IdentitasView';
import { BackupView } from './components/views/BackupView';
import { ExportPdfView } from './components/views/ExportPdfView';
import { PengaturanView } from './components/views/PengaturanView';

interface ToastState {
  message: string;
  type: 'success' | 'error' | 'info';
}

const VIEW_TITLES: Record<AppView, string> = {
  home: 'LAPORAN RENWAS',
  laporan: 'Laporan Harian',
  rooster: 'Rooster Dinasan',
  hadir: 'Daftar Hadir',
  riwayat: 'Riwayat Laporan',
  identitas: 'Identitas Petugas',
  backup: 'Backup dan Restore',
  export: 'Export PDF',
  pengaturan: 'Pengaturan',
};

export default function App() {
  const [booting, setBooting] = useState(true);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [activeReport, setActiveReport] = useState<MonthlyReport | null>(null);
  const [allReports, setAllReports] = useState<MonthlyReport[]>([]);
  const [view, setView] = useState<AppView>('home');
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback(
    (message: string, type: 'success' | 'error' | 'info' = 'success') => {
      setToast({ message, type });
    },
    [],
  );

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const hydrateFromDb = useCallback(async () => {
    const loadedSettings = await loadSettings();
    const loadedReport = await loadReport(
      loadedSettings.identity.activeYear,
      loadedSettings.identity.activeMonth,
    );
    const loadedAll = await loadAllReports();
    setSettings(loadedSettings);
    setActiveReport(loadedReport);
    setAllReports(loadedAll);
  }, []);

  useEffect(() => {
    let mounted = true;
    const start = Date.now();
    hydrateFromDb()
      .catch((err) => {
        console.error(err);
        showToast('Gagal memuat database lokal.', 'error');
      })
      .finally(() => {
        const elapsed = Date.now() - start;
        const remain = Math.max(0, 950 - elapsed);
        window.setTimeout(() => {
          if (mounted) setBooting(false);
        }, remain);
      });
    return () => {
      mounted = false;
    };
  }, [hydrateFromDb, showToast]);

  const handleUpdateReport = useCallback(async (updated: MonthlyReport) => {
    await saveReport(updated);
    setActiveReport(updated);
    setAllReports((prev) => {
      const others = prev.filter((r) => r.id !== updated.id);
      return [updated, ...others].sort((a, b) => b.id.localeCompare(a.id));
    });
  }, []);

  const handleSwitchPeriod = useCallback(
    async (year: number, month: number, nextView?: AppView) => {
      if (!settings) return;
      const rep = await loadReport(year, month);
      const nextSettings: AppSettings = {
        ...settings,
        identity: { ...settings.identity, activeYear: year, activeMonth: month },
        updatedAt: Date.now(),
      };
      await saveSettings(nextSettings);
      const all = await loadAllReports();
      setSettings(nextSettings);
      setActiveReport(rep);
      setAllReports(all);
      if (nextView) setView(nextView);
    },
    [settings],
  );

  const handleSaveSettings = useCallback(
    async (next: AppSettings, switchPeriod = false) => {
      await saveSettings(next);
      setSettings(next);
      if (switchPeriod) {
        const rep = await loadReport(next.identity.activeYear, next.identity.activeMonth);
        const all = await loadAllReports();
        setActiveReport(rep);
        setAllReports(all);
      }
    },
    [],
  );

  const handleDeleteReport = useCallback(
    async (id: string) => {
      await deleteReportById(id);
      const remaining = await loadAllReports();
      setAllReports(remaining);
      if (activeReport?.id === id) {
        if (remaining.length > 0) {
          const fallback = remaining[0];
          setActiveReport(fallback);
          if (settings) {
            const nextSettings: AppSettings = {
              ...settings,
              identity: {
                ...settings.identity,
                activeMonth: fallback.month,
                activeYear: fallback.year,
              },
              updatedAt: Date.now(),
            };
            await saveSettings(nextSettings);
            setSettings(nextSettings);
          }
        } else if (settings) {
          const fresh = await loadReport(
            settings.identity.activeYear,
            settings.identity.activeMonth,
          );
          setActiveReport(fresh);
          setAllReports([fresh]);
        }
      }
      showToast('Arsip laporan bulanan telah dihapus.');
    },
    [activeReport, settings, showToast],
  );

  const handleCreateOrCopyReport = useCallback(
    async (targetYear: number, targetMonth: number, source?: MonthlyReport) => {
      if (!settings) return;
      if (source) {
        const cloned = clonePlansIntoNewMonth(source, targetYear, targetMonth);
        await saveReport(cloned);
        const nextSettings: AppSettings = {
          ...settings,
          identity: {
            ...settings.identity,
            activeYear: targetYear,
            activeMonth: targetMonth,
          },
          updatedAt: Date.now(),
        };
        await saveSettings(nextSettings);
        const all = await loadAllReports();
        setSettings(nextSettings);
        setActiveReport(cloned);
        setAllReports(all);
        setView('laporan');
        showToast(
          `Rencana kerja disalin ke ${getMonthNameUpper(targetMonth)} ${targetYear}.`,
        );
      } else {
        await handleSwitchPeriod(targetYear, targetMonth, 'laporan');
        showToast(`Membuka periode ${getMonthNameUpper(targetMonth)} ${targetYear}.`);
      }
    },
    [settings, handleSwitchPeriod, showToast],
  );

  const handleLoadSampleJune2026 = useCallback(async () => {
    if (!settings) return;
    const sample = buildSampleJune2026Report();
    await saveReport(sample);
    const nextSettings: AppSettings = {
      ...settings,
      identity: {
        ...settings.identity,
        nama: settings.identity.nama || 'GALIH SAHARA',
        nipp: settings.identity.nipp || '56071',
        jabatan:
          settings.identity.jabatan ||
          'SPV PERKA DAN YAN STASIUN BESAR C TULUNGAGUNG',
        jabatanLengkapCoverLine1:
          settings.identity.jabatanLengkapCoverLine1 ||
          'SPV PERKA DAN YAN STASIUN BESAR C',
        jabatanLengkapCoverLine2:
          settings.identity.jabatanLengkapCoverLine2 || 'TULUNGAGUNG',
        unitOrganisasi: settings.identity.unitOrganisasi || 'DAOP VII MADIUN',
        namaStasiun: settings.identity.namaStasiun || 'STASIUN BESAR C TULUNGAGUNG',
        activeMonth: 6,
        activeYear: 2026,
      },
      updatedAt: Date.now(),
    };
    await saveSettings(nextSettings);
    const all = await loadAllReports();
    setSettings(nextSettings);
    setActiveReport(sample);
    setAllReports(all);
    setView('laporan');
    showToast('Contoh format laporan Juni 2026 berhasil dimuat (30 hari).');
  }, [settings, showToast]);

  const handleUpdatePhotos = useCallback(
    async (field: 'roosterPhotos' | 'hadirPhotos' | 'lampiranPhotos', nextPhotos: PhotoRef[]) => {
      if (!activeReport) return;
      await handleUpdateReport({
        ...activeReport,
        [field]: nextPhotos,
      });
    },
    [activeReport, handleUpdateReport],
  );

  if (booting || !settings || !activeReport) {
    return <LoadingScreen />;
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#f4f6fa] text-slate-900">
      {/* Top Bar Contract: Single row, crisp brand / concise nav / 1 primary action */}
      <header className="sticky top-0 z-30 h-14 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:gap-8">
          {/* Zone 1: Brand or Back + View Title */}
          <div className="flex min-w-0 items-center gap-2.5">
            {view !== 'home' ? (
              <button
                type="button"
                onClick={() => setView('home')}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#1D3C85] hover:bg-[#EFF3FB] cursor-pointer"
                aria-label="Kembali ke Menu Utama"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            ) : (
              <AppLogo size={32} className="shrink-0" />
            )}
            <button
              type="button"
              onClick={() => setView('home')}
              className="truncate text-base font-bold tracking-tight text-[#1D3C85] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {view === 'home' ? 'LAPORAN RENWAS' : VIEW_TITLES[view]}
            </button>
          </div>

          {/* Zone 2: Clean Desktop Navigation Links */}
          <nav className="hidden items-center gap-5 text-sm font-medium text-slate-600 md:flex">
            {(
              [
                ['home', 'Beranda'],
                ['laporan', 'Harian'],
                ['rooster', 'Rooster'],
                ['hadir', 'Daftar Hadir'],
                ['riwayat', 'Riwayat'],
              ] as Array<[AppView, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setView(id)}
                className={`whitespace-nowrap shrink-0 border-b-2 py-1 transition-colors cursor-pointer ${
                  view === id
                    ? 'border-[#EE6C2D] font-semibold text-[#1D3C85]'
                    : 'border-transparent hover:text-[#1D3C85]'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <button
            type="button"
            onClick={() => setView('export')}
            className="flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg bg-[#EE6C2D] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#D45619] whitespace-nowrap cursor-pointer"
          >
            <FileDown className="h-4 w-4 shrink-0" />
            Export PDF
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 pb-24 sm:px-6 md:pb-10">
        {view === 'home' && (
          <HomeView
            settings={settings}
            report={activeReport}
            totalMonths={allReports.length}
            onNavigate={setView}
            onLoadSampleJune2026={() => void handleLoadSampleJune2026()}
          />
        )}

        {view === 'laporan' && (
          <LaporanHarianView
            report={activeReport}
            settings={settings}
            onUpdateReport={handleUpdateReport}
            onToast={showToast}
          />
        )}

        {view === 'rooster' && (
          <DocumentModuleView
            title="Rooster Dinasan"
            description="Unggah foto dokumen asli jadwal dinasan (mendukung beberapa halaman & pemilihan bulan/tahun)."
            emptyHint="Belum ada foto Rooster Dinasan untuk bulan ini"
            report={activeReport}
            photos={activeReport.roosterPhotos}
            onSwitchPeriod={(y, m) => handleSwitchPeriod(y, m)}
            onUpdatePhotos={(next) => handleUpdatePhotos('roosterPhotos', next)}
            onToast={showToast}
          />
        )}

        {view === 'hadir' && (
          <DocumentModuleView
            title="Daftar Hadir / Presensi"
            description="Unggah foto dokumen asli presensi kehadiran dari kamera atau galeri (multi-halaman)."
            emptyHint="Belum ada foto Daftar Hadir untuk bulan ini"
            report={activeReport}
            photos={activeReport.hadirPhotos}
            onSwitchPeriod={(y, m) => handleSwitchPeriod(y, m)}
            onUpdatePhotos={(next) => handleUpdatePhotos('hadirPhotos', next)}
            onToast={showToast}
          />
        )}

        {view === 'riwayat' && (
          <RiwayatView
            reports={allReports}
            activeReportId={activeReport.id}
            onOpenReport={(y, m) => handleSwitchPeriod(y, m, 'laporan')}
            onDeleteReport={handleDeleteReport}
            onCreateOrCopyReport={handleCreateOrCopyReport}
            onToast={showToast}
          />
        )}

        {view === 'identitas' && (
          <IdentitasView
            settings={settings}
            onSaveSettings={handleSaveSettings}
            onToast={showToast}
          />
        )}

        {view === 'backup' && (
          <BackupView onRestored={hydrateFromDb} onToast={showToast} />
        )}

        {view === 'export' && (
          <ExportPdfView
            report={activeReport}
            settings={settings}
            onUpdateSettings={(next) => handleSaveSettings(next, false)}
            onSwitchPeriod={(y, m) => handleSwitchPeriod(y, m)}
            onUpdateLampiran={(next) => handleUpdatePhotos('lampiranPhotos', next)}
            onToast={showToast}
          />
        )}

        {view === 'pengaturan' && (
          <PengaturanView
            settings={settings}
            onSaveSettings={(next) => handleSaveSettings(next, false)}
            onLoadSampleJune2026={() => void handleLoadSampleJune2026()}
            onToast={showToast}
          />
        )}
      </main>

      {/* Quiet Footer (Desktop) */}
      <footer className="hidden border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500 md:block">
        <span className="font-semibold text-[#1D3C85]">LAPORAN RENWAS</span>
        <span className="mx-2" aria-hidden="true">·</span>
        <span className="font-semibold text-[#EE6C2D]">APLIKASI BUATAN GIGIH</span>
        <span className="mx-2" aria-hidden="true">·</span>
        <span>Penyimpanan 100% Offline di Perangkat</span>
      </footer>

      {/* Mobile Bottom Thumb-Zone Navigation Bar (md:hidden) */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe md:hidden"
        aria-label="Navigasi Utama"
      >
        <div className="grid h-14 grid-cols-4 items-center">
          {(
            [
              ['home', 'Menu', Home],
              ['laporan', 'Harian', ClipboardList],
              ['rooster', 'Rooster', CalendarRange],
              ['export', 'PDF', FileDown],
            ] as Array<[AppView, string, React.FC<{ className?: string }>]>
          ).map(([id, label, Icon]) => {
            const active = view === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setView(id)}
                className={`flex h-full flex-col items-center justify-center gap-0.5 text-[11px] transition-colors cursor-pointer ${
                  active ? 'font-bold text-[#1D3C85]' : 'font-medium text-slate-500'
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? 'text-[#EE6C2D]' : ''}`} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast Notification */}
      {toast && (
        <div
          className="fixed bottom-20 left-1/2 z-[70] flex max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-xs font-medium text-white shadow-lg md:bottom-6 animate-renwas-fade-in"
          role="status"
          aria-live="polite"
        >
          {toast.type === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />}
          {toast.type === 'error' && <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />}
          {toast.type === 'info' && <Info className="h-4 w-4 shrink-0 text-sky-400" />}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
