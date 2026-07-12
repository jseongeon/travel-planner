interface Props {
  /** 0~1 */
  ratio: number;
  over?: boolean;
}

export function ProgressBar({ ratio, over }: Props) {
  const pct = Math.max(0, Math.min(1, ratio)) * 100;
  return (
    <div className="progress">
      <div className={`progress-fill ${over ? 'over' : ''}`} style={{ width: `${pct}%` }} />
    </div>
  );
}
