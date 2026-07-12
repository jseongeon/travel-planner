import { useState } from 'react';
import { EmptyState } from '../../../components/EmptyState';
import { ProgressBar } from '../../../components/ProgressBar';
import { dayLabel } from '../../../lib/date';
import { formatMoney } from '../../../lib/format';
import { useBudgetSummary } from '../../../state/selectors';
import { EXPENSE_CATEGORY_META } from '../../../types/models';
import type { Expense, Trip } from '../../../types/models';
import { ExpenseFormSheet } from './ExpenseFormSheet';

export function BudgetTab({ trip }: { trip: Trip }) {
  const summary = useBudgetSummary(trip.id);
  const [addOpen, setAddOpen] = useState(false);
  const [editExpense, setEditExpense] = useState<Expense | null>(null);
  const over = trip.totalBudget != null && summary.totalSpent > trip.totalBudget;
  const maxCat = summary.byCategory[0]?.amount ?? 0;

  return (
    <>
      <div className="summary-card">
        <div className="summary-num-row">
          <span className="summary-spent">{formatMoney(summary.totalSpent)}</span>
          {trip.totalBudget != null && (
            <span className="summary-budget">/ {formatMoney(trip.totalBudget)}</span>
          )}
        </div>
        {trip.totalBudget != null ? (
          <>
            <ProgressBar
              ratio={trip.totalBudget === 0 ? 1 : summary.totalSpent / trip.totalBudget}
              over={over}
            />
            <div className={`summary-remain ${over ? 'over' : ''}`}>
              {over
                ? `예산 ${formatMoney(summary.totalSpent - trip.totalBudget!)} 초과`
                : `남은 예산 ${formatMoney(trip.totalBudget! - summary.totalSpent)}`}
            </div>
          </>
        ) : (
          <div className="muted">헤더의 ✏️에서 총예산을 설정하면 남은 예산을 보여드려요.</div>
        )}
      </div>

      {summary.byCategory.length > 0 && (
        <>
          <div className="section-title">카테고리별</div>
          <div className="summary-card">
            {summary.byCategory.map(({ category, amount }) => (
              <div key={category} className="bar-row">
                <span className="bar-label">
                  {EXPENSE_CATEGORY_META[category].emoji} {EXPENSE_CATEGORY_META[category].label}
                </span>
                <span className="bar-track">
                  <span
                    className="bar-fill"
                    style={{ width: `${maxCat ? (amount / maxCat) * 100 : 0}%`, display: 'block' }}
                  />
                </span>
                <span className="bar-amount">{formatMoney(amount)}</span>
              </div>
            ))}
          </div>
        </>
      )}

      {summary.byDay.length === 0 ? (
        <EmptyState
          emoji="💰"
          title="아직 기록한 지출이 없어요"
          hint="항공권·숙소 같은 사전 결제부터 여행 중 지출까지, 기록하면 자동으로 집계돼요."
        />
      ) : (
        summary.byDay.map((g) => (
          <div key={g.dayIndex ?? 'all'}>
            <div className="section-title">
              {g.dayIndex === null
                ? '여행 전체'
                : `${dayLabel(trip, g.dayIndex).main}${
                    dayLabel(trip, g.dayIndex).sub ? ` · ${dayLabel(trip, g.dayIndex).sub}` : ''
                  }`}
              {' — '}
              {formatMoney(g.subtotal)}
            </div>
            {g.expenses.map((e) => (
              <button
                key={e.id}
                type="button"
                className="exp-row"
                onClick={() => setEditExpense(e)}
              >
                <span className="exp-emoji">{EXPENSE_CATEGORY_META[e.category].emoji}</span>
                <span className="exp-main">
                  <span className="exp-title">{e.title}</span>
                  {e.scheduleItemId && <span className="exp-sub">🔗 일정에 연결됨</span>}
                </span>
                <span className="exp-amount">{formatMoney(e.amount)}</span>
              </button>
            ))}
          </div>
        ))
      )}

      <div style={{ marginTop: 14 }}>
        <button type="button" className="btn primary btn-block" onClick={() => setAddOpen(true)}>
          ＋ 지출 기록
        </button>
      </div>
      <ExpenseFormSheet
        open={addOpen || editExpense !== null}
        onClose={() => {
          setAddOpen(false);
          setEditExpense(null);
        }}
        trip={trip}
        expense={editExpense ?? undefined}
      />
    </>
  );
}
