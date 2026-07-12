import { describe, expect, it } from 'vitest';
import { nowIso } from '../types/models';
import type { Expense } from '../types/models';
import { summarizeBudget } from './selectors';

const expense = (over: Partial<Expense> = {}): Expense => ({
  id: Math.random().toString(36).slice(2),
  tripId: 't1',
  title: '지출',
  amount: 1000,
  category: 'food',
  dayIndex: 0,
  createdAt: nowIso(),
  updatedAt: nowIso(),
  ...over,
});

describe('summarizeBudget', () => {
  it('빈 목록', () => {
    const s = summarizeBudget([]);
    expect(s.totalSpent).toBe(0);
    expect(s.byCategory).toEqual([]);
    expect(s.byDay).toEqual([]);
  });

  it('합계·카테고리 정렬·일자 그룹 순서', () => {
    const s = summarizeBudget([
      expense({ amount: 30000, category: 'lodging', dayIndex: null }),
      expense({ amount: 8000, category: 'food', dayIndex: 1 }),
      expense({ amount: 12000, category: 'food', dayIndex: 0 }),
      expense({ amount: 5000, category: 'transport', dayIndex: 0 }),
    ]);
    expect(s.totalSpent).toBe(55000);
    expect(s.byCategory.map((c) => c.category)).toEqual(['lodging', 'food', 'transport']);
    expect(s.byCategory[1].amount).toBe(20000);
    // 여행 전체(null) 그룹이 맨 앞, 그다음 일자 오름차순
    expect(s.byDay.map((g) => g.dayIndex)).toEqual([null, 0, 1]);
    expect(s.byDay[1].subtotal).toBe(17000);
  });
});
