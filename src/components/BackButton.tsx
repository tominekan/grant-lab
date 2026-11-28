import { ArrowLeft } from './Icons';

/** "← Hub" button used on hub sub-screens. Its accessible name is "Back to hub". */
export function BackButton({ onClick, label = 'Hub' }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" className="back-button" onClick={onClick} aria-label={`Back to ${label.toLowerCase()}`}>
      <ArrowLeft />
      {label}
    </button>
  );
}
