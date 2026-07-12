import { describe, expect, it } from 'vitest';
import { emptyAppData, nowIso } from '../types/models';
import { DataError, NewerVersionError, migrate } from './migrations';

const validData = () => ({
  schemaVersion: 1,
  trips: [
    {
      id: 't1',
      title: '오사카',
      dayCount: 3,
      currency: 'KRW',
      createdAt: nowIso(),
      updatedAt: nowIso(),
    },
  ],
  scheduleItems: [
    {
      id: 'i1',
      tripId: 't1',
      title: '성',
      dayIndex: 0,
      sortOrder: 0,
      category: 'sightseeing',
      createdAt: nowIso(),
      updatedAt: nowIso(),
    },
  ],
  expenses: [],
  checklistItems: [],
});

describe('migrate', () => {
  it('정상 v1 데이터를 통과시킨다', () => {
    const out = migrate(validData());
    expect(out.trips).toHaveLength(1);
    expect(out.scheduleItems).toHaveLength(1);
  });

  it('빈 문서도 통과', () => {
    expect(migrate(emptyAppData())).toEqual(emptyAppData());
  });

  it('배열이 아니거나 null이면 DataError', () => {
    expect(() => migrate(null)).toThrow(DataError);
    expect(() => migrate([])).toThrow(DataError);
    expect(() => migrate('x')).toThrow(DataError);
  });

  it('미래 버전은 거부한다', () => {
    expect(() => migrate({ ...validData(), schemaVersion: 99 })).toThrow(NewerVersionError);
  });

  it('필수 필드가 빠진 행은 버린다', () => {
    const d = validData();
    d.trips.push({ id: 'bad' } as never);
    d.scheduleItems.push({ id: 'x', title: '제목만' } as never);
    const out = migrate(d);
    expect(out.trips).toHaveLength(1);
    expect(out.scheduleItems).toHaveLength(1);
  });

  it('없는 여행의 일정(고아)은 정리한다', () => {
    const d = validData();
    d.scheduleItems.push({ ...d.scheduleItems[0], id: 'i2', tripId: 'ghost' });
    expect(migrate(d).scheduleItems.map((i) => i.id)).toEqual(['i1']);
  });

  it('끊어진 지출-일정 링크는 해제한다', () => {
    const d = validData();
    d.expenses.push({
      id: 'e1',
      tripId: 't1',
      title: '지출',
      amount: 1000,
      category: 'food',
      dayIndex: null,
      scheduleItemId: 'ghost',
      createdAt: nowIso(),
      updatedAt: nowIso(),
    } as never);
    const out = migrate(d);
    expect(out.expenses[0].scheduleItemId).toBeUndefined();
  });

  it('알 수 없는 카테고리는 etc로 보정한다', () => {
    const d = validData();
    d.scheduleItems[0].category = 'weird';
    expect(migrate(d).scheduleItems[0].category).toBe('etc');
  });
});
