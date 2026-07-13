import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import type { Dispatch, ReactNode } from 'react';
import { emptyAppData } from '../types/models';
import type { AppData, ID } from '../types/models';
import { localStorageAdapter } from '../storage/localStorageAdapter';
import { FirestoreTrips } from '../storage/firestoreTrips';
import {
  buildTripDoc,
  mergeAppData,
  sliceForTrip,
  sliceKey,
  tripDocToAppData,
} from '../storage/tripDoc';
import type { TripDoc } from '../storage/tripDoc';
import { reducer } from './reducer';
import type { Action } from './reducer';

const AppDataContext = createContext<AppData | null>(null);
const AppDispatchContext = createContext<Dispatch<Action> | null>(null);

/** 여행별 멤버십(소유자·멤버 목록) + 공유 액션. */
export interface TripMeta {
  ownerUid: string;
  memberUids: string[];
}
interface TripSyncValue {
  uid: string;
  meta: Map<ID, TripMeta>;
  joinTrip: (tripId: ID) => Promise<void>;
  /** 구독을 다시 걸어 최신 여행 목록을 즉시 반영한다(참여 직후 등). */
  refresh: () => void;
}
const TripSyncContext = createContext<TripSyncValue | null>(null);

const SAVE_DEBOUNCE_MS = 400;

const hasData = (d: AppData): boolean =>
  d.trips.length > 0 ||
  d.scheduleItems.length > 0 ||
  d.expenses.length > 0 ||
  d.checklistItems.length > 0;

/**
 * 로컬 상태(state)의 변경분을 Firestore 여행 문서로 반영한다.
 * - 콘텐츠가 바뀐 여행: 이미 원격에 있으면 콘텐츠만 갱신(멤버십 보존), 새 여행이면 생성
 * - 로컬에서 사라진 여행: 소유자면 문서 삭제, 멤버면 나가기
 * written(기준선 캐시)을 갱신한다.
 */
async function pushChanges(
  sync: FirestoreTrips,
  state: AppData,
  written: Map<ID, string>,
  meta: Map<ID, TripMeta>,
  uid: string,
): Promise<void> {
  for (const trip of state.trips) {
    const content = sliceForTrip(state, trip.id);
    if (!content) continue;
    const key = sliceKey(content);
    if (written.get(trip.id) === key) continue;
    if (meta.has(trip.id)) {
      await sync.updateContent(trip.id, content);
    } else {
      await sync.createTrip(buildTripDoc(content, uid, [uid]));
    }
    written.set(trip.id, key);
  }

  for (const tripId of [...written.keys()]) {
    if (state.trips.some((t) => t.id === tripId)) continue;
    const m = meta.get(tripId);
    if (m && m.ownerUid !== uid) {
      await sync.leaveTrip(tripId);
    } else {
      await sync.deleteTrip(tripId);
    }
    written.delete(tripId);
  }
}

export function AppStateProvider({ uid, children }: { uid: string; children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, emptyAppData);
  const [ready, setReady] = useState(false);
  const [meta, setMeta] = useState<Map<ID, TripMeta>>(() => new Map());
  // 값이 바뀌면 구독을 다시 건다(참여 직후 새 여행을 즉시 잡아오기 위함).
  const [subNonce, setSubNonce] = useState(0);

  const sync = useMemo(() => new FirestoreTrips(uid), [uid]);

  const stateRef = useRef(state);
  stateRef.current = state;
  const metaRef = useRef(meta);
  metaRef.current = meta;
  const writtenRef = useRef<Map<ID, string>>(new Map());
  const lastRemoteRef = useRef<TripDoc[] | null>(null);
  const lastAppliedRef = useRef<string | null>(null);
  const dirtyRef = useRef(false);
  const readyRef = useRef(false);
  const changeSeqRef = useRef(0);

  /** 원격 스냅샷을 로컬에 반영한다. 로컬 미저장 변경(dirty) 중에는 건너뛴다. */
  const applyRemote = useCallback(() => {
    if (dirtyRef.current) return;
    const docs = lastRemoteRef.current;
    if (!docs) return;
    const slices = docs.map(tripDocToAppData);
    const merged = mergeAppData(slices);
    const json = JSON.stringify(merged);
    if (json === lastAppliedRef.current) return; // 변화 없으면 무시(재렌더 루프 방지)
    lastAppliedRef.current = json;

    const newWritten = new Map<ID, string>();
    const newMeta = new Map<ID, TripMeta>();
    for (const d of docs) {
      const content = sliceForTrip(merged, d.tripId);
      if (content) newWritten.set(d.tripId, sliceKey(content));
      newMeta.set(d.tripId, { ownerUid: d.ownerUid, memberUids: d.memberUids ?? [] });
    }
    writtenRef.current = newWritten;
    setMeta(newMeta);
    dispatch({ type: 'HYDRATE', data: merged });
  }, []);

  // 최초 이전(localStorage → 여행 문서) 후 실시간 구독 시작
  useEffect(() => {
    let cancelled = false;
    let unsub: (() => void) | undefined;

    (async () => {
      try {
        const existing = await sync.fetchOnce();
        if (!cancelled && existing.length === 0) {
          const local = await localStorageAdapter.load().catch(() => null);
          if (local && hasData(local)) {
            for (const trip of local.trips) {
              const content = sliceForTrip(local, trip.id);
              if (content) await sync.createTrip(buildTripDoc(content, uid, [uid]));
            }
            await localStorageAdapter.clear?.();
          }
        }
      } catch (err) {
        console.error('초기 이전 확인 실패', err);
      }
      if (cancelled) return;

      unsub = sync.subscribe(
        (docs) => {
          lastRemoteRef.current = docs;
          applyRemote();
          if (!readyRef.current) {
            readyRef.current = true;
            setReady(true);
          }
        },
        (err) => {
          console.error('여행 구독 오류', err);
          if (!readyRef.current) {
            readyRef.current = true;
            setReady(true);
          }
        },
      );
    })();

    return () => {
      cancelled = true;
      unsub?.();
    };
    // sync는 uid별로 안정적이며, 사용자가 바뀌면 key로 재마운트된다.
    // subNonce가 바뀌면 구독을 다시 건다(참여 직후 등).
  }, [sync, uid, applyRemote, subNonce]);

  // 로컬 변경을 디바운스 후 Firestore에 반영
  useEffect(() => {
    if (!ready) return;
    dirtyRef.current = true;
    changeSeqRef.current += 1;
    const t = setTimeout(() => {
      const seq = changeSeqRef.current;
      pushChanges(sync, stateRef.current, writtenRef.current, metaRef.current, uid)
        .catch((err) => console.error('저장 실패', err))
        .finally(() => {
          // 저장 중 새 편집이 없었을 때만 dirty 해제 + 원격 반영.
          // (있었으면 dirty 유지 → 다음 디바운스가 최신 상태로 저장)
          if (changeSeqRef.current === seq) {
            dirtyRef.current = false;
            applyRemote();
          }
        });
    }, SAVE_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [state, ready, sync, uid, applyRemote]);

  const tripSync = useMemo<TripSyncValue>(
    () => ({
      uid,
      meta,
      joinTrip: (tripId: ID) => sync.joinTrip(tripId),
      refresh: () => setSubNonce((n) => n + 1),
    }),
    [uid, meta, sync],
  );

  if (!ready) return null;

  return (
    <AppDataContext.Provider value={state}>
      <AppDispatchContext.Provider value={dispatch}>
        <TripSyncContext.Provider value={tripSync}>{children}</TripSyncContext.Provider>
      </AppDispatchContext.Provider>
    </AppDataContext.Provider>
  );
}

export function useAppData(): AppData {
  const v = useContext(AppDataContext);
  if (!v) throw new Error('useAppData는 AppStateProvider 안에서만 사용할 수 있습니다.');
  return v;
}

export function useAppDispatch(): Dispatch<Action> {
  const v = useContext(AppDispatchContext);
  if (!v) throw new Error('useAppDispatch는 AppStateProvider 안에서만 사용할 수 있습니다.');
  return v;
}

export function useTripSync(): TripSyncValue {
  const v = useContext(TripSyncContext);
  if (!v) throw new Error('useTripSync는 AppStateProvider 안에서만 사용할 수 있습니다.');
  return v;
}

/** 특정 여행의 멤버십 정보(소유자·멤버). 아직 동기화 전이면 undefined. */
export function useTripMeta(tripId: ID): TripMeta | undefined {
  return useTripSync().meta.get(tripId);
}
