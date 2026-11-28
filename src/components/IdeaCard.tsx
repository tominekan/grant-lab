import type { IdeaCardView } from '../game/views';

/**
 * An idea card. `variant="unlocked"` is the big rotated card on the outcome screen;
 * `"collection"` is the flat card in the Idea Collection (locked cards show only their number).
 */
export function IdeaCard({
  idea,
  total,
  variant = 'collection',
  headingLevel = 3,
}: {
  idea: IdeaCardView;
  total: number;
  variant?: 'unlocked' | 'collection';
  /** Keep heading order valid: 2 when the card sits directly under the page's h1. */
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  if (!idea.unlocked) {
    return (
      <article className="idea-card idea-card--locked" aria-label={`Idea ${idea.number}, not found yet`}>
        <span className="idea-card__number">No. {idea.number}</span>
        <span className="idea-card__locked">Not found yet</span>
      </article>
    );
  }
  return (
    <article className={`idea-card idea-card--${variant}`}>
      <header className="idea-card__bar">
        <span>{variant === 'unlocked' ? 'NEW IDEA UNLOCKED' : 'IDEA'}</span>
        <span>
          No. {idea.number} of {total}
        </span>
      </header>
      <div className="idea-card__body">
        <Heading className="idea-card__title">{idea.title}</Heading>
        <p className="idea-card__text">{idea.text}</p>
        {variant === 'unlocked' && <span className="idea-card__saved">Saved to your Idea Collection</span>}
      </div>
    </article>
  );
}
