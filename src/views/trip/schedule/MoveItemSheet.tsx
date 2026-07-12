import { useState } from 'react';
import { BottomSheet } from '../../../components/BottomSheet';
import { ConfirmDialog } from '../../../components/ConfirmDialog';
import { dayLabel } from '../../../lib/date';
import { useAppDispatch } from '../../../state/AppStateContext';
import type { ScheduleItem, Trip } from '../../../types/models';

interface Props {
  trip: Trip;
  item: ScheduleItem | null;
  onClose: () => void;
}

export function MoveItemSheet({ trip, item, onClose }: Props) {
  const dispatch = useAppDispatch();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const move = (dayIndex: number | null) => {
    if (!item) return;
    // 맨 뒤에 붙이기 (리듀서에서 그룹 길이로 클램프)
    dispatch({ type: 'ITEM_MOVE', id: item.id, dayIndex, toIndex: Number.MAX_SAFE_INTEGER });
    onClose();
  };

  return (
    <>
      <BottomSheet open={item !== null} title={item ? item.title : ''} onClose={onClose}>
        {item?.dayIndex !== null && (
          <button type="button" className="list-btn" onClick={() => move(null)}>
            💡 후보로 되돌리기
          </button>
        )}
        {Array.from({ length: trip.dayCount }, (_, i) => {
          if (item?.dayIndex === i) return null;
          const { main, sub } = dayLabel(trip, i);
          return (
            <button key={i} type="button" className="list-btn" onClick={() => move(i)}>
              🗓️ {main}(으)로 보내기
              {sub && <span className="muted">{sub}</span>}
            </button>
          );
        })}
        <button
          type="button"
          className="list-btn"
          style={{ color: 'var(--danger)' }}
          onClick={() => setConfirmDelete(true)}
        >
          🗑️ 삭제
        </button>
      </BottomSheet>
      <ConfirmDialog
        open={confirmDelete}
        title="일정을 삭제할까요?"
        message="연결된 지출 기록은 남고, 일정과의 연결만 해제됩니다."
        confirmLabel="삭제"
        danger
        onConfirm={() => {
          if (item) dispatch({ type: 'ITEM_DELETE', id: item.id });
          onClose();
        }}
        onClose={() => setConfirmDelete(false)}
      />
    </>
  );
}
