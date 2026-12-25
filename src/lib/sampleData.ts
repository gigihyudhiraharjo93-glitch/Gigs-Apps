import type { DailyEntry, MonthlyReport } from '../types/renwas';
import {
  getDaysInMonth,
  getIndonesianDayName,
  makeISODate,
  makeReportId,
  uid,
} from './dateUtils';

export function generateBlankMonthEntries(year: number, month: number): DailyEntry[] {
  const totalDays = getDaysInMonth(year, month);
  const now = Date.now();
  const entries: DailyEntry[] = [];
  for (let d = 1; d <= totalDays; d++) {
    const date = makeISODate(year, month, d);
    entries.push({
      id: uid('entry'),
      date,
      dayName: getIndonesianDayName(date),
      plans: [],
      realisasi: null,
      photos: [],
      notes: '',
      updatedAt: now,
    });
  }
  return entries;
}

const REFERENCE_PLANS_DEFAULT = [
  'Pantauan Perka, cek presensi & adm perka',
  'Cek kebersihan stasiun dan fasum',
  'Pengawasan pelumasan & kebersihan wesel',
  'Cek PPKA, PJL, safety talk',
];

export function buildSampleJune2026Report(): MonthlyReport {
  const year = 2026;
  const month = 6;
  const now = Date.now();
  const totalDays = getDaysInMonth(year, month);
  const entries: DailyEntry[] = [];

  for (let d = 1; d <= totalDays; d++) {
    const date = makeISODate(year, month, d);
    const dayName = getIndonesianDayName(date);

    if (d <= 9) {
      entries.push({
        id: uid('entry'),
        date,
        dayName,
        plans: [{ id: uid('plan'), text: 'BELUM MUTASI TA' }],
        realisasi: null,
        photos: [],
        notes: '',
        updatedAt: now,
      });
    } else if (d === 16 || d === 28) {
      entries.push({
        id: uid('entry'),
        date,
        dayName,
        plans: [{ id: uid('plan'), text: 'Libur mingguan' }],
        realisasi: 'YA',
        photos: [],
        notes: '',
        updatedAt: now,
      });
    } else {
      const plans = [...REFERENCE_PLANS_DEFAULT];
      if (d === 10 || d === 12 || d === 19 || d === 23 || d === 26) {
        plans.push('Simulasi pemasangan tongklem');
      } else if (d === 11) {
        plans.push('Pengawasan CCTV', 'Pelantikan di Madiun');
      } else if (d === 13 || d === 27) {
        plans.push('Pengawasan kamtib, bongkar muat bhp, boarding & flow pnp');
      } else if (d === 14) {
        plans.push('Green Station', 'Pengawasan kamtib, bongkar muat bhp, boarding & flow pnp', 'Uji O.50');
      } else if (d === 15 || d === 22 || d === 24 || d === 29 || d === 30) {
        plans.push(
          'Simulasi kondisi tidak normal, kendaraan mogok di pjl',
          'Pengawasan kamtib, bongkar muat bhp, boarding & flow pnp',
        );
      } else if (d === 17) {
        plans.push(
          'Simulasi kondisi tidak normal, kendaraan mogok di pjl',
          'Pengawasan kamtib, bongkar muat bhp, boarding & flow pnp',
          'Dinas Ppka Malam',
        );
      } else if (d === 18) {
        plans.push('Pengawasan CCTV', 'Pengawasan Langsir Malam Sta Blitar');
      } else if (d === 20 || d === 21) {
        if (d === 21) plans.push('Green Station');
        plans.push('Pengawasan kamtib, bongkar muat bhp, boarding & flow pnp', 'Dinas Ppka Malam');
      } else if (d === 25) {
        plans.push('Pengawasan CCTV', 'Pengawasan kamtib, bongkar muat bhp, boarding & flow pnp', 'Pengawasan langsir Blitar');
      }

      entries.push({
        id: uid('entry'),
        date,
        dayName,
        plans: plans.slice(0, 10).map((text) => ({ id: uid('plan'), text })),
        realisasi: 'YA',
        photos: [],
        notes: '',
        updatedAt: now,
      });
    }
  }

  return {
    id: makeReportId(year, month),
    month,
    year,
    entries,
    roosterPhotos: [],
    hadirPhotos: [],
    lampiranPhotos: [],
    createdAt: now,
    updatedAt: now,
  };
}
