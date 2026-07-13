import { useRoute } from './lib/router';
import { HomeView } from './views/home/HomeView';
import { JoinView } from './views/join/JoinView';
import { SettingsView } from './views/settings/SettingsView';
import { TripView } from './views/trip/TripView';

export default function App() {
  const route = useRoute();
  if (route.name === 'trip') {
    return <TripView key={route.tripId} tripId={route.tripId} tab={route.tab} />;
  }
  if (route.name === 'join') return <JoinView key={route.tripId} tripId={route.tripId} />;
  if (route.name === 'settings') return <SettingsView />;
  return <HomeView />;
}
