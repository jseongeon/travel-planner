import { formatTripPeriod, tripPhase } from '../../lib/date';
import { navigate } from '../../lib/router';
import { useTripMeta } from '../../state/AppStateContext';
import type { Trip } from '../../types/models';

export function TripCard({ trip }: { trip: Trip }) {
  const phase = tripPhase(trip);
  const meta = useTripMeta(trip.id);
  const shared = (meta?.memberUids.length ?? 1) > 1;
  const badge =
    phase.kind === 'ongoing' ? (
      <span className="badge ongoing">여행 중 · {phase.todayDayIndex + 1}일차</span>
    ) : phase.kind === 'upcoming' ? (
      <span className="badge dday">D-{phase.dDay}</span>
    ) : phase.kind === 'undated' ? (
      <span className="badge undated">날짜 미정</span>
    ) : (
      <span className="badge">다녀온 여행</span>
    );

  return (
    <button
      type="button"
      className="trip-card"
      onClick={() => navigate(`/trip/${trip.id}/schedule`)}
    >
      <div className="trip-card-top">
        <span className="trip-card-title">{trip.title}</span>
        {shared && (
          <span className="badge" title="함께하는 여행">
            👥 {meta?.memberUids.length}
          </span>
        )}
        {badge}
      </div>
      <div className="trip-card-sub">
        {trip.destination ? `${trip.destination} · ` : ''}
        {formatTripPeriod(trip)}
      </div>
    </button>
  );
}
