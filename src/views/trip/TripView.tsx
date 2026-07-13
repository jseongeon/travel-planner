import { useEffect, useState } from 'react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { TabBar } from '../../components/TabBar';
import { formatTripPeriod, tripPhase } from '../../lib/date';
import { navigate, redirect } from '../../lib/router';
import type { TripTab } from '../../lib/router';
import { useAppDispatch, useTripMeta, useTripSync } from '../../state/AppStateContext';
import { useInboxCount, useTrip } from '../../state/selectors';
import { TripFormSheet } from '../home/TripFormSheet';
import { BudgetTab } from './budget/BudgetTab';
import { ChecklistTab } from './checklist/ChecklistTab';
import { InboxTab } from './inbox/InboxTab';
import { InviteSheet } from './InviteSheet';
import { ScheduleTab } from './schedule/ScheduleTab';

export function TripView({ tripId, tab }: { tripId: string; tab: TripTab }) {
  const trip = useTrip(tripId);
  const inboxCount = useInboxCount(tripId);
  const dispatch = useAppDispatch();
  const { uid } = useTripSync();
  const meta = useTripMeta(tripId);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);

  // 삭제되었거나 없는 여행이면 홈으로 (내가 나가거나, 소유자가 삭제한 경우 포함)
  useEffect(() => {
    if (!trip) redirect('/');
  }, [trip]);
  if (!trip) return null;

  const phase = tripPhase(trip);
  const isOwner = !meta || meta.ownerUid === uid;
  const memberCount = meta?.memberUids.length ?? 1;
  const shared = memberCount > 1;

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
            {shared && ` · 👥 ${memberCount}`}
          </div>
        </div>
        <button
          type="button"
          className="icon-btn"
          onClick={() => setInviteOpen(true)}
          aria-label="함께 여행 초대"
        >
          👥
        </button>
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
          aria-label={isOwner ? '여행 삭제' : '여행 나가기'}
        >
          {isOwner ? '🗑️' : '🚪'}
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
      <InviteSheet
        tripId={trip.id}
        tripTitle={trip.title}
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
      />
      <ConfirmDialog
        open={deleteOpen}
        title={isOwner ? '여행을 삭제할까요?' : '여행에서 나갈까요?'}
        message={
          isOwner
            ? shared
              ? `"${trip.title}"이(가) 함께하는 모든 사람에게서 삭제됩니다.\n되돌릴 수 없어요.`
              : `"${trip.title}"의 일정·지출·준비물이 모두 삭제됩니다.\n되돌릴 수 없어요.`
            : `"${trip.title}"이(가) 내 목록에서만 사라져요. 다른 사람에게는 그대로 남아요.`
        }
        confirmLabel={isOwner ? '삭제' : '나가기'}
        danger
        onConfirm={() => dispatch({ type: 'TRIP_DELETE', id: trip.id })}
        onClose={() => setDeleteOpen(false)}
      />
    </div>
  );
}
