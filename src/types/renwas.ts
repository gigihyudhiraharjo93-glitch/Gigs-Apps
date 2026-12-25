export type RealisasiStatus = 'YA' | 'TIDAK' | null;

export type AppView =
  | 'home'
  | 'laporan'
  | 'rooster'
  | 'hadir'
  | 'riwayat'
  | 'identitas'
  | 'backup'
  | 'export'
  | 'pengaturan';

export interface WorkPlanItem {
  id: string;
  text: string;
}

export interface PhotoRef {
  id: string; // references IndexedDB `photos` store key
  caption: string;
  fileName: string;
  mimeType: string;
  width: number;
  height: number;
  createdAt: number;
}

export interface DailyEntry {
  id: string;
  date: string; // YYYY-MM-DD
  dayName: string; // Auto-calculated Indonesian uppercase day name e.g. SENIN, JUM'AT
  plans: WorkPlanItem[]; // Max 10 items
  realisasi: RealisasiStatus;
  photos: PhotoRef[];
  notes: string;
  updatedAt: number;
}

export interface MonthlyReport {
  id: string; // e.g. "2026-06"
  month: number; // 1-12
  year: number; // e.g. 2026
  entries: DailyEntry[];
  roosterPhotos: PhotoRef[];
  hadirPhotos: PhotoRef[];
  lampiranPhotos: PhotoRef[];
  updatedAt: number;
  createdAt: number;
}

export interface OfficerIdentity {
  nama: string;
  nipp: string;
  jabatan: string;
  jabatanLengkapCoverLine1: string;
  jabatanLengkapCoverLine2: string;
  unitOrganisasi: string;
  namaStasiun: string;
  activeMonth: number;
  activeYear: number;
  idCardPhotoId: string | null;
  ksbTitle: string;
  ksbNama: string;
  ksbNipp: string;
  ksbSignaturePhotoId: string | null;
  spvTitle: string;
  spvNama: string;
  spvNipp: string;
  spvSignaturePhotoId: string | null;
}

export interface PdfExportSettings {
  landscapeRoosterPresensi: boolean;
  repeatTableHeader: boolean;
  includeCover: boolean;
  includeRooster: boolean;
  includeHadir: boolean;
  includeLampiran: boolean;
  showIdCardOnCover: boolean;
  showSignatures: boolean;
  maxPhotoQuality: 'standar' | 'tinggi';
}

export interface CustomLogos {
  danantaraPhotoId: string | null;
  citarPhotoId: string | null;
  kaiPhotoId: string | null;
}

export interface AppSettings {
  identity: OfficerIdentity;
  pdf: PdfExportSettings;
  logos: CustomLogos;
  skipSplashOnReload: boolean;
  updatedAt: number;
}

export interface StoredPhotoRecord {
  id: string;
  blob: Blob;
  mimeType: string;
  fileName: string;
  width: number;
  height: number;
  size: number;
  createdAt: number;
}

export interface BackupManifest {
  appName: 'LAPORAN RENWAS';
  developer: 'APLIKASI BUATAN GIGIH';
  schemaVersion: number;
  exportedAt: string;
  reportCount: number;
  photoCount: number;
  reportIds: string[];
}

export interface BackupDatabaseJson {
  manifest: BackupManifest;
  settings: AppSettings;
  reports: MonthlyReport[];
  photos: Array<{
    id: string;
    archivePath: string;
    mimeType: string;
    fileName: string;
    width: number;
    height: number;
    size: number;
    createdAt: number;
  }>;
}
