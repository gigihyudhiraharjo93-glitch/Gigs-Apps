import { jsPDF } from 'jspdf';
import type { AppSettings, DailyEntry, MonthlyReport, PhotoRef } from '../types/renwas';
import { getDefaultBrandPngs } from './brandGraphics';
import {
  formatIndonesianDateUpper,
  getIndonesianDayName,
  getMonthNameUpper,
  makePdfFileName,
  sortEntriesByDate,
} from './dateUtils';
import { getPhotoDataUrl } from './db';

interface LoadedImage {
  dataUrl: string;
  format: 'PNG' | 'JPEG';
  width: number;
  height: number;
}

async function resolveImage(photoId: string | null | undefined): Promise<LoadedImage | null> {
  if (!photoId) return null;
  const dataUrl = await getPhotoDataUrl(photoId);
  if (!dataUrl) return null;
  const format: 'PNG' | 'JPEG' = dataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      resolve({
        dataUrl,
        format,
        width: img.naturalWidth || 1,
        height: img.naturalHeight || 1,
      });
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

async function resolveRawDataUrl(dataUrl: string): Promise<LoadedImage> {
  const format: 'PNG' | 'JPEG' = dataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      resolve({
        dataUrl,
        format,
        width: img.naturalWidth || 1,
        height: img.naturalHeight || 1,
      });
    };
    img.onerror = () => reject(new Error('Gagal memuat aset gambar PDF'));
    img.src = dataUrl;
  });
}

function fitContain(
  srcW: number,
  srcH: number,
  maxW: number,
  maxH: number,
): { w: number; h: number } {
  const ratio = srcW / Math.max(1, srcH);
  let w = maxW;
  let h = w / ratio;
  if (h > maxH) {
    h = maxH;
    w = h * ratio;
  }
  return { w, h };
}

function drawVectorArrowBullet(doc: jsPDF, x: number, yCenter: number) {
  // Replicates the Wingdings 3D notched right-arrow bullet (➢) used in the reference PDF
  const sz = 2.6;
  doc.setFillColor(17, 17, 17);
  doc.setDrawColor(17, 17, 17);
  doc.setLineWidth(0.15);
  doc.triangle(x, yCenter - sz * 0.48, x + sz, yCenter, x + sz * 0.28, yCenter, 'F');
  doc.setFillColor(255, 255, 255);
  doc.triangle(x, yCenter + sz * 0.48, x + sz, yCenter, x + sz * 0.28, yCenter, 'FD');
}

function drawVectorCheckmark(doc: jsPDF, cx: number, cy: number) {
  doc.setDrawColor(17, 17, 17);
  doc.setLineWidth(0.45);
  doc.setLineCap('round');
  doc.setLineJoin('round');
  doc.line(cx - 1.5, cy + 0.1, cx - 0.35, cy + 1.25);
  doc.line(cx - 0.35, cy + 1.25, cx + 1.65, cy - 1.35);
}

interface BrandBundle {
  danantara: LoadedImage;
  citar: LoadedImage;
  kai: LoadedImage;
  ribbons: LoadedImage;
}

function drawHeaderLogos(doc: jsPDF, brand: BrandBundle, pageWidth: number, marginX = 14) {
  const topY = 8;
  const maxLogoH = 9.2;

  const dFit = fitContain(brand.danantara.width, brand.danantara.height, 42, maxLogoH);
  doc.addImage(brand.danantara.dataUrl, brand.danantara.format, marginX, topY, dFit.w, dFit.h);

  const cFit = fitContain(brand.citar.width, brand.citar.height, 34, 8.2);
  doc.addImage(
    brand.citar.dataUrl,
    brand.citar.format,
    (pageWidth - cFit.w) / 2,
    topY + (maxLogoH - cFit.h) / 2,
    cFit.w,
    cFit.h,
  );

  const kFit = fitContain(brand.kai.width, brand.kai.height, 26, 8.8);
  doc.addImage(
    brand.kai.dataUrl,
    brand.kai.format,
    pageWidth - marginX - kFit.w,
    topY + (maxLogoH - kFit.h) / 2,
    kFit.w,
    kFit.h,
  );
}

function drawCornerRibbons(doc: jsPDF, ribbons: LoadedImage, pageWidth: number, pageHeight: number) {
  const rw = Math.min(72, pageWidth * 0.34);
  const rh = (ribbons.height / ribbons.width) * rw;
  doc.addImage(ribbons.dataUrl, ribbons.format, pageWidth - rw, pageHeight - rh, rw, rh);
}

function drawDailyTableHeader(doc: jsPDF, startX: number, y: number) {
  const colNo = 10;
  const colDate = 27;
  const colPlan = 55;
  const colYa = 12.5;
  const colTidak = 12.5;
  const colReal = colYa + colTidak;
  const colDoc = 65;

  const hTop = 5.4;
  const hSub = 5.0;
  const totalH = hTop + hSub;

  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.25);
  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);

  // Outer header cells
  doc.rect(startX, y, colNo, totalH);
  doc.rect(startX + colNo, y, colDate, totalH);
  doc.rect(startX + colNo + colDate, y, colPlan, totalH);
  doc.rect(startX + colNo + colDate + colPlan, y, colReal, hTop);
  doc.rect(startX + colNo + colDate + colPlan, y + hTop, colYa, hSub);
  doc.rect(startX + colNo + colDate + colPlan + colYa, y + hTop, colTidak, hSub);
  doc.rect(startX + colNo + colDate + colPlan + colReal, y, colDoc, totalH);

  // Labels
  doc.text('NO', startX + colNo / 2, y + totalH / 2 + 1.1, { align: 'center' });

  doc.text('HARI/', startX + colNo + colDate / 2, y + 4.3, { align: 'center' });
  doc.text('TANGGAL', startX + colNo + colDate / 2, y + 8.1, { align: 'center' });

  doc.text('RENCANA KERJA', startX + colNo + colDate + colPlan / 2, y + totalH / 2 + 1.1, {
    align: 'center',
  });

  doc.text('REALISASI', startX + colNo + colDate + colPlan + colReal / 2, y + 3.8, {
    align: 'center',
  });
  doc.setFontSize(8);
  doc.text('YA', startX + colNo + colDate + colPlan + colYa / 2, y + hTop + 3.5, {
    align: 'center',
  });
  doc.text('TIDAK', startX + colNo + colDate + colPlan + colYa + colTidak / 2, y + hTop + 3.5, {
    align: 'center',
  });

  doc.setFontSize(8.5);
  doc.text(
    'DOKUMENTASI/KETERANGAN',
    startX + colNo + colDate + colPlan + colReal + colDoc / 2,
    y + totalH / 2 + 1.1,
    { align: 'center' },
  );

  return y + totalH;
}

export interface GeneratedPdfResult {
  blob: Blob;
  url: string;
  fileName: string;
  pageCount: number;
}

export async function generateRenwasPdf(
  report: MonthlyReport,
  settings: AppSettings,
): Promise<GeneratedPdfResult> {
  const { identity, pdf: opts, logos } = settings;
  const monthUpper = getMonthNameUpper(report.month);
  const fileName = makePdfFileName(report.month, report.year);

  const defaultBrand = await getDefaultBrandPngs();
  const [customDanantara, customCitar, customKai] = await Promise.all([
    resolveImage(logos.danantaraPhotoId),
    resolveImage(logos.citarPhotoId),
    resolveImage(logos.kaiPhotoId),
  ]);

  const brand: BrandBundle = {
    danantara: customDanantara || (await resolveRawDataUrl(defaultBrand.danantara)),
    citar: customCitar || (await resolveRawDataUrl(defaultBrand.citar)),
    kai: customKai || (await resolveRawDataUrl(defaultBrand.kai)),
    ribbons: await resolveRawDataUrl(defaultBrand.ribbons),
  };

  let doc: jsPDF | null = null;
  const ensureDoc = (orientation: 'portrait' | 'landscape'): jsPDF => {
    if (!doc) {
      doc = new jsPDF({
        orientation,
        unit: 'mm',
        format: 'a4',
        compress: true,
      });
    } else {
      doc.addPage('a4', orientation);
    }
    return doc;
  };

  // =========================================================================
  // HALAMAN 1 — COVER DATA DUKUNG RENWAS (A4 Portrait)
  // =========================================================================
  if (opts.includeCover) {
    const p = ensureDoc('portrait');
    const pw = 210;
    const ph = 297;
    drawHeaderLogos(p, brand, pw, 15);
    drawCornerRibbons(p, brand.ribbons, pw, ph);

    p.setTextColor(0, 0, 0);
    p.setFont('helvetica', 'bold');
    p.setFontSize(19.5);
    p.text('DATA DUKUNG RENWAS', pw / 2, 46, { align: 'center' });

    p.setFontSize(20);
    p.text((identity.nama || 'NAMA PETUGAS').toUpperCase(), pw / 2, 72, { align: 'center' });
    p.text(`NIPP. ${(identity.nipp || '-').toUpperCase()}`, pw / 2, 86, { align: 'center' });

    const idCardImg = opts.showIdCardOnCover ? await resolveImage(identity.idCardPhotoId) : null;
    if (idCardImg) {
      const boxMaxW = 108;
      const boxMaxH = 72;
      const fit = fitContain(idCardImg.width, idCardImg.height, boxMaxW, boxMaxH);
      const framePad = 2.5;
      const fx = (pw - (fit.w + framePad * 2)) / 2;
      const fy = 114;
      p.setDrawColor(40, 40, 40);
      p.setLineWidth(0.3);
      p.rect(fx, fy, fit.w + framePad * 2, fit.h + framePad * 2);
      p.addImage(idCardImg.dataUrl, idCardImg.format, fx + framePad, fy + framePad, fit.w, fit.h);
    } else {
      // Subtle clean divider rule when no ID card photo is attached
      p.setDrawColor(29, 60, 133);
      p.setLineWidth(0.9);
      p.line(pw / 2 - 28, 128, pw / 2 + 28, 128);
      p.setDrawColor(238, 108, 45);
      p.setLineWidth(0.9);
      p.line(pw / 2 - 14, 132, pw / 2 + 14, 132);
    }

    const line1 = (identity.jabatanLengkapCoverLine1 || identity.jabatan || '').toUpperCase();
    const line2 = (identity.jabatanLengkapCoverLine2 || identity.namaStasiun || '').toUpperCase();

    p.setFont('helvetica', 'bold');
    p.setFontSize(17.5);
    const wrappedL1 = p.splitTextToSize(line1, 176);
    let yPos = idCardImg ? 214 : 170;
    p.text(wrappedL1, pw / 2, yPos, { align: 'center' });
    yPos += wrappedL1.length * 8.5 + 3;
    if (line2) {
      const wrappedL2 = p.splitTextToSize(line2, 176);
      p.text(wrappedL2, pw / 2, yPos, { align: 'center' });
      yPos += wrappedL2.length * 8.5;
    }

    p.setFontSize(18);
    p.text(`BULAN ${monthUpper} ${report.year}`, pw / 2, Math.max(yPos + 16, 256), {
      align: 'center',
    });
  }

  // Helper for full-document photo pages (Rooster & Presensi)
  const renderFullPhotoSection = async (
    title: string,
    photos: PhotoRef[],
    orientation: 'portrait' | 'landscape',
  ) => {
    if (photos.length === 0) return;
    const pw = orientation === 'landscape' ? 297 : 210;
    const ph = orientation === 'landscape' ? 210 : 297;
    const marginX = 12;

    for (let i = 0; i < photos.length; i++) {
      const photo = photos[i];
      const img = await resolveImage(photo.id);
      if (!img) continue;
      const p = ensureDoc(orientation);
      drawHeaderLogos(p, brand, pw, marginX);

      p.setTextColor(0, 0, 0);
      p.setFont('helvetica', 'bold');
      p.setFontSize(11);
      const heading = photos.length > 1 ? `${title} (${i + 1}/${photos.length})` : title;
      p.text(heading, marginX, 27);

      const availW = pw - marginX * 2;
      const availH = ph - 40 - (photo.caption ? 10 : 4);
      const fit = fitContain(img.width, img.height, availW, availH);
      const ix = (pw - fit.w) / 2;
      const iy = 34 + (availH - fit.h) / 2;

      p.addImage(img.dataUrl, img.format, ix, iy, fit.w, fit.h);
      p.setDrawColor(210, 210, 210);
      p.setLineWidth(0.2);
      p.rect(ix, iy, fit.w, fit.h);

      if (photo.caption) {
        p.setFont('helvetica', 'normal');
        p.setFontSize(8.5);
        p.setTextColor(40, 40, 40);
        p.text(photo.caption, pw / 2, iy + fit.h + 5.5, { align: 'center', maxWidth: availW });
      }
    }
  };

  // =========================================================================
  // HALAMAN 2 — ROOSTER JADWAL DINASAN
  // =========================================================================
  if (opts.includeRooster) {
    await renderFullPhotoSection(
      'ROOSTER JADWAL DINASAN',
      report.roosterPhotos,
      opts.landscapeRoosterPresensi ? 'landscape' : 'portrait',
    );
  }

  // =========================================================================
  // HALAMAN 3 — PRESENSI KEHADIRAN
  // =========================================================================
  if (opts.includeHadir) {
    await renderFullPhotoSection(
      'PRESENSI KEHADIRAN',
      report.hadirPhotos,
      opts.landscapeRoosterPresensi ? 'landscape' : 'portrait',
    );
  }

  // =========================================================================
  // HALAMAN 4+ — LAPORAN HARIAN (A4 Portrait)
  // =========================================================================
  const sortedEntries: DailyEntry[] = sortEntriesByDate(report.entries);
  if (sortedEntries.length > 0 || opts.showSignatures) {
    const p = ensureDoc('portrait');
    const pw = 210;
    const ph = 297;
    const startX = 14;
    const bottomLimit = ph - 14; // 283mm

    const colNo = 10;
    const colDate = 27;
    const colPlan = 55;
    const colYa = 12.5;
    const colTidak = 12.5;
    const colReal = colYa + colTidak;
    const colDoc = 65;
    const tableW = colNo + colDate + colPlan + colReal + colDoc; // 182mm

    drawHeaderLogos(p, brand, pw, startX);

    // Identity block on first Laporan Harian page
    let y = 25;
    p.setTextColor(0, 0, 0);
    p.setFont('helvetica', 'normal');
    p.setFontSize(9.5);
    const idLines = [
      { label: 'NAMA', value: (identity.nama || '-').toUpperCase() },
      { label: 'NIP', value: (identity.nipp || '-').toUpperCase() },
      { label: 'Jabatan', value: (identity.jabatan || '-').toUpperCase() },
    ];
    for (const row of idLines) {
      p.text(row.label, startX, y);
      p.text(':', startX + 20, y);
      const valLines = p.splitTextToSize(row.value, 155);
      p.text(valLines, startX + 24, y);
      y += valLines.length * 4.5 + 0.6;
    }

    y += 5;
    y = drawDailyTableHeader(p, startX, y);

    const startNewTablePage = () => {
      p.addPage('a4', 'portrait');
      drawHeaderLogos(p, brand, pw, startX);
      y = 22;
      if (opts.repeatTableHeader) {
        y = drawDailyTableHeader(p, startX, y);
      }
    };

    for (let idx = 0; idx < sortedEntries.length; idx++) {
      const entry = sortedEntries[idx];
      const noLabel = String(idx + 1);
      const dayLabel = entry.dayName || getIndonesianDayName(entry.date);
      const dateLabel = formatIndonesianDateUpper(entry.date);

      // Measure plan items
      p.setFont('helvetica', 'normal');
      p.setFontSize(8.2);
      const planLineH = 3.7;
      const planTextMaxW = colPlan - 9.5;
      const measuredPlans: string[][] = entry.plans
        .filter((it) => it.text.trim().length > 0)
        .slice(0, 10)
        .map((it) => p.splitTextToSize(it.text.trim(), planTextMaxW) as string[]);

      const plansTotalH =
        measuredPlans.length > 0
          ? measuredPlans.reduce((sum, lines) => sum + lines.length * planLineH + 1.1, 0) + 5
          : 12;

      // Load documentation photos for this day
      const loadedDocs: Array<{ img: LoadedImage; caption: string }> = [];
      for (const ref of entry.photos) {
        const loaded = await resolveImage(ref.id);
        if (loaded) {
          loadedDocs.push({ img: loaded, caption: ref.caption?.trim() || '' });
        }
      }

      // Compute documentation cell height preserving aspect ratio without cropping
      const docPad = 2.0;
      const innerDocW = colDoc - docPad * 2;
      interface PlacedPhoto {
        xOffset: number;
        yOffset: number;
        w: number;
        h: number;
        caption: string;
        captionLines: string[];
        img: LoadedImage;
      }
      const placedPhotos: PlacedPhoto[] = [];
      let docContentH = 0;

      if (loadedDocs.length === 1) {
        const d = loadedDocs[0];
        const fit = fitContain(d.img.width, d.img.height, innerDocW, 56);
        const capLines = d.caption ? (p.splitTextToSize(d.caption, innerDocW) as string[]) : [];
        placedPhotos.push({
          xOffset: docPad + (innerDocW - fit.w) / 2,
          yOffset: docPad,
          w: fit.w,
          h: fit.h,
          caption: d.caption,
          captionLines: capLines,
          img: d.img,
        });
        docContentH = docPad + fit.h + (capLines.length > 0 ? capLines.length * 3.1 + 1.5 : 0) + docPad;
      } else if (loadedDocs.length >= 2) {
        // 2-column compact grid if 3+, or clean vertical stack for 2 if wide
        const useGrid = loadedDocs.length >= 2;
        const gap = 1.6;
        if (useGrid) {
          const cellW = (innerDocW - gap) / 2;
          let curY = docPad;
          for (let pi = 0; pi < loadedDocs.length; pi += 2) {
            const pair = loadedDocs.slice(pi, pi + 2);
            let maxPairH = 0;
            for (let ci = 0; ci < pair.length; ci++) {
              const d = pair[ci];
              const fit = fitContain(d.img.width, d.img.height, cellW, 38);
              const capLines = d.caption ? (p.splitTextToSize(d.caption, cellW) as string[]) : [];
              const itemH = fit.h + (capLines.length > 0 ? capLines.length * 2.9 + 1.2 : 0);
              maxPairH = Math.max(maxPairH, itemH);
              placedPhotos.push({
                xOffset: docPad + ci * (cellW + gap) + (cellW - fit.w) / 2,
                yOffset: curY,
                w: fit.w,
                h: fit.h,
                caption: d.caption,
                captionLines: capLines,
                img: d.img,
              });
            }
            curY += maxPairH + gap;
          }
          docContentH = curY - gap + docPad;
        }
      }

      // Optional notes under photos
      const noteLines = entry.notes?.trim()
        ? (p.splitTextToSize(entry.notes.trim(), innerDocW) as string[])
        : [];
      const notesH = noteLines.length > 0 ? noteLines.length * 3.3 + (docContentH > 0 ? 1.5 : 4) : 0;

      const minRowH = loadedDocs.length > 0 ? 52 : 42;
      const rowH = Math.max(minRowH, plansTotalH, docContentH + notesH + 2);

      // Avoid page break overflow (move whole row to next page if needed)
      if (y + rowH > bottomLimit) {
        startNewTablePage();
      }

      // Guard extremely tall rows with many photos (rare): clamp height to printable page
      const safeRowH = Math.min(rowH, bottomLimit - y);

      // Draw row vertical dividers & outer rectangle (thin black lines)
      p.setDrawColor(0, 0, 0);
      p.setLineWidth(0.25);
      p.rect(startX, y, tableW, safeRowH);
      p.line(startX + colNo, y, startX + colNo, y + safeRowH);
      p.line(startX + colNo + colDate, y, startX + colNo + colDate, y + safeRowH);
      p.line(startX + colNo + colDate + colPlan, y, startX + colNo + colDate + colPlan, y + safeRowH);
      p.line(
        startX + colNo + colDate + colPlan + colYa,
        y,
        startX + colNo + colDate + colPlan + colYa,
        y + safeRowH,
      );
      p.line(
        startX + colNo + colDate + colPlan + colReal,
        y,
        startX + colNo + colDate + colPlan + colReal,
        y + safeRowH,
      );

      // NO (centered)
      p.setFont('helvetica', 'normal');
      p.setFontSize(8.5);
      p.setTextColor(0, 0, 0);
      p.text(noLabel, startX + colNo / 2, y + safeRowH / 2 + 1, { align: 'center' });

      // HARI/TANGGAL (centered)
      p.setFontSize(8.2);
      p.text(dayLabel, startX + colNo + colDate / 2, y + safeRowH / 2 - 1.2, { align: 'center' });
      p.text(dateLabel, startX + colNo + colDate / 2, y + safeRowH / 2 + 2.6, { align: 'center' });

      // RENCANA KERJA (arrow bullet + wrapped lines, vertically centered like reference)
      if (measuredPlans.length > 0) {
        const blockH = measuredPlans.reduce((sum, lines) => sum + lines.length * planLineH + 0.9, 0) - 0.9;
        let py = y + Math.max(4.5, (safeRowH - blockH) / 2 + 2.6);
        const bulletX = startX + colNo + colDate + 2.5;
        const textX = bulletX + 4.8;

        p.setFontSize(8.2);
        for (const lines of measuredPlans) {
          drawVectorArrowBullet(p, bulletX, py - 1.0);
          p.setTextColor(0, 0, 0);
          p.text(lines, textX, py);
          py += lines.length * planLineH + 0.9;
        }
      }

      // REALISASI (mutually exclusive vector checkmark)
      if (entry.realisasi === 'YA') {
        drawVectorCheckmark(
          p,
          startX + colNo + colDate + colPlan + colYa / 2,
          y + safeRowH / 2,
        );
      } else if (entry.realisasi === 'TIDAK') {
        drawVectorCheckmark(
          p,
          startX + colNo + colDate + colPlan + colYa + colTidak / 2,
          y + safeRowH / 2,
        );
      }

      // DOKUMENTASI/KETERANGAN
      const docX = startX + colNo + colDate + colPlan + colReal;
      const totalDocVisualH = docContentH + notesH;
      const docStartY = y + Math.max(0, (safeRowH - totalDocVisualH) / 2);

      for (const pp of placedPhotos) {
        p.addImage(
          pp.img.dataUrl,
          pp.img.format,
          docX + pp.xOffset,
          docStartY + pp.yOffset,
          pp.w,
          pp.h,
        );
        if (pp.captionLines.length > 0) {
          p.setFontSize(6.6);
          p.setTextColor(35, 35, 35);
          p.text(
            pp.captionLines,
            docX + pp.xOffset + pp.w / 2,
            docStartY + pp.yOffset + pp.h + 2.6,
            { align: 'center' },
          );
        }
      }

      if (noteLines.length > 0) {
        const ny = docContentH > 0 ? docStartY + docContentH + 2.2 : y + Math.max(6, (safeRowH - notesH) / 2 + 2.5);
        p.setFont('helvetica', 'normal');
        p.setFontSize(7.6);
        p.setTextColor(25, 25, 25);
        p.text(noteLines, docX + docPad, ny);
      }

      y += safeRowH;
    }

    // =========================================================================
    // TANDA TANGAN (hanya 1x di bagian akhir laporan, bukan di setiap halaman)
    // =========================================================================
    if (opts.showSignatures) {
      const boxW = 62;
      const boxH = 42;
      const sigGapY = 14;
      if (y + sigGapY + boxH > bottomLimit) {
        p.addPage('a4', 'portrait');
        drawHeaderLogos(p, brand, pw, startX);
        y = 30;
      } else {
        y += sigGapY;
      }

      const [ksbSig, spvSig] = await Promise.all([
        resolveImage(identity.ksbSignaturePhotoId),
        resolveImage(identity.spvSignaturePhotoId),
      ]);

      const drawSigBox = (
        bx: number,
        by: number,
        title: string,
        nama: string,
        nipp: string,
        sigImg: LoadedImage | null,
      ) => {
        p.setDrawColor(0, 0, 0);
        p.setLineWidth(0.35);
        p.rect(bx, by, boxW, boxH);

        p.setFont('helvetica', 'bold');
        p.setFontSize(9.5);
        p.setTextColor(0, 0, 0);
        p.text((title || '').toUpperCase(), bx + boxW / 2, by + 7.5, { align: 'center' });

        if (sigImg) {
          const fit = fitContain(sigImg.width, sigImg.height, boxW - 14, 16);
          p.addImage(
            sigImg.dataUrl,
            sigImg.format,
            bx + (boxW - fit.w) / 2,
            by + 11 + (16 - fit.h) / 2,
            fit.w,
            fit.h,
          );
        }

        const nameText = (nama || '-').toUpperCase();
        p.setFont('helvetica', 'bold');
        p.setFontSize(9.5);
        p.text(nameText, bx + boxW / 2, by + 32.5, { align: 'center' });
        const nameW = p.getTextWidth(nameText);
        p.setLineWidth(0.3);
        p.line(bx + (boxW - nameW) / 2, by + 33.4, bx + (boxW + nameW) / 2, by + 33.4);

        const nippText = `NIPP. ${(nipp || '-').toUpperCase()}`;
        p.text(nippText, bx + boxW / 2, by + 38, { align: 'center' });
        const nippW = p.getTextWidth(nippText);
        p.line(bx + (boxW - nippW) / 2, by + 38.9, bx + (boxW + nippW) / 2, by + 38.9);
      };

      drawSigBox(startX + 4, y, identity.ksbTitle, identity.ksbNama, identity.ksbNipp, ksbSig);
      drawSigBox(
        startX + tableW - boxW - 4,
        y,
        identity.spvTitle,
        identity.spvNama,
        identity.spvNipp,
        spvSig,
      );
    }
  }

  // =========================================================================
  // HALAMAN LAMPIRAN SURAT SAKIT/CUTI/DIKLAT (hanya jika ada dokumen lampiran)
  // =========================================================================
  if (opts.includeLampiran && report.lampiranPhotos.length > 0) {
    const pw = 210;
    const ph = 297;
    const marginX = 14;

    for (let i = 0; i < report.lampiranPhotos.length; i++) {
      const ref = report.lampiranPhotos[i];
      const img = await resolveImage(ref.id);
      if (!img) continue;
      const p = ensureDoc('portrait');
      drawHeaderLogos(p, brand, pw, marginX);

      p.setTextColor(0, 0, 0);
      p.setFont('helvetica', 'bold');
      p.setFontSize(12);
      const label =
        report.lampiranPhotos.length > 1
          ? `LAMPIRAN SURAT SAKIT/CUTI/DIKLAT (${i + 1}/${report.lampiranPhotos.length})`
          : 'LAMPIRAN SURAT SAKIT/CUTI/DIKLAT';
      p.text(label, marginX, 29);

      const availW = pw - marginX * 2;
      const availH = ph - 48 - (ref.caption ? 10 : 0);
      const fit = fitContain(img.width, img.height, availW, availH);
      const ix = (pw - fit.w) / 2;
      const iy = 36 + (availH - fit.h) / 2;

      p.addImage(img.dataUrl, img.format, ix, iy, fit.w, fit.h);
      p.setDrawColor(210, 210, 210);
      p.setLineWidth(0.2);
      p.rect(ix, iy, fit.w, fit.h);

      if (ref.caption) {
        p.setFont('helvetica', 'normal');
        p.setFontSize(9);
        p.setTextColor(40, 40, 40);
        p.text(ref.caption, pw / 2, iy + fit.h + 6, { align: 'center', maxWidth: availW });
      }
    }
  }

  // Fallback safeguard if every toggle was turned off
  if (!doc) {
    doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    doc.setFontSize(12);
    doc.text('Aktifkan minimal satu bagian PDF untuk mencetak laporan.', 105, 40, {
      align: 'center',
    });
  }

  const blob = doc.output('blob');
  const url = URL.createObjectURL(blob);
  const pageCount = doc.getNumberOfPages();

  return {
    blob,
    url,
    fileName,
    pageCount,
  };
}
