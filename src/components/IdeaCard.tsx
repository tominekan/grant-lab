import { CloseIcon } from './Icons';
import type { IdeaCardView } from '../game/views';

/**
 * A found idea. `variant="unlocked"` is the big rotated notice on the hub, which can be closed;
 * `"collection"` is the flat card in the Idea Collection and on the results.
 */
export function IdeaCard({
  idea,
  total,
  variant = 'collection',
  onClose,
}: {
  idea: IdeaCardView;
  total: number;
  variant?: 'unlocked' | 'collection';
  onClose?: () => void;
}) {
  return (
    <article className={`idea-card idea-card--${variant}`}>
      <header className="idea-card__bar">
        <span>{variant === 'unlocked' ? 'New idea unlocked' : 'Idea'}</span>
        <span className="idea-card__number">
          No. {idea.number} of {total}
        </span>
        {onClose && (
          <button type="button" className="idea-card__close" aria-label="Close" onClick={onClose}>
            <CloseIcon />
          </button>
        )}
      </header>
      <div className="idea-card__body">
        <h2 className="idea-card__title">{idea.title}</h2>
        <p className="idea-card__text">{idea.text}</p>
      </div>
    </article>
  );
}
