import { useEffect, useState } from 'react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { TabBar } from '../../components/TabBar';
import { formatTripPeriod, tripPhase } from '../../lib/date';
import { navigate, redirect } from '../../lib/router';
import type { TripTab } from '../../lib/router';
import { useAppDispatch } from '../../state/AppStateContext';
import { useInboxCount, useTrip } from '../../state/selectors';
import { TripFormSheet } from '../home/TripFormSheet';
import { BudgetTab } from './budget/BudgetTab';
import { ChecklistTab } from './checklist/ChecklistTab';
import { InboxTab } from './inbox/InboxTab';
import { ScheduleTab } from './schedule/ScheduleTab';

export function TripView({ tripId, tab }: { tripId: string; tab: TripTab }) {
  const trip = useTrip(tripId);
  const inboxCount = useInboxCount(tripId);
  const dispatch = useAppDispatch();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  // 삭제되었거나 없는 여행이면 홈으로
  useEffect(() => {
    if (!trip) redirect('/');
  }, [trip]);
  if (!trip) return null;

  const phase = tripPhase(trip);

  return (
    <div className="app">
      <header className="top-header">
        <button type="button" className="icon-btn" onClick={() => navigate('/')} aria-label="홈으로">
          ←
        </button>
        <div className="header-col">
          <h1>{trip.title}</h1>
          <div className="header-sub">
            {formatTripPeriod(trip)}
            {phase.kind === 'ongoing' && ` · ${phase.todayDayIndex + 1}일차 여행 중 🧳`}
            {phase.kind === 'upcoming' && ` · D-${phase.dDay}`}
          </div>
        </div>
        <button
          type="button"
          className="icon-btn"
          onClick={() => setEditOpen(true)}
          aria-label="여행 편집"
        >
          ✏️
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={() => setDeleteOpen(true)}
          aria-label="여행 삭제"
        >
          🗑️
        </button>
      </header>
      <div className="view-body with-tabbar">
        {tab === 'schedule' && <ScheduleTab trip={trip} />}
        {tab === 'inbox' && <InboxTab trip={trip} />}
        {tab === 'budget' && <BudgetTab trip={trip} />}
        {tab === 'checklist' && <ChecklistTab trip={trip} />}
      </div>
      <TabBar tripId={tripId} active={tab} inboxCount={inboxCount} />
      <TripFormSheet open={editOpen} onClose={() => setEditOpen(false)} trip={trip} />
      <ConfirmDialog
        open={deleteOpen}
        title="여행을 삭제할까요?"
        message={`"${trip.title}"의 일정·지출·준비물이 모두 삭제됩니다.\n되돌릴 수 없어요.`}
        confirmLabel="삭제"
        danger
        onConfirm={() => dispatch({ type: 'TRIP_DELETE', id: trip.id })}
        onClose={() => setDeleteOpen(false)}
      />
    </div>
  );
}
