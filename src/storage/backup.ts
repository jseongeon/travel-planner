import type { AppData } from '../types/models';
import { todayStr } from '../lib/date';
import { migrate } from './migrations';

export function exportBackup(data: AppData): void {
  const payload = { app: 'travel-planner', exportedAt: new Date().toISOString(), data };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `travel-planner-backup-${todayStr()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/** 백업 파일(래핑 포맷) 또는 AppData 원본 JSON 모두 허용 */
export async function parseBackupFile(file: File): Promise<AppData> {
  const json = JSON.parse(await file.text()) as unknown;
  const raw =
    json && typeof json === 'object' && !Array.isArray(json) && 'data' in (json as object)
      ? (json as { data: unknown }).data
      : json;
  return migrate(raw);
}
