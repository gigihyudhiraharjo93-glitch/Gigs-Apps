import React, { useRef, useState } from 'react';
import {
  Camera,
  ImagePlus,
  Trash2,
  Replace,
  Maximize2,
  ArrowUp,
  ArrowDown,
  X,
} from 'lucide-react';
import type { MonthlyReport, PhotoRef } from '../../types/renwas';
import { INDONESIAN_MONTHS_TITLE } from '../../lib/dateUtils';
import { compressAndSaveImageFile } from '../../lib/db';
import { LocalPhoto } from '../LocalPhoto';
import { ConfirmModal } from '../ConfirmModal';

interface DocumentModuleViewProps {
  title: string;
  description: string;
  emptyHint: string;
  report: MonthlyReport;
  photos: PhotoRef[];
  onSwitchPeriod: (year: number, month: number) => Promise<void>;
  onUpdatePhotos: (nextPhotos: PhotoRef[]) => Promise<void>;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const DocumentModuleView: React.FC<DocumentModuleViewProps> = ({
  title,
  description,
  emptyHint,
  report,
  photos,
  onSwitchPeriod,
  onUpdatePhotos,
  onToast,
}) => {
  const cameraRef = useRef<HTMLInputElement | null>(null);
  const galleryRef = useRef<HTMLInputElement | null>(null);
  const replaceRef = useRef<HTMLInputElement | null>(null);

  const [uploading, setUploading] = useState(false);
  const [replaceId, setReplaceId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PhotoRef | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<PhotoRef | null>(null);

  const handleUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const added: PhotoRef[] = [];
      for (const file of Array.from(files)) {
        // High max dimension to preserve original sharpness of schedule/attendance sheets
        const ref = await compressAndSaveImageFile(file, {
          maxDimension: 2200,
          quality: 0.92,
          preserveTransparency: file.type === 'image/png',
        });
        added.push(ref);
      }
      await onUpdatePhotos([...photos, ...added]);
      onToast(`${added.length} halaman dokumen berhasil ditambahkan.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memuat foto dokumen.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleReplace = async (files: FileList | null) => {
    if (!files || !files[0] || !replaceId) return;
    setUploading(true);
    try {
      const ref = await compressAndSaveImageFile(files[0], {
        maxDimension: 2200,
        quality: 0.92,
        preserveTransparency: files[0].type === 'image/png',
      });
      const next = photos.map((p) => (p.id === replaceId ? { ...ref, caption: p.caption } : p));
      await onUpdatePhotos(next);
      onToast('Halaman dokumen berhasil diganti.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mengganti foto.', 'error');
    } finally {
      setReplaceId(null);
      setUploading(false);
    }
  };

  const handleCaptionChange = async (id: string, caption: string) => {
    const next = photos.map((p) => (p.id === id ? { ...p, caption } : p));
    await onUpdatePhotos(next);
  };

  const handleMove = async (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= photos.length) return;
    const copy = [...photos];
    const [item] = copy.splice(index, 1);
    copy.splice(target, 0, item);
    await onUpdatePhotos(copy);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await onUpdatePhotos(photos.filter((p) => p.id !== deleteTarget.id));
    onToast('Halaman dokumen dihapus.');
    setDeleteTarget(null);
  };

  const years = Array.from({ length: 11 }, (_, i) => new Date().getFullYear() - 3 + i);

  return (
    <div className="space-y-5 animate-renwas-fade-in">
      {/* Header & Period Switcher */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-lg font-bold text-slate-900">{title}</h1>
          <p className="mt-0.5 text-xs text-slate-600">{description}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={report.month}
            onChange={(e) => void onSwitchPeriod(report.year, Number(e.target.value))}
            aria-label="Pilih Bulan"
            className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-[#1D3C85] focus:outline-none"
          >
            {INDONESIAN_MONTHS_TITLE.map((m, idx) => (
              <option key={m} value={idx + 1}>
                {m}
              </option>
            ))}
          </select>

          <select
            value={report.year}
            onChange={(e) => void onSwitchPeriod(Number(e.target.value), report.month)}
            aria-label="Pilih Tahun"
            className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 tabular-nums focus:border-[#1D3C85] focus:outline-none"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={uploading}
            onClick={() => cameraRef.current?.click()}
            className="flex min-h-[44px] items-center gap-2 rounded-lg bg-[#EE6C2D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#D45619] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Camera className="h-4 w-4" />
            Kamera
          </button>

          <button
            type="button"
            disabled={uploading}
            onClick={() => galleryRef.current?.click()}
            className="flex min-h-[44px] items-center gap-2 rounded-lg bg-[#1D3C85] px-4 py-2 text-sm font-semibold text-white hover:bg-[#142A60] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <ImagePlus className="h-4 w-4" />
            Galeri
          </button>
        </div>
      </div>

      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          void handleUpload(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={galleryRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          void handleUpload(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={replaceRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          void handleReplace(e.target.files);
          e.target.value = '';
        }}
      />

      {uploading && (
        <div className="rounded-lg border border-[#1D3C85]/20 bg-[#EFF3FB] px-4 py-3 text-sm font-medium text-[#1D3C85]">
          Memproses dan menyimpan dokumen asli ke penyimpanan lokal...
        </div>
      )}

      {photos.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <p className="text-base font-bold text-slate-800">{emptyHint}</p>
          <p className="mt-1 text-sm text-slate-600">
            Dokumen disimpan dengan proporsi dan ketajaman asli agar tetap terbaca jelas saat dicetak ke PDF.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {photos.map((photo, idx) => (
            <article
              key={photo.id}
              className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white"
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
                <span className="text-xs font-bold text-slate-800 tabular-nums">
                  Halaman {idx + 1} dari {photos.length}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => void handleMove(idx, -1)}
                    className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                    aria-label="Pindah ke atas"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === photos.length - 1}
                    onClick={() => void handleMove(idx, 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                    aria-label="Pindah ke bawah"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="relative bg-slate-100 p-3">
                <LocalPhoto
                  photoId={photo.id}
                  alt={photo.caption || `${title} halaman ${idx + 1}`}
                  className="h-72 w-full cursor-pointer overflow-hidden rounded border border-slate-200 bg-white"
                  imgClassName="h-full w-full object-contain"
                  onClick={() => setPreviewPhoto(photo)}
                />
                <button
                  type="button"
                  onClick={() => setPreviewPhoto(photo)}
                  className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-lg bg-black/60 text-white hover:bg-black/80 cursor-pointer"
                  aria-label="Lihat penuh"
                >
                  <Maximize2 className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3 p-4">
                <input
                  type="text"
                  defaultValue={photo.caption}
                  onBlur={(e) => void handleCaptionChange(photo.id, e.target.value)}
                  placeholder="Keterangan halaman (opsional)"
                  className="min-h-[42px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-[#1D3C85] focus:outline-none"
                />

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setReplaceId(photo.id);
                      replaceRef.current?.click();
                    }}
                    className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                  >
                    <Replace className="h-4 w-4" />
                    Ganti Foto
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(photo)}
                    className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-4 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                    Hapus
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {previewPhoto && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4"
          onClick={() => setPreviewPhoto(null)}
        >
          <div className="flex max-h-[94vh] w-full max-w-6xl flex-col items-center">
            <button
              type="button"
              onClick={() => setPreviewPhoto(null)}
              className="mb-3 self-end flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
              aria-label="Tutup"
            >
              <X className="h-5 w-5" />
            </button>
            <LocalPhoto
              photoId={previewPhoto.id}
              alt={previewPhoto.caption || title}
              className="flex max-h-[82vh] w-full items-center justify-center bg-transparent"
              imgClassName="max-h-[82vh] max-w-full object-contain rounded"
            />
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Halaman Dokumen?"
        message="Foto dokumen asli ini akan dihapus dari laporan periode terpilih."
        confirmLabel="Hapus"
        destructive
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
