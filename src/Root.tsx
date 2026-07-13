import App from './App';
import { useAuth } from './auth/AuthContext';
import { isFirebaseConfigured } from './firebase/firebaseConfig';
import { AppStateProvider } from './state/AppStateContext';
import { LoginView } from './views/auth/LoginView';

/**
 * 인증 게이트.
 * - 인증 상태 확인 중: 로딩 화면
 * - 미로그인: 로그인 화면
 * - 로그인: 그 사용자의 Firestore 어댑터로 앱 구동 (+ 첫 로그인 시 로컬 데이터 이전)
 */
export function Root() {
  const { loading, user } = useAuth();

  if (!isFirebaseConfigured) return <SetupNotice />;

  if (loading) {
    return (
      <div className="app">
        <div className="auth-loading">
          <div className="spinner" aria-hidden />
          <p>불러오는 중…</p>
        </div>
      </div>
    );
  }

  if (!user) return <LoginView />;

  return (
    // key={uid}: 계정이 바뀌면 상태를 완전히 초기화해 다시 마운트한다.
    <AppStateProvider key={user.uid} uid={user.uid}>
      <App />
    </AppStateProvider>
  );
}

function SetupNotice() {
  return (
    <div className="app">
      <div className="auth-wrap">
        <div className="auth-brand">
          <div className="auth-logo" aria-hidden>
            🛠️
          </div>
          <h1>Firebase 설정 필요</h1>
          <p className="muted">
            로그인·동기화를 사용하려면 <code>src/firebase/firebaseConfig.ts</code>에 Firebase 웹 앱
            설정값을 채워 넣어야 합니다. 자세한 순서는 README의 &quot;Firebase 설정&quot; 항목을
            참고하세요.
          </p>
        </div>
      </div>
    </div>
  );
}
