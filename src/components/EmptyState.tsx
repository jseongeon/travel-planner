import type { ReactNode } from 'react';

interface Props {
  emoji: string;
  title: string;
  hint?: string;
  action?: ReactNode;
}

export function EmptyState({ emoji, title, hint, action }: Props) {
  return (
    <div className="empty">
      <div className="empty-emoji">{emoji}</div>
      <div className="empty-title">{title}</div>
      {hint && <div className="empty-hint">{hint}</div>}
      {action}
    </div>
  );
}
