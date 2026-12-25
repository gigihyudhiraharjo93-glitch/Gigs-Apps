import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Upload,
  ShieldCheck,
  HardDrive,
  FileArchive,
  AlertTriangle,
} from 'lucide-react';
import {
  applyValidatedBackup,
  createFullBackupZip,
  inspectAndValidateBackupZip,
  type InspectedBackup,
} from '../../lib/backup';
import { formatBytes, getStorageStats } from '../../lib/db';
import { ConfirmModal } from '../ConfirmModal';

interface BackupViewProps {
  onRestored: () => Promise<void>;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const BackupView: React.FC<BackupViewProps> = ({ onRestored, onToast }) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [stats, setStats] = useState<{
    reportCount: number;
    photoCount: number;
    photoBytes: number;
    quotaBytes: number | null;
    usageBytes: number | null;
  } | null>(null);
  const [exporting, setExporting] = useState(false);
  const [inspecting, setInspecting] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [pendingBackup, setPendingBackup] = useState<InspectedBackup | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadStats = async () => {
    const s = await getStorageStats();
    setStats(s);
  };

  useEffect(() => {
    void loadStats();
  }, []);

  const handleExportZip = async () => {
    setExporting(true);
    setErrorMsg(null);
    try {
      const { blob, fileName, manifest } = await createFullBackupZip();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      onToast(
        `Backup ZIP berhasil dibuat (${manifest.reportCount} laporan, ${manifest.photoCount} foto).`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membuat file backup ZIP.';
      setErrorMsg(msg);
      onToast(msg, 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleSelectZip = async (file: File | undefined) => {
    if (!file) return;
    setInspecting(true);
    setErrorMsg(null);
    try {
      const inspected = await inspectAndValidateBackupZip(file);
      setPendingBackup(inspected);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'File backup ZIP tidak dapat dibaca.';
      setErrorMsg(msg);
      onToast(msg, 'error');
    } finally {
      setInspecting(false);
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingBackup) return;
    setRestoring(true);
    setErrorMsg(null);
    try {
      await applyValidatedBackup(pendingBackup);
      await onRestored();
      await loadStats();
      onToast(
        `Restore selesai! ${pendingBackup.manifest.reportCount} laporan dan ${pendingBackup.manifest.photoCount} foto dipulihkan.`,
      );
      setPendingBackup(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memulihkan database dari backup.';
      setErrorMsg(msg);
      onToast(msg, 'error');
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="space-y-5 animate-renwas-fade-in">
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <h1 className="text-lg font-bold text-slate-900">Backup dan Restore (Format ZIP)</h1>
        <p className="mt-0.5 text-xs text-slate-600">
          Seluruh database laporan, identitas petugas, tanda tangan, dan semua foto dokumentasi dibungkus ke satu arsip ZIP lokal.
        </p>
      </div>

      {/* Storage Stats */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-2 text-sm font-bold text-[#1D3C85]">
          <HardDrive className="h-4 w-4" />
          Ringkasan Penyimpanan Lokal
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <p className="text-xs text-slate-500">Arsip Bulanan</p>
            <p className="mt-0.5 text-xl font-bold text-slate-900 tabular-nums">
              {stats ? `${stats.reportCount}` : '-'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Total Foto</p>
            <p className="mt-0.5 text-xl font-bold text-slate-900 tabular-nums">
              {stats ? `${stats.photoCount}` : '-'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Ukuran Foto</p>
            <p className="mt-0.5 text-xl font-bold text-slate-900 tabular-nums">
              {stats ? formatBytes(stats.photoBytes) : '-'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Kapasitas Perangkat</p>
            <p className="mt-0.5 text-base font-bold text-slate-900 tabular-nums">
              {stats?.quotaBytes ? formatBytes(stats.quotaBytes) : 'Lokal'}
            </p>
          </div>
        </div>
      </section>

      {errorMsg && (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Action Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Export Backup */}
        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
          <div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EFF3FB] text-[#1D3C85]">
              <FileArchive className="h-5 w-5" />
            </div>
            <h2 className="mt-3 text-base font-bold text-slate-900">Backup Lengkap ke ZIP</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Ekspor seluruh data laporan bulanan, identitas, tanda tangan, logo kustom, dan semua foto ke file <strong>.zip</strong>. Anda dapat memilih folder tujuan penyimpanan langsung di HP.
            </p>
          </div>

          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExportZip()}
            className="mt-5 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#1D3C85] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#142A60] disabled:opacity-50 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            {exporting ? 'Membuat Arsip ZIP...' : 'Download Backup ZIP'}
          </button>
        </section>

        {/* Restore Backup */}
        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
          <div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFF3EC] text-[#EE6C2D]">
              <Upload className="h-5 w-5" />
            </div>
            <h2 className="mt-3 text-base font-bold text-slate-900">Restore dari File ZIP</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Pilih file backup <strong>.zip</strong> resmi LAPORAN RENWAS dari folder perangkat. Seluruh isi arsip diverifikasi penuh terlebih dahulu sebelum mengganti data yang ada.
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".zip,application/zip"
            className="hidden"
            onChange={(e) => {
              void handleSelectZip(e.target.files?.[0]);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            disabled={inspecting || restoring}
            onClick={() => fileInputRef.current?.click()}
            className="mt-5 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#EE6C2D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#D45619] disabled:opacity-50 cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            {inspecting ? 'Memverifikasi File ZIP...' : 'Pilih File Backup ZIP'}
          </button>
        </section>
      </div>

      {/* Safety Note */}
      <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
        <p className="leading-relaxed">
          <strong>Perlindungan Data Aman:</strong> Saat proses restore dijalankan, aplikasi memeriksa kelengkapan berkas <code>database.json</code> dan seluruh file foto di dalam ZIP terlebih dahulu. Data lama tidak akan pernah dihapus jika file backup rusak atau tidak lengkap.
        </p>
      </div>

      <ConfirmModal
        open={Boolean(pendingBackup)}
        title="Konfirmasi Restore Backup"
        message={
          pendingBackup
            ? `File backup terverifikasi valid (${pendingBackup.manifest.reportCount} laporan, ${pendingBackup.manifest.photoCount} foto, dibuat ${new Date(pendingBackup.manifest.exportedAt).toLocaleString('id-ID')}). Lanjutkan memulihkan seluruh data sekarang?`
            : ''
        }
        confirmLabel={restoring ? 'Memulihkan...' : 'Ya, Pulihkan Data'}
        onConfirm={() => void handleConfirmRestore()}
        onCancel={() => setPendingBackup(null)}
      />
    </div>
  );
};
