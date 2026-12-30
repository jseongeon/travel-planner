import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { initializeApp } from 'firebase/app';
import { arrayUnion, deleteDoc, doc, getDocFromServer, getFirestore, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { useCallback, useEffect, useRef, useState } from 'react';
import { type Message, type Trip, newTrip, parseInvite } from './lib';
import { notify } from './ui';

// 공개돼도 되는 값. 접근 제한은 ../firestore.rules가 담당한다.
const db = getFirestore(initializeApp({
  apiKey: 'AIzaSyCrfH67auyX27ff0kmvhNLl1HdFV-LYOpc',
  authDomain: 'travel-fe717.firebaseapp.com',
  projectId: 'travel-fe717',
  storageBucket: 'travel-fe717.firebasestorage.app',
  messagingSenderId: '760560793672',
  appId: '1:760560793672:web:de685e7ba12007f109c07d',
}));
const ref = (id: string) => doc(db, 'trips', id);
const KEY = 'gachi_app_v1';

/** 이 폰이 아는 여행. me = 여행별로 내가 누구인지, synced = 서버에 저장된 적이 있는 여행. */
type Local = { trips: Trip[]; me: Record<string, string>; synced: string[] };
const EMPTY: Local = { trips: [], me: {}, synced: [] };

const fill = (data: object) =>
  ({ members: [], discussions: [], polls: [], ideas: [], itinerary: [], expenses: [], checklist: [], ...data }) as unknown as Trip;
const without = (s: Local, id: string): Local => {
  const { [id]: _, ...me } = s.me;
  return { trips: s.trips.filter((t) => t.id !== id), me, synced: s.synced.filter((x) => x !== id) };
};
const failed = (e: unknown) => {
  console.warn(e);
  notify('저장하지 못했어요', '인터넷 연결을 확인하고 다시 시도해 주세요.');
};

export function useTrips() {
  const [local, setLocal] = useState<Local>(EMPTY);
  const [ready, setReady] = useState(false);
  const subs = useRef<Record<string, () => void>>({});
  const latest = useRef(local);
  latest.current = local;

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => raw && setLocal({ ...EMPTY, ...JSON.parse(raw) }))
      .catch(console.warn)
      .finally(() => setReady(true));
    return () => Object.values(subs.current).forEach((stop) => stop());
  }, []);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(KEY, JSON.stringify(local)).catch(console.warn);
  }, [local, ready]);

  const drop = useCallback((id: string) => {
    subs.current[id]?.();
    delete subs.current[id];
    setLocal((s) => without(s, id));
  }, []);

  const upload = useCallback((trip: Trip) => {
    setDoc(ref(trip.id), trip)
      .then(() => setLocal((s) => (s.synced.includes(trip.id) ? s : { ...s, synced: [...s.synced, trip.id] })))
      .catch(failed);
  }, []);

  // 전체 목록은 조회하지 않는다. 이 폰이 아는 여행만 하나씩 구독한다.
  const ids = local.trips.map((t) => t.id).sort().join();
  useEffect(() => {
    if (!ready || !ids) return;
    for (const id of ids.split(',')) {
      if (subs.current[id]) continue;
      subs.current[id] = onSnapshot(ref(id), (snap) => {
        if (snap.exists()) {
          const trip = fill(snap.data());
          setLocal((s) => ({
            ...s,
            trips: s.trips.map((t) => (t.id === id ? trip : t)).sort((a, b) => b.updatedAt - a.updatedAt),
            synced: snap.metadata.hasPendingWrites || s.synced.includes(id) ? s.synced : [...s.synced, id],
          }));
        } else if (!snap.metadata.fromCache) {
          const mine = latest.current.trips.find((t) => t.id === id);
          if (latest.current.synced.includes(id)) drop(id); // 친구가 여행을 삭제함
          else if (mine) upload(mine); // 오프라인에서 만들고 아직 못 올린 여행
        }
      }, (e) => {
        console.warn(e);
        delete subs.current[id];
        notify('여행을 불러오지 못했어요', '잠시 뒤 앱을 다시 열어 주세요.');
      });
    }
  }, [ids, ready, drop, upload]);

  return {
    ready,
    trips: local.trips,
    me: local.me,
    setMe: (tripId: string, memberId: string) => setLocal((s) => ({ ...s, me: { ...s.me, [tripId]: memberId } })),
    create(values: Parameters<typeof newTrip>[1]) {
      const trip = newTrip(`trip_${randomUUID()}`, values); // id가 곧 초대 코드라 추측할 수 없어야 한다
      setLocal((s) => ({ ...s, trips: [trip, ...s.trips], me: { ...s.me, [trip.id]: trip.members[0].id } }));
      upload(trip);
      return trip.id;
    },
    /** 성공하면 여행 id, 실패하면 null. */
    async join(text: string) {
      const id = parseInvite(text);
      if (!id) {
        notify('초대 코드를 찾지 못했어요', '친구가 보낸 메시지를 그대로 붙여넣어 주세요.');
        return null;
      }
      if (latest.current.trips.some((t) => t.id === id)) return id;
      try {
        const snap = await getDocFromServer(ref(id));
        if (!snap.exists()) {
          notify('여행을 찾을 수 없어요', '삭제된 여행이거나 코드가 잘못됐어요.');
          return null;
        }
        setLocal((s) => ({ ...s, trips: [fill(snap.data()), ...s.trips.filter((t) => t.id !== id)], synced: [...s.synced, id] }));
        return id;
      } catch (e) {
        console.warn(e);
        notify('여행을 불러오지 못했어요', '인터넷 연결을 확인하고 다시 시도해 주세요.');
        return null;
      }
    },
    /** 바뀐 항목만 저장한다. ponytail: 같은 항목(예: 투표)을 두 명이 동시에 고치면 나중 것이 남음. 잦아지면 runTransaction으로. */
    edit(trip: Trip, change: (draft: Trip) => void) {
      const draft: Trip = JSON.parse(JSON.stringify(trip));
      change(draft);
      const keys = (Object.keys(draft) as (keyof Trip)[]).filter((k) => JSON.stringify(draft[k]) !== JSON.stringify(trip[k]));
      if (!keys.length) return;
      updateDoc(ref(trip.id), { ...Object.fromEntries(keys.map((k) => [k, draft[k]])), updatedAt: Date.now() }).catch(failed);
    },
    /** 대화는 동시에 보내는 일이 흔해 덮어쓰지 않고 덧붙인다. */
    say: (trip: Trip, message: Message) =>
      void updateDoc(ref(trip.id), { discussions: arrayUnion(message), updatedAt: Date.now() }).catch(failed),
    leave: drop,
    remove(id: string) {
      drop(id);
      deleteDoc(ref(id)).catch(failed);
    },
  };
}
export type Store = ReturnType<typeof useTrips>;
