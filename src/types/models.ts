export type ID = string;

export interface Trip {
  id: ID;
  title: string;
  destination?: string;
  /** 'YYYY-MM-DD', 없으면 날짜 미정 여행 */
  startDate?: string;
  /** 여행 일수 (>= 1). 날짜 미정이어도 일수는 가짐 */
  dayCount: number;
  totalBudget?: number;
  currency: string;
  createdAt: string;
  updatedAt: string;
}

export const ITEM_CATEGORIES = [
  'sightseeing',
  'food',
  'transport',
  'lodging',
  'activity',
  'shopping',
  'etc',
] as const;
export type ItemCategory = (typeof ITEM_CATEGORIES)[number];

export const ITEM_CATEGORY_META: Record<ItemCategory, { label: string; emoji: string }> = {
  sightseeing: { label: '관광', emoji: '🏞️' },
  food: { label: '식사', emoji: '🍜' },
  transport: { label: '이동', emoji: '🚌' },
  lodging: { label: '숙소', emoji: '🛏️' },
  activity: { label: '액티비티', emoji: '🎟️' },
  shopping: { label: '쇼핑', emoji: '🛍️' },
  etc: { label: '기타', emoji: '📌' },
};

export interface ScheduleItem {
  id: ID;
  tripId: ID;
  title: string;
  /** null = 후보(인박스), 0-based N일차 */
  dayIndex: number | null;
  /** 같은 dayIndex(또는 인박스) 안에서의 수동 정렬 순서 */
  sortOrder: number;
  /** 'HH:mm' */
  startTime?: string;
  endTime?: string;
  category: ItemCategory;
  memo?: string;
  link?: string;
  createdAt: string;
  updatedAt: string;
}

export const EXPENSE_CATEGORIES = [
  'transport',
  'lodging',
  'food',
  'activity',
  'shopping',
  'etc',
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const EXPENSE_CATEGORY_META: Record<ExpenseCategory, { label: string; emoji: string }> = {
  transport: { label: '교통', emoji: '🚌' },
  lodging: { label: '숙박', emoji: '🛏️' },
  food: { label: '식비', emoji: '🍜' },
  activity: { label: '관광·액티비티', emoji: '🎟️' },
  shopping: { label: '쇼핑', emoji: '🛍️' },
  etc: { label: '기타', emoji: '💳' },
};

/** 일정 카테고리에서 지출 카테고리 기본값 유도 */
export function toExpenseCategory(category: ItemCategory): ExpenseCategory {
  switch (category) {
    case 'sightseeing':
    case 'activity':
      return 'activity';
    case 'food':
      return 'food';
    case 'transport':
      return 'transport';
    case 'lodging':
      return 'lodging';
    case 'shopping':
      return 'shopping';
    default:
      return 'etc';
  }
}

export interface Expense {
  id: ID;
  tripId: ID;
  title: string;
  /** 원 단위 정수 */
  amount: number;
  category: ExpenseCategory;
  /** null = 특정 일자에 속하지 않는 지출(항공권 사전 결제 등) */
  dayIndex: number | null;
  /** 일정 카드에서 만든 비용이면 연결 */
  scheduleItemId?: ID;
  createdAt: string;
  updatedAt: string;
}

export interface ChecklistItem {
  id: ID;
  tripId: ID;
  text: string;
  checked: boolean;
  group?: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

/** 저장소에 직렬화되는 루트 문서 */
export interface AppData {
  schemaVersion: number;
  trips: Trip[];
  scheduleItems: ScheduleItem[];
  expenses: Expense[];
  checklistItems: ChecklistItem[];
}

export const SCHEMA_VERSION = 1;

export const emptyAppData = (): AppData => ({
  schemaVersion: SCHEMA_VERSION,
  trips: [],
  scheduleItems: [],
  expenses: [],
  checklistItems: [],
});

export const nowIso = () => new Date().toISOString();
