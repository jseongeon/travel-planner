import type { Trip } from '../types/models';

const pad = (n: number) => String(n).padStart(2, '0');

/** 로컬 타임존 기준 오늘 'YYYY-MM-DD' */
export function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** 로컬 타임존 기준 현재 'HH:mm' */
export function nowTimeStr(): string {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function parse(dateStr: string): [number, number, number] {
  const [y, m, d] = dateStr.split('-').map(Number);
  return [y, m, d];
}

export function addDays(dateStr: string, n: number): string {
  const [y, m, d] = parse(dateStr);
  const dt = new Date(y, m - 1, d + n);
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

/** b - a (일수) */
export function dayDiff(a: string, b: string): number {
  const [ay, am, ad] = parse(a);
  const [by, bm, bd] = parse(b);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86_400_000);
}

const WEEKDAYS_KO = ['일', '월', '화', '수', '목', '금', '토'];

export function weekdayKo(dateStr: string): string {
  const [y, m, d] = parse(dateStr);
  return WEEKDAYS_KO[new Date(y, m - 1, d).getDay()];
}

/** 'M.D (요일)' */
export function formatShortDate(dateStr: string): string {
  const [, m, d] = parse(dateStr);
  return `${m}.${d} (${weekdayKo(dateStr)})`;
}

export function tripEndDate(trip: Trip): string | undefined {
  return trip.startDate ? addDays(trip.startDate, trip.dayCount - 1) : undefined;
}

export function formatTripPeriod(trip: Trip): string {
  if (!trip.startDate) return `날짜 미정 · ${trip.dayCount}일`;
  const end = tripEndDate(trip)!;
  const [sy, sm, sd] = parse(trip.startDate);
  const [ey, em, ed] = parse(end);
  const s = `${sy}.${pad(sm)}.${pad(sd)}`;
  if (trip.dayCount === 1) return s;
  const e = sy === ey ? `${pad(em)}.${pad(ed)}` : `${ey}.${pad(em)}.${pad(ed)}`;
  return `${s} ~ ${e}`;
}

export type TripPhase =
  | { kind: 'undated' }
  | { kind: 'upcoming'; dDay: number }
  | { kind: 'ongoing'; todayDayIndex: number }
  | { kind: 'past' };

export function tripPhase(trip: Trip, today: string = todayStr()): TripPhase {
  if (!trip.startDate) return { kind: 'undated' };
  if (today < trip.startDate) return { kind: 'upcoming', dDay: dayDiff(today, trip.startDate) };
  const end = tripEndDate(trip)!;
  if (today > end) return { kind: 'past' };
  return { kind: 'ongoing', todayDayIndex: dayDiff(trip.startDate, today) };
}

export function dayLabel(trip: Trip, dayIndex: number): { main: string; sub?: string } {
  const main = `Day ${dayIndex + 1}`;
  if (!trip.startDate) return { main };
  return { main, sub: formatShortDate(addDays(trip.startDate, dayIndex)) };
}
