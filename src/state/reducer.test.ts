import { describe, expect, it } from 'vitest';
import { emptyAppData, nowIso } from '../types/models';
import type { AppData, Expense, ScheduleItem, Trip } from '../types/models';
import { reducer } from './reducer';

const trip = (over: Partial<Trip> = {}): Trip => ({
  id: 't1',
  title: '오사카',
  dayCount: 3,
  currency: 'KRW',
  createdAt: nowIso(),
  updatedAt: nowIso(),
  ...over,
});

const item = (over: Partial<ScheduleItem> = {}): ScheduleItem => ({
  id: 'i1',
  tripId: 't1',
  title: '장소',
  dayIndex: 0,
  sortOrder: 0,
  category: 'etc',
  createdAt: nowIso(),
  updatedAt: nowIso(),
  ...over,
});

const expense = (over: Partial<Expense> = {}): Expense => ({
  id: 'e1',
  tripId: 't1',
  title: '지출',
  amount: 1000,
  category: 'food',
  dayIndex: 0,
  createdAt: nowIso(),
  updatedAt: nowIso(),
  ...over,
});

const withState = (parts: Partial<AppData>): AppData => ({ ...emptyAppData(), ...parts });

const idsOf = (s: AppData, day: number | null) =>
  s.scheduleItems
    .filter((i) => i.dayIndex === day)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((i) => i.id);

describe('ITEM_MOVE', () => {
  const base = withState({
    trips: [trip()],
    scheduleItems: [
      item({ id: 'a', dayIndex: 0, sortOrder: 0 }),
      item({ id: 'b', dayIndex: 0, sortOrder: 1 }),
      item({ id: 'c', dayIndex: null, sortOrder: 0 }),
    ],
  });

  it('후보 → 일자 배정 (맨 뒤에 붙음)', () => {
    const s = reducer(base, {
      type: 'ITEM_MOVE',
      id: 'c',
      dayIndex: 0,
      toIndex: Number.MAX_SAFE_INTEGER,
    });
    expect(idsOf(s, 0)).toEqual(['a', 'b', 'c']);
    expect(idsOf(s, null)).toEqual([]);
  });

  it('일자 → 후보 회수', () => {
    const s = reducer(base, { type: 'ITEM_MOVE', id: 'a', dayIndex: null, toIndex: 0 });
    expect(idsOf(s, null)).toEqual(['a', 'c']);
    expect(idsOf(s, 0)).toEqual(['b']);
  });

  it('같은 날 안 순서 변경', () => {
    const s = reducer(base, { type: 'ITEM_MOVE', id: 'b', dayIndex: 0, toIndex: 0 });
    expect(idsOf(s, 0)).toEqual(['b', 'a']);
  });

  it('다른 날로 이동', () => {
    const s = reducer(base, { type: 'ITEM_MOVE', id: 'a', dayIndex: 1, toIndex: 0 });
    expect(idsOf(s, 1)).toEqual(['a']);
    expect(idsOf(s, 0)).toEqual(['b']);
  });

  it('없는 아이템이면 no-op', () => {
    expect(reducer(base, { type: 'ITEM_MOVE', id: 'zz', dayIndex: 0, toIndex: 0 })).toBe(base);
  });
});

describe('TRIP_UPDATE dayCount 축소', () => {
  const base = withState({
    trips: [trip({ dayCount: 3 })],
    scheduleItems: [
      item({ id: 'a', dayIndex: 0 }),
      item({ id: 'b', dayIndex: 2 }),
      item({ id: 'c', dayIndex: null, sortOrder: 0 }),
    ],
    expenses: [expense({ id: 'e1', dayIndex: 2 }), expense({ id: 'e2', dayIndex: 0 })],
  });

  it('잘리는 일정은 삭제 대신 인박스 강등, 지출은 여행 전체로', () => {
    const s = reducer(base, { type: 'TRIP_UPDATE', id: 't1', patch: { dayCount: 1 } });
    expect(idsOf(s, 0)).toEqual(['a']);
    expect(idsOf(s, null)).toEqual(['c', 'b']); // 기존 인박스 뒤에 붙음
    expect(s.expenses.find((e) => e.id === 'e1')!.dayIndex).toBeNull();
    expect(s.expenses.find((e) => e.id === 'e2')!.dayIndex).toBe(0);
  });
});

describe('DAY_REMOVE', () => {
  const base = withState({
    trips: [trip({ dayCount: 3 })],
    scheduleItems: [
      item({ id: 'a', dayIndex: 0 }),
      item({ id: 'b', dayIndex: 1 }),
      item({ id: 'c', dayIndex: 2 }),
    ],
    expenses: [expense({ id: 'e1', dayIndex: 1 }), expense({ id: 'e2', dayIndex: 2 })],
  });

  it('해당 일자 일정은 인박스로, 뒤 일자는 하루씩 당김', () => {
    const s = reducer(base, { type: 'DAY_REMOVE', tripId: 't1', dayIndex: 1 });
    expect(s.trips[0].dayCount).toBe(2);
    expect(idsOf(s, null)).toEqual(['b']);
    expect(idsOf(s, 0)).toEqual(['a']);
    expect(idsOf(s, 1)).toEqual(['c']);
    expect(s.expenses.find((e) => e.id === 'e1')!.dayIndex).toBeNull();
    expect(s.expenses.find((e) => e.id === 'e2')!.dayIndex).toBe(1);
  });

  it('마지막 남은 일자는 삭제 불가', () => {
    const one = withState({ trips: [trip({ dayCount: 1 })] });
    expect(reducer(one, { type: 'DAY_REMOVE', tripId: 't1', dayIndex: 0 })).toBe(one);
  });
});

describe('삭제 규칙', () => {
  it('TRIP_DELETE는 연관 데이터를 모두 지운다', () => {
    const base = withState({
      trips: [trip(), trip({ id: 't2' })],
      scheduleItems: [item(), item({ id: 'i2', tripId: 't2' })],
      expenses: [expense(), expense({ id: 'e2', tripId: 't2' })],
      checklistItems: [
        {
          id: 'c1',
          tripId: 't1',
          text: '여권',
          checked: false,
          sortOrder: 0,
          createdAt: nowIso(),
          updatedAt: nowIso(),
        },
      ],
    });
    const s = reducer(base, { type: 'TRIP_DELETE', id: 't1' });
    expect(s.trips.map((t) => t.id)).toEqual(['t2']);
    expect(s.scheduleItems.map((i) => i.id)).toEqual(['i2']);
    expect(s.expenses.map((e) => e.id)).toEqual(['e2']);
    expect(s.checklistItems).toEqual([]);
  });

  it('ITEM_DELETE는 연결 지출의 링크만 해제한다', () => {
    const base = withState({
      trips: [trip()],
      scheduleItems: [item({ id: 'a' })],
      expenses: [expense({ id: 'e1', scheduleItemId: 'a' })],
    });
    const s = reducer(base, { type: 'ITEM_DELETE', id: 'a' });
    expect(s.scheduleItems).toEqual([]);
    expect(s.expenses[0].scheduleItemId).toBeUndefined();
    expect(s.expenses[0].amount).toBe(1000);
  });
});

describe('ITEM_SORT_BY_TIME', () => {
  it('시간 있는 항목은 시간순, 없는 항목은 뒤로 (기존 순서 유지)', () => {
    const base = withState({
      trips: [trip()],
      scheduleItems: [
        item({ id: 'a', sortOrder: 0, startTime: '14:00' }),
        item({ id: 'b', sortOrder: 1 }),
        item({ id: 'c', sortOrder: 2, startTime: '09:30' }),
        item({ id: 'd', sortOrder: 3 }),
      ],
    });
    const s = reducer(base, { type: 'ITEM_SORT_BY_TIME', tripId: 't1', dayIndex: 0 });
    expect(idsOf(s, 0)).toEqual(['c', 'a', 'b', 'd']);
  });
});

describe('ITEM_ADD', () => {
  it('그룹 맨 뒤 sortOrder를 자동 부여한다', () => {
    const base = withState({
      trips: [trip()],
      scheduleItems: [item({ id: 'a', sortOrder: 4 })],
    });
    const s = reducer(base, { type: 'ITEM_ADD', item: item({ id: 'b', sortOrder: 0 }) });
    expect(s.scheduleItems.find((i) => i.id === 'b')!.sortOrder).toBe(5);
  });
});
