import { ArrowRight } from './Icons';

/** The big black bottom-right button with the orange offset shadow. */
export function NextButton({
  label = 'Next',
  onClick,
  disabled = false,
}: {
  label?: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button type="button" className="next-button" onClick={onClick} disabled={disabled}>
      <span>{label}</span>
      <ArrowRight color="#ffffff" size={24} />
    </button>
  );
}
