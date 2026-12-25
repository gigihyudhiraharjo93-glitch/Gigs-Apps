import JSZip from 'jszip';
import type {
  AppSettings,
  BackupDatabaseJson,
  BackupManifest,
  MonthlyReport,
  StoredPhotoRecord,
} from '../types/renwas';
import { makeBackupFileName } from './dateUtils';
import {
  getAllPhotoRecords,
  loadAllReports,
  loadSettings,
  replaceAllDatabaseData,
} from './db';

function mimeToExt(mimeType: string): string {
  if (mimeType.includes('png')) return 'png';
  if (mimeType.includes('webp')) return 'webp';
  return 'jpg';
}

export async function createFullBackupZip(): Promise<{
  blob: Blob;
  fileName: string;
  manifest: BackupManifest;
}> {
  const [settings, reports, photos] = await Promise.all([
    loadSettings(),
    loadAllReports(),
    getAllPhotoRecords(),
  ]);

  const zip = new JSZip();
  const photosFolder = zip.folder('photos');

  const photoMetaList: BackupDatabaseJson['photos'] = [];
  for (const photo of photos) {
    const ext = mimeToExt(photo.mimeType);
    const archivePath = `photos/${photo.id}.${ext}`;
    photosFolder?.file(`${photo.id}.${ext}`, photo.blob);
    photoMetaList.push({
      id: photo.id,
      archivePath,
      mimeType: photo.mimeType,
      fileName: photo.fileName,
      width: photo.width,
      height: photo.height,
      size: photo.size,
      createdAt: photo.createdAt,
    });
  }

  const manifest: BackupManifest = {
    appName: 'LAPORAN RENWAS',
    developer: 'APLIKASI BUATAN GIGIH',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    reportCount: reports.length,
    photoCount: photos.length,
    reportIds: reports.map((r) => r.id),
  };

  const payload: BackupDatabaseJson = {
    manifest,
    settings,
    reports,
    photos: photoMetaList,
  };

  zip.file('manifest.json', JSON.stringify(manifest, null, 2));
  zip.file('database.json', JSON.stringify(payload, null, 2));

  const blob = await zip.generateAsync({
    type: 'blob',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  return {
    blob,
    fileName: makeBackupFileName(),
    manifest,
  };
}

export interface InspectedBackup {
  manifest: BackupManifest;
  settings: AppSettings;
  reports: MonthlyReport[];
  photos: StoredPhotoRecord[];
}

export async function inspectAndValidateBackupZip(file: File): Promise<InspectedBackup> {
  const zip = await JSZip.loadAsync(file);
  const dbEntry = zip.file('database.json');
  if (!dbEntry) {
    throw new Error('File ZIP tidak valid: berkas database.json tidak ditemukan.');
  }

  const rawJson = await dbEntry.async('string');
  let parsed: BackupDatabaseJson;
  try {
    parsed = JSON.parse(rawJson) as BackupDatabaseJson;
  } catch {
    throw new Error('File database.json di dalam backup rusak atau tidak terbaca.');
  }

  if (
    !parsed ||
    !parsed.manifest ||
    parsed.manifest.appName !== 'LAPORAN RENWAS' ||
    !Array.isArray(parsed.reports) ||
    !parsed.settings
  ) {
    throw new Error('Format arsip bukan backup resmi aplikasi LAPORAN RENWAS.');
  }

  const photos: StoredPhotoRecord[] = [];
  if (Array.isArray(parsed.photos)) {
    for (const meta of parsed.photos) {
      const f = zip.file(meta.archivePath);
      if (!f) {
        throw new Error(`Berkas foto ${meta.fileName || meta.id} hilang di dalam arsip ZIP.`);
      }
      const rawBuf = await f.async('arraybuffer');
      const blob = new Blob([rawBuf], { type: meta.mimeType || 'image/jpeg' });
      photos.push({
        id: meta.id,
        blob,
        mimeType: meta.mimeType || 'image/jpeg',
        fileName: meta.fileName || meta.id,
        width: meta.width || 1,
        height: meta.height || 1,
        size: blob.size,
        createdAt: meta.createdAt || Date.now(),
      });
    }
  }

  return {
    manifest: parsed.manifest,
    settings: parsed.settings,
    reports: parsed.reports,
    photos,
  };
}

export async function applyValidatedBackup(backup: InspectedBackup): Promise<void> {
  // Data lama tidak dihapus sebelum seluruh validasi ZIP & ekstraksi foto selesai di atas
  await replaceAllDatabaseData({
    settings: backup.settings,
    reports: backup.reports,
    photos: backup.photos,
  });
}
