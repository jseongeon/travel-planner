import type { AppData } from '../types/models';

/**
 * 저장 계층 추상화. MVP는 localStorage 구현을 쓰고,
 * 이후 Supabase 등 원격 동기화 어댑터로 교체할 수 있다.
 */
export interface StorageAdapter {
  /** 저장된 데이터가 없으면 null (첫 실행) */
  load(): Promise<AppData | null>;
  save(data: AppData): Promise<void>;
  /**
   * (선택) 저장된 데이터를 비운다. 첫 로그인 시 로컬 데이터를 계정으로 이전한 뒤,
   * 같은 브라우저에서 다른 계정에 데이터가 새어 들어가지 않도록 원본을 정리하는 용도.
   */
  clear?(): Promise<void>;
}
