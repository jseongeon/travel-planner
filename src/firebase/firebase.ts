import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import { firebaseConfig } from './firebaseConfig';

export const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);

/**
 * Firestore 초기화.
 * - persistentLocalCache: IndexedDB 오프라인 캐시. 첫 온라인 로그인 이후에는
 *   오프라인에서도 데이터를 읽고 쓸 수 있고, 온라인 복귀 시 자동 동기화된다.
 * - ignoreUndefinedProperties: 모델의 선택적 필드(undefined)를 저장 시 무시.
 *   (Firestore는 기본적으로 undefined 값을 거부한다)
 */
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  ignoreUndefinedProperties: true,
});
