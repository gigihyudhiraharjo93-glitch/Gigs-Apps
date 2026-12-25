import React, { useState } from 'react';
import {
  FolderOpen,
  Copy,
  Trash2,
  Plus,
  CheckCircle2,
  Camera,
  CalendarRange,
} from 'lucide-react';
import type { MonthlyReport } from '../../types/renwas';
import {
  INDONESIAN_MONTHS_TITLE,
  getDaysInMonth,
  getIndonesianDayName,
  getMonthNameUpper,
  makeISODate,
  makeReportId,
  sortEntriesByDate,
  uid,
} from '../../lib/dateUtils';
import { ConfirmModal } from '../ConfirmModal';

interface RiwayatViewProps {
  reports: MonthlyReport[];
  activeReportId: string;
  onOpenReport: (year: number, month: number) => Promise<void>;
  onDeleteReport: (id: string) => Promise<void>;
  onCreateOrCopyReport: (targetYear: number, targetMonth: number, source?: MonthlyReport) => Promise<void>;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const RiwayatView: React.FC<RiwayatViewProps> = ({
  reports,
  activeReportId,
  onOpenReport,
  onDeleteReport,
  onCreateOrCopyReport,
  onToast,
}) => {
  const [newMonth, setNewMonth] = useState(new Date().getMonth() + 1);
  const [newYear, setNewYear] = useState(new Date().getFullYear());
  const [copySource, setCopySource] = useState<MonthlyReport | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MonthlyReport | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);

  const years = Array.from({ length: 11 }, (_, i) => new Date().getFullYear() - 3 + i);

  const handleOpenCopyModal = (source: MonthlyReport) => {
    const nextMonth = source.month === 12 ? 1 : source.month + 1;
    const nextYear = source.month === 12 ? source.year + 1 : source.year;
    setNewMonth(nextMonth);
    setNewYear(nextYear);
    setCopySource(source);
    setShowNewModal(true);
  };

  const handleConfirmCreate = async () => {
    const targetId = makeReportId(newYear, newMonth);
    const exists = reports.some((r) => r.id === targetId);
    if (exists && !copySource) {
      await onOpenReport(newYear, newMonth);
      setShowNewModal(false);
      onToast(`Membuka laporan ${getMonthNameUpper(newMonth)} ${newYear}.`);
      return;
    }

    await onCreateOrCopyReport(newYear, newMonth, copySource || undefined);
    setShowNewModal(false);
    setCopySource(null);
  };

  return (
    <div className="space-y-5 animate-renwas-fade-in">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Riwayat Laporan Bulanan</h1>
          <p className="text-xs text-slate-600">
            Data bulan sebelumnya tetap tersimpan aman ketika membuat laporan bulan baru.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setCopySource(null);
            setShowNewModal(true);
          }}
          className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#1D3C85] px-4 py-2 text-sm font-semibold text-white hover:bg-[#142A60] cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Buat Bulan Baru
        </button>
      </div>

      {reports.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <p className="text-base font-bold text-slate-800">Belum ada arsip laporan</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {reports.map((rep) => {
            const isActive = rep.id === activeReportId;
            const yaCount = rep.entries.filter((e) => e.realisasi === 'YA').length;
            const tidakCount = rep.entries.filter((e) => e.realisasi === 'TIDAK').length;
            const photoTotal =
              rep.entries.reduce((s, e) => s + e.photos.length, 0) +
              rep.roosterPhotos.length +
              rep.hadirPhotos.length +
              rep.lampiranPhotos.length;

            return (
              <article
                key={rep.id}
                className={`flex flex-col justify-between rounded-xl border bg-white p-5 transition-colors ${
                  isActive ? 'border-[#1D3C85] ring-1 ring-[#1D3C85]/20' : 'border-slate-200'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        {getMonthNameUpper(rep.month)} {rep.year}
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {isActive ? 'Periode aktif saat ini · ' : ''}
                        Diperbarui {new Date(rep.updatedAt).toLocaleDateString('id-ID')}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-3 border-y border-slate-100 py-3 text-xs">
                    <div>
                      <span className="text-slate-500">Harian</span>
                      <p className="mt-0.5 flex items-center gap-1 font-bold text-slate-900 tabular-nums">
                        <CalendarRange className="h-3.5 w-3.5 text-[#1D3C85]" />
                        {rep.entries.length} hari
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-500">Realisasi</span>
                      <p className="mt-0.5 flex items-center gap-1 font-bold text-slate-900 tabular-nums">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        {yaCount} YA · {tidakCount} TDK
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-500">Foto</span>
                      <p className="mt-0.5 flex items-center gap-1 font-bold text-slate-900 tabular-nums">
                        <Camera className="h-3.5 w-3.5 text-[#EE6C2D]" />
                        {photoTotal} foto
                      </p>
                    </div>
                  </div>

                  <p className="mt-2.5 text-xs text-slate-600 tabular-nums">
                    Rooster: {rep.roosterPhotos.length} hal · Daftar Hadir: {rep.hadirPhotos.length} hal · Lampiran: {rep.lampiranPhotos.length} hal
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void onOpenReport(rep.year, rep.month)}
                    className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#1D3C85] px-3 py-2 text-xs font-semibold text-white hover:bg-[#142A60] cursor-pointer whitespace-nowrap"
                  >
                    <FolderOpen className="h-4 w-4" />
                    {isActive ? 'Edit Laporan' : 'Buka Laporan'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenCopyModal(rep)}
                    className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-[#1D3C85]/35 bg-[#EFF3FB] px-3 py-2 text-xs font-semibold text-[#1D3C85] hover:bg-[#dfe8f8] cursor-pointer whitespace-nowrap"
                  >
                    <Copy className="h-4 w-4" />
                    Salin Rencana
                  </button>
                  <button
                    type="button"
                    disabled={reports.length <= 1 && isActive}
                    onClick={() => setDeleteTarget(rep)}
                    className="flex min-h-[42px] items-center justify-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-40 cursor-pointer"
                    aria-label={`Hapus laporan ${getMonthNameUpper(rep.month)} ${rep.year}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal Buat / Salin Rencana Bulan Baru */}
      {showNewModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onClick={() => setShowNewModal(false)}
        >
          <div
            className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl animate-renwas-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-slate-900">
              {copySource
                ? `Salin Rencana Kerja dari ${getMonthNameUpper(copySource.month)} ${copySource.year}`
                : 'Buat / Buka Periode Bulan'}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              {copySource
                ? 'Hanya item rencana kerja yang disalin ke tanggal yang sesuai di bulan baru. Status realisasi dan foto dokumentasi tetap kosong untuk pengisian baru. Data bulan lama tidak akan berubah.'
                : 'Pilih bulan dan tahun laporan yang ingin dibuat atau dibuka. Seluruh data bulan sebelumnya tetap tersimpan.'}
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-800">Bulan</label>
                <select
                  value={newMonth}
                  onChange={(e) => setNewMonth(Number(e.target.value))}
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900"
                >
                  {INDONESIAN_MONTHS_TITLE.map((m, idx) => (
                    <option key={m} value={idx + 1}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-800">Tahun</label>
                <select
                  value={newYear}
                  onChange={(e) => setNewYear(Number(e.target.value))}
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 tabular-nums"
                >
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmCreate()}
                className="min-h-[44px] rounded-lg bg-[#EE6C2D] px-5 py-2 text-sm font-semibold text-white hover:bg-[#D45619] cursor-pointer"
              >
                {copySource ? 'Salin ke Bulan Ini' : 'Buka / Buat'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Laporan Bulanan?"
        message={
          deleteTarget
            ? `Seluruh data harian, rooster, daftar hadir, dan lampiran bulan ${getMonthNameUpper(deleteTarget.month)} ${deleteTarget.year} akan dihapus permanen dari penyimpanan lokal.`
            : ''
        }
        confirmLabel="Hapus Permanen"
        destructive
        onConfirm={() => {
          if (deleteTarget) {
            void onDeleteReport(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

// Utility helper exported for App.tsx to copy work plans cleanly without mutating source
export function clonePlansIntoNewMonth(
  source: MonthlyReport,
  targetYear: number,
  targetMonth: number,
): MonthlyReport {
  const days = getDaysInMonth(targetYear, targetMonth);
  const srcByDay = new Map<number, MonthlyReport['entries'][number]>();
  for (const e of source.entries) {
    const dayNum = Number(e.date.split('-')[2]);
    if (dayNum >= 1 && dayNum <= 31) {
      srcByDay.set(dayNum, e);
    }
  }
  const now = Date.now();
  const entries = [];
  for (let d = 1; d <= days; d++) {
    const date = makeISODate(targetYear, targetMonth, d);
    const src = srcByDay.get(d);
    entries.push({
      id: uid('entry'),
      date,
      dayName: getIndonesianDayName(date),
      plans: src ? src.plans.slice(0, 10).map((p) => ({ id: uid('plan'), text: p.text })) : [],
      realisasi: null,
      photos: [],
      notes: '',
      updatedAt: now,
    });
  }
  return {
    id: makeReportId(targetYear, targetMonth),
    year: targetYear,
    month: targetMonth,
    entries: sortEntriesByDate(entries),
    roosterPhotos: [],
    hadirPhotos: [],
    lampiranPhotos: [],
    createdAt: now,
    updatedAt: now,
  };
}
