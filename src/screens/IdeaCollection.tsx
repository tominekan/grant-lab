import type { IdeaCardView } from '../game/views';
import { IdeaCard } from '../components/IdeaCard';
import { SubHeader } from './SubHeader';
import '../styles/hub.css';

export function IdeaCollection({ ideas, total, onBack }: { ideas: IdeaCardView[]; total: number; onBack: () => void }) {
  const found = ideas.filter((i) => i.unlocked).length;
  return (
    <div className="screen">
      <SubHeader
        title="Idea Collection"
        aside={
          <span>
            {found} of {total} found
          </span>
        }
        onBack={onBack}
      />
      <main className="screen__main">
        <p className="howto-intro">
          Each idea is something the choices in this game are quietly about. Unlock them by playing.
        </p>
        <h2 className="sr-only">Your ideas</h2>
        <div className="idea-grid">
          {ideas.map((idea) => (
            <IdeaCard key={idea.id} idea={idea} total={total} />
          ))}
        </div>
      </main>
    </div>
  );
}
