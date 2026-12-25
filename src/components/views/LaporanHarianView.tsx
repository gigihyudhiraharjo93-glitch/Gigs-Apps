import React, { useMemo, useRef, useState } from 'react';
import {
  Plus,
  Trash2,
  Camera,
  ImagePlus,
  Check,
  Pencil,
  Copy,
  CalendarPlus,
  X,
  Save,
  Maximize2,
  Replace,
} from 'lucide-react';
import type {
  AppSettings,
  DailyEntry,
  MonthlyReport,
  PhotoRef,
  RealisasiStatus,
} from '../../types/renwas';
import {
  formatIndonesianDateUpper,
  getIndonesianDayName,
  getMonthNameTitle,
  makeISODate,
  sortEntriesByDate,
  uid,
} from '../../lib/dateUtils';
import { compressAndSaveImageFile } from '../../lib/db';
import { generateBlankMonthEntries } from '../../lib/sampleData';
import { LocalPhoto } from '../LocalPhoto';
import { ConfirmModal } from '../ConfirmModal';

interface LaporanHarianViewProps {
  report: MonthlyReport;
  settings: AppSettings;
  onUpdateReport: (updated: MonthlyReport) => Promise<void>;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const MAX_PLANS = 10;

export const LaporanHarianView: React.FC<LaporanHarianViewProps> = ({
  report,
  settings,
  onUpdateReport,
  onToast,
}) => {
  const sortedEntries = useMemo(() => sortEntriesByDate(report.entries), [report.entries]);

  const [editingEntry, setEditingEntry] = useState<DailyEntry | null>(null);
  const [newPlanText, setNewPlanText] = useState('');
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [editingPlanText, setEditingPlanText] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DailyEntry | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<PhotoRef | null>(null);
  const [replacePhotoId, setReplacePhotoId] = useState<string | null>(null);
  const [confirmAutoMonth, setConfirmAutoMonth] = useState(false);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);

  const maxQualityDim = settings.pdf.maxPhotoQuality === 'tinggi' ? 1920 : 1280;

  const openNewEntry = () => {
    const usedDates = new Set(sortedEntries.map((e) => e.date));
    let suggestedDate = makeISODate(report.year, report.month, 1);
    for (let d = 1; d <= 31; d++) {
      const candidate = makeISODate(report.year, report.month, d);
      if (candidate.startsWith(`${report.year}-${String(report.month).padStart(2, '0')}`) && !usedDates.has(candidate)) {
        suggestedDate = candidate;
        break;
      }
    }
    setEditingEntry({
      id: uid('entry'),
      date: suggestedDate,
      dayName: getIndonesianDayName(suggestedDate),
      plans: [],
      realisasi: null,
      photos: [],
      notes: '',
      updatedAt: Date.now(),
    });
    setNewPlanText('');
    setEditingPlanId(null);
  };

  const openEditEntry = (entry: DailyEntry) => {
    setEditingEntry({
      ...entry,
      plans: entry.plans.map((p) => ({ ...p })),
      photos: entry.photos.map((p) => ({ ...p })),
    });
    setNewPlanText('');
    setEditingPlanId(null);
  };

  const handleDateChange = (dateVal: string) => {
    if (!editingEntry || !dateVal) return;
    setEditingEntry({
      ...editingEntry,
      date: dateVal,
      dayName: getIndonesianDayName(dateVal),
    });
  };

  const handleAddPlan = () => {
    if (!editingEntry) return;
    const text = newPlanText.trim();
    if (!text) return;
    if (editingEntry.plans.length >= MAX_PLANS) {
      onToast('Maksimal 10 item rencana kerja per hari.', 'error');
      return;
    }
    setEditingEntry({
      ...editingEntry,
      plans: [...editingEntry.plans, { id: uid('plan'), text }],
    });
    setNewPlanText('');
  };

  const handleStartEditPlan = (id: string, text: string) => {
    setEditingPlanId(id);
    setEditingPlanText(text);
  };

  const handleSaveEditPlan = () => {
    if (!editingEntry || !editingPlanId) return;
    const text = editingPlanText.trim();
    if (!text) return;
    setEditingEntry({
      ...editingEntry,
      plans: editingEntry.plans.map((p) => (p.id === editingPlanId ? { ...p, text } : p)),
    });
    setEditingPlanId(null);
    setEditingPlanText('');
  };

  const handleDeletePlan = (id: string) => {
    if (!editingEntry) return;
    setEditingEntry({
      ...editingEntry,
      plans: editingEntry.plans.filter((p) => p.id !== id),
    });
  };

  const handleCopyFromPrevious = () => {
    if (!editingEntry) return;
    const prev = [...sortedEntries]
      .filter((e) => e.date < editingEntry.date && e.plans.length > 0)
      .pop();
    if (!prev) {
      onToast('Belum ada rencana kerja di tanggal sebelumnya.', 'info');
      return;
    }
    setEditingEntry({
      ...editingEntry,
      plans: prev.plans.slice(0, MAX_PLANS).map((p) => ({ id: uid('plan'), text: p.text })),
    });
    onToast(`Menyalin ${prev.plans.length} rencana kerja dari ${formatIndonesianDateUpper(prev.date)}.`);
  };

  const toggleRealisasi = (val: 'YA' | 'TIDAK') => {
    if (!editingEntry) return;
    const next: RealisasiStatus = editingEntry.realisasi === val ? null : val;
    setEditingEntry({ ...editingEntry, realisasi: next });
  };

  const handleAddPhotos = async (files: FileList | null) => {
    if (!files || !editingEntry || files.length === 0) return;
    setUploadingPhoto(true);
    try {
      const added: PhotoRef[] = [];
      for (const file of Array.from(files)) {
        const ref = await compressAndSaveImageFile(file, {
          maxDimension: maxQualityDim,
          quality: settings.pdf.maxPhotoQuality === 'tinggi' ? 0.9 : 0.82,
          preserveTransparency: false,
        });
        added.push(ref);
      }
      setEditingEntry((curr) =>
        curr ? { ...curr, photos: [...curr.photos, ...added] } : null,
      );
      onToast(`${added.length} foto dokumentasi ditambahkan.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal menyimpan foto.', 'error');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleReplacePhoto = async (files: FileList | null) => {
    if (!files || !files[0] || !editingEntry || !replacePhotoId) return;
    setUploadingPhoto(true);
    try {
      const newRef = await compressAndSaveImageFile(files[0], {
        maxDimension: maxQualityDim,
        quality: settings.pdf.maxPhotoQuality === 'tinggi' ? 0.9 : 0.82,
        preserveTransparency: false,
      });
      setEditingEntry((curr) => {
        if (!curr) return null;
        return {
          ...curr,
          photos: curr.photos.map((p) =>
            p.id === replacePhotoId ? { ...newRef, caption: p.caption } : p,
          ),
        };
      });
      onToast('Foto dokumentasi berhasil diganti.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mengganti foto.', 'error');
    } finally {
      setReplacePhotoId(null);
      setUploadingPhoto(false);
    }
  };

  const handlePhotoCaptionChange = (photoId: string, caption: string) => {
    if (!editingEntry) return;
    setEditingEntry({
      ...editingEntry,
      photos: editingEntry.photos.map((p) => (p.id === photoId ? { ...p, caption } : p)),
    });
  };

  const handleRemovePhoto = (photoId: string) => {
    if (!editingEntry) return;
    setEditingEntry({
      ...editingEntry,
      photos: editingEntry.photos.filter((p) => p.id !== photoId),
    });
  };

  const handleSaveEntry = async () => {
    if (!editingEntry) return;
    if (!editingEntry.date) {
      onToast('Silakan pilih tanggal terlebih dahulu.', 'error');
      return;
    }

    // Include unsaved draft plan text if user typed it and tapped Save directly
    const pendingPlans = [...editingEntry.plans];
    if (newPlanText.trim() && pendingPlans.length < MAX_PLANS) {
      pendingPlans.push({ id: uid('plan'), text: newPlanText.trim() });
    }

    const normalized: DailyEntry = {
      ...editingEntry,
      dayName: getIndonesianDayName(editingEntry.date),
      plans: pendingPlans.slice(0, MAX_PLANS),
      updatedAt: Date.now(),
    };

    setIsSaving(true);
    try {
      const existsIdx = report.entries.findIndex((e) => e.id === normalized.id);
      const nextEntries =
        existsIdx >= 0
          ? report.entries.map((e) => (e.id === normalized.id ? normalized : e))
          : [...report.entries, normalized];
      await onUpdateReport({
        ...report,
        entries: sortEntriesByDate(nextEntries),
      });
      setEditingEntry(null);
      setNewPlanText('');
      onToast(`Laporan ${formatIndonesianDateUpper(normalized.date)} tersimpan.`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleQuickRealisasi = async (entry: DailyEntry, value: 'YA' | 'TIDAK') => {
    const nextVal: RealisasiStatus = entry.realisasi === value ? null : value;
    const nextEntries = report.entries.map((e) =>
      e.id === entry.id ? { ...e, realisasi: nextVal, updatedAt: Date.now() } : e,
    );
    await onUpdateReport({ ...report, entries: sortEntriesByDate(nextEntries) });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const nextEntries = report.entries.filter((e) => e.id !== deleteTarget.id);
    await onUpdateReport({ ...report, entries: nextEntries });
    onToast(`Data ${formatIndonesianDateUpper(deleteTarget.date)} dihapus.`);
    setDeleteTarget(null);
  };

  const handleGenerateFullMonth = async () => {
    const generated = generateBlankMonthEntries(report.year, report.month);
    const existingByDate = new Map(report.entries.map((e) => [e.date, e]));
    const merged = generated.map((g) => existingByDate.get(g.date) || g);
    // Keep any extra entries outside current month dates if user added manually
    for (const e of report.entries) {
      if (!merged.some((m) => m.date === e.date)) {
        merged.push(e);
      }
    }
    await onUpdateReport({ ...report, entries: sortEntriesByDate(merged) });
    setConfirmAutoMonth(false);
    onToast(`Tanggal lengkap bulan ${getMonthNameTitle(report.month)} ${report.year} dibuat.`);
  };

  return (
    <div className="space-y-5 animate-renwas-fade-in">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            Laporan Harian — {getMonthNameTitle(report.month)} {report.year}
          </h1>
          <p className="text-xs text-slate-600">
            {sortedEntries.length} baris tercatat · Maksimal 10 rencana kerja per hari · Tersimpan otomatis offline
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setConfirmAutoMonth(true)}
            className="flex min-h-[44px] items-center gap-2 rounded-lg border border-[#1D3C85]/35 bg-[#EFF3FB] px-4 py-2 text-sm font-semibold text-[#1D3C85] hover:bg-[#e1e9f8] cursor-pointer whitespace-nowrap"
          >
            <CalendarPlus className="h-4 w-4" />
            Buat Tanggal 1 Bulan
          </button>
          <button
            type="button"
            onClick={openNewEntry}
            className="flex min-h-[44px] items-center gap-2 rounded-lg bg-[#EE6C2D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#D45619] cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Tambah Hari
          </button>
        </div>
      </div>

      {/* Reference-Matched Table */}
      {sortedEntries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <p className="text-base font-bold text-slate-800">
            Belum ada data laporan harian untuk bulan ini
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Ketuk <strong>Tambah Hari</strong> untuk memasukkan tanggal satu per satu, atau gunakan <strong>Buat Tanggal 1 Bulan</strong> untuk menyiapkan seluruh tanggal otomatis.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-300 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-sm text-slate-900">
              <thead>
                <tr className="bg-slate-50 text-xs font-bold text-slate-900">
                  <th
                    rowSpan={2}
                    className="w-[5.5%] border border-slate-900/70 px-2 py-2.5 text-center"
                  >
                    NO
                  </th>
                  <th
                    rowSpan={2}
                    className="w-[15%] border border-slate-900/70 px-2 py-2.5 text-center"
                  >
                    HARI/
                    <br />
                    TANGGAL
                  </th>
                  <th
                    rowSpan={2}
                    className="w-[29.5%] border border-slate-900/70 px-3 py-2.5 text-center"
                  >
                    RENCANA KERJA
                  </th>
                  <th
                    colSpan={2}
                    className="w-[13%] border border-slate-900/70 px-2 py-1.5 text-center"
                  >
                    REALISASI
                  </th>
                  <th
                    rowSpan={2}
                    className="w-[29%] border border-slate-900/70 px-3 py-2.5 text-center"
                  >
                    DOKUMENTASI/KETERANGAN
                  </th>
                  <th
                    rowSpan={2}
                    className="w-[8%] border border-slate-900/70 px-2 py-2.5 text-center"
                  >
                    AKSI
                  </th>
                </tr>
                <tr className="bg-slate-50 text-xs font-bold text-slate-900">
                  <th className="w-[6.5%] border border-slate-900/70 px-1 py-1.5 text-center">
                    YA
                  </th>
                  <th className="w-[6.5%] border border-slate-900/70 px-1 py-1.5 text-center">
                    TIDAK
                  </th>
                </tr>
              </thead>
              <tbody>
                {sortedEntries.map((entry, index) => (
                  <tr key={entry.id} className="align-middle hover:bg-slate-50/60">
                    <td className="border border-slate-900/60 px-2 py-3 text-center font-medium tabular-nums">
                      {index + 1}
                    </td>

                    <td className="border border-slate-900/60 px-2 py-3 text-center text-xs leading-snug">
                      <div className="font-bold text-slate-900">
                        {entry.dayName || getIndonesianDayName(entry.date)}
                      </div>
                      <div className="mt-0.5 tabular-nums text-slate-800">
                        {formatIndonesianDateUpper(entry.date)}
                      </div>
                    </td>

                    <td className="border border-slate-900/60 px-3 py-3 text-xs leading-relaxed">
                      {entry.plans.length === 0 ? (
                        <span className="italic text-slate-400">Belum ada rencana kerja</span>
                      ) : (
                        <ul className="space-y-1">
                          {entry.plans.slice(0, MAX_PLANS).map((plan) => (
                            <li key={plan.id} className="flex items-start gap-2">
                              <span
                                className="mt-[1px] shrink-0 text-[11px] text-slate-900"
                                aria-hidden="true"
                              >
                                ➢
                              </span>
                              <span className="text-slate-900">{plan.text}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>

                    {/* YA (mutually exclusive tap button) */}
                    <td className="border border-slate-900/60 p-0 text-center">
                      <button
                        type="button"
                        onClick={() => void handleQuickRealisasi(entry, 'YA')}
                        title="Tandai Realisasi YA"
                        aria-label={`Realisasi YA untuk ${formatIndonesianDateUpper(entry.date)}`}
                        aria-pressed={entry.realisasi === 'YA'}
                        className="flex min-h-[56px] w-full items-center justify-center transition-colors hover:bg-[#EFF3FB] cursor-pointer"
                      >
                        {entry.realisasi === 'YA' ? (
                          <Check className="h-5 w-5 stroke-[2.8] text-slate-900" />
                        ) : (
                          <span className="h-5 w-5 rounded border border-dashed border-slate-300" />
                        )}
                      </button>
                    </td>

                    {/* TIDAK (mutually exclusive tap button) */}
                    <td className="border border-slate-900/60 p-0 text-center">
                      <button
                        type="button"
                        onClick={() => void handleQuickRealisasi(entry, 'TIDAK')}
                        title="Tandai Realisasi TIDAK"
                        aria-label={`Realisasi TIDAK untuk ${formatIndonesianDateUpper(entry.date)}`}
                        aria-pressed={entry.realisasi === 'TIDAK'}
                        className="flex min-h-[56px] w-full items-center justify-center transition-colors hover:bg-[#FFF3EC] cursor-pointer"
                      >
                        {entry.realisasi === 'TIDAK' ? (
                          <Check className="h-5 w-5 stroke-[2.8] text-[#D45619]" />
                        ) : (
                          <span className="h-5 w-5 rounded border border-dashed border-slate-300" />
                        )}
                      </button>
                    </td>

                    <td className="border border-slate-900/60 px-2.5 py-2.5">
                      {entry.photos.length > 0 && (
                        <div
                          className={`grid gap-2 ${
                            entry.photos.length > 1 ? 'grid-cols-2' : 'grid-cols-1'
                          }`}
                        >
                          {entry.photos.map((photo) => (
                            <figure key={photo.id} className="flex flex-col items-center">
                              <LocalPhoto
                                photoId={photo.id}
                                alt={photo.caption || `Dokumentasi ${entry.date}`}
                                className="h-28 w-full cursor-pointer overflow-hidden rounded border border-slate-200 bg-slate-50"
                                imgClassName="h-full w-full object-contain"
                                onClick={() => setPreviewPhoto(photo)}
                              />
                              {photo.caption && (
                                <figcaption className="mt-1 text-center text-[10px] leading-tight text-slate-700">
                                  {photo.caption}
                                </figcaption>
                              )}
                            </figure>
                          ))}
                        </div>
                      )}
                      {entry.notes && (
                        <p className={`${entry.photos.length > 0 ? 'mt-2' : ''} text-xs text-slate-800`}>
                          {entry.notes}
                        </p>
                      )}
                      {entry.photos.length === 0 && !entry.notes && (
                        <div className="text-center text-xs text-slate-400">-</div>
                      )}
                    </td>

                    <td className="border border-slate-900/60 px-1.5 py-2 text-center">
                      <div className="flex flex-col items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditEntry(entry)}
                          className="flex min-h-[38px] w-full items-center justify-center gap-1 rounded-lg bg-[#EFF3FB] px-2 text-xs font-semibold text-[#1D3C85] hover:bg-[#dce6f7] cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(entry)}
                          className="flex min-h-[38px] w-full items-center justify-center gap-1 rounded-lg bg-red-50 px-2 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Hapus
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Entry Editor Modal */}
      {editingEntry && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setEditingEntry(null)}
        >
          <div
            className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl animate-renwas-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#1D3C85] px-5 py-4 text-white">
              <div>
                <h2 className="text-base font-bold">Form Laporan Harian</h2>
                <p className="text-xs text-white/80">
                  {editingEntry.dayName}, {formatIndonesianDateUpper(editingEntry.date)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-white/90 hover:bg-white/15 cursor-pointer"
                aria-label="Tutup form"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
              {/* Date & Auto Day */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-800">
                    Pilih Tanggal (Kalender)
                  </label>
                  <input
                    type="date"
                    value={editingEntry.date}
                    onChange={(e) => handleDateChange(e.target.value)}
                    className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 focus:border-[#1D3C85] focus:outline-none focus:ring-2 focus:ring-[#1D3C85]/20"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-800">
                    Nama Hari (Otomatis)
                  </label>
                  <div className="flex min-h-[44px] items-center rounded-lg border border-slate-200 bg-slate-100 px-3 text-sm font-bold text-slate-900">
                    {editingEntry.dayName}
                  </div>
                </div>
              </div>

              {/* Work Plans (Max 10) */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold text-slate-800">
                    Rencana Kerja ({editingEntry.plans.length}/{MAX_PLANS})
                  </label>
                  <button
                    type="button"
                    onClick={handleCopyFromPrevious}
                    className="flex items-center gap-1.5 rounded-lg border border-[#1D3C85]/30 bg-[#EFF3FB] px-3 py-1.5 text-xs font-semibold text-[#1D3C85] hover:bg-[#dfe8f8] cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Salin Hari Sebelumnya
                  </button>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newPlanText}
                    onChange={(e) => setNewPlanText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddPlan();
                      }
                    }}
                    disabled={editingEntry.plans.length >= MAX_PLANS}
                    placeholder="Tulis rencana kerja manual lalu tekan Tambah..."
                    className="min-h-[44px] flex-1 rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-[#1D3C85] focus:outline-none focus:ring-2 focus:ring-[#1D3C85]/20 disabled:bg-slate-100"
                  />
                  <button
                    type="button"
                    onClick={handleAddPlan}
                    disabled={editingEntry.plans.length >= MAX_PLANS || !newPlanText.trim()}
                    className="flex min-h-[44px] items-center gap-1 rounded-lg bg-[#1D3C85] px-4 text-sm font-semibold text-white hover:bg-[#142A60] disabled:opacity-40 cursor-pointer shrink-0"
                  >
                    <Plus className="h-4 w-4" />
                    Tambah
                  </button>
                </div>

                {editingEntry.plans.length > 0 && (
                  <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-slate-50">
                    {editingEntry.plans.map((plan, pIdx) => (
                      <li key={plan.id} className="flex items-center gap-2 px-3 py-2">
                        <span className="shrink-0 text-xs font-bold tabular-nums text-slate-500">
                          {pIdx + 1}.
                        </span>
                        {editingPlanId === plan.id ? (
                          <div className="flex flex-1 gap-2">
                            <input
                              type="text"
                              value={editingPlanText}
                              onChange={(e) => setEditingPlanText(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleSaveEditPlan();
                                }
                              }}
                              autoFocus
                              className="min-h-[38px] flex-1 rounded border border-[#1D3C85] bg-white px-2.5 text-sm text-slate-900 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={handleSaveEditPlan}
                              className="flex min-h-[38px] items-center rounded bg-[#1D3C85] px-3 text-xs font-semibold text-white cursor-pointer"
                            >
                              Simpan
                            </button>
                          </div>
                        ) : (
                          <>
                            <span className="flex-1 text-sm text-slate-900">{plan.text}</span>
                            <button
                              type="button"
                              onClick={() => handleStartEditPlan(plan.id, plan.text)}
                              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-200 cursor-pointer"
                              aria-label="Edit rencana kerja"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeletePlan(plan.id)}
                              className="flex h-9 w-9 items-center justify-center rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                              aria-label="Hapus rencana kerja"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Realisasi Mutually Exclusive */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-800">
                  Realisasi (Hanya satu pilihan aktif, atau kosongkan)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => toggleRealisasi('YA')}
                    aria-pressed={editingEntry.realisasi === 'YA'}
                    className={`flex min-h-[46px] items-center justify-center gap-2 rounded-lg border text-sm font-bold transition-colors cursor-pointer ${
                      editingEntry.realisasi === 'YA'
                        ? 'border-[#1D3C85] bg-[#1D3C85] text-white'
                        : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <Check className="h-4 w-4" />
                    YA
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleRealisasi('TIDAK')}
                    aria-pressed={editingEntry.realisasi === 'TIDAK'}
                    className={`flex min-h-[46px] items-center justify-center gap-2 rounded-lg border text-sm font-bold transition-colors cursor-pointer ${
                      editingEntry.realisasi === 'TIDAK'
                        ? 'border-[#EE6C2D] bg-[#EE6C2D] text-white'
                        : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <Check className="h-4 w-4" />
                    TIDAK
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingEntry({ ...editingEntry, realisasi: null })}
                    aria-pressed={editingEntry.realisasi === null}
                    className={`flex min-h-[46px] items-center justify-center rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      editingEntry.realisasi === null
                        ? 'border-slate-700 bg-slate-800 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Kosong
                  </button>
                </div>
              </div>

              {/* Documentation Photos (Multi-photo + camera/gallery + caption + replace + delete) */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold text-slate-800">
                    Dokumentasi Foto ({editingEntry.photos.length} foto)
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={() => cameraInputRef.current?.click()}
                      className="flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#EE6C2D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#D45619] disabled:opacity-50 cursor-pointer"
                    >
                      <Camera className="h-4 w-4" />
                      Kamera
                    </button>
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={() => galleryInputRef.current?.click()}
                      className="flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#1D3C85] bg-white px-3.5 py-2 text-xs font-semibold text-[#1D3C85] hover:bg-[#EFF3FB] disabled:opacity-50 cursor-pointer"
                    >
                      <ImagePlus className="h-4 w-4" />
                      Galeri
                    </button>
                  </div>
                </div>

                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => {
                    void handleAddPhotos(e.target.files);
                    e.target.value = '';
                  }}
                />
                <input
                  ref={galleryInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    void handleAddPhotos(e.target.files);
                    e.target.value = '';
                  }}
                />
                <input
                  ref={replaceInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    void handleReplacePhoto(e.target.files);
                    e.target.value = '';
                  }}
                />

                {uploadingPhoto && (
                  <p className="text-xs font-medium text-[#1D3C85]">
                    Menyimpan foto ke penyimpanan lokal...
                  </p>
                )}

                {editingEntry.photos.length > 0 && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {editingEntry.photos.map((photo) => (
                      <div
                        key={photo.id}
                        className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 space-y-2"
                      >
                        <div className="relative overflow-hidden rounded border border-slate-200 bg-white">
                          <LocalPhoto
                            photoId={photo.id}
                            alt={photo.caption || 'Foto dokumentasi'}
                            className="h-36 w-full cursor-pointer"
                            imgClassName="h-full w-full object-contain"
                            onClick={() => setPreviewPhoto(photo)}
                          />
                          <button
                            type="button"
                            onClick={() => setPreviewPhoto(photo)}
                            className="absolute right-1.5 top-1.5 flex h-8 w-8 items-center justify-center rounded-md bg-black/60 text-white hover:bg-black/80 cursor-pointer"
                            aria-label="Perbesar foto"
                          >
                            <Maximize2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <input
                          type="text"
                          value={photo.caption}
                          onChange={(e) => handlePhotoCaptionChange(photo.id, e.target.value)}
                          placeholder="Keterangan foto (opsional)"
                          className="min-h-[38px] w-full rounded border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-[#1D3C85] focus:outline-none"
                        />

                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setReplacePhotoId(photo.id);
                              replaceInputRef.current?.click();
                            }}
                            className="flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            <Replace className="h-3.5 w-3.5" />
                            Ganti Foto
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemovePhoto(photo.id)}
                            className="flex min-h-[36px] items-center justify-center gap-1 rounded border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Hapus
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-800">
                    Keterangan Tambahan (Opsional)
                  </label>
                  <textarea
                    rows={2}
                    value={editingEntry.notes}
                    onChange={(e) => setEditingEntry({ ...editingEntry, notes: e.target.value })}
                    placeholder="Catatan tambahan pada kolom dokumentasi/keterangan..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D3C85] focus:outline-none focus:ring-2 focus:ring-[#1D3C85]/20"
                  />
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-5 py-3.5 pb-safe">
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-5 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isSaving || uploadingPhoto}
                onClick={() => void handleSaveEntry()}
                className="flex min-h-[44px] items-center gap-2 rounded-lg bg-[#1D3C85] px-6 py-2 text-sm font-semibold text-white hover:bg-[#142A60] disabled:opacity-50 cursor-pointer"
              >
                <Save className="h-4 w-4" />
                {isSaving ? 'Menyimpan...' : 'Simpan Laporan'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Photo Lightbox */}
      {previewPhoto && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 p-4"
          onClick={() => setPreviewPhoto(null)}
        >
          <div className="relative max-h-[92vh] max-w-4xl w-full flex flex-col items-center">
            <button
              type="button"
              onClick={() => setPreviewPhoto(null)}
              className="mb-3 self-end flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
              aria-label="Tutup preview"
            >
              <X className="h-5 w-5" />
            </button>
            <LocalPhoto
              photoId={previewPhoto.id}
              alt={previewPhoto.caption || 'Preview dokumentasi'}
              className="max-h-[80vh] w-full flex items-center justify-center bg-transparent"
              imgClassName="max-h-[80vh] max-w-full object-contain rounded"
            />
            {previewPhoto.caption && (
              <p className="mt-3 text-center text-sm font-medium text-white">
                {previewPhoto.caption}
              </p>
            )}
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Laporan Harian?"
        message={
          deleteTarget
            ? `Data kegiatan tanggal ${formatIndonesianDateUpper(deleteTarget.date)} beserta tautan dokumentasinya akan dihapus dari laporan bulan ini.`
            : ''
        }
        confirmLabel="Hapus"
        destructive
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmModal
        open={confirmAutoMonth}
        title="Buat Semua Tanggal Bulan Ini?"
        message={`Aplikasi akan menambahkan seluruh tanggal untuk ${getMonthNameTitle(report.month)} ${report.year} tanpa menimpa data tanggal yang sudah terisi.`}
        confirmLabel="Buat Tanggal"
        onConfirm={() => void handleGenerateFullMonth()}
        onCancel={() => setConfirmAutoMonth(false)}
      />
    </div>
  );
};
