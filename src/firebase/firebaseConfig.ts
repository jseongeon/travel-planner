/**
 * Firebase 웹 앱 설정.
 *
 * ⚠️ 아래 값은 Firebase 콘솔의 "프로젝트 설정 → 내 앱 → 웹 앱 SDK 설정 및 구성"에서
 *    복사해 붙여 넣으세요. (README의 "Firebase 설정" 항목 참고)
 *
 * 이 값들은 비밀이 아닙니다 — 웹 앱에 그대로 노출돼도 안전하며, 커밋해도 됩니다.
 * 실제 보안은 Firestore 보안 규칙과 Firebase 인증이 담당합니다.
 * (Google 공식 문서: apiKey는 비밀 키가 아님)
 */
export const firebaseConfig = {
  apiKey: 'AIzaSyCrfH67auyX27ff0kmvhNLl1HdFV-LYOpc',
  authDomain: 'travel-fe717.firebaseapp.com',
  projectId: 'travel-fe717',
  storageBucket: 'travel-fe717.firebasestorage.app',
  messagingSenderId: '760560793672',
  appId: '1:760560793672:web:de685e7ba12007f109c07d',
};

/** 설정이 아직 채워지지 않았으면 true (플레이스홀더 상태). */
export const isFirebaseConfigured = !firebaseConfig.apiKey.startsWith('YOUR_');
