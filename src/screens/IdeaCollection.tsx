import type { IdeaCardView } from '../game/views';
import { IdeaCard } from '../components/IdeaCard';
import { SubHeader } from './SubHeader';
import '../styles/hub.css';

export function IdeaCollection({ ideas, total, onBack }: { ideas: IdeaCardView[]; total: number; onBack: () => void }) {
  const found = ideas.filter((i) => i.unlocked);
  return (
    <div className="screen">
      <SubHeader title="Idea Collection" aside={`${found.length} of ${total} found`} onBack={onBack} />
      <main className="screen__main">
        {found.length === 0 && <p className="ideas-empty">Ideas you unlock by responding to the news are kept here.</p>}
        <div className="idea-grid">
          {found.map((idea) => (
            <IdeaCard key={idea.id} idea={idea} total={total} />
          ))}
        </div>
      </main>
    </div>
  );
}
