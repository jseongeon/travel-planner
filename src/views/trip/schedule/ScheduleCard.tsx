import { formatMoney } from '../../../lib/format';
import { useAppDispatch } from '../../../state/AppStateContext';
import { ITEM_CATEGORY_META } from '../../../types/models';
import type { ScheduleItem } from '../../../types/models';

interface Props {
  item: ScheduleItem;
  /** 현재 그룹(일자/인박스) 안에서의 위치 */
  index: number;
  count: number;
  /** 연결된 지출 합계 */
  cost?: number;
  highlight?: 'now' | 'next';
  onEdit: () => void;
  onMove: () => void;
}

export function ScheduleCard({ item, index, count, cost, highlight, onEdit, onMove }: Props) {
  const dispatch = useAppDispatch();
  const meta = ITEM_CATEGORY_META[item.category];
  const time = item.startTime
    ? item.endTime
      ? `${item.startTime}\n~${item.endTime}`
      : item.startTime
    : '';
  const move = (to: number) =>
    dispatch({ type: 'ITEM_MOVE', id: item.id, dayIndex: item.dayIndex, toIndex: to });

  return (
    <div className="tl-item">
      {item.dayIndex !== null && <div className="tl-time">{time}</div>}
      <div className={`tl-card ${highlight ?? ''}`} onClick={onEdit} role="button" tabIndex={0}>
        <div className="tl-main">
          <div className="tl-title-row">
            <span className="tl-emoji">{meta.emoji}</span>
            <span className="tl-title">{item.title}</span>
            {highlight === 'now' && <span className="now-pill">지금</span>}
            {highlight === 'next' && <span className="next-pill">다음</span>}
          </div>
          {item.memo && <div className="tl-memo">{item.memo}</div>}
          {((cost ?? 0) > 0 || item.link) && (
            <div className="tl-meta">
              {(cost ?? 0) > 0 && <span className="cost-badge">{formatMoney(cost!)}</span>}
              {item.link && (
                <a
                  className="link-chip"
                  href={item.link}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => e.stopPropagation()}
                >
                  🔗 링크
                </a>
              )}
            </div>
          )}
        </div>
        <div className="row-actions" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            className="icon-btn"
            aria-label="위로 이동"
            disabled={index === 0}
            onClick={() => move(index - 1)}
          >
            ▲
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="아래로 이동"
            disabled={index === count - 1}
            onClick={() => move(index + 1)}
          >
            ▼
          </button>
          <button type="button" className="icon-btn" aria-label="이동·삭제 메뉴" onClick={onMove}>
            ⋯
          </button>
        </div>
      </div>
    </div>
  );
}
