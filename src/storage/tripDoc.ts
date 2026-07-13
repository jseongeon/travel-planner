import type { AppData, ChecklistItem, Expense, ID, ScheduleItem, Trip } from '../types/models';
import { SCHEMA_VERSION, emptyAppData, nowIso } from '../types/models';
import { migrate } from './migrations';

/**
 * Firestore `trips/{tripId}` 문서 형태.
 * 한 여행의 콘텐츠 전체 + 멤버십(공유 대상)을 담는다.
 */
export interface TripDoc {
  tripId: ID;
  ownerUid: string;
  memberUids: string[];
  schemaVersion: number;
  trip: Trip;
  scheduleItems: ScheduleItem[];
  expenses: Expense[];
  checklistItems: ChecklistItem[];
  updatedAt: string;
}

/** 한 여행의 콘텐츠(멤버십 제외). */
export interface TripContent {
  trip: Trip;
  scheduleItems: ScheduleItem[];
  expenses: Expense[];
  checklistItems: ChecklistItem[];
}

/** AppData에서 특정 여행의 콘텐츠만 잘라낸다. 해당 여행이 없으면 null. */
export function sliceForTrip(data: AppData, tripId: ID): TripContent | null {
  const trip = data.trips.find((t) => t.id === tripId);
  if (!trip) return null;
  return {
    trip,
    scheduleItems: data.scheduleItems.filter((i) => i.tripId === tripId),
    expenses: data.expenses.filter((e) => e.tripId === tripId),
    checklistItems: data.checklistItems.filter((c) => c.tripId === tripId),
  };
}

/** 콘텐츠 변경 감지용 안정적 문자열 키. */
export function sliceKey(content: TripContent): string {
  return JSON.stringify(content);
}

/**
 * Firestore 문서(raw) → 검증된 단일-여행 AppData.
 * migrate()가 {trips, scheduleItems, …} 형태를 검증/정리하므로 그대로 재사용한다.
 * 유효하지 않으면 빈 AppData(trips=[])를 돌려준다.
 */
export function tripDocToAppData(raw: TripDoc): AppData {
  try {
    return migrate({
      schemaVersion: typeof raw.schemaVersion === 'number' ? raw.schemaVersion : SCHEMA_VERSION,
      trips: raw.trip ? [raw.trip] : [],
      scheduleItems: raw.scheduleItems ?? [],
      expenses: raw.expenses ?? [],
      checklistItems: raw.checklistItems ?? [],
    });
  } catch {
    return emptyAppData();
  }
}

/** 여러 단일-여행 AppData를 하나로 합친다. */
export function mergeAppData(slices: AppData[]): AppData {
  const out = emptyAppData();
  for (const s of slices) {
    out.trips.push(...s.trips);
    out.scheduleItems.push(...s.scheduleItems);
    out.expenses.push(...s.expenses);
    out.checklistItems.push(...s.checklistItems);
  }
  return out;
}

/** 콘텐츠 + 멤버십으로 새 Firestore 문서를 만든다(문서 생성/이전용). */
export function buildTripDoc(content: TripContent, ownerUid: string, memberUids: string[]): TripDoc {
  return {
    tripId: content.trip.id,
    ownerUid,
    memberUids,
    schemaVersion: SCHEMA_VERSION,
    trip: content.trip,
    scheduleItems: content.scheduleItems,
    expenses: content.expenses,
    checklistItems: content.checklistItems,
    updatedAt: nowIso(),
  };
}
