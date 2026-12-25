import React, { useRef, useState } from 'react';
import { Save, Upload, Trash2, PenLine } from 'lucide-react';
import type { AppSettings, OfficerIdentity } from '../../types/renwas';
import { INDONESIAN_MONTHS_TITLE } from '../../lib/dateUtils';
import { compressAndSaveImageFile, saveDataUrlAsPhoto } from '../../lib/db';
import { LocalPhoto } from '../LocalPhoto';
import { SignaturePadModal } from '../SignaturePad';

interface IdentitasViewProps {
  settings: AppSettings;
  onSaveSettings: (next: AppSettings, switchPeriod?: boolean) => Promise<void>;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const IdentitasView: React.FC<IdentitasViewProps> = ({
  settings,
  onSaveSettings,
  onToast,
}) => {
  const [form, setForm] = useState<OfficerIdentity>({ ...settings.identity });
  const [saving, setSaving] = useState(false);
  const [sigTarget, setSigTarget] = useState<'ksb' | 'spv' | null>(null);
  const idCardInputRef = useRef<HTMLInputElement | null>(null);

  const years = Array.from({ length: 11 }, (_, i) => new Date().getFullYear() - 3 + i);

  const update = <K extends keyof OfficerIdentity>(key: K, value: OfficerIdentity[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const periodChanged =
        form.activeMonth !== settings.identity.activeMonth ||
        form.activeYear !== settings.identity.activeYear;
      await onSaveSettings(
        { ...settings, identity: { ...form }, updatedAt: Date.now() },
        periodChanged,
      );
      onToast('Identitas petugas berhasil disimpan secara lokal.');
    } finally {
      setSaving(false);
    }
  };

  const handleIdCardUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const ref = await compressAndSaveImageFile(file, {
        maxDimension: 1400,
        quality: 0.9,
        preserveTransparency: file.type === 'image/png',
      });
      update('idCardPhotoId', ref.id);
      onToast('Foto Tanda Pengenal (ID Card) berhasil dimuat.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal memuat foto kartu.', 'error');
    }
  };

  const handleSaveSignatureDataUrl = async (dataUrl: string) => {
    if (!sigTarget) return;
    const ref = await saveDataUrlAsPhoto(dataUrl, `ttd_${sigTarget}.png`, 'image/png');
    if (sigTarget === 'ksb') update('ksbSignaturePhotoId', ref.id);
    if (sigTarget === 'spv') update('spvSignaturePhotoId', ref.id);
    onToast('Tanda tangan berhasil disimpan.');
  };

  const handleUploadSignatureFile = async (file: File) => {
    if (!sigTarget) return;
    const ref = await compressAndSaveImageFile(file, {
      maxDimension: 900,
      quality: 0.92,
      preserveTransparency: true,
    });
    if (sigTarget === 'ksb') update('ksbSignaturePhotoId', ref.id);
    if (sigTarget === 'spv') update('spvSignaturePhotoId', ref.id);
    onToast('Gambar tanda tangan berhasil dimuat.');
  };

  return (
    <form onSubmit={(e) => void handleSave(e)} className="space-y-5 animate-renwas-fade-in">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Identitas Petugas</h1>
          <p className="text-xs text-slate-600">
            Data ini otomatis ditampilkan pada Cover, Header Tabel Laporan Harian, dan Kolom Tanda Tangan PDF.
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#1D3C85] px-5 py-2 text-sm font-semibold text-white hover:bg-[#142A60] disabled:opacity-50 cursor-pointer whitespace-nowrap"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Menyimpan...' : 'Simpan Identitas'}
        </button>
      </div>

      {/* Main Officer Data */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <h2 className="text-sm font-bold text-[#1D3C85] border-b border-slate-100 pb-2">
          Data Petugas & Periode Laporan
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-800">Nama Petugas</label>
            <input
              type="text"
              value={form.nama}
              onChange={(e) => update('nama', e.target.value)}
              placeholder="Contoh: GALIH SAHARA"
              className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-[#1D3C85] focus:outline-none focus:ring-2 focus:ring-[#1D3C85]/20"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-800">NIPP / NIP</label>
            <input
              type="text"
              value={form.nipp}
              onChange={(e) => update('nipp', e.target.value)}
              placeholder="Contoh: 56071"
              className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm tabular-nums text-slate-900 focus:border-[#1D3C85] focus:outline-none focus:ring-2 focus:ring-[#1D3C85]/20"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-bold text-slate-800">
              Jabatan (pada Header Tabel Laporan Harian)
            </label>
            <input
              type="text"
              value={form.jabatan}
              onChange={(e) => update('jabatan', e.target.value)}
              placeholder="Contoh: SPV PERKA DAN YAN STASIUN BESAR C TULUNGAGUNG"
              className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-[#1D3C85] focus:outline-none focus:ring-2 focus:ring-[#1D3C85]/20"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-800">
              Judul Jabatan Cover Baris 1
            </label>
            <input
              type="text"
              value={form.jabatanLengkapCoverLine1}
              onChange={(e) => update('jabatanLengkapCoverLine1', e.target.value)}
              placeholder="SPV PERKA DAN YAN STASIUN BESAR C"
              className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-[#1D3C85] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-800">
              Judul Jabatan Cover Baris 2 (Nama Kota/Stasiun)
            </label>
            <input
              type="text"
              value={form.jabatanLengkapCoverLine2}
              onChange={(e) => update('jabatanLengkapCoverLine2', e.target.value)}
              placeholder="TULUNGAGUNG"
              className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-[#1D3C85] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-800">Unit Organisasi</label>
            <input
              type="text"
              value={form.unitOrganisasi}
              onChange={(e) => update('unitOrganisasi', e.target.value)}
              placeholder="Contoh: DAOP VII MADIUN"
              className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-[#1D3C85] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-800">Nama Stasiun</label>
            <input
              type="text"
              value={form.namaStasiun}
              onChange={(e) => update('namaStasiun', e.target.value)}
              placeholder="Contoh: STASIUN BESAR C TULUNGAGUNG"
              className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm text-slate-900 focus:border-[#1D3C85] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-800">Bulan Laporan</label>
            <select
              value={form.activeMonth}
              onChange={(e) => update('activeMonth', Number(e.target.value))}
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
            <label className="mb-1.5 block text-xs font-bold text-slate-800">Tahun Laporan</label>
            <select
              value={form.activeYear}
              onChange={(e) => update('activeYear', Number(e.target.value))}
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
      </section>

      {/* Cover ID Card Photo */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="text-sm font-bold text-[#1D3C85] border-b border-slate-100 pb-2">
          Foto Tanda Pengenal (Cover Halaman 1)
        </h2>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          {form.idCardPhotoId ? (
            <LocalPhoto
              photoId={form.idCardPhotoId}
              alt="Tanda Pengenal"
              className="h-36 w-56 shrink-0 overflow-hidden rounded-lg border border-slate-300 bg-slate-50 p-1"
              imgClassName="h-full w-full object-contain"
            />
          ) : (
            <div className="flex h-32 w-56 shrink-0 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-500">
              Belum ada foto kartu
            </div>
          )}

          <div className="space-y-2">
            <p className="text-xs leading-relaxed text-slate-600">
              Unggah foto kartu sertifikat/tanda pengenal resmi untuk ditampilkan di dalam bingkai tengah pada halaman Cover PDF (sesuai dokumen referensi).
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                ref={idCardInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  void handleIdCardUpload(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => idCardInputRef.current?.click()}
                className="flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#EE6C2D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#D45619] cursor-pointer"
              >
                <Upload className="h-4 w-4" />
                {form.idCardPhotoId ? 'Ganti Foto Kartu' : 'Upload Foto Kartu'}
              </button>
              {form.idCardPhotoId && (
                <button
                  type="button"
                  onClick={() => update('idCardPhotoId', null)}
                  className="flex min-h-[42px] items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                  Hapus
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Signatures Section (KSB TA & SPV PERKA & YAN TA) */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <h2 className="text-sm font-bold text-[#1D3C85] border-b border-slate-100 pb-2">
          Kolom Tanda Tangan Akhir Laporan PDF
        </h2>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* KSB Box */}
          <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <h3 className="text-xs font-bold uppercase text-slate-700">Pejabat Kiri (KSB)</h3>
            <input
              type="text"
              value={form.ksbTitle}
              onChange={(e) => update('ksbTitle', e.target.value)}
              placeholder="KSB TA"
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
            />
            <input
              type="text"
              value={form.ksbNama}
              onChange={(e) => update('ksbNama', e.target.value)}
              placeholder="Nama Lengkap KSB"
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
            />
            <input
              type="text"
              value={form.ksbNipp}
              onChange={(e) => update('ksbNipp', e.target.value)}
              placeholder="NIPP KSB"
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm tabular-nums text-slate-900"
            />

            <div className="flex items-center justify-between gap-2 pt-1">
              {form.ksbSignaturePhotoId ? (
                <LocalPhoto
                  photoId={form.ksbSignaturePhotoId}
                  alt="Tanda tangan KSB"
                  className="h-16 w-36 overflow-hidden rounded border border-slate-300 bg-white p-1"
                  imgClassName="h-full w-full object-contain"
                />
              ) : (
                <div className="flex h-16 w-36 items-center justify-center rounded border border-dashed border-slate-300 bg-white text-[11px] text-slate-400">
                  Belum ada TTD
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => setSigTarget('ksb')}
                  className="flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#1D3C85] px-3 text-xs font-semibold text-white hover:bg-[#142A60] cursor-pointer"
                >
                  <PenLine className="h-3.5 w-3.5" />
                  Tanda Tangan
                </button>
                {form.ksbSignaturePhotoId && (
                  <button
                    type="button"
                    onClick={() => update('ksbSignaturePhotoId', null)}
                    className="flex min-h-[34px] items-center justify-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 cursor-pointer"
                  >
                    Hapus TTD
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* SPV Box */}
          <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <h3 className="text-xs font-bold uppercase text-slate-700">Pejabat Kanan (SPV)</h3>
            <input
              type="text"
              value={form.spvTitle}
              onChange={(e) => update('spvTitle', e.target.value)}
              placeholder="SPV PERKA & YAN TA"
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
            />
            <input
              type="text"
              value={form.spvNama}
              onChange={(e) => update('spvNama', e.target.value)}
              placeholder="Nama Lengkap SPV"
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
            />
            <input
              type="text"
              value={form.spvNipp}
              onChange={(e) => update('spvNipp', e.target.value)}
              placeholder="NIPP SPV"
              className="min-h-[42px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm tabular-nums text-slate-900"
            />

            <div className="flex items-center justify-between gap-2 pt-1">
              {form.spvSignaturePhotoId ? (
                <LocalPhoto
                  photoId={form.spvSignaturePhotoId}
                  alt="Tanda tangan SPV"
                  className="h-16 w-36 overflow-hidden rounded border border-slate-300 bg-white p-1"
                  imgClassName="h-full w-full object-contain"
                />
              ) : (
                <div className="flex h-16 w-36 items-center justify-center rounded border border-dashed border-slate-300 bg-white text-[11px] text-slate-400">
                  Belum ada TTD
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => setSigTarget('spv')}
                  className="flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#1D3C85] px-3 text-xs font-semibold text-white hover:bg-[#142A60] cursor-pointer"
                >
                  <PenLine className="h-3.5 w-3.5" />
                  Tanda Tangan
                </button>
                {form.spvSignaturePhotoId && (
                  <button
                    type="button"
                    onClick={() => update('spvSignaturePhotoId', null)}
                    className="flex min-h-[34px] items-center justify-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 cursor-pointer"
                  >
                    Hapus TTD
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <SignaturePadModal
        open={sigTarget !== null}
        title={sigTarget === 'ksb' ? 'Tanda Tangan KSB TA' : 'Tanda Tangan SPV PERKA & YAN TA'}
        onSaveDataUrl={(url) => void handleSaveSignatureDataUrl(url)}
        onUploadFile={(file) => void handleUploadSignatureFile(file)}
        onClose={() => setSigTarget(null)}
      />
    </form>
  );
};
