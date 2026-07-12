import { useEffect, useState } from 'react';
import { BottomSheet } from '../../../components/BottomSheet';
import { Chip } from '../../../components/Chip';
import { dayLabel, tripPhase } from '../../../lib/date';
import { parseAmount } from '../../../lib/format';
import { newId } from '../../../lib/id';
import { useAppDispatch } from '../../../state/AppStateContext';
import { EXPENSE_CATEGORIES, EXPENSE_CATEGORY_META, nowIso } from '../../../types/models';
import type { Expense, ExpenseCategory, Trip } from '../../../types/models';

interface Props {
  open: boolean;
  onClose: () => void;
  trip: Trip;
  /** 있으면 편집 모드 */
  expense?: Expense;
}

export function ExpenseFormSheet({ open, onClose, trip, expense }: Props) {
  const dispatch = useAppDispatch();
  const [title, setTitle] = useState('');
  const [amountText, setAmountText] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('food');
  const [dayIndex, setDayIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!open) return;
    const phase = tripPhase(trip);
    setTitle(expense?.title ?? '');
    setAmountText(expense ? String(expense.amount) : '');
    setCategory(expense?.category ?? 'food');
    // 여행 중이면 오늘 일자를 기본값으로 — 현장 기록 마찰 최소화
    setDayIndex(expense ? expense.dayIndex : phase.kind === 'ongoing' ? phase.todayDayIndex : null);
  }, [open, expense, trip]);

  const amount = parseAmount(amountText);
  const canSave = amount !== null && amount > 0;

  const save = () => {
    if (!canSave) return;
    const t = title.trim() || EXPENSE_CATEGORY_META[category].label;
    if (expense) {
      dispatch({
        type: 'EXPENSE_UPDATE',
        id: expense.id,
        patch: { title: t, amount: amount!, category, dayIndex },
      });
    } else {
      dispatch({
        type: 'EXPENSE_ADD',
        expense: {
          id: newId(),
          tripId: trip.id,
          title: t,
          amount: amount!,
          category,
          dayIndex,
          createdAt: nowIso(),
          updatedAt: nowIso(),
        },
      });
    }
    onClose();
  };

  return (
    <BottomSheet open={open} title={expense ? '지출 편집' : '지출 기록'} onClose={onClose}>
      <div className="field">
        <label>금액</label>
        <input
          inputMode="numeric"
          value={amountText}
          onChange={(e) => setAmountText(e.target.value)}
          placeholder="예: 15,000"
        />
      </div>
      <div className="field">
        <label>카테고리</label>
        <div className="chips-row">
          {EXPENSE_CATEGORIES.map((c) => (
            <Chip key={c} on={category === c} onClick={() => setCategory(c)}>
              {EXPENSE_CATEGORY_META[c].emoji} {EXPENSE_CATEGORY_META[c].label}
            </Chip>
          ))}
        </div>
      </div>
      <div className="field">
        <label>내용 (선택 — 비우면 카테고리명으로)</label>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="예: 이치란 라멘"
        />
      </div>
      <div className="field">
        <label>일자</label>
        <select
          value={dayIndex === null ? 'all' : String(dayIndex)}
          onChange={(e) => setDayIndex(e.target.value === 'all' ? null : Number(e.target.value))}
        >
          <option value="all">여행 전체 (사전 결제 등)</option>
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
      <button type="button" className="btn primary btn-block" disabled={!canSave} onClick={save}>
        {expense ? '저장' : '기록'}
      </button>
      {expense && (
        <button
          type="button"
          className="btn soft-danger btn-block"
          style={{ marginTop: 8 }}
          onClick={() => {
            dispatch({ type: 'EXPENSE_DELETE', id: expense.id });
            onClose();
          }}
        >
          삭제
        </button>
      )}
    </BottomSheet>
  );
}
