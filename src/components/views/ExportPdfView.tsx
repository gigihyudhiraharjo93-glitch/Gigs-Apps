import React, { useEffect, useState } from 'react';
import {
  FileDown,
  Eye,
  Share2,
  Printer,
  Paperclip,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import type { AppSettings, MonthlyReport, PhotoRef } from '../../types/renwas';
import { getMonthNameUpper, makePdfFileName } from '../../lib/dateUtils';
import { generateRenwasPdf, type GeneratedPdfResult } from '../../lib/pdfGenerator';
import { DocumentModuleView } from './DocumentModuleView';

interface ExportPdfViewProps {
  report: MonthlyReport;
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => Promise<void>;
  onSwitchPeriod: (year: number, month: number) => Promise<void>;
  onUpdateLampiran: (nextPhotos: PhotoRef[]) => Promise<void>;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const ExportPdfView: React.FC<ExportPdfViewProps> = ({
  report,
  settings,
  onUpdateSettings,
  onSwitchPeriod,
  onUpdateLampiran,
  onToast,
}) => {
  const [pdfResult, setPdfResult] = useState<GeneratedPdfResult | null>(null);
  const [generating, setGenerating] = useState(false);
  const [showLampiranManager, setShowLampiranManager] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileName = makePdfFileName(report.month, report.year);
  const opts = settings.pdf;

  useEffect(() => {
    return () => {
      if (pdfResult?.url) {
        URL.revokeObjectURL(pdfResult.url);
      }
    };
  }, [pdfResult]);

  const handleToggleOption = async (key: keyof AppSettings['pdf'], value: boolean | string) => {
    const next: AppSettings = {
      ...settings,
      pdf: { ...settings.pdf, [key]: value },
      updatedAt: Date.now(),
    };
    await onUpdateSettings(next);
  };

  const buildPdf = async (): Promise<GeneratedPdfResult | null> => {
    setGenerating(true);
    setErrorMsg(null);
    try {
      if (pdfResult?.url) {
        URL.revokeObjectURL(pdfResult.url);
      }
      const res = await generateRenwasPdf(report, settings);
      setPdfResult(res);
      onToast(`PDF berhasil dibuat (${res.pageCount} halaman).`);
      return res;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membuat file PDF.';
      setErrorMsg(msg);
      onToast(msg, 'error');
      return null;
    } finally {
      setGenerating(false);
    }
  };

  const handleDownload = async () => {
    const res = pdfResult || (await buildPdf());
    if (!res) return;
    const a = document.createElement('a');
    a.href = res.url;
    a.download = res.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    onToast(`Mengunduh ${res.fileName}`);
  };

  const handleShare = async () => {
    const res = pdfResult || (await buildPdf());
    if (!res) return;
    const file = new File([res.blob], res.fileName, { type: 'application/pdf' });
    if (typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          title: res.fileName,
          text: `Laporan Renwas ${getMonthNameUpper(report.month)} ${report.year}`,
          files: [file],
        });
        return;
      } catch (err) {
        if ((err as DOMException)?.name === 'AbortError') return;
      }
    }
    // Fallback download when browser does not support Web Share files
    const a = document.createElement('a');
    a.href = res.url;
    a.download = res.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    onToast('Perangkat ini mengunduh file PDF agar dapat dibagikan langsung.', 'info');
  };

  const handlePrint = async () => {
    const res = pdfResult || (await buildPdf());
    if (!res) return;
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.src = res.url;
    document.body.appendChild(iframe);
    iframe.onload = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        onToast('Gunakan tombol Download lalu cetak dari aplikasi pembaca PDF.', 'info');
      }
    };
  };

  return (
    <div className="space-y-5 animate-renwas-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            Export PDF Gabungan — {getMonthNameUpper(report.month)} {report.year}
          </h1>
          <p className="mt-0.5 text-xs text-slate-600">
            Nama file: <span className="font-semibold text-slate-900">{fileName}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowLampiranManager((v) => !v)}
          className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#1D3C85]/35 bg-[#EFF3FB] px-4 py-2 text-xs font-semibold text-[#1D3C85] hover:bg-[#dfe8f8] cursor-pointer whitespace-nowrap"
        >
          <Paperclip className="h-4 w-4" />
          Lampiran Surat ({report.lampiranPhotos.length})
        </button>
      </div>

      {/* Conditional inline Lampiran uploader */}
      {showLampiranManager && (
        <div className="rounded-xl border border-[#1D3C85]/30 bg-slate-50 p-3">
          <DocumentModuleView
            title="Lampiran Surat Sakit / Cuti / Diklat"
            description="Halaman lampiran otomatis muncul di bagian akhir PDF hanya jika terdapat dokumen lampiran."
            emptyHint="Belum ada dokumen lampiran surat"
            report={report}
            photos={report.lampiranPhotos}
            onSwitchPeriod={onSwitchPeriod}
            onUpdatePhotos={onUpdateLampiran}
            onToast={onToast}
          />
        </div>
      )}

      {/* Checklist Structure Summary */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <h2 className="text-sm font-bold text-[#1D3C85]">
            Susunan Halaman (Master Template DATA DUKUNG RENWAS)
          </h2>
          <span className="text-xs font-medium text-slate-500">Kertas A4 · Siap Cetak</span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 text-xs">
          <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 p-3 cursor-pointer hover:bg-slate-50">
            <input
              type="checkbox"
              checked={opts.includeCover}
              onChange={(e) => void handleToggleOption('includeCover', e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#1D3C85]"
            />
            <div>
              <p className="font-bold text-slate-900">Halaman 1: Cover</p>
              <p className="text-slate-600">DATA DUKUNG RENWAS, Nama, NIPP, ID Card</p>
            </div>
          </label>

          <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 p-3 cursor-pointer hover:bg-slate-50">
            <input
              type="checkbox"
              checked={opts.includeRooster}
              onChange={(e) => void handleToggleOption('includeRooster', e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#1D3C85]"
            />
            <div>
              <p className="font-bold text-slate-900">Halaman 2: Rooster Dinasan</p>
              <p className="text-slate-600">{report.roosterPhotos.length} foto dokumen asli</p>
            </div>
          </label>

          <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 p-3 cursor-pointer hover:bg-slate-50">
            <input
              type="checkbox"
              checked={opts.includeHadir}
              onChange={(e) => void handleToggleOption('includeHadir', e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#1D3C85]"
            />
            <div>
              <p className="font-bold text-slate-900">Halaman 3: Presensi Kehadiran</p>
              <p className="text-slate-600">{report.hadirPhotos.length} foto daftar hadir</p>
            </div>
          </label>

          <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 p-3 cursor-pointer hover:bg-slate-50">
            <input
              type="checkbox"
              checked={opts.landscapeRoosterPresensi}
              onChange={(e) =>
                void handleToggleOption('landscapeRoosterPresensi', e.target.checked)
              }
              className="mt-0.5 h-4 w-4 accent-[#1D3C85]"
            />
            <div>
              <p className="font-bold text-slate-900">Orientasi Sesuai Referensi</p>
              <p className="text-slate-600">Rooster & Presensi A4 Landscape, tabel Portrait</p>
            </div>
          </label>

          <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 p-3 cursor-pointer hover:bg-slate-50">
            <input
              type="checkbox"
              checked={opts.repeatTableHeader}
              onChange={(e) => void handleToggleOption('repeatTableHeader', e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#1D3C85]"
            />
            <div>
              <p className="font-bold text-slate-900">Ulangi Header Tabel</p>
              <p className="text-slate-600">Tampilkan judul kolom di tiap halaman tabel</p>
            </div>
          </label>

          <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 p-3 cursor-pointer hover:bg-slate-50">
            <input
              type="checkbox"
              checked={opts.includeLampiran}
              onChange={(e) => void handleToggleOption('includeLampiran', e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#1D3C85]"
            />
            <div>
              <p className="font-bold text-slate-900">Lampiran Surat</p>
              <p className="text-slate-600">
                {report.lampiranPhotos.length > 0
                  ? `${report.lampiranPhotos.length} lampiran disertakan`
                  : 'Otomatis disembunyikan (kosong)'}
              </p>
            </div>
          </label>
        </div>

        {/* 4 Action Buttons: Preview, Download, Bagikan, Cetak */}
        <div className="grid grid-cols-2 gap-2.5 pt-2 sm:grid-cols-4">
          <button
            type="button"
            disabled={generating}
            onClick={() => void buildPdf()}
            className="flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-[#1D3C85] px-4 py-2 text-sm font-semibold text-white hover:bg-[#142A60] disabled:opacity-50 cursor-pointer"
          >
            {generating ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />}
            Preview
          </button>

          <button
            type="button"
            disabled={generating}
            onClick={() => void handleDownload()}
            className="flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-[#EE6C2D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#D45619] disabled:opacity-50 cursor-pointer"
          >
            <FileDown className="h-4 w-4" />
            Download
          </button>

          <button
            type="button"
            disabled={generating}
            onClick={() => void handleShare()}
            className="flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-[#1D3C85] bg-white px-4 py-2 text-sm font-semibold text-[#1D3C85] hover:bg-[#EFF3FB] disabled:opacity-50 cursor-pointer"
          >
            <Share2 className="h-4 w-4" />
            Bagikan
          </button>

          <button
            type="button"
            disabled={generating}
            onClick={() => void handlePrint()}
            className="flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            Cetak
          </button>
        </div>
      </section>

      {errorMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Embedded Live PDF Preview */}
      {pdfResult && (
        <section className="overflow-hidden rounded-xl border border-slate-300 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>
                Preview Siap — {pdfResult.fileName} ({pdfResult.pageCount} halaman)
              </span>
            </div>
            <button
              type="button"
              onClick={() => void buildPdf()}
              className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-[#1D3C85] hover:bg-[#EFF3FB] cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Perbarui Preview
            </button>
          </div>

          <iframe
            src={pdfResult.url}
            title="Preview PDF LAPORAN RENWAS"
            className="h-[680px] w-full bg-slate-200"
          />
          <p className="border-t border-slate-200 bg-slate-50 px-4 py-2 text-center text-xs text-slate-600">
            Jika preview di layar ponsel tidak tampil penuh, gunakan tombol <strong>Download</strong> untuk membuka langsung di pembaca PDF perangkat.
          </p>
        </section>
      )}
    </div>
  );
};
