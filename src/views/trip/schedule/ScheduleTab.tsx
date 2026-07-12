import { useState } from 'react';
import { Chip } from '../../../components/Chip';
import { ConfirmDialog } from '../../../components/ConfirmDialog';
import { EmptyState } from '../../../components/EmptyState';
import { dayLabel, tripPhase } from '../../../lib/date';
import { redirect } from '../../../lib/router';
import { useAppDispatch } from '../../../state/AppStateContext';
import { useDayItems, useExpenseSumByItem, useInboxCount } from '../../../state/selectors';
import type { ScheduleItem, Trip } from '../../../types/models';
import { DayTimeline } from './DayTimeline';
import { ItemFormSheet } from './ItemFormSheet';
import { MoveItemSheet } from './MoveItemSheet';

export function ScheduleTab({ trip }: { trip: Trip }) {
  const dispatch = useAppDispatch();
  const phase = tripPhase(trip);
  // 여행 중이면 오늘 일자를 자동 선택
  const [selectedDay, setSelectedDay] = useState(() =>
    phase.kind === 'ongoing' ? Math.min(phase.todayDayIndex, trip.dayCount - 1) : 0,
  );
  const day = Math.min(selectedDay, trip.dayCount - 1);
  const items = useDayItems(trip.id, day);
  const inboxCount = useInboxCount(trip.id);
  const costByItem = useExpenseSumByItem(trip.id);
  const [formItem, setFormItem] = useState<ScheduleItem | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [moveItem, setMoveItem] = useState<ScheduleItem | null>(null);
  const [confirmRemoveDay, setConfirmRemoveDay] = useState(false);

  const isToday = phase.kind === 'ongoing' && phase.todayDayIndex === day;
  const label = dayLabel(trip, day);

  return (
    <>
      {inboxCount > 0 && (
        <button
          type="button"
          className="banner"
          onClick={() => redirect(`/trip/${trip.id}/inbox`)}
        >
          💡 배정을 기다리는 후보가 {inboxCount}개 있어요 <span className="arrow">›</span>
        </button>
      )}
      <div className="chips-row">
        {Array.from({ length: trip.dayCount }, (_, i) => {
          const l = dayLabel(trip, i);
          return (
            <Chip key={i} on={i === day} onClick={() => setSelectedDay(i)}>
              {l.main}
              {l.sub && <span className="chip-sub">{l.sub}</span>}
            </Chip>
          );
        })}
        <Chip onClick={() => dispatch({ type: 'DAY_ADD', tripId: trip.id })}>＋ 일자</Chip>
      </div>
      <div className="day-head">
        <span className="day-head-title">
          {label.main} 일정 {isToday && <span className="now-pill">오늘</span>}
        </span>
        {items.length >= 2 && (
          <button
            type="button"
            className="text-btn"
            onClick={() => dispatch({ type: 'ITEM_SORT_BY_TIME', tripId: trip.id, dayIndex: day })}
          >
            시간순 정렬
          </button>
        )}
        {trip.dayCount > 1 && (
          <button
            type="button"
            className="icon-btn"
            aria-label="이 일자 삭제"
            onClick={() => setConfirmRemoveDay(true)}
          >
            🗑️
          </button>
        )}
      </div>
      {items.length === 0 ? (
        <EmptyState
          emoji="🗓️"
          title="아직 일정이 없어요"
          hint={
            inboxCount > 0
              ? '후보 탭의 아이템을 이 날짜로 보내거나, 아래에서 바로 추가하세요.'
              : '아래 버튼으로 이 날의 일정을 추가해 보세요.'
          }
        />
      ) : (
        <DayTimeline
          items={items}
          costByItem={costByItem}
          highlightNow={isToday}
          onEdit={(it) => {
            setFormItem(it);
            setFormOpen(true);
          }}
          onMove={(it) => setMoveItem(it)}
        />
      )}
      <div style={{ marginTop: 14 }}>
        <button
          type="button"
          className="btn ghost btn-block"
          onClick={() => {
            setFormItem(null);
            setFormOpen(true);
          }}
        >
          ＋ 일정 추가
        </button>
      </div>
      <ItemFormSheet
        open={formOpen}
        onClose={() => setFormOpen(false)}
        trip={trip}
        item={formItem ?? undefined}
        defaultDayIndex={day}
      />
      <MoveItemSheet trip={trip} item={moveItem} onClose={() => setMoveItem(null)} />
      <ConfirmDialog
        open={confirmRemoveDay}
        title={`${label.main}를 삭제할까요?`}
        message="이 날의 일정은 삭제되지 않고 후보 보관함으로 이동하며, 뒤 일자들이 하루씩 앞당겨져요."
        confirmLabel="일자 삭제"
        danger
        onConfirm={() => {
          dispatch({ type: 'DAY_REMOVE', tripId: trip.id, dayIndex: day });
          setSelectedDay((d) => Math.max(0, Math.min(d, trip.dayCount - 2)));
        }}
        onClose={() => setConfirmRemoveDay(false)}
      />
    </>
  );
}
