import type {
  AppSettings,
  MonthlyReport,
  PhotoRef,
  StoredPhotoRecord,
} from '../types/renwas';
import { makeReportId, uid } from './dateUtils';

const DB_NAME = 'laporan_renwas_offline_db';
const DB_VERSION = 1;

const STORE_REPORTS = 'reports';
const STORE_PHOTOS = 'photos';
const STORE_SETTINGS = 'settings';

export function getDefaultSettings(): AppSettings {
  const now = new Date();
  const defaultMonth = now.getMonth() + 1;
  const defaultYear = now.getFullYear();

  return {
    identity: {
      nama: 'GALIH SAHARA',
      nipp: '56071',
      jabatan: 'SPV PERKA DAN YAN STASIUN BESAR C TULUNGAGUNG',
      jabatanLengkapCoverLine1: 'SPV PERKA DAN YAN STASIUN BESAR C',
      jabatanLengkapCoverLine2: 'TULUNGAGUNG',
      unitOrganisasi: 'DAOP VII MADIUN',
      namaStasiun: 'STASIUN BESAR C TULUNGAGUNG',
      activeMonth: defaultMonth,
      activeYear: defaultYear,
      idCardPhotoId: null,
      ksbTitle: 'KSB TA',
      ksbNama: 'INDRA GUNA',
      ksbNipp: '48897',
      ksbSignaturePhotoId: null,
      spvTitle: 'SPV PERKA & YAN TA',
      spvNama: 'GALIH SAHARA',
      spvNipp: '56071',
      spvSignaturePhotoId: null,
    },
    pdf: {
      landscapeRoosterPresensi: true,
      repeatTableHeader: true,
      includeCover: true,
      includeRooster: true,
      includeHadir: true,
      includeLampiran: true,
      showIdCardOnCover: true,
      showSignatures: true,
      maxPhotoQuality: 'tinggi',
    },
    logos: {
      danantaraPhotoId: null,
      citarPhotoId: null,
      kaiPhotoId: null,
    },
    skipSplashOnReload: false,
    updatedAt: Date.now(),
  };
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_REPORTS)) {
        db.createObjectStore(STORE_REPORTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_PHOTOS)) {
        db.createObjectStore(STORE_PHOTOS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
        db.createObjectStore(STORE_SETTINGS, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error || new Error('Gagal membuka penyimpanan lokal IndexedDB'));
    };
  });

  return dbPromise;
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Operasi penyimpanan lokal gagal'));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Transaksi database gagal'));
    tx.onabort = () => reject(tx.error || new Error('Transaksi database dibatalkan'));
  });
}

export async function loadSettings(): Promise<AppSettings> {
  const db = await openDB();
  const tx = db.transaction(STORE_SETTINGS, 'readonly');
  const record = await reqToPromise<{ key: string; value: AppSettings } | undefined>(
    tx.objectStore(STORE_SETTINGS).get('app_settings'),
  );
  if (record?.value) {
    const def = getDefaultSettings();
    return {
      ...def,
      ...record.value,
      identity: { ...def.identity, ...record.value.identity },
      pdf: { ...def.pdf, ...record.value.pdf },
      logos: { ...def.logos, ...record.value.logos },
    };
  }
  const initial = getDefaultSettings();
  await saveSettings(initial);
  return initial;
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_SETTINGS, 'readwrite');
  tx.objectStore(STORE_SETTINGS).put({
    key: 'app_settings',
    value: { ...settings, updatedAt: Date.now() },
  });
  await txDone(tx);
}

export async function loadAllReports(): Promise<MonthlyReport[]> {
  const db = await openDB();
  const tx = db.transaction(STORE_REPORTS, 'readonly');
  const items = await reqToPromise<MonthlyReport[]>(tx.objectStore(STORE_REPORTS).getAll());
  return items.sort((a, b) => b.id.localeCompare(a.id));
}

export async function loadReport(year: number, month: number): Promise<MonthlyReport> {
  const id = makeReportId(year, month);
  const db = await openDB();
  const tx = db.transaction(STORE_REPORTS, 'readonly');
  const existing = await reqToPromise<MonthlyReport | undefined>(
    tx.objectStore(STORE_REPORTS).get(id),
  );
  if (existing) {
    return existing;
  }
  const fresh: MonthlyReport = {
    id,
    month,
    year,
    entries: [],
    roosterPhotos: [],
    hadirPhotos: [],
    lampiranPhotos: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  await saveReport(fresh);
  return fresh;
}

export async function saveReport(report: MonthlyReport): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_REPORTS, 'readwrite');
  tx.objectStore(STORE_REPORTS).put({ ...report, updatedAt: Date.now() });
  await txDone(tx);
}

export async function deleteReportById(id: string): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_REPORTS, 'readwrite');
  tx.objectStore(STORE_REPORTS).delete(id);
  await txDone(tx);
}

export async function savePhotoRecord(record: StoredPhotoRecord): Promise<void> {
  const db = await openDB();
  const tx = db.transaction(STORE_PHOTOS, 'readwrite');
  tx.objectStore(STORE_PHOTOS).put(record);
  await txDone(tx);
}

export async function getPhotoRecord(id: string): Promise<StoredPhotoRecord | undefined> {
  if (!id) return undefined;
  const db = await openDB();
  const tx = db.transaction(STORE_PHOTOS, 'readonly');
  return reqToPromise<StoredPhotoRecord | undefined>(tx.objectStore(STORE_PHOTOS).get(id));
}

export async function getAllPhotoRecords(): Promise<StoredPhotoRecord[]> {
  const db = await openDB();
  const tx = db.transaction(STORE_PHOTOS, 'readonly');
  return reqToPromise<StoredPhotoRecord[]>(tx.objectStore(STORE_PHOTOS).getAll());
}

export async function deletePhotoRecord(id: string): Promise<void> {
  if (!id) return;
  const db = await openDB();
  const tx = db.transaction(STORE_PHOTOS, 'readwrite');
  tx.objectStore(STORE_PHOTOS).delete(id);
  await txDone(tx);
}

export async function getPhotoDataUrl(id: string): Promise<string | null> {
  const rec = await getPhotoRecord(id);
  if (!rec) return null;
  return blobToDataUrl(rec.blob);
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Gagal membaca data gambar'));
    reader.readAsDataURL(blob);
  });
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

export interface ProcessImageOptions {
  maxDimension?: number;
  quality?: number;
  preserveTransparency?: boolean;
}

export async function compressAndSaveImageFile(
  file: File,
  options: ProcessImageOptions = {},
): Promise<PhotoRef> {
  const maxDim = options.maxDimension ?? 1800;
  const quality = options.quality ?? 0.88;
  const preserveTransparency = options.preserveTransparency ?? file.type === 'image/png';

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadHtmlImage(objectUrl);
    const natW = img.naturalWidth || 1;
    const natH = img.naturalHeight || 1;
    let targetW = natW;
    let targetH = natH;

    if (Math.max(natW, natH) > maxDim) {
      const ratio = maxDim / Math.max(natW, natH);
      targetW = Math.round(natW * ratio);
      targetH = Math.round(natH * ratio);
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas tidak tersedia');

    if (!preserveTransparency) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetW, targetH);
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const outMime = preserveTransparency ? 'image/png' : 'image/jpeg';
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Gagal mengompresi foto'))),
        outMime,
        preserveTransparency ? undefined : quality,
      );
    });

    const id = uid('foto');
    const createdAt = Date.now();
    await savePhotoRecord({
      id,
      blob,
      mimeType: outMime,
      fileName: file.name || `${id}.${preserveTransparency ? 'png' : 'jpg'}`,
      width: targetW,
      height: targetH,
      size: blob.size,
      createdAt,
    });

    return {
      id,
      caption: '',
      fileName: file.name || `${id}.${preserveTransparency ? 'png' : 'jpg'}`,
      mimeType: outMime,
      width: targetW,
      height: targetH,
      createdAt,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function saveDataUrlAsPhoto(
  dataUrl: string,
  fileName: string,
  mimeType = 'image/png',
): Promise<PhotoRef> {
  const blob = await dataUrlToBlob(dataUrl);
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await loadHtmlImage(objectUrl);
    const id = uid('foto');
    const createdAt = Date.now();
    const record: StoredPhotoRecord = {
      id,
      blob,
      mimeType,
      fileName,
      width: img.naturalWidth || 1,
      height: img.naturalHeight || 1,
      size: blob.size,
      createdAt,
    };
    await savePhotoRecord(record);
    return {
      id,
      caption: '',
      fileName,
      mimeType,
      width: record.width,
      height: record.height,
      createdAt,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar'));
    img.src = src;
  });
}

export async function replaceAllDatabaseData(params: {
  settings: AppSettings;
  reports: MonthlyReport[];
  photos: StoredPhotoRecord[];
}): Promise<void> {
  const db = await openDB();
  const tx = db.transaction([STORE_SETTINGS, STORE_REPORTS, STORE_PHOTOS], 'readwrite');
  const settingsStore = tx.objectStore(STORE_SETTINGS);
  const reportsStore = tx.objectStore(STORE_REPORTS);
  const photosStore = tx.objectStore(STORE_PHOTOS);

  settingsStore.clear();
  reportsStore.clear();
  photosStore.clear();

  settingsStore.put({ key: 'app_settings', value: params.settings });
  for (const rep of params.reports) {
    reportsStore.put(rep);
  }
  for (const photo of params.photos) {
    photosStore.put(photo);
  }

  await txDone(tx);
}

export async function clearOrphanPhotos(): Promise<number> {
  const [settings, reports, allPhotos] = await Promise.all([
    loadSettings(),
    loadAllReports(),
    getAllPhotoRecords(),
  ]);

  const usedIds = new Set<string>();
  const addId = (id: string | null | undefined) => {
    if (id) usedIds.add(id);
  };

  addId(settings.identity.idCardPhotoId);
  addId(settings.identity.ksbSignaturePhotoId);
  addId(settings.identity.spvSignaturePhotoId);
  addId(settings.logos.danantaraPhotoId);
  addId(settings.logos.citarPhotoId);
  addId(settings.logos.kaiPhotoId);

  for (const rep of reports) {
    for (const p of rep.roosterPhotos) addId(p.id);
    for (const p of rep.hadirPhotos) addId(p.id);
    for (const p of rep.lampiranPhotos) addId(p.id);
    for (const entry of rep.entries) {
      for (const p of entry.photos) addId(p.id);
    }
  }

  let removed = 0;
  for (const rec of allPhotos) {
    if (!usedIds.has(rec.id)) {
      await deletePhotoRecord(rec.id);
      removed += 1;
    }
  }
  return removed;
}

export async function getStorageStats(): Promise<{
  reportCount: number;
  photoCount: number;
  photoBytes: number;
  quotaBytes: number | null;
  usageBytes: number | null;
}> {
  const [reports, photos] = await Promise.all([loadAllReports(), getAllPhotoRecords()]);
  const photoBytes = photos.reduce((acc, p) => acc + (p.size || 0), 0);

  let quotaBytes: number | null = null;
  let usageBytes: number | null = null;
  if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.estimate) {
    try {
      const est = await navigator.storage.estimate();
      quotaBytes = est.quota ?? null;
      usageBytes = est.usage ?? null;
    } catch {
      quotaBytes = null;
      usageBytes = null;
    }
  }

  return {
    reportCount: reports.length,
    photoCount: photos.length,
    photoBytes,
    quotaBytes,
    usageBytes,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
