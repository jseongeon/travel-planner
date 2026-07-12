import { useEffect, useState } from 'react';
import { BottomSheet } from '../../../components/BottomSheet';
import { Chip } from '../../../components/Chip';
import { dayLabel } from '../../../lib/date';
import { formatMoney, parseAmount } from '../../../lib/format';
import { newId } from '../../../lib/id';
import { useAppDispatch } from '../../../state/AppStateContext';
import { useLinkedExpenses } from '../../../state/selectors';
import {
  ITEM_CATEGORIES,
  ITEM_CATEGORY_META,
  nowIso,
  toExpenseCategory,
} from '../../../types/models';
import type { ItemCategory, ScheduleItem, Trip } from '../../../types/models';

interface Props {
  open: boolean;
  onClose: () => void;
  trip: Trip;
  /** 있으면 편집 모드 */
  item?: ScheduleItem;
  /** 추가 모드에서의 기본 배정 위치 (null = 후보) */
  defaultDayIndex: number | null;
}

export function ItemFormSheet({ open, onClose, trip, item, defaultDayIndex }: Props) {
  const dispatch = useAppDispatch();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ItemCategory>('sightseeing');
  const [dayIndex, setDayIndex] = useState<number | null>(defaultDayIndex);
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [memo, setMemo] = useState('');
  const [link, setLink] = useState('');
  const [costText, setCostText] = useState('');
  const linkedExpenses = useLinkedExpenses(item?.id ?? '');

  useEffect(() => {
    if (!open) return;
    setTitle(item?.title ?? '');
    setCategory(item?.category ?? 'sightseeing');
    setDayIndex(item ? item.dayIndex : defaultDayIndex);
    setStartTime(item?.startTime ?? '');
    setEndTime(item?.endTime ?? '');
    setMemo(item?.memo ?? '');
    setLink(item?.link ?? '');
    setCostText('');
  }, [open, item, defaultDayIndex]);

  const canSave = title.trim() !== '';

  const addLinkedExpense = (itemId: string, di: number | null, amount: number) => {
    dispatch({
      type: 'EXPENSE_ADD',
      expense: {
        id: newId(),
        tripId: trip.id,
        title: title.trim() || '일정 비용',
        amount,
        category: toExpenseCategory(category),
        dayIndex: di,
        scheduleItemId: itemId,
        createdAt: nowIso(),
        updatedAt: nowIso(),
      },
    });
  };

  const save = () => {
    if (!canSave) return;
    const cost = parseAmount(costText);
    const fields = {
      title: title.trim(),
      category,
      startTime: startTime || undefined,
      endTime: endTime || undefined,
      memo: memo.trim() || undefined,
      link: link.trim() || undefined,
    };
    if (item) {
      dispatch({ type: 'ITEM_UPDATE', id: item.id, patch: fields });
      if (cost) addLinkedExpense(item.id, item.dayIndex, cost);
    } else {
      const id = newId();
      dispatch({
        type: 'ITEM_ADD',
        item: {
          id,
          tripId: trip.id,
          dayIndex,
          sortOrder: 0,
          ...fields,
          createdAt: nowIso(),
          updatedAt: nowIso(),
        },
      });
      if (cost) addLinkedExpense(id, dayIndex, cost);
    }
    onClose();
  };

  return (
    <BottomSheet open={open} title={item ? '일정 편집' : '일정 추가'} onClose={onClose}>
      <div className="field">
        <label>이름</label>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="예: 후시미 이나리 신사"
        />
      </div>
      <div className="field">
        <label>카테고리</label>
        <div className="chips-row">
          {ITEM_CATEGORIES.map((c) => (
            <Chip key={c} on={category === c} onClick={() => setCategory(c)}>
              {ITEM_CATEGORY_META[c].emoji} {ITEM_CATEGORY_META[c].label}
            </Chip>
          ))}
        </div>
      </div>
      {item ? (
        <p className="muted">
          위치: {item.dayIndex === null ? '💡 후보 보관함' : dayLabel(trip, item.dayIndex).main} —
          이동은 카드의 ⋯ 메뉴에서 할 수 있어요.
        </p>
      ) : (
        <div className="field">
          <label>배정</label>
          <select
            value={dayIndex === null ? 'inbox' : String(dayIndex)}
            onChange={(e) => setDayIndex(e.target.value === 'inbox' ? null : Number(e.target.value))}
          >
            <option value="inbox">💡 후보 보관함 (나중에 배정)</option>
            {Array.from({ length: trip.dayCount }, (_, i) => {
              const l = dayLabel(trip, i);
              return (
                <option key={i} value={i}>
                  {l.main}
                  {l.sub ? ` (${l.sub})` : ''}
                </option>
              );
            })}
          </select>
        </div>
      )}
      <div className="field-row">
        <div className="field">
          <label>시작 시간 (선택)</label>
          <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
        </div>
        <div className="field">
          <label>종료 시간 (선택)</label>
          <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
        </div>
      </div>
      <div className="field">
        <label>메모 (선택)</label>
        <textarea
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          placeholder="예: 오전에 가야 한산함, 현금 필요"
        />
      </div>
      <div className="field">
        <label>지도·블로그 링크 (선택)</label>
        <input
          type="url"
          inputMode="url"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          placeholder="https://..."
        />
      </div>
      {item && linkedExpenses.length > 0 && (
        <div className="field">
          <label>연결된 지출</label>
          {linkedExpenses.map((e) => (
            <div key={e.id} className="exp-row" style={{ boxShadow: 'none', border: '1px solid var(--line)' }}>
              <span className="exp-main">
                <span className="exp-title">{e.title}</span>
              </span>
              <span className="exp-amount">{formatMoney(e.amount)}</span>
              <button
                type="button"
                className="icon-btn"
                aria-label="지출 삭제"
                onClick={() => dispatch({ type: 'EXPENSE_DELETE', id: e.id })}
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="field">
        <label>{item ? '지출 추가 (선택)' : '예상 비용 (선택)'}</label>
        <input
          inputMode="numeric"
          value={costText}
          onChange={(e) => setCostText(e.target.value)}
          placeholder="예: 15,000 — 입력하면 예산 탭에 기록돼요"
        />
      </div>
      <button type="button" className="btn primary btn-block" disabled={!canSave} onClick={save}>
        {item ? '저장' : '추가'}
      </button>
    </BottomSheet>
  );
}
