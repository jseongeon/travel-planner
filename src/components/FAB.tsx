interface Props {
  label: string;
  onClick: () => void;
}

export function FAB({ label, onClick }: Props) {
  return (
    <button type="button" className="fab" onClick={onClick}>
      {label}
    </button>
  );
}
