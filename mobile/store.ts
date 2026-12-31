import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { initializeApp } from 'firebase/app';
import {
  type User, createUserWithEmailAndPassword, getAuth, initializeAuth, onAuthStateChanged,
  signInWithEmailAndPassword, signOut,
} from 'firebase/auth';
// @ts-expect-error 앱용 빌드에는 있지만 firebase의 공개 타입에 빠져 있다
import { getReactNativePersistence } from 'firebase/auth';
import {
  arrayRemove, arrayUnion, deleteDoc, disableNetwork, doc, enableNetwork, getDocFromServer, getFirestore, onSnapshot, runTransaction, setDoc, updateDoc,
} from 'firebase/firestore';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { type Message, type Trip, authMessage, isEasyPin, newTrip, parseInvite, phoneId, phoneLabel } from './lib';
import { notify } from './ui';

// 공개돼도 되는 값. 접근 제한은 ../firestore.rules가 담당한다.
const app = initializeApp({
  apiKey: 'AIzaSyCrfH67auyX27ff0kmvhNLl1HdFV-LYOpc',
  authDomain: 'travel-fe717.firebaseapp.com',
  projectId: 'travel-fe717',
  storageBucket: 'travel-fe717.firebasestorage.app',
  messagingSenderId: '760560793672',
  appId: '1:760560793672:web:de685e7ba12007f109c07d',
});
const db = getFirestore(app);
const auth = Platform.OS === 'web' ? getAuth(app) : initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
const ref = (id: string) => doc(db, 'trips', id);
const accountRef = (uid: string) => doc(db, 'users', uid);
const KEY = 'gachi_app_v1';

/**
 * 이 폰이 아는 여행. me = 여행별로 내가 누구인지, synced = 서버에 저장된 적이 있는 여행.
 * account.linked = 계정(users/{uid}.tripIds)에 저장된 것을 확인한 여행. 여기 있던 것이 계정에서 사라졌을 때만 '다른 기기에서 뺀 여행'으로 본다.
 */
type Local = { trips: Trip[]; me: Record<string, string>; synced: string[]; account: { uid: string; linked: string[] } | null };
const EMPTY: Local = { trips: [], me: {}, synced: [], account: null };
const linkedOf = (s: Local, uid?: string) => (uid && s.account?.uid === uid ? s.account.linked : []);

const fill = (data: object) =>
  ({ members: [], discussions: [], polls: [], ideas: [], itinerary: [], expenses: [], checklist: [], ...data }) as unknown as Trip;
const without = (s: Local, id: string): Local => {
  const { [id]: _, ...me } = s.me;
  return { ...s, trips: s.trips.filter((t) => t.id !== id), me, synced: s.synced.filter((x) => x !== id) };
};
const failed = (e: unknown) => {
  console.warn(e);
  notify('저장하지 못했어요', '인터넷 연결을 확인하고 다시 시도해 주세요.');
};

const accountFailed = (e: unknown) => {
  console.warn(e);
  notify('계정에 여행 목록을 저장하지 못했어요', '이 폰에는 그대로 남아 있어요. 잠시 뒤 앱을 다시 열어 주세요.');
};
/** draft에 change를 적용하고 바뀐 항목만 돌려준다. 바뀐 것이 없으면 null. */
const changesOf = (trip: Trip, change: (draft: Trip) => void) => {
  const draft: Trip = JSON.parse(JSON.stringify(trip));
  change(draft);
  const keys = (Object.keys(draft) as (keyof Trip)[]).filter((k) => JSON.stringify(draft[k]) !== JSON.stringify(trip[k]));
  return keys.length ? { ...Object.fromEntries(keys.map((k) => [k, draft[k]])), updatedAt: Date.now() } : null;
};
let saving: Promise<unknown> = Promise.resolve(); // 연달아 누른 변경끼리 부딪히지 않게 차례로 저장한다
/** 실시간 연결을 새로 맺는다. 폰이 앱을 재웠다 깨우면 연결이 끊긴 줄 모르고 멈춰 있을 수 있다. */
const reconnect = () => disableNetwork(db).then(() => enableNetwork(db));

/** 성공하면 true. 실패하면 이유를 알리고 false. */
const tryAuth = (work: Promise<unknown>) => work.then(() => true, (e) => {
  console.warn(e);
  notify(authMessage(e?.code));
  return false;
});

export function useTrips() {
  const [local, setLocal] = useState<Local>(EMPTY);
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null); // 로그인은 선택이라 null이어도 모든 기능이 동작한다
  const accountSub = useRef<(() => void) | null>(null);
  const subs = useRef<Record<string, () => void>>({});
  const [round, setRound] = useState(0); // 오류로 끊긴 구독을 다시 맺을 때 올린다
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
    let leftAt = 0;
    const sub = AppState.addEventListener('change', (now) => {
      if (now === 'background') leftAt = Date.now();
      else if (now === 'active' && leftAt && Date.now() - leftAt > 5000) {
        leftAt = 0;
        reconnect().then(() => setRound((n) => n + 1)).catch(console.warn);
      }
    });
    return () => sub.remove();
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
      .then(() => {
        setLocal((s) => (s.synced.includes(trip.id) ? s : { ...s, synced: [...s.synced, trip.id] }));
        link([trip.id]);
      })
      .catch(failed);
  }, []);

  const link = useCallback((tripIds: string[]) => {
    const uid = auth.currentUser?.uid;
    const fresh = tripIds.filter((id) => !linkedOf(latest.current, uid).includes(id));
    if (uid && fresh.length) setDoc(accountRef(uid), { tripIds: arrayUnion(...fresh) }, { merge: true }).catch(accountFailed);
  }, []);
  const unlink = useCallback((id: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setLocal((s) => (s.account ? { ...s, account: { ...s.account, linked: s.account.linked.filter((x) => x !== id) } } : s));
    setDoc(accountRef(uid), { tripIds: arrayRemove(id) }, { merge: true }).catch(accountFailed);
  }, []);

  useEffect(() => onAuthStateChanged(auth, setUser), []);
  // 계정에 저장된 여행 목록과 이 폰의 목록을 맞춘다. ../index.html의 watchAccount와 같은 규칙.
  const uid = user?.uid;
  useEffect(() => {
    if (!ready || !uid) return;
    let first = true;
    const stop = onSnapshot(accountRef(uid), { includeMetadataChanges: true }, (snap) => {
      if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return; // 서버에서 확인된 목록만 믿는다
      const saved: string[] = snap.data()?.tripIds ?? [];
      const { trips, synced } = latest.current;
      const removed = linkedOf(latest.current, uid).filter((id) => !saved.includes(id) && synced.includes(id));
      setLocal((s) => ({ ...s, account: { uid, linked: saved } }));
      removed.forEach(drop);
      if (first) link(trips.map((t) => t.id).filter((id) => synced.includes(id) && !removed.includes(id) && !saved.includes(id)));
      first = false;
    }, accountFailed);
    accountSub.current = stop;
    return stop;
  }, [uid, ready, drop, link]);

  // 전체 목록은 조회하지 않는다. 이 폰과 내 계정이 아는 여행만 하나씩 구독한다.
  const ids = [...new Set([...local.trips.map((t) => t.id), ...linkedOf(local, uid)])].sort().join();
  useEffect(() => {
    if (!ready || !ids) return;
    for (const id of ids.split(',')) {
      if (subs.current[id]) continue;
      subs.current[id] = onSnapshot(ref(id), (snap) => {
        if (snap.exists()) {
          const trip = fill(snap.data());
          setLocal((s) => ({
            ...s,
            trips: [...s.trips.filter((t) => t.id !== id), trip].sort((a, b) => b.updatedAt - a.updatedAt),
            synced: snap.metadata.hasPendingWrites || s.synced.includes(id) ? s.synced : [...s.synced, id],
          }));
          if (!snap.metadata.hasPendingWrites) link([id]);
        } else if (!snap.metadata.fromCache) {
          const mine = latest.current.trips.find((t) => t.id === id);
          if (mine && latest.current.synced.includes(id)) { // 친구가 여행을 삭제함
            drop(id);
            unlink(id);
          } else if (mine) upload(mine); // 오프라인에서 만들고 아직 못 올린 여행
        }
      }, (e) => {
        console.warn(e);
        delete subs.current[id];
        notify('여행을 불러오지 못했어요', '화면을 아래로 당겨 새로고침해 주세요.');
      });
    }
  }, [ids, ready, round, drop, upload, link, unlink]);

  return {
    ready,
    trips: local.trips,
    me: local.me,
    phone: user?.email ? phoneLabel(user.email) : null,
    async signIn(mode: string, phone: string, pin: string) {
      const id = phoneId(phone);
      const problem = !id ? '휴대폰 번호를 다시 확인해 주세요.'
        : !/^\d{6}$/.test(pin) ? '숫자 6자리를 입력해 주세요.'
          : mode === 'signup' && isEasyPin(pin) ? '남이 맞히기 쉬운 숫자예요. 다른 숫자로 정해 주세요.' : '';
      if (!id || problem) {
        notify(problem);
        return false;
      }
      return tryAuth(mode === 'signup' ? createUserWithEmailAndPassword(auth, id, pin) : signInWithEmailAndPassword(auth, id, pin));
    },
    /** 계정에 저장된 여행만 이 폰에서 치운다. 다시 로그인하면 그대로 나온다. */
    logout() {
      const linked = linkedOf(latest.current, uid);
      const gone = (id: string) => linked.includes(id) && latest.current.synced.includes(id);
      accountSub.current?.(); // 로그아웃 순간 권한 오류가 뜨지 않게 먼저 끊는다
      linked.forEach((id) => {
        subs.current[id]?.();
        delete subs.current[id];
      });
      setLocal((s) => ({ ...s, trips: s.trips.filter((t) => !gone(t.id)), synced: s.synced.filter((id) => !gone(id)), account: null }));
      signOut(auth).catch(console.warn);
    },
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
    /** 화면을 먼저 바꾸고, 저장할 때는 서버의 지금 내용에 같은 변경을 다시 적용한다. 그 사이 친구가 쓴 내용을 덮어쓰지 않는다. */
    edit(trip: Trip, change: (draft: Trip) => void) {
      const mine = changesOf(trip, change);
      if (!mine) return;
      const show = (next: Trip) => setLocal((s) => ({ ...s, trips: s.trips.map((t) => (t.id === trip.id ? next : t)) }));
      show({ ...trip, ...mine });
      const undo = (e: unknown) => {
        show(trip);
        failed(e);
      };
      saving = saving.then(() => runTransaction(db, async (tx) => {
        const snap = await tx.get(ref(trip.id));
        if (!snap.exists()) throw { code: 'unavailable' }; // 아직 올라가는 중인 여행
        const next = changesOf(fill(snap.data()), change);
        if (next) tx.update(ref(trip.id), next);
      })).catch((e) => {
        if (e?.code !== 'unavailable') return undo(e);
        updateDoc(ref(trip.id), mine).catch(undo); // 오프라인: 연결되면 올라가도록 맡겨 둔다. 끝을 기다리면 다음 저장이 막힌다
      });
    },
    /** 서버의 최신 내용을 다시 받는다. */
    async refresh(id: string) {
      try {
        await reconnect();
        const snap = await getDocFromServer(ref(id));
        if (snap.exists()) setLocal((s) => ({ ...s, trips: s.trips.map((t) => (t.id === id ? fill(snap.data()) : t)) }));
        setRound((n) => n + 1);
      } catch (e) {
        console.warn(e);
        notify('새로고침하지 못했어요', '인터넷 연결을 확인해 주세요.');
      }
    },
    /** 대화는 동시에 보내는 일이 흔해 덮어쓰지 않고 덧붙인다. */
    say: (trip: Trip, message: Message) =>
      void updateDoc(ref(trip.id), { discussions: arrayUnion(message), updatedAt: Date.now() }).catch(failed),
    leave(id: string) {
      drop(id);
      unlink(id);
    },
    remove(id: string) {
      drop(id);
      unlink(id);
      deleteDoc(ref(id)).catch(failed);
    },
  };
}
export type Store = ReturnType<typeof useTrips>;
