import React, { useRef, useState } from 'react';
import { Eraser, Check, Upload, X } from 'lucide-react';

interface SignaturePadModalProps {
  open: boolean;
  title: string;
  onSaveDataUrl: (dataUrl: string) => void;
  onUploadFile: (file: File) => void;
  onClose: () => void;
}

export const SignaturePadModal: React.FC<SignaturePadModalProps> = ({
  open,
  title,
  onSaveDataUrl,
  onUploadFile,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [hasStroke, setHasStroke] = useState(false);

  if (!open) return null;

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(e.pointerId);
    const { x, y } = getPos(e);
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    setDrawing(true);
    setHasStroke(true);
  };

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const endDraw = () => {
    setDrawing(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasStroke(false);
  };

  const handleSave = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasStroke) return;
    onSaveDataUrl(canvas.toDataURL('image/png'));
    clearCanvas();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl bg-white p-5 shadow-xl animate-renwas-fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h3 className="text-base font-bold text-slate-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-3 text-xs text-slate-600">
          Gambar tanda tangan di kotak di bawah ini menggunakan jari/mouse, atau unggah gambar tanda tangan dari galeri HP.
        </p>

        <div className="mt-3 overflow-hidden rounded-lg border border-slate-300 bg-white">
          <canvas
            ref={canvasRef}
            width={600}
            height={220}
            className="h-44 w-full touch-none cursor-crosshair bg-white"
            onPointerDown={startDraw}
            onPointerMove={moveDraw}
            onPointerUp={endDraw}
            onPointerLeave={endDraw}
          />
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onUploadFile(file);
              onClose();
            }
            e.target.value = '';
          }}
        />

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={clearCanvas}
              className="flex min-h-[42px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Eraser className="h-4 w-4" />
              Hapus
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#1D3C85]/30 bg-[#EFF3FB] px-3.5 py-2 text-sm font-medium text-[#1D3C85] hover:bg-[#dfe8f8] cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              Pilih Gambar
            </button>
          </div>

          <button
            type="button"
            disabled={!hasStroke}
            onClick={handleSave}
            className="flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#1D3C85] px-5 py-2 text-sm font-semibold text-white hover:bg-[#142A60] disabled:opacity-40 cursor-pointer"
          >
            <Check className="h-4 w-4" />
            Simpan Tanda Tangan
          </button>
        </div>
      </div>
    </div>
  );
};
