import { useState } from 'react';
import { EmptyState } from '../../components/EmptyState';
import { FAB } from '../../components/FAB';
import { navigate } from '../../lib/router';
import { useTrips } from '../../state/selectors';
import { TripCard } from './TripCard';
import { TripFormSheet } from './TripFormSheet';

export function HomeView() {
  const trips = useTrips();
  const [formOpen, setFormOpen] = useState(false);

  return (
    <div className="app">
      <header className="top-header">
        <h1>✈️ 여행 플래너</h1>
        <button
          type="button"
          className="icon-btn"
          onClick={() => navigate('/settings')}
          aria-label="설정"
        >
          ⚙️
        </button>
      </header>
      <div className="view-body">
        {trips.length === 0 ? (
          <EmptyState
            emoji="🧳"
            title="아직 여행이 없어요"
            hint="새 여행을 만들고 가고 싶은 곳부터 모아보세요. 날짜는 나중에 정해도 됩니다."
            action={
              <button type="button" className="btn primary" onClick={() => setFormOpen(true)}>
                ＋ 새 여행 만들기
              </button>
            }
          />
        ) : (
          <div className="home-list">
            {trips.map((t) => (
              <TripCard key={t.id} trip={t} />
            ))}
          </div>
        )}
      </div>
      {trips.length > 0 && <FAB label="＋ 새 여행" onClick={() => setFormOpen(true)} />}
      <TripFormSheet open={formOpen} onClose={() => setFormOpen(false)} />
    </div>
  );
}
