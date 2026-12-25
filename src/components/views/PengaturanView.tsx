import React, { useRef, useState } from 'react';
import { Upload, RotateCcw, Trash2, Sparkles } from 'lucide-react';
import type { AppSettings, CustomLogos } from '../../types/renwas';
import { clearOrphanPhotos, compressAndSaveImageFile } from '../../lib/db';
import { CITAR_SVG, DANANTARA_SVG, KAI_SVG, svgToDataUri } from '../../lib/brandGraphics';
import { LocalPhoto } from '../LocalPhoto';
import { PWAInstallButton } from '../PWAInstallButton';
import { AppLogo } from '../AppLogo';

interface PengaturanViewProps {
  settings: AppSettings;
  onSaveSettings: (next: AppSettings) => Promise<void>;
  onLoadSampleJune2026: () => void;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const PengaturanView: React.FC<PengaturanViewProps> = ({
  settings,
  onSaveSettings,
  onLoadSampleJune2026,
  onToast,
}) => {
  const [cleaning, setCleaning] = useState(false);
  const danantaraRef = useRef<HTMLInputElement | null>(null);
  const citarRef = useRef<HTMLInputElement | null>(null);
  const kaiRef = useRef<HTMLInputElement | null>(null);

  const handleUploadLogo = async (key: keyof CustomLogos, file: File | undefined) => {
    if (!file) return;
    try {
      const ref = await compressAndSaveImageFile(file, {
        maxDimension: 800,
        quality: 0.92,
        preserveTransparency: true,
      });
      await onSaveSettings({
        ...settings,
        logos: { ...settings.logos, [key]: ref.id },
        updatedAt: Date.now(),
      });
      onToast('Logo header kustom berhasil diperbarui.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memuat logo.', 'error');
    }
  };

  const handleResetLogo = async (key: keyof CustomLogos) => {
    await onSaveSettings({
      ...settings,
      logos: { ...settings.logos, [key]: null },
      updatedAt: Date.now(),
    });
    onToast('Logo dikembalikan ke bawaan aplikasi.');
  };

  const handleCleanup = async () => {
    setCleaning(true);
    try {
      const removed = await clearOrphanPhotos();
      onToast(
        removed > 0
          ? `${removed} file foto tidak terpakai berhasil dibersihkan.`
          : 'Penyimpanan sudah rapi, tidak ada file sisa.',
      );
    } finally {
      setCleaning(false);
    }
  };

  const logoSlots: Array<{
    key: keyof CustomLogos;
    label: string;
    defaultSvg: string;
    ref: React.RefObject<HTMLInputElement | null>;
  }> = [
    { key: 'danantaraPhotoId', label: 'Logo Kiri (Danantara Indonesia)', defaultSvg: DANANTARA_SVG, ref: danantaraRef },
    { key: 'citarPhotoId', label: 'Logo Tengah (CITAR)', defaultSvg: CITAR_SVG, ref: citarRef },
    { key: 'kaiPhotoId', label: 'Logo Kanan (KAI)', defaultSvg: KAI_SVG, ref: kaiRef },
  ];

  return (
    <div className="space-y-5 animate-renwas-fade-in">
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <h1 className="text-lg font-bold text-slate-900">Pengaturan Aplikasi</h1>
        <p className="mt-0.5 text-xs text-slate-600">
          Kelola logo header PDF resmi, kualitas foto, serta penyimpanan lokal perangkat.
        </p>
      </div>

      {/* Logo Header PDF Customization */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div>
          <h2 className="text-sm font-bold text-[#1D3C85]">Logo Header Resmi pada PDF</h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Logo vektor bawaan sudah siap pakai secara offline. Anda dapat menggantinya dengan file PNG/JPG asli bila diperlukan.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {logoSlots.map((slot) => {
            const customId = settings.logos[slot.key];
            return (
              <div
                key={slot.key}
                className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5"
              >
                <p className="text-xs font-bold text-slate-800">{slot.label}</p>

                <div className="flex h-16 items-center justify-center rounded border border-slate-200 bg-white p-2">
                  {customId ? (
                    <LocalPhoto
                      photoId={customId}
                      alt={slot.label}
                      className="h-full w-full flex items-center justify-center"
                      imgClassName="max-h-full max-w-full object-contain"
                    />
                  ) : (
                    <img
                      src={svgToDataUri(slot.defaultSvg)}
                      alt={slot.label}
                      className="max-h-full max-w-full object-contain"
                    />
                  )}
                </div>

                <input
                  ref={slot.ref}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    void handleUploadLogo(slot.key, e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => slot.ref.current?.click()}
                    className="flex min-h-[38px] flex-1 items-center justify-center gap-1 rounded-lg bg-[#1D3C85] px-2 text-xs font-semibold text-white hover:bg-[#142A60] cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Ganti
                  </button>
                  {customId && (
                    <button
                      type="button"
                      onClick={() => void handleResetLogo(slot.key)}
                      className="flex min-h-[38px] items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                      aria-label="Reset logo bawaan"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Quality & Preferences */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <h2 className="text-sm font-bold text-[#1D3C85]">Preferensi Penyimpanan & PDF</h2>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-3.5">
          <div>
            <p className="text-sm font-semibold text-slate-900">Kualitas Foto Dokumentasi</p>
            <p className="text-xs text-slate-600">
              Pilih Tinggi untuk hasil cetak PDF paling tajam, atau Standar untuk hemat ruang HP.
            </p>
          </div>
          <select
            value={settings.pdf.maxPhotoQuality}
            onChange={(e) =>
              void onSaveSettings({
                ...settings,
                pdf: {
                  ...settings.pdf,
                  maxPhotoQuality: e.target.value === 'standar' ? 'standar' : 'tinggi',
                },
                updatedAt: Date.now(),
              })
            }
            className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900"
          >
            <option value="tinggi">Tinggi (Direkomendasikan)</option>
            <option value="standar">Standar (Hemat Ruang)</option>
          </select>
        </div>

        <label className="flex items-center justify-between gap-4 border-b border-slate-100 pb-3.5 cursor-pointer">
          <div>
            <p className="text-sm font-semibold text-slate-900">Tampilkan Tanda Tangan di Akhir PDF</p>
            <p className="text-xs text-slate-600">
              Kotak KSB TA dan SPV PERKA & YAN TA hanya muncul 1x di halaman akhir laporan harian.
            </p>
          </div>
          <input
            type="checkbox"
            checked={settings.pdf.showSignatures}
            onChange={(e) =>
              void onSaveSettings({
                ...settings,
                pdf: { ...settings.pdf, showSignatures: e.target.checked },
                updatedAt: Date.now(),
              })
            }
            className="h-5 w-5 accent-[#1D3C85]"
          />
        </label>

        <label className="flex items-center justify-between gap-4 border-b border-slate-100 pb-3.5 cursor-pointer">
          <div>
            <p className="text-sm font-semibold text-slate-900">Tampilkan Tanda Pengenal di Cover</p>
            <p className="text-xs text-slate-600">
              Bingkai kartu sertifikat / tanda pengenal pada halaman 1 PDF.
            </p>
          </div>
          <input
            type="checkbox"
            checked={settings.pdf.showIdCardOnCover}
            onChange={(e) =>
              void onSaveSettings({
                ...settings,
                pdf: { ...settings.pdf, showIdCardOnCover: e.target.checked },
                updatedAt: Date.now(),
              })
            }
            className="h-5 w-5 accent-[#1D3C85]"
          />
        </label>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            disabled={cleaning}
            onClick={() => void handleCleanup()}
            className="flex min-h-[42px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            <Trash2 className="h-4 w-4" />
            {cleaning ? 'Membersihkan...' : 'Bersihkan Sisa Foto Tidak Terpakai'}
          </button>

          <button
            type="button"
            onClick={onLoadSampleJune2026}
            className="flex min-h-[42px] items-center gap-2 rounded-lg border border-[#EE6C2D]/40 bg-[#FFF3EC] px-4 py-2 text-xs font-semibold text-[#D45619] hover:bg-[#ffe7d9] cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
            Muat Template Contoh Juni 2026
          </button>
        </div>
      </section>

      {/* App Identity & Install */}
      <section className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <AppLogo size={54} />
          <div>
            <h2 className="text-base font-bold text-[#1D3C85]">LAPORAN RENWAS</h2>
            <p className="text-xs font-bold text-[#EE6C2D]">APLIKASI BUATAN GIGIH</p>
            <p className="mt-0.5 text-xs text-slate-600">
              Mode 100% Offline · Penyimpanan Lokal IndexedDB · Tanpa Login & Tanpa Server Online
            </p>
          </div>
        </div>
        <PWAInstallButton />
      </section>
    </div>
  );
};
