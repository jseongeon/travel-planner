import { useMemo } from 'react';
import { todayStr, tripPhase } from '../lib/date';
import type {
  ChecklistItem,
  Expense,
  ExpenseCategory,
  ID,
  ScheduleItem,
  Trip,
} from '../types/models';
import { useAppData } from './AppStateContext';

export function useTrip(tripId: ID): Trip | undefined {
  const { trips } = useAppData();
  return trips.find((t) => t.id === tripId);
}

/** 홈 목록용: 여행 중 → 예정(가까운 순) → 날짜 미정(최근 수정 순) → 지난 여행(최근 순) */
export function useTrips(): Trip[] {
  const { trips } = useAppData();
  return useMemo(() => {
    const today = todayStr();
    const rank = (t: Trip): number => {
      const p = tripPhase(t, today);
      return p.kind === 'ongoing' ? 0 : p.kind === 'upcoming' ? 1 : p.kind === 'undated' ? 2 : 3;
    };
    return [...trips].sort((a, b) => {
      const ra = rank(a);
      const rb = rank(b);
      if (ra !== rb) return ra - rb;
      if (ra === 1) return (a.startDate ?? '').localeCompare(b.startDate ?? '');
      if (ra === 3) return (b.startDate ?? '').localeCompare(a.startDate ?? '');
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [trips]);
}

const bySortOrder = (a: ScheduleItem, b: ScheduleItem) => a.sortOrder - b.sortOrder;

export function useDayItems(tripId: ID, dayIndex: number): ScheduleItem[] {
  const { scheduleItems } = useAppData();
  return useMemo(
    () =>
      scheduleItems.filter((i) => i.tripId === tripId && i.dayIndex === dayIndex).sort(bySortOrder),
    [scheduleItems, tripId, dayIndex],
  );
}

export function useInboxItems(tripId: ID): ScheduleItem[] {
  const { scheduleItems } = useAppData();
  return useMemo(
    () => scheduleItems.filter((i) => i.tripId === tripId && i.dayIndex === null).sort(bySortOrder),
    [scheduleItems, tripId],
  );
}

export function useInboxCount(tripId: ID): number {
  const { scheduleItems } = useAppData();
  return useMemo(
    () => scheduleItems.filter((i) => i.tripId === tripId && i.dayIndex === null).length,
    [scheduleItems, tripId],
  );
}

/** 일정 카드 비용 뱃지용: scheduleItemId → 연결 지출 합계 */
export function useExpenseSumByItem(tripId: ID): Map<ID, number> {
  const { expenses } = useAppData();
  return useMemo(() => {
    const map = new Map<ID, number>();
    for (const e of expenses) {
      if (e.tripId !== tripId || !e.scheduleItemId) continue;
      map.set(e.scheduleItemId, (map.get(e.scheduleItemId) ?? 0) + e.amount);
    }
    return map;
  }, [expenses, tripId]);
}

export function useTripExpenses(tripId: ID): Expense[] {
  const { expenses } = useAppData();
  return useMemo(() => expenses.filter((e) => e.tripId === tripId), [expenses, tripId]);
}

export function useLinkedExpenses(itemId: ID): Expense[] {
  const { expenses } = useAppData();
  return useMemo(() => expenses.filter((e) => e.scheduleItemId === itemId), [expenses, itemId]);
}

export interface BudgetSummary {
  totalSpent: number;
  /** 금액 큰 순, 0원 카테고리 제외 */
  byCategory: { category: ExpenseCategory; amount: number }[];
  /** 여행 전체(null) 그룹 먼저, 그다음 일자 순 — 지출 있는 그룹만 */
  byDay: { dayIndex: number | null; expenses: Expense[]; subtotal: number }[];
}

/** 순수 함수 — 테스트 대상 */
export function summarizeBudget(expenses: Expense[]): BudgetSummary {
  const totalSpent = expenses.reduce((s, e) => s + e.amount, 0);

  const catMap = new Map<ExpenseCategory, number>();
  for (const e of expenses) catMap.set(e.category, (catMap.get(e.category) ?? 0) + e.amount);
  const byCategory = [...catMap.entries()]
    .map(([category, amount]) => ({ category, amount }))
    .filter((c) => c.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  const dayMap = new Map<number | null, Expense[]>();
  for (const e of expenses) {
    const list = dayMap.get(e.dayIndex) ?? [];
    list.push(e);
    dayMap.set(e.dayIndex, list);
  }
  const byDay = [...dayMap.entries()]
    .map(([dayIndex, list]) => ({
      dayIndex,
      expenses: [...list].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
      subtotal: list.reduce((s, e) => s + e.amount, 0),
    }))
    .sort((a, b) => {
      if (a.dayIndex === null) return -1;
      if (b.dayIndex === null) return 1;
      return a.dayIndex - b.dayIndex;
    });

  return { totalSpent, byCategory, byDay };
}

export function useBudgetSummary(tripId: ID): BudgetSummary {
  const expenses = useTripExpenses(tripId);
  return useMemo(() => summarizeBudget(expenses), [expenses]);
}

export interface ChecklistGroups {
  groups: { name: string; items: ChecklistItem[] }[];
  done: number;
  total: number;
}

export const DEFAULT_CHECK_GROUP = '기본';

export function useChecklist(tripId: ID): ChecklistGroups {
  const { checklistItems } = useAppData();
  return useMemo(() => {
    const mine = checklistItems
      .filter((c) => c.tripId === tripId)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    const groupMap = new Map<string, ChecklistItem[]>();
    for (const c of mine) {
      const name = c.group ?? DEFAULT_CHECK_GROUP;
      const list = groupMap.get(name) ?? [];
      list.push(c);
      groupMap.set(name, list);
    }
    return {
      groups: [...groupMap.entries()].map(([name, items]) => ({ name, items })),
      done: mine.filter((c) => c.checked).length,
      total: mine.length,
    };
  }, [checklistItems, tripId]);
}
