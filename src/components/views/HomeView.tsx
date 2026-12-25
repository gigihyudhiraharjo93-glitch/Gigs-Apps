import React from 'react';
import {
  ClipboardList,
  CalendarRange,
  FileCheck2,
  History,
  UserSquare2,
  DatabaseBackup,
  FileDown,
  Settings,
  ChevronRight,
  Paperclip,
} from 'lucide-react';
import type { AppSettings, AppView, MonthlyReport } from '../../types/renwas';
import { getMonthNameUpper } from '../../lib/dateUtils';
import { PWAInstallButton } from '../PWAInstallButton';

interface HomeViewProps {
  settings: AppSettings;
  report: MonthlyReport;
  totalMonths: number;
  onNavigate: (view: AppView) => void;
  onLoadSampleJune2026: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  settings,
  report,
  totalMonths,
  onNavigate,
  onLoadSampleJune2026,
}) => {
  const { identity } = settings;
  const monthLabel = getMonthNameUpper(report.month);
  const doneCount = report.entries.filter((e) => e.realisasi === 'YA').length;
  const photoCount = report.entries.reduce((sum, e) => sum + e.photos.length, 0);

  const menus: Array<{
    id: AppView;
    title: string;
    subtitle: string;
    meta: string;
    icon: React.FC<{ className?: string }>;
    accent: 'blue' | 'orange';
  }> = [
    {
      id: 'laporan',
      title: 'Laporan Harian',
      subtitle: 'Rencana kerja harian, realisasi YA/TIDAK, dan dokumentasi foto.',
      meta: `${report.entries.length} hari · ${doneCount} YA · ${photoCount} foto`,
      icon: ClipboardList,
      accent: 'blue',
    },
    {
      id: 'rooster',
      title: 'Rooster Dinasan',
      subtitle: 'Foto jadwal dinasan asli multi-halaman sesuai bulan laporan.',
      meta: `${report.roosterPhotos.length} halaman tersimpan`,
      icon: CalendarRange,
      accent: 'orange',
    },
    {
      id: 'hadir',
      title: 'Daftar Hadir',
      subtitle: 'Foto presensi kehadiran asli multi-halaman dari kamera/galeri.',
      meta: `${report.hadirPhotos.length} halaman tersimpan`,
      icon: FileCheck2,
      accent: 'blue',
    },
    {
      id: 'riwayat',
      title: 'Riwayat Laporan',
      subtitle: 'Buka, edit, hapus, atau salin rencana kerja bulan sebelumnya.',
      meta: `${totalMonths} arsip bulan`,
      icon: History,
      accent: 'orange',
    },
    {
      id: 'identitas',
      title: 'Identitas Petugas',
      subtitle: 'Nama, NIPP, jabatan, stasiun, kartu ID, dan tanda tangan.',
      meta: identity.nama || 'Belum diisi',
      icon: UserSquare2,
      accent: 'blue',
    },
    {
      id: 'backup',
      title: 'Backup dan Restore',
      subtitle: 'Simpan dan pulihkan seluruh database dan foto dalam file ZIP.',
      meta: 'Penyimpanan lokal offline',
      icon: DatabaseBackup,
      accent: 'orange',
    },
    {
      id: 'export',
      title: 'Export PDF',
      subtitle: 'Preview, download, bagikan, dan cetak PDF DATA DUKUNG RENWAS.',
      meta: `LAPORAN_RENWAS_${monthLabel}_${report.year}.pdf`,
      icon: FileDown,
      accent: 'blue',
    },
    {
      id: 'pengaturan',
      title: 'Pengaturan',
      subtitle: 'Format PDF, logo header, lampiran surat, dan penyimpanan.',
      meta: `${report.lampiranPhotos.length} lampiran aktif`,
      icon: Settings,
      accent: 'orange',
    },
  ];

  return (
    <div className="space-y-6 animate-renwas-fade-in">
      {/* Header Card */}
      <section className="overflow-hidden rounded-2xl bg-[#1D3C85] text-white shadow-sm">
        <div className="relative px-5 py-6 sm:px-8 sm:py-7">
          <div
            className="pointer-events-none absolute -right-8 -bottom-10 h-40 w-40 rounded-full bg-[#EE6C2D]/20"
            aria-hidden="true"
          />
          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="text-xs font-semibold tracking-wider text-[#FDBA94] uppercase">
                Periode Aktif · {monthLabel} {report.year}
              </p>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                {identity.nama || 'Petugas Renwas'}
              </h1>
              <p className="text-sm text-white/85">
                NIPP. {identity.nipp || '-'} · {identity.namaStasiun || 'Unit Kerja'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <PWAInstallButton compact />
              <button
                type="button"
                onClick={() => onNavigate('export')}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#EE6C2D] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#D45619] whitespace-nowrap cursor-pointer"
              >
                <FileDown className="h-4 w-4 shrink-0" />
                Export PDF
              </button>
            </div>
          </div>

          <div className="relative mt-6 grid grid-cols-2 gap-4 border-t border-white/15 pt-4 sm:grid-cols-4">
            <div>
              <p className="text-xs text-white/70">Laporan Harian</p>
              <p className="mt-0.5 text-xl font-bold tabular-nums">{report.entries.length} Hari</p>
            </div>
            <div>
              <p className="text-xs text-white/70">Realisasi YA</p>
              <p className="mt-0.5 text-xl font-bold tabular-nums">{doneCount}</p>
            </div>
            <div>
              <p className="text-xs text-white/70">Dokumentasi Foto</p>
              <p className="mt-0.5 text-xl font-bold tabular-nums">{photoCount}</p>
            </div>
            <div>
              <p className="text-xs text-white/70">Rooster / Hadir</p>
              <p className="mt-0.5 text-xl font-bold tabular-nums">
                {report.roosterPhotos.length} / {report.hadirPhotos.length}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Starter Prompt only when current month has zero entries */}
      {report.entries.length === 0 && (
        <div className="flex flex-col gap-3 rounded-xl border border-[#EE6C2D]/35 bg-[#FFF3EC] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold text-slate-900">
              Laporan {monthLabel} {report.year} masih kosong
            </p>
            <p className="text-xs text-slate-700">
              Mulai input di menu Laporan Harian atau muat contoh format referensi Juni 2026 untuk uji coba cepat.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onLoadSampleJune2026}
              className="min-h-[42px] rounded-lg border border-[#1D3C85] bg-white px-4 py-2 text-xs font-semibold text-[#1D3C85] hover:bg-[#EFF3FB] cursor-pointer whitespace-nowrap"
            >
              Muat Contoh Juni 2026
            </button>
            <button
              type="button"
              onClick={() => onNavigate('laporan')}
              className="min-h-[42px] rounded-lg bg-[#1D3C85] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142A60] cursor-pointer whitespace-nowrap"
            >
              Isi Laporan Baru
            </button>
          </div>
        </div>
      )}

      {/* 8 Main Menus Grid */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">Menu Utama</h2>
          <span className="text-xs font-medium text-slate-500">
            8 Modul · Offline Lokal
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {menus.map((item, idx) => {
            const Icon = item.icon;
            const iconBoxClass =
              item.accent === 'orange'
                ? 'bg-[#FFF3EC] text-[#EE6C2D]'
                : 'bg-[#EFF3FB] text-[#1D3C85]';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-[#1D3C85]/50 hover:bg-slate-50/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D3C85] cursor-pointer min-h-[136px]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${iconBoxClass}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-bold tabular-nums text-slate-400">
                    {idx + 1}.
                  </span>
                </div>

                <div className="mt-3 space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <h3 className="text-sm font-bold text-slate-900 group-hover:text-[#1D3C85]">
                      {item.title}
                    </h3>
                    <ChevronRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-[#1D3C85]" />
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">{item.subtitle}</p>
                </div>

                <p className="mt-3 truncate border-t border-slate-100 pt-2 text-[11px] font-medium text-slate-500">
                  {item.meta}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Subtle shortcut strip for Lampiran Surat */}
      <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
            <Paperclip className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">
              Lampiran Surat Sakit / Cuti / Diklat
            </p>
            <p className="text-xs text-slate-600">
              {report.lampiranPhotos.length > 0
                ? `${report.lampiranPhotos.length} dokumen akan ditambahkan di halaman akhir PDF.`
                : 'Halaman lampiran otomatis disembunyikan dari PDF jika belum ada dokumen.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('export')}
          className="min-h-[40px] self-start rounded-lg px-3.5 py-2 text-xs font-semibold text-[#1D3C85] hover:bg-[#EFF3FB] sm:self-center cursor-pointer whitespace-nowrap"
        >
          Kelola di Export / Pengaturan
        </button>
      </div>
    </div>
  );
};
