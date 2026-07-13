import { useEffect, useRef, useState } from 'react';

export const TRIP_TABS = ['schedule', 'inbox', 'budget', 'checklist'] as const;
export type TripTab = (typeof TRIP_TABS)[number];

export type Route =
  | { name: 'home' }
  | { name: 'trip'; tripId: string; tab: TripTab }
  | { name: 'join'; tripId: string }
  | { name: 'settings' };

export function parseHash(hash: string): Route {
  const parts = hash
    .replace(/^#/, '')
    .split('/')
    .filter(Boolean);
  if (parts[0] === 'trip' && parts[1]) {
    const tab = TRIP_TABS.includes(parts[2] as TripTab) ? (parts[2] as TripTab) : 'schedule';
    return { name: 'trip', tripId: parts[1], tab };
  }
  if (parts[0] === 'join' && parts[1]) return { name: 'join', tripId: parts[1] };
  if (parts[0] === 'settings') return { name: 'settings' };
  return { name: 'home' };
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseHash(location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

/** 히스토리에 쌓는 이동 (뒤로가기로 복귀 가능) */
export function navigate(to: string): void {
  location.hash = to;
}

/** 히스토리를 대체하는 이동 — 탭 전환용 (뒤로가기가 탭을 되감지 않음) */
export function redirect(to: string): void {
  const url = `${location.pathname}${location.search}#${to}`;
  history.replaceState(null, '', url);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

/**
 * 시트/다이얼로그가 열릴 때 히스토리를 1칸 쌓아,
 * 모바일 뒤로가기가 앱 이탈 대신 시트를 닫게 한다.
 */
export function useBackToClose(open: boolean, onClose: () => void): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    let popped = false;
    history.pushState({ sheet: true }, '');
    const onPop = () => {
      popped = true;
      onCloseRef.current();
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      // 버튼 등으로 닫힌 경우: 쌓아둔 히스토리 한 칸을 되돌린다
      if (!popped) history.back();
    };
  }, [open]);
}
