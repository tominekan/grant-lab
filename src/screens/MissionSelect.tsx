import { useState } from 'react';
import type { Mission } from '../game/state';
import type { MissionView } from '../game/views';
import { ArrowRight } from '../components/Icons';
import { BackButton } from '../components/BackButton';
import '../styles/hub.css';

export function MissionSelect({
  missions,
  onStart,
  onBack,
}: {
  missions: MissionView[];
  onStart: (mission: Mission) => void;
  onBack: () => void;
}) {
  const [picked, setPicked] = useState<Mission | null>(null);
  const chosen = missions.find((m) => m.id === picked) ?? null;

  return (
    <div className="screen">
      <header className="top-header">
        <BackButton onClick={onBack} label="Title" />
        <span className="top-header__name">Grant Lab</span>
        <span className="label top-header__hide-sm">New game</span>
        <span className="top-header__spacer" />
        <span className="label">Step 1 of 2</span>
      </header>

      <main className="screen__main">
        <div className="mission-head">
          <div>
            <h1 className="mission-head__title">Choose your mission</h1>
            <p className="mission-head__sub">What should your funder care about most? It decides how you’re scored.</p>
          </div>
          <span className="label">Pick one</span>
        </div>

        <div className="mission-grid">
          {missions.map((m) => {
            const on = m.id === picked;
            return (
              <button
                key={m.id}
                type="button"
                className={`mission-card${on ? ' mission-card--on' : ''}`}
                aria-pressed={on}
                onClick={() => setPicked(m.id)}
              >
                <span className="mission-card__top">
                  <span className="mission-card__num">{m.numeral}</span>
                  <span className="mission-card__tag">{on ? 'Selected' : 'Select'}</span>
                </span>
                <span className="mission-card__body">
                  <span className="mission-card__title">{m.title}</span>
                  <span className="mission-card__desc">{m.description}</span>
                </span>
                <span className="mission-card__weights">
                  <span className="label">Scored on</span>
                  {m.weights.map((w) => (
                    <span key={w.label} className="mission-card__row">
                      <span>{w.label}</span>
                      <span className="pips" role="img" aria-label={`Weight ${w.pips} of 3`}>
                        {[1, 2, 3].map((k) => (
                          <span key={k} className={k <= w.pips ? 'pip pip--on' : 'pip'} />
                        ))}
                      </span>
                    </span>
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      </main>

      <footer className="mission-foot">
        <p className="mission-foot__note">
          <strong>There’s no neutral choice.</strong> Deciding what counts as “good enough” science always means
          deciding which mistakes matter most. Your mission is part of how your system does science.
        </p>
        <button
          type="button"
          className="start-button"
          disabled={!chosen}
          onClick={() => chosen && onStart(chosen.id)}
        >
          <span>Start year 1</span>
          {chosen && <small aria-hidden="true">{chosen.title}</small>}
          <ArrowRight color="currentColor" size={20} />
        </button>
      </footer>
    </div>
  );
}
