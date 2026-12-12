import type { IdeaCardView } from '../game/views';

/**
 * A found idea. `variant="unlocked"` is the big rotated card on the outcome screen;
 * `"collection"` is the flat card in the Idea Collection and on the results.
 */
export function IdeaCard({ idea, total, variant = 'collection' }: { idea: IdeaCardView; total: number; variant?: 'unlocked' | 'collection' }) {
  return (
    <article className={`idea-card idea-card--${variant}`}>
      <header className="idea-card__bar">
        <span>{variant === 'unlocked' ? 'New idea unlocked' : 'Idea'}</span>
        <span>
          No. {idea.number} of {total}
        </span>
      </header>
      <div className="idea-card__body">
        <h2 className="idea-card__title">{idea.title}</h2>
        <p className="idea-card__text">{idea.text}</p>
      </div>
    </article>
  );
}
