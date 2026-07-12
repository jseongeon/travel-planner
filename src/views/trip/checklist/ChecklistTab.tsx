import { useState } from 'react';
import { Chip } from '../../../components/Chip';
import { EmptyState } from '../../../components/EmptyState';
import { ProgressBar } from '../../../components/ProgressBar';
import { newId } from '../../../lib/id';
import { useAppDispatch } from '../../../state/AppStateContext';
import { DEFAULT_CHECK_GROUP, useChecklist } from '../../../state/selectors';
import { nowIso } from '../../../types/models';
import type { Trip } from '../../../types/models';

const GROUP_PRESETS = [DEFAULT_CHECK_GROUP, '필수', '의류', '전자기기', '세면·화장품', '기타'];

export function ChecklistTab({ trip }: { trip: Trip }) {
  const dispatch = useAppDispatch();
  const { groups, done, total } = useChecklist(trip.id);
  const [text, setText] = useState('');
  const [group, setGroup] = useState(GROUP_PRESETS[0]);

  const add = () => {
    const t = text.trim();
    if (!t) return;
    dispatch({
      type: 'CHECK_ADD',
      item: {
        id: newId(),
        tripId: trip.id,
        text: t,
        checked: false,
        group: group === DEFAULT_CHECK_GROUP ? undefined : group,
        sortOrder: 0,
        createdAt: nowIso(),
        updatedAt: nowIso(),
      },
    });
    setText('');
  };

  return (
    <>
      {total > 0 && (
        <div className="check-progress-row">
          <ProgressBar ratio={total ? done / total : 0} />
          <span className="check-count">
            {done}/{total}
          </span>
        </div>
      )}
      <div className="chips-row">
        {GROUP_PRESETS.map((g) => (
          <Chip key={g} on={group === g} onClick={() => setGroup(g)}>
            {g}
          </Chip>
        ))}
      </div>
      <form
        className="quick-add"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={`'${group}'에 추가할 준비물`}
          enterKeyHint="done"
        />
        <button type="submit" className="btn primary">
          추가
        </button>
      </form>
      {total === 0 ? (
        <EmptyState
          emoji="🎒"
          title="준비물을 추가해 보세요"
          hint="여권, 충전기, 상비약… 출발 전 체크리스트를 만들어요."
        />
      ) : (
        groups.map(({ name, items }) => {
          const sorted = [...items].sort(
            (a, b) => Number(a.checked) - Number(b.checked) || a.sortOrder - b.sortOrder,
          );
          const groupDone = items.filter((i) => i.checked).length;
          return (
            <div key={name}>
              <div className="section-title">
                {name} · {groupDone}/{items.length}
              </div>
              {sorted.map((c) => (
                <div key={c.id} className="check-row">
                  <button
                    type="button"
                    className="check-main"
                    onClick={() => dispatch({ type: 'CHECK_TOGGLE', id: c.id })}
                  >
                    <span className={`check-box ${c.checked ? 'on' : ''}`}>
                      {c.checked ? '✓' : ''}
                    </span>
                    <span className={`check-text ${c.checked ? 'done' : ''}`}>{c.text}</span>
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label="삭제"
                    onClick={() => dispatch({ type: 'CHECK_DELETE', id: c.id })}
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          );
        })
      )}
    </>
  );
}
