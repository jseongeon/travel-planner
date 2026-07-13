import { useRef, useState } from 'react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { useAuth } from '../../auth/AuthContext';
import { canInstall, isIos, isStandalone, promptInstall } from '../../lib/installPrompt';
import { navigate } from '../../lib/router';
import { useAppData, useAppDispatch } from '../../state/AppStateContext';
import { exportBackup, parseBackupFile } from '../../storage/backup';
import type { AppData } from '../../types/models';

export function SettingsView() {
  const data = useAppData();
  const dispatch = useAppDispatch();
  const { user, logout } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<AppData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      setPending(await parseBackupFile(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : '파일을 읽을 수 없습니다.');
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const sizeKb = Math.max(1, Math.round(JSON.stringify(data).length / 1024));

  return (
    <div className="app">
      <header className="top-header">
        <button type="button" className="icon-btn" onClick={() => navigate('/')} aria-label="홈으로">
          ←
        </button>
        <h1>설정</h1>
      </header>
      <div className="view-body">
        <div className="section-title">계정</div>
        <div className="settings-card">
          <div className="settings-row">
            <div className="settings-row-main">
              <div className="settings-row-title">{user?.email ?? '로그인됨'}</div>
              <div className="settings-row-desc">
                여행 데이터가 이 계정에 저장돼요. 다른 기기에서 같은 계정으로 로그인하면 그대로
                이어서 볼 수 있어요.
              </div>
            </div>
            <button type="button" className="btn ghost" onClick={() => setConfirmLogout(true)}>
              로그아웃
            </button>
          </div>
        </div>

        <div className="section-title">데이터 백업</div>
        <div className="settings-card">
          <div className="settings-row">
            <div className="settings-row-main">
              <div className="settings-row-title">JSON 내보내기</div>
              <div className="settings-row-desc">
                여행 {data.trips.length}개 · 약 {sizeKb}KB — 파일로 저장해 두면 기기를 옮기거나
                브라우저 데이터가 지워져도 복원할 수 있어요.
              </div>
            </div>
            <button type="button" className="btn ghost" onClick={() => exportBackup(data)}>
              내보내기
            </button>
          </div>
          <div className="settings-row">
            <div className="settings-row-main">
              <div className="settings-row-title">JSON 가져오기</div>
              <div className="settings-row-desc">백업 파일의 내용으로 현재 데이터를 교체합니다.</div>
            </div>
            <button type="button" className="btn ghost" onClick={() => fileRef.current?.click()}>
              가져오기
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={(e) => onFile(e.target.files?.[0])}
            />
          </div>
        </div>

        <div className="section-title">앱 설치</div>
        <div className="settings-card">
          {isStandalone() ? (
            <div className="settings-row">
              <div className="settings-row-main">
                <div className="settings-row-title">설치됨 ✓</div>
                <div className="settings-row-desc">
                  홈 화면 앱으로 실행 중입니다. 오프라인에서도 동작해요.
                </div>
              </div>
            </div>
          ) : canInstall() ? (
            <div className="settings-row">
              <div className="settings-row-main">
                <div className="settings-row-title">홈 화면에 설치</div>
                <div className="settings-row-desc">
                  설치하면 오프라인에서도 앱처럼 쓸 수 있어요.
                </div>
              </div>
              <button type="button" className="btn primary" onClick={() => promptInstall()}>
                설치
              </button>
            </div>
          ) : (
            <div className="settings-row">
              <div className="settings-row-main">
                <div className="settings-row-title">홈 화면에 설치</div>
                <div className="settings-row-desc">
                  {isIos()
                    ? 'Safari 공유 버튼(􀈂) → "홈 화면에 추가"를 누르면 설치돼요.'
                    : '브라우저 메뉴에서 "앱 설치" 또는 "홈 화면에 추가"를 선택하세요.'}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="section-title">정보</div>
        <div className="settings-card">
          <div className="settings-row">
            <div className="settings-row-main">
              <div className="settings-row-title">여행 플래너 v0.1.0</div>
              <div className="settings-row-desc">
                데이터는 로그인한 계정에 안전하게 저장·동기화됩니다. 오프라인에서도 사용할 수 있고,
                온라인에 연결되면 자동으로 동기화돼요.
              </div>
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={pending !== null}
        title="백업을 가져올까요?"
        message={
          pending
            ? `여행 ${pending.trips.length}개, 일정 ${pending.scheduleItems.length}개가 들어 있어요.\n현재 데이터는 모두 교체됩니다.`
            : ''
        }
        confirmLabel="교체"
        danger
        onConfirm={() => {
          if (pending) dispatch({ type: 'IMPORT_REPLACE', data: pending });
        }}
        onClose={() => setPending(null)}
      />
      <ConfirmDialog
        open={error !== null}
        title="가져오기 실패"
        message={error ?? ''}
        confirmLabel="확인"
        onConfirm={() => {}}
        onClose={() => setError(null)}
      />
      <ConfirmDialog
        open={confirmLogout}
        title="로그아웃할까요?"
        message="데이터는 계정에 저장돼 있어요. 다시 로그인하면 그대로 볼 수 있습니다."
        confirmLabel="로그아웃"
        onConfirm={() => {
          logout().catch((err) => console.error('로그아웃 실패', err));
        }}
        onClose={() => setConfirmLogout(false)}
      />
    </div>
  );
}
