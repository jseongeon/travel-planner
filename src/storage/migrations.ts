import {
  EXPENSE_CATEGORIES,
  ITEM_CATEGORIES,
  SCHEMA_VERSION,
  emptyAppData,
  nowIso,
} from '../types/models';
import type {
  AppData,
  ChecklistItem,
  Expense,
  ExpenseCategory,
  ItemCategory,
  ScheduleItem,
  Trip,
} from '../types/models';

export class DataError extends Error {}

export class NewerVersionError extends DataError {
  constructor(version: number) {
    super(`지원하지 않는 데이터 버전입니다 (v${version}). 앱을 최신 버전으로 업데이트해 주세요.`);
  }
}

type Migration = (data: Record<string, unknown>) => Record<string, unknown>;

/** vN 데이터 → vN+1 데이터. 스키마가 바뀔 때 여기에 단계를 추가한다. */
const migrations: Record<number, Migration> = {};

/**
 * 유일한 데이터 로드 경로. localStorage 로드와 JSON 가져오기가 모두 이 함수를 거친다.
 */
export function migrate(raw: unknown): AppData {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new DataError('데이터 형식이 올바르지 않습니다.');
  }
  let data = raw as Record<string, unknown>;
  let version = typeof data.schemaVersion === 'number' ? data.schemaVersion : 1;
  if (version > SCHEMA_VERSION) throw new NewerVersionError(version);
  while (version < SCHEMA_VERSION) {
    const step = migrations[version];
    if (!step) throw new DataError(`마이그레이션 경로가 없습니다 (v${version}).`);
    data = step(data);
    version = typeof data.schemaVersion === 'number' ? data.schemaVersion : version + 1;
  }
  return validate(data);
}

const isStr = (v: unknown): v is string => typeof v === 'string';
const optStr = (v: unknown): string | undefined => (isStr(v) && v !== '' ? v : undefined);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function asDayIndex(v: unknown): number | null {
  return isNum(v) && v >= 0 ? Math.floor(v) : null;
}

function asItemCategory(v: unknown): ItemCategory {
  return ITEM_CATEGORIES.includes(v as ItemCategory) ? (v as ItemCategory) : 'etc';
}

function asExpenseCategory(v: unknown): ExpenseCategory {
  return EXPENSE_CATEGORIES.includes(v as ExpenseCategory) ? (v as ExpenseCategory) : 'etc';
}

function asTrip(v: unknown): Trip | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  if (!isStr(o.id) || !isStr(o.title)) return null;
  return {
    id: o.id,
    title: o.title,
    destination: optStr(o.destination),
    startDate: optStr(o.startDate),
    dayCount: isNum(o.dayCount) && o.dayCount >= 1 ? Math.floor(o.dayCount) : 1,
    totalBudget: isNum(o.totalBudget) && o.totalBudget >= 0 ? o.totalBudget : undefined,
    currency: optStr(o.currency) ?? 'KRW',
    createdAt: optStr(o.createdAt) ?? nowIso(),
    updatedAt: optStr(o.updatedAt) ?? nowIso(),
  };
}

function asScheduleItem(v: unknown): ScheduleItem | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  if (!isStr(o.id) || !isStr(o.tripId) || !isStr(o.title)) return null;
  return {
    id: o.id,
    tripId: o.tripId,
    title: o.title,
    dayIndex: asDayIndex(o.dayIndex),
    sortOrder: isNum(o.sortOrder) ? o.sortOrder : 0,
    startTime: optStr(o.startTime),
    endTime: optStr(o.endTime),
    category: asItemCategory(o.category),
    memo: optStr(o.memo),
    link: optStr(o.link),
    createdAt: optStr(o.createdAt) ?? nowIso(),
    updatedAt: optStr(o.updatedAt) ?? nowIso(),
  };
}

function asExpense(v: unknown): Expense | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  if (!isStr(o.id) || !isStr(o.tripId) || !isStr(o.title) || !isNum(o.amount)) return null;
  return {
    id: o.id,
    tripId: o.tripId,
    title: o.title,
    amount: Math.round(o.amount),
    category: asExpenseCategory(o.category),
    dayIndex: asDayIndex(o.dayIndex),
    scheduleItemId: optStr(o.scheduleItemId),
    createdAt: optStr(o.createdAt) ?? nowIso(),
    updatedAt: optStr(o.updatedAt) ?? nowIso(),
  };
}

function asChecklistItem(v: unknown): ChecklistItem | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  if (!isStr(o.id) || !isStr(o.tripId) || !isStr(o.text)) return null;
  return {
    id: o.id,
    tripId: o.tripId,
    text: o.text,
    checked: o.checked === true,
    group: optStr(o.group),
    sortOrder: isNum(o.sortOrder) ? o.sortOrder : 0,
    createdAt: optStr(o.createdAt) ?? nowIso(),
    updatedAt: optStr(o.updatedAt) ?? nowIso(),
  };
}

function mapValid<T>(v: unknown, fn: (item: unknown) => T | null): T[] {
  if (!Array.isArray(v)) return [];
  return v.map(fn).filter((item): item is T => item !== null);
}

/** 필드 검증 + 기본값 보정 + 고아 레코드 정리 */
export function validate(data: Record<string, unknown>): AppData {
  const out = emptyAppData();
  out.trips = mapValid(data.trips, asTrip);
  const tripIds = new Set(out.trips.map((t) => t.id));

  out.scheduleItems = mapValid(data.scheduleItems, asScheduleItem).filter((i) =>
    tripIds.has(i.tripId),
  );
  const itemIds = new Set(out.scheduleItems.map((i) => i.id));

  out.expenses = mapValid(data.expenses, asExpense)
    .filter((e) => tripIds.has(e.tripId))
    .map((e) =>
      e.scheduleItemId && !itemIds.has(e.scheduleItemId)
        ? { ...e, scheduleItemId: undefined }
        : e,
    );

  out.checklistItems = mapValid(data.checklistItems, asChecklistItem).filter((c) =>
    tripIds.has(c.tripId),
  );
  return out;
}
