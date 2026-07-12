import { TRIP_TABS, redirect } from '../lib/router';
import type { TripTab } from '../lib/router';

const TAB_META: Record<TripTab, { label: string; emoji: string }> = {
  schedule: { label: '일정', emoji: '🗓️' },
  inbox: { label: '후보', emoji: '💡' },
  budget: { label: '예산', emoji: '💰' },
  checklist: { label: '준비물', emoji: '🎒' },
};

interface Props {
  tripId: string;
  active: TripTab;
  inboxCount: number;
}

export function TabBar({ tripId, active, inboxCount }: Props) {
  return (
    <nav className="tabbar">
      {TRIP_TABS.map((tab) => (
        <button
          key={tab}
          type="button"
          className={`tab ${active === tab ? 'on' : ''}`}
          onClick={() => redirect(`/trip/${tripId}/${tab}`)}
        >
          <span className="tab-emoji">
            {TAB_META[tab].emoji}
            {tab === 'inbox' && inboxCount > 0 && <span className="tab-badge">{inboxCount}</span>}
          </span>
          <span className="tab-label">{TAB_META[tab].label}</span>
        </button>
      ))}
    </nav>
  );
}
