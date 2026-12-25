export const INDONESIAN_MONTHS = [
  'JANUARI',
  'FEBRUARI',
  'MARET',
  'APRIL',
  'MEI',
  'JUNI',
  'JULI',
  'AGUSTUS',
  'SEPTEMBER',
  'OKTOBER',
  'NOVEMBER',
  'DESEMBER',
] as const;

export const INDONESIAN_MONTHS_TITLE = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

const DAY_NAMES_UPPER = [
  'MINGGU',
  'SENIN',
  'SELASA',
  'RABU',
  'KAMIS',
  'JUM’AT',
  'SABTU',
] as const;

export function makeReportId(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function getMonthNameUpper(month: number): string {
  return INDONESIAN_MONTHS[Math.max(0, Math.min(11, month - 1))] || 'JANUARI';
}

export function getMonthNameTitle(month: number): string {
  return INDONESIAN_MONTHS_TITLE[Math.max(0, Math.min(11, month - 1))] || 'Januari';
}

export function parseISODate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

export function getIndonesianDayName(dateStr: string): string {
  const date = parseISODate(dateStr);
  return DAY_NAMES_UPPER[date.getDay()];
}

export function formatIndonesianDateUpper(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dd = String(d || 1).padStart(2, '0');
  const monthName = getMonthNameUpper(m || 1);
  return `${dd} ${monthName} ${y || 2026}`;
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function makeISODate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function makePdfFileName(month: number, year: number): string {
  return `LAPORAN_RENWAS_${getMonthNameUpper(month)}_${year}.pdf`;
}

export function makeBackupFileName(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `BACKUP_LAPORAN_RENWAS_${y}${m}${d}_${hh}${mm}.zip`;
}

export function uid(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function sortEntriesByDate<T extends { date: string }>(entries: T[]): T[] {
  return [...entries].sort((a, b) => a.date.localeCompare(b.date));
}
