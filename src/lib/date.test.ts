import { describe, expect, it } from 'vitest';
import { nowIso } from '../types/models';
import type { Trip } from '../types/models';
import { addDays, dayDiff, formatTripPeriod, tripPhase } from './date';

const trip = (over: Partial<Trip> = {}): Trip => ({
  id: 't1',
  title: '여행',
  dayCount: 4,
  currency: 'KRW',
  createdAt: nowIso(),
  updatedAt: nowIso(),
  ...over,
});

describe('addDays / dayDiff', () => {
  it('월 경계를 넘는다', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
  });
  it('연 경계를 넘는다', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('음수도 지원', () => {
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
  it('dayDiff', () => {
    expect(dayDiff('2026-07-01', '2026-07-04')).toBe(3);
    expect(dayDiff('2026-07-04', '2026-07-01')).toBe(-3);
  });
});

describe('tripPhase', () => {
  const dated = trip({ startDate: '2026-08-01', dayCount: 4 }); // 8/1 ~ 8/4

  it('날짜 미정', () => {
    expect(tripPhase(trip(), '2026-08-01')).toEqual({ kind: 'undated' });
  });
  it('예정 (D-day)', () => {
    expect(tripPhase(dated, '2026-07-25')).toEqual({ kind: 'upcoming', dDay: 7 });
  });
  it('여행 중 첫날', () => {
    expect(tripPhase(dated, '2026-08-01')).toEqual({ kind: 'ongoing', todayDayIndex: 0 });
  });
  it('여행 중 마지막 날', () => {
    expect(tripPhase(dated, '2026-08-04')).toEqual({ kind: 'ongoing', todayDayIndex: 3 });
  });
  it('지난 여행', () => {
    expect(tripPhase(dated, '2026-08-05')).toEqual({ kind: 'past' });
  });
});

describe('formatTripPeriod', () => {
  it('날짜 미정', () => {
    expect(formatTripPeriod(trip({ dayCount: 3 }))).toBe('날짜 미정 · 3일');
  });
  it('기간 표시', () => {
    expect(formatTripPeriod(trip({ startDate: '2026-08-01', dayCount: 4 }))).toBe(
      '2026.08.01 ~ 08.04',
    );
  });
  it('당일치기', () => {
    expect(formatTripPeriod(trip({ startDate: '2026-08-01', dayCount: 1 }))).toBe('2026.08.01');
  });
});
