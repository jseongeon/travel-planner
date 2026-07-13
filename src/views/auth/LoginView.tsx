import { useState } from 'react';
import type { FormEvent } from 'react';
import { authErrorMessage, useAuth } from '../../auth/AuthContext';

type Mode = 'signin' | 'signup';

export function LoginView() {
  const { signInWithGoogle, signInWithEmail, signUpWithEmail, resetPassword } = useAuth();
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      await fn();
      // 성공 시 onAuthStateChanged가 화면을 앱으로 전환한다.
    } catch (err) {
      setError(authErrorMessage(err));
      setBusy(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    run(() =>
      mode === 'signup' ? signUpWithEmail(email, password) : signInWithEmail(email, password),
    );
  };

  const onReset = async () => {
    if (!email.trim()) {
      setError('비밀번호를 재설정할 이메일을 먼저 입력해 주세요.');
      return;
    }
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      await resetPassword(email);
      setInfo('비밀번호 재설정 메일을 보냈어요. 메일함을 확인해 주세요.');
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="app">
      <div className="auth-wrap">
        <div className="auth-brand">
          <div className="auth-logo" aria-hidden>
            🧳
          </div>
          <h1>여행 플래너</h1>
          <p className="muted">로그인하면 어느 기기에서든 내 여행 일정을 볼 수 있어요.</p>
        </div>

        <div className="seg" role="tablist" aria-label="로그인 또는 회원가입">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signin'}
            className={mode === 'signin' ? 'on' : ''}
            onClick={() => {
              setMode('signin');
              setError(null);
              setInfo(null);
            }}
          >
            로그인
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            className={mode === 'signup' ? 'on' : ''}
            onClick={() => {
              setMode('signup');
              setError(null);
              setInfo(null);
            }}
          >
            회원가입
          </button>
        </div>

        <form onSubmit={onSubmit}>
          <div className="field">
            <label htmlFor="auth-email">이메일</label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>
          <div className="field">
            <label htmlFor="auth-password">비밀번호</label>
            <input
              id="auth-password"
              type="password"
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'signup' ? '6자 이상' : '비밀번호'}
              required
            />
          </div>

          {error && <div className="auth-msg error">{error}</div>}
          {info && <div className="auth-msg info">{info}</div>}

          <button type="submit" className="btn primary btn-block" disabled={busy}>
            {busy ? '처리 중…' : mode === 'signup' ? '회원가입' : '로그인'}
          </button>
        </form>

        {mode === 'signin' && (
          <button type="button" className="text-btn auth-forgot" onClick={onReset} disabled={busy}>
            비밀번호를 잊으셨나요?
          </button>
        )}

        <div className="auth-divider">
          <span>또는</span>
        </div>

        <button
          type="button"
          className="btn ghost btn-block auth-google"
          onClick={() => run(signInWithGoogle)}
          disabled={busy}
        >
          <GoogleIcon />
          Google로 계속하기
        </button>
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden focusable="false">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z"
      />
      <path
        fill="#FBBC05"
        d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33z"
      />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.47.9 11.43 0 9 0A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z"
      />
    </svg>
  );
}
