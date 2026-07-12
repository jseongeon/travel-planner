import { nowIso } from '../types/models';
import type {
  AppData,
  ChecklistItem,
  Expense,
  ID,
  ScheduleItem,
  Trip,
} from '../types/models';

export type Action =
  | { type: 'HYDRATE'; data: AppData }
  | { type: 'IMPORT_REPLACE'; data: AppData }
  | { type: 'TRIP_ADD'; trip: Trip }
  | { type: 'TRIP_UPDATE'; id: ID; patch: Partial<Omit<Trip, 'id' | 'createdAt' | 'updatedAt'>> }
  | { type: 'TRIP_DELETE'; id: ID }
  | { type: 'DAY_ADD'; tripId: ID }
  | { type: 'DAY_REMOVE'; tripId: ID; dayIndex: number }
  | { type: 'ITEM_ADD'; item: ScheduleItem }
  | {
      type: 'ITEM_UPDATE';
      id: ID;
      patch: Partial<Omit<ScheduleItem, 'id' | 'tripId' | 'createdAt' | 'updatedAt'>>;
    }
  | { type: 'ITEM_DELETE'; id: ID }
  | { type: 'ITEM_MOVE'; id: ID; dayIndex: number | null; toIndex: number }
  | { type: 'ITEM_SORT_BY_TIME'; tripId: ID; dayIndex: number }
  | { type: 'EXPENSE_ADD'; expense: Expense }
  | {
      type: 'EXPENSE_UPDATE';
      id: ID;
      patch: Partial<Omit<Expense, 'id' | 'tripId' | 'createdAt' | 'updatedAt'>>;
    }
  | { type: 'EXPENSE_DELETE'; id: ID }
  | { type: 'CHECK_ADD'; item: ChecklistItem }
  | {
      type: 'CHECK_UPDATE';
      id: ID;
      patch: Partial<Omit<ChecklistItem, 'id' | 'tripId' | 'createdAt' | 'updatedAt'>>;
    }
  | { type: 'CHECK_TOGGLE'; id: ID }
  | { type: 'CHECK_DELETE'; id: ID };

/** (tripId, dayIndex) 그룹을 sortOrder 순으로 */
function groupOf(
  items: ScheduleItem[],
  tripId: ID,
  dayIndex: number | null,
  excludeId?: ID,
): ScheduleItem[] {
  return items
    .filter((i) => i.tripId === tripId && i.dayIndex === dayIndex && i.id !== excludeId)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

function nextSortOrder(items: ScheduleItem[], tripId: ID, dayIndex: number | null): number {
  const g = groupOf(items, tripId, dayIndex);
  return g.length ? g[g.length - 1].sortOrder + 1 : 0;
}

/** dayCount 축소/일자 삭제로 범위를 벗어난 일정·지출 처리 */
function demoteBeyond(state: AppData, tripId: ID, newCount: number): AppData {
  let inboxOrder = nextSortOrder(state.scheduleItems, tripId, null);
  const scheduleItems = state.scheduleItems.map((i) => {
    if (i.tripId === tripId && i.dayIndex !== null && i.dayIndex >= newCount) {
      return { ...i, dayIndex: null, sortOrder: inboxOrder++, updatedAt: nowIso() };
    }
    return i;
  });
  const expenses = state.expenses.map((e) =>
    e.tripId === tripId && e.dayIndex !== null && e.dayIndex >= newCount
      ? { ...e, dayIndex: null, updatedAt: nowIso() }
      : e,
  );
  return { ...state, scheduleItems, expenses };
}

export function reducer(state: AppData, action: Action): AppData {
  switch (action.type) {
    case 'HYDRATE':
    case 'IMPORT_REPLACE':
      return action.data;

    case 'TRIP_ADD':
      return { ...state, trips: [...state.trips, action.trip] };

    case 'TRIP_UPDATE': {
      const trip = state.trips.find((t) => t.id === action.id);
      if (!trip) return state;
      const next: AppData = {
        ...state,
        trips: state.trips.map((t) =>
          t.id === action.id ? { ...t, ...action.patch, updatedAt: nowIso() } : t,
        ),
      };
      if (action.patch.dayCount !== undefined && action.patch.dayCount < trip.dayCount) {
        return demoteBeyond(next, action.id, action.patch.dayCount);
      }
      return next;
    }

    case 'TRIP_DELETE':
      return {
        ...state,
        trips: state.trips.filter((t) => t.id !== action.id),
        scheduleItems: state.scheduleItems.filter((i) => i.tripId !== action.id),
        expenses: state.expenses.filter((e) => e.tripId !== action.id),
        checklistItems: state.checklistItems.filter((c) => c.tripId !== action.id),
      };

    case 'DAY_ADD': {
      const trip = state.trips.find((t) => t.id === action.tripId);
      if (!trip) return state;
      return {
        ...state,
        trips: state.trips.map((t) =>
          t.id === action.tripId ? { ...t, dayCount: t.dayCount + 1, updatedAt: nowIso() } : t,
        ),
      };
    }

    case 'DAY_REMOVE': {
      const trip = state.trips.find((t) => t.id === action.tripId);
      if (!trip || trip.dayCount <= 1) return state;
      if (action.dayIndex < 0 || action.dayIndex >= trip.dayCount) return state;
      let inboxOrder = nextSortOrder(state.scheduleItems, action.tripId, null);
      const scheduleItems = state.scheduleItems.map((i) => {
        if (i.tripId !== action.tripId || i.dayIndex === null) return i;
        if (i.dayIndex === action.dayIndex) {
          return { ...i, dayIndex: null, sortOrder: inboxOrder++, updatedAt: nowIso() };
        }
        if (i.dayIndex > action.dayIndex) {
          return { ...i, dayIndex: i.dayIndex - 1 };
        }
        return i;
      });
      const expenses = state.expenses.map((e) => {
        if (e.tripId !== action.tripId || e.dayIndex === null) return e;
        if (e.dayIndex === action.dayIndex) return { ...e, dayIndex: null, updatedAt: nowIso() };
        if (e.dayIndex > action.dayIndex) return { ...e, dayIndex: e.dayIndex - 1 };
        return e;
      });
      return {
        ...state,
        trips: state.trips.map((t) =>
          t.id === action.tripId ? { ...t, dayCount: t.dayCount - 1, updatedAt: nowIso() } : t,
        ),
        scheduleItems,
        expenses,
      };
    }

    case 'ITEM_ADD': {
      const item = {
        ...action.item,
        sortOrder: nextSortOrder(state.scheduleItems, action.item.tripId, action.item.dayIndex),
      };
      return { ...state, scheduleItems: [...state.scheduleItems, item] };
    }

    case 'ITEM_UPDATE':
      return {
        ...state,
        scheduleItems: state.scheduleItems.map((i) =>
          i.id === action.id ? { ...i, ...action.patch, updatedAt: nowIso() } : i,
        ),
      };

    case 'ITEM_DELETE':
      return {
        ...state,
        scheduleItems: state.scheduleItems.filter((i) => i.id !== action.id),
        // 연결된 지출은 삭제하지 않고 링크만 해제
        expenses: state.expenses.map((e) =>
          e.scheduleItemId === action.id ? { ...e, scheduleItemId: undefined } : e,
        ),
      };

    case 'ITEM_MOVE': {
      const item = state.scheduleItems.find((i) => i.id === action.id);
      if (!item) return state;
      const target = groupOf(state.scheduleItems, item.tripId, action.dayIndex, item.id);
      const toIndex = Math.max(0, Math.min(action.toIndex, target.length));
      const moved = { ...item, dayIndex: action.dayIndex, updatedAt: nowIso() };
      target.splice(toIndex, 0, moved);
      const orderById = new Map(target.map((it, idx) => [it.id, idx]));
      const scheduleItems = state.scheduleItems.map((i) => {
        if (i.id === moved.id) return { ...moved, sortOrder: orderById.get(i.id)! };
        const idx = orderById.get(i.id);
        return idx !== undefined && idx !== i.sortOrder ? { ...i, sortOrder: idx } : i;
      });
      return { ...state, scheduleItems };
    }

    case 'ITEM_SORT_BY_TIME': {
      const g = groupOf(state.scheduleItems, action.tripId, action.dayIndex);
      const sorted = [...g].sort((a, b) => {
        const at = a.startTime ?? '99:99';
        const bt = b.startTime ?? '99:99';
        if (at !== bt) return at < bt ? -1 : 1;
        return a.sortOrder - b.sortOrder;
      });
      const orderById = new Map(sorted.map((it, idx) => [it.id, idx]));
      return {
        ...state,
        scheduleItems: state.scheduleItems.map((i) => {
          const idx = orderById.get(i.id);
          return idx !== undefined && idx !== i.sortOrder
            ? { ...i, sortOrder: idx, updatedAt: nowIso() }
            : i;
        }),
      };
    }

    case 'EXPENSE_ADD':
      return { ...state, expenses: [...state.expenses, action.expense] };

    case 'EXPENSE_UPDATE':
      return {
        ...state,
        expenses: state.expenses.map((e) =>
          e.id === action.id ? { ...e, ...action.patch, updatedAt: nowIso() } : e,
        ),
      };

    case 'EXPENSE_DELETE':
      return { ...state, expenses: state.expenses.filter((e) => e.id !== action.id) };

    case 'CHECK_ADD': {
      const max = state.checklistItems
        .filter((c) => c.tripId === action.item.tripId)
        .reduce((m, c) => Math.max(m, c.sortOrder), -1);
      return {
        ...state,
        checklistItems: [...state.checklistItems, { ...action.item, sortOrder: max + 1 }],
      };
    }

    case 'CHECK_UPDATE':
      return {
        ...state,
        checklistItems: state.checklistItems.map((c) =>
          c.id === action.id ? { ...c, ...action.patch, updatedAt: nowIso() } : c,
        ),
      };

    case 'CHECK_TOGGLE':
      return {
        ...state,
        checklistItems: state.checklistItems.map((c) =>
          c.id === action.id ? { ...c, checked: !c.checked, updatedAt: nowIso() } : c,
        ),
      };

    case 'CHECK_DELETE':
      return {
        ...state,
        checklistItems: state.checklistItems.filter((c) => c.id !== action.id),
      };

    default:
      return state;
  }
}
