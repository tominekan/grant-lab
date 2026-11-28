import type { ReactNode } from 'react';
import { BackButton } from '../components/BackButton';

/** Header for hub sub-screens: Back to hub, a title, and an optional right-hand label. */
export function SubHeader({ title, aside, onBack }: { title: string; aside?: ReactNode; onBack: () => void }) {
  return (
    <header className="top-header">
      <BackButton onClick={onBack} />
      <h1 className="top-header__title">{title}</h1>
      <span className="top-header__spacer" />
      {aside && <span className="label">{aside}</span>}
    </header>
  );
}
