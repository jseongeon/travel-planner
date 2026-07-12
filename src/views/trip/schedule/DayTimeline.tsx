import { useEffect, useState } from 'react';
import { nowTimeStr } from '../../../lib/date';
import type { ID, ScheduleItem } from '../../../types/models';
import { ScheduleCard } from './ScheduleCard';

interface Props {
  items: ScheduleItem[];
  costByItem: Map<ID, number>;
  /** 이 날이 실제 '오늘'일 때만 지금/다음 하이라이트 */
  highlightNow: boolean;
  onEdit: (item: ScheduleItem) => void;
  onMove: (item: ScheduleItem) => void;
}

/** 현재 시각 기준 진행 중/다음 일정 (시간이 입력된 항목만 대상) */
function computeHighlights(items: ScheduleItem[], now: string): { nowId?: ID; nextId?: ID } {
  const timed = items
    .filter((i) => i.startTime)
    .sort((a, b) => (a.startTime! < b.startTime! ? -1 : 1));
  const started = timed.filter((i) => i.startTime! <= now);
  const last = started[started.length - 1];
  const nowId = last && (!last.endTime || last.endTime >= now) ? last.id : undefined;
  const nextId = timed.find((i) => i.startTime! > now)?.id;
  return { nowId, nextId: nextId === nowId ? undefined : nextId };
}

export function DayTimeline({ items, costByItem, highlightNow, onEdit, onMove }: Props) {
  const [now, setNow] = useState(nowTimeStr);
  useEffect(() => {
    if (!highlightNow) return;
    setNow(nowTimeStr());
    const t = setInterval(() => setNow(nowTimeStr()), 30_000);
    return () => clearInterval(t);
  }, [highlightNow]);

  const { nowId, nextId } = highlightNow ? computeHighlights(items, now) : ({} as { nowId?: ID; nextId?: ID });

  return (
    <div className="tl-list">
      {items.map((it, idx) => (
        <ScheduleCard
          key={it.id}
          item={it}
          index={idx}
          count={items.length}
          cost={costByItem.get(it.id)}
          highlight={it.id === nowId ? 'now' : it.id === nextId ? 'next' : undefined}
          onEdit={() => onEdit(it)}
          onMove={() => onMove(it)}
        />
      ))}
    </div>
  );
}
