import { useEffect, useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { addDays, dayDiff } from '../../lib/date';
import { parseAmount } from '../../lib/format';
import { newId } from '../../lib/id';
import { useAppDispatch } from '../../state/AppStateContext';
import { nowIso } from '../../types/models';
import type { Trip } from '../../types/models';

interface Props {
  open: boolean;
  onClose: () => void;
  /** 있으면 편집 모드 */
  trip?: Trip;
}

export function TripFormSheet({ open, onClose, trip }: Props) {
  const dispatch = useAppDispatch();
  const [title, setTitle] = useState('');
  const [destination, setDestination] = useState('');
  const [dated, setDated] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [dayCount, setDayCount] = useState(3);
  const [budget, setBudget] = useState('');

  useEffect(() => {
    if (!open) return;
    setTitle(trip?.title ?? '');
    setDestination(trip?.destination ?? '');
    setDated(!!trip?.startDate);
    setStartDate(trip?.startDate ?? '');
    setEndDate(trip?.startDate ? addDays(trip.startDate, trip.dayCount - 1) : '');
    setDayCount(trip?.dayCount ?? 3);
    setBudget(trip?.totalBudget != null ? String(trip.totalBudget) : '');
  }, [open, trip]);

  const computedDayCount =
    dated && startDate && endDate && endDate >= startDate ? dayDiff(startDate, endDate) + 1 : null;
  const canSave = title.trim() !== '' && (!dated || computedDayCount !== null);

  const save = () => {
    if (!canSave) return;
    const common = {
      title: title.trim(),
      destination: destination.trim() || undefined,
      startDate: dated ? startDate : undefined,
      dayCount: dated ? computedDayCount! : dayCount,
      totalBudget: parseAmount(budget) ?? undefined,
    };
    if (trip) {
      dispatch({ type: 'TRIP_UPDATE', id: trip.id, patch: common });
    } else {
      dispatch({
        type: 'TRIP_ADD',
        trip: { id: newId(), ...common, currency: 'KRW', createdAt: nowIso(), updatedAt: nowIso() },
      });
    }
    onClose();
  };

  return (
    <BottomSheet open={open} title={trip ? '여행 편집' : '새 여행'} onClose={onClose}>
      <div className="field">
        <label>여행 이름</label>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="예: 오사카 3박 4일"
        />
      </div>
      <div className="field">
        <label>목적지 (선택)</label>
        <input
          value={destination}
          onChange={(e) => setDestination(e.target.value)}
          placeholder="예: 오사카, 교토"
        />
      </div>
      <div className="field">
        <label>날짜</label>
        <div className="seg">
          <button type="button" className={dated ? '' : 'on'} onClick={() => setDated(false)}>
            아직 미정
          </button>
          <button type="button" className={dated ? 'on' : ''} onClick={() => setDated(true)}>
            날짜 정하기
          </button>
        </div>
      </div>
      {dated ? (
        <>
          <div className="field-row">
            <div className="field">
              <label>시작일</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  if (!endDate || endDate < e.target.value) setEndDate(e.target.value);
                }}
              />
            </div>
            <div className="field">
              <label>종료일</label>
              <input
                type="date"
                value={endDate}
                min={startDate || undefined}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>
          {computedDayCount !== null && (
            <p className="muted">
              {computedDayCount === 1
                ? '당일치기'
                : `${computedDayCount - 1}박 ${computedDayCount}일`}{' '}
              일정이에요.
            </p>
          )}
        </>
      ) : (
        <div className="field">
          <label>여행 일수 (나중에 날짜를 정해도 일정은 유지돼요)</label>
          <div className="stepper">
            <button type="button" onClick={() => setDayCount((c) => Math.max(1, c - 1))}>
              −
            </button>
            <span className="stepper-value">{dayCount}일</span>
            <button type="button" onClick={() => setDayCount((c) => c + 1)}>
              ＋
            </button>
          </div>
        </div>
      )}
      <div className="field">
        <label>총예산 (선택)</label>
        <input
          inputMode="numeric"
          value={budget}
          onChange={(e) => setBudget(e.target.value)}
          placeholder="예: 1,000,000"
        />
      </div>
      <button type="button" className="btn primary btn-block" disabled={!canSave} onClick={save}>
        {trip ? '저장' : '여행 만들기'}
      </button>
    </BottomSheet>
  );
}
