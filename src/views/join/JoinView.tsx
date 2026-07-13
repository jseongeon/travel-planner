import { useEffect, useRef, useState } from 'react';
import { EmptyState } from '../../components/EmptyState';
import { navigate, redirect } from '../../lib/router';
import { useAppData, useTripSync } from '../../state/AppStateContext';

/**
 * 초대 링크(`#/join/{tripId}`)로 진입 시 그 여행에 참여시킨다.
 * 참여가 반영되어 목록에 나타나면 해당 여행으로 이동한다.
 */
export function JoinView({ tripId }: { tripId: string }) {
  const data = useAppData();
  const { joinTrip, refresh } = useTripSync();
  const [error, setError] = useState<string | null>(null);
  const startedRef = useRef(false);

  const joined = data.trips.some((t) => t.id === tripId);

  // 이미 멤버이거나 참여가 반영되면 여행 화면으로 이동
  useEffect(() => {
    if (joined) redirect(`/trip/${tripId}/schedule`);
  }, [joined, tripId]);

  useEffect(() => {
    if (startedRef.current || joined) return;
    startedRef.current = true;
    (async () => {
      try {
        await joinTrip(tripId);
        // 참여 직후 구독을 다시 걸어 새 여행을 즉시 잡아온다(새로고침 없이 반영).
        refresh();
        // 리스너가 늦으면 한 번 더 재시도
        window.setTimeout(refresh, 1500);
      } catch (err) {
        console.error('여행 참여 실패', err);
        setError('초대를 찾을 수 없어요. 링크가 만료되었거나 삭제된 여행일 수 있어요.');
      }
    })();
  }, [joinTrip, refresh, tripId, joined]);

  if (error) {
    return (
      <div className="app">
        <div className="view-body">
          <EmptyState
            emoji="🔗"
            title="참여할 수 없어요"
            hint={error}
            action={
              <button type="button" className="btn primary" onClick={() => navigate('/')}>
                홈으로
              </button>
            }
          />
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <div className="auth-loading">
        <div className="spinner" aria-hidden />
        <p>여행에 참여하는 중…</p>
      </div>
    </div>
  );
}
