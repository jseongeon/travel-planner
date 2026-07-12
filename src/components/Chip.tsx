import type { ReactNode } from 'react';

interface Props {
  on?: boolean;
  onClick: () => void;
  children: ReactNode;
  className?: string;
}

export function Chip({ on, onClick, children, className = '' }: Props) {
  return (
    <button type="button" className={`chip ${on ? 'on' : ''} ${className}`} onClick={onClick}>
      {children}
    </button>
  );
}
