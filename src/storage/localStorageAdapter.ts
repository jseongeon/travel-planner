import type { AppData } from '../types/models';
import type { StorageAdapter } from './StorageAdapter';
import { migrate } from './migrations';

const KEY = 'travel-planner:data:v1';
const CORRUPT_KEY = 'travel-planner:data:corrupt';

export const localStorageAdapter: StorageAdapter = {
  async load(): Promise<AppData | null> {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    try {
      return migrate(JSON.parse(raw));
    } catch (err) {
      // 데이터를 조용히 날리지 않기: 원본을 백업 키로 보존하고 빈 상태로 시작
      console.error('저장 데이터 로드 실패 — 원본을 백업 키로 보존합니다.', err);
      localStorage.setItem(CORRUPT_KEY, raw);
      localStorage.removeItem(KEY);
      return null;
    }
  },

  async save(data: AppData): Promise<void> {
    localStorage.setItem(KEY, JSON.stringify(data));
  },

  async clear(): Promise<void> {
    localStorage.removeItem(KEY);
  },
};

export const STORAGE_KEY = KEY;
