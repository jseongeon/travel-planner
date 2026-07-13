import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  waitForPendingWrites,
  where,
} from 'firebase/firestore';
import { db } from '../firebase/firebase';
import type { ID } from '../types/models';
import { SCHEMA_VERSION, nowIso } from '../types/models';
import type { TripContent, TripDoc } from './tripDoc';

const COLLECTION = 'trips';

/**
 * 로그인 사용자의 여행 문서(`trips/{tripId}`)에 대한 Firestore 게이트웨이.
 * 멤버(`memberUids`에 내 uid 포함)인 여행만 읽고 쓸 수 있다(보안 규칙).
 */
export class FirestoreTrips {
  constructor(private readonly uid: string) {}

  private ref(tripId: ID) {
    return doc(db, COLLECTION, tripId);
  }

  private myTripsQuery() {
    return query(collection(db, COLLECTION), where('memberUids', 'array-contains', this.uid));
  }

  /** 내가 멤버인 여행 실시간 구독. 변경마다 onDocs 호출. 구독 해제 함수를 반환. */
  subscribe(onDocs: (docs: TripDoc[]) => void, onError: (err: unknown) => void): () => void {
    return onSnapshot(
      this.myTripsQuery(),
      (snap) => onDocs(snap.docs.map((d) => d.data() as TripDoc)),
      onError,
    );
  }

  /** 최초 이전 판단용 1회 조회. */
  async fetchOnce(): Promise<TripDoc[]> {
    const snap = await getDocs(this.myTripsQuery());
    return snap.docs.map((d) => d.data() as TripDoc);
  }

  /** 새 여행 문서 생성(멤버십 포함). */
  async createTrip(tripDoc: TripDoc): Promise<void> {
    await setDoc(this.ref(tripDoc.tripId), tripDoc);
  }

  /**
   * 콘텐츠만 갱신한다. merge:true라 memberUids/ownerUid는 건드리지 않으므로,
   * 동시에 다른 멤버가 참여(멤버십 변경)해도 덮어써지지 않는다.
   */
  async updateContent(tripId: ID, content: TripContent): Promise<void> {
    await setDoc(
      this.ref(tripId),
      {
        schemaVersion: SCHEMA_VERSION,
        trip: content.trip,
        scheduleItems: content.scheduleItems,
        expenses: content.expenses,
        checklistItems: content.checklistItems,
        updatedAt: nowIso(),
      },
      { merge: true },
    );
  }

  /** 여행 문서 삭제(소유자만). */
  async deleteTrip(tripId: ID): Promise<void> {
    await deleteDoc(this.ref(tripId));
  }

  /** 초대 링크로 참여: 내 uid를 멤버에 추가. 서버 반영까지(최대 4초) 기다린다. */
  async joinTrip(tripId: ID): Promise<void> {
    await updateDoc(this.ref(tripId), {
      memberUids: arrayUnion(this.uid),
      updatedAt: nowIso(),
    });
    // updateDoc은 로컬 캐시 기록 시점에 resolve되므로, 서버 확인까지 기다린다.
    // (이후 재구독 시 새로 매칭된 문서를 확실히 가져오기 위함)
    await Promise.race([
      waitForPendingWrites(db),
      new Promise<void>((resolve) => window.setTimeout(resolve, 4000)),
    ]);
  }

  /** 공유 여행에서 나가기: 멤버에서 내 uid 제거. */
  async leaveTrip(tripId: ID): Promise<void> {
    await updateDoc(this.ref(tripId), {
      memberUids: arrayRemove(this.uid),
      updatedAt: nowIso(),
    });
  }
}
