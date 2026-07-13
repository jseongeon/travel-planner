import { useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { useTripMeta } from '../../state/AppStateContext';

/** 여행 초대 링크 공유 시트. 링크를 받은 사람이 로그인하면 함께 편집할 수 있다. */
export function InviteSheet({
  tripId,
  tripTitle,
  open,
  onClose,
}: {
  tripId: string;
  tripTitle: string;
  open: boolean;
  onClose: () => void;
}) {
  const meta = useTripMeta(tripId);
  const [copied, setCopied] = useState(false);

  const link = `${location.origin}${location.pathname}#/join/${tripId}`;
  const memberCount = meta?.memberUids.length ?? 1;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const share = async () => {
    try {
      await navigator.share({ title: `${tripTitle} 여행 초대`, url: link });
    } catch {
      // 사용자가 취소했거나 미지원 — 무시
    }
  };

  return (
    <BottomSheet open={open} title="함께 여행 초대" onClose={onClose}>
      <p className="muted invite-desc">
        아래 링크를 받은 사람이 로그인하면 <b>“{tripTitle}”</b> 일정을 함께 보고 편집할 수 있어요.
      </p>

      <div className="invite-link-row">
        <input type="text" readOnly value={link} onFocus={(e) => e.target.select()} />
        <button type="button" className="btn primary" onClick={copy}>
          {copied ? '복사됨 ✓' : '복사'}
        </button>
      </div>

      {typeof navigator !== 'undefined' && 'share' in navigator && (
        <button type="button" className="btn ghost btn-block invite-share" onClick={share}>
          링크 공유하기
        </button>
      )}

      <div className="invite-members muted">
        현재 함께하는 사람 {memberCount}명
        {memberCount === 1 && ' (아직 나만 있어요)'}
      </div>

      <p className="muted invite-note">
        링크를 아는 사람은 누구나 참여할 수 있으니, 함께 갈 사람에게만 공유하세요.
      </p>
    </BottomSheet>
  );
}
