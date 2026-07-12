import { useState } from 'react';
import { EmptyState } from '../../../components/EmptyState';
import { newId } from '../../../lib/id';
import { useAppDispatch } from '../../../state/AppStateContext';
import { useExpenseSumByItem, useInboxItems } from '../../../state/selectors';
import { nowIso } from '../../../types/models';
import type { ScheduleItem, Trip } from '../../../types/models';
import { ItemFormSheet } from '../schedule/ItemFormSheet';
import { MoveItemSheet } from '../schedule/MoveItemSheet';
import { ScheduleCard } from '../schedule/ScheduleCard';

export function InboxTab({ trip }: { trip: Trip }) {
  const dispatch = useAppDispatch();
  const items = useInboxItems(trip.id);
  const costByItem = useExpenseSumByItem(trip.id);
  const [text, setText] = useState('');
  const [formItem, setFormItem] = useState<ScheduleItem | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [moveItem, setMoveItem] = useState<ScheduleItem | null>(null);

  const quickAdd = () => {
    const t = text.trim();
    if (!t) return;
    dispatch({
      type: 'ITEM_ADD',
      item: {
        id: newId(),
        tripId: trip.id,
        title: t,
        dayIndex: null,
        sortOrder: 0,
        category: 'etc',
        createdAt: nowIso(),
        updatedAt: nowIso(),
      },
    });
    setText('');
  };

  return (
    <>
      <form
        className="quick-add"
        onSubmit={(e) => {
          e.preventDefault();
          quickAdd();
        }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="가고 싶은 곳·하고 싶은 것 입력"
          enterKeyHint="done"
        />
        <button type="submit" className="btn primary">
          추가
        </button>
      </form>
      {items.length === 0 ? (
        <EmptyState
          emoji="💡"
          title="후보 보관함이 비어 있어요"
          hint="계획 단계에서는 먼저 여기에 아이디어를 모으세요. 카드의 ⋯ 메뉴로 언제든 날짜에 배정할 수 있어요."
        />
      ) : (
        <div className="tl-list">
          {items.map((it, idx) => (
            <ScheduleCard
              key={it.id}
              item={it}
              index={idx}
              count={items.length}
              cost={costByItem.get(it.id)}
              onEdit={() => {
                setFormItem(it);
                setFormOpen(true);
              }}
              onMove={() => setMoveItem(it)}
            />
          ))}
        </div>
      )}
      <ItemFormSheet
        open={formOpen}
        onClose={() => setFormOpen(false)}
        trip={trip}
        item={formItem ?? undefined}
        defaultDayIndex={null}
      />
      <MoveItemSheet trip={trip} item={moveItem} onClose={() => setMoveItem(null)} />
    </>
  );
}
