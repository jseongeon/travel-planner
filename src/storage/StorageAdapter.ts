import type { AppData } from '../types/models';

/**
 * 저장 계층 추상화. MVP는 localStorage 구현을 쓰고,
 * 이후 Supabase 등 원격 동기화 어댑터로 교체할 수 있다.
 */
export interface StorageAdapter {
  /** 저장된 데이터가 없으면 null (첫 실행) */
  load(): Promise<AppData | null>;
  save(data: AppData): Promise<void>;
}
