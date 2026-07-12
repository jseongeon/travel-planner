import { createContext, useContext, useEffect, useReducer, useState } from 'react';
import type { Dispatch, ReactNode } from 'react';
import { emptyAppData } from '../types/models';
import type { AppData } from '../types/models';
import { localStorageAdapter } from '../storage/localStorageAdapter';
import { reducer } from './reducer';
import type { Action } from './reducer';

const AppDataContext = createContext<AppData | null>(null);
const AppDispatchContext = createContext<Dispatch<Action> | null>(null);

const SAVE_DEBOUNCE_MS = 300;

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, emptyAppData);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // 브라우저의 저장소 자동 정리(eviction) 방지 요청
    navigator.storage?.persist?.().catch(() => {});
    localStorageAdapter
      .load()
      .then((data) => {
        if (!cancelled && data) dispatch({ type: 'HYDRATE', data });
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => {
      localStorageAdapter.save(state).catch((err) => console.error('저장 실패', err));
    }, SAVE_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [state, ready]);

  if (!ready) return null;

  return (
    <AppDataContext.Provider value={state}>
      <AppDispatchContext.Provider value={dispatch}>{children}</AppDispatchContext.Provider>
    </AppDataContext.Provider>
  );
}

export function useAppData(): AppData {
  const v = useContext(AppDataContext);
  if (!v) throw new Error('useAppData는 AppStateProvider 안에서만 사용할 수 있습니다.');
  return v;
}

export function useAppDispatch(): Dispatch<Action> {
  const v = useContext(AppDispatchContext);
  if (!v) throw new Error('useAppDispatch는 AppStateProvider 안에서만 사용할 수 있습니다.');
  return v;
}
