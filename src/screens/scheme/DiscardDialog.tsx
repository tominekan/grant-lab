import { useEffect, useRef } from 'react';
import { trapTab } from './focusTrap';

interface Props {
  onKeep: () => void;
  onDiscard: () => void;
}

/** Shown when the player presses Back to hub with unsaved changes. */
export function DiscardDialog({ onKeep, onDiscard }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    keepRef.current?.focus();
  }, []);
  return (
    <div
      className="se-overlay"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onKeep();
          return;
        }
        trapTab(e, ref.current);
      }}
    >
      <div
        ref={ref}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="se-discard-title"
        aria-describedby="se-discard-body"
        className="se-forecast se-discard"
      >
        <div className="se-forecast__bar">
          <h2 id="se-discard-title">Discard changes?</h2>
        </div>
        <p id="se-discard-body" className="se-discard__body">
          You changed the scheme but didn&rsquo;t save it. Going back to the hub will throw those changes away.
        </p>
        <div className="se-forecast__actions">
          <button type="button" ref={keepRef} className="se-btn" onClick={onKeep}>
            Keep editing
          </button>
          <button type="button" className="se-btn se-btn--danger" onClick={onDiscard}>
            Discard
          </button>
        </div>
      </div>
    </div>
  );
}
