import { useEffect, useRef, useState } from 'react';
import type { HubView } from '../game/views';
import { formatMoney } from '../components/format';
import { NextButton } from '../components/NextButton';
import { ArrowRight, BookIcon, HelpIcon } from '../components/Icons';
import '../styles/hub.css';

type Target = 'scheme' | 'ideas' | 'howTo';

function MiniPipeline() {
  return (
    <span className="mini-pipe" aria-hidden="true">
      <span className="mini-pipe__box" style={{ width: 60 }} />
      <span className="mini-pipe__line" />
      <span className="mini-pipe__box" style={{ width: 76 }} />
      <span className="mini-pipe__line" />
      <span className="mini-pipe__box mini-pipe__box--hot" style={{ width: 76 }} />
      <span className="mini-pipe__line mini-pipe__line--dashed" />
      <span className="mini-pipe__end" />
    </span>
  );
}

function RestartDialog({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const cancelFn = useRef(onCancel);
  useEffect(() => {
    cancelFn.current = onCancel;
  });
  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        cancelFn.current();
        return;
      }
      if (e.key === 'Tab' && boxRef.current) {
        // Keep keyboard focus inside the dialog.
        const items = Array.from(boxRef.current.querySelectorAll<HTMLElement>('button'));
        const first = items[0];
        const last = items[items.length - 1];
        const active = document.activeElement;
        if (e.shiftKey && active === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        } else if (!boxRef.current.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <div className="scrim">
      <div
        ref={boxRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="restart-title"
        aria-describedby="restart-desc"
        className="confirm"
      >
        <h2 id="restart-title">Restart the game?</h2>
        <p id="restart-desc">You will lose this game, including the ideas you found.</p>
        <div className="confirm__buttons">
          <button type="button" ref={cancelRef} className="btn" onClick={onCancel}>
            Keep playing
          </button>
          <button type="button" className="btn btn--danger" onClick={onConfirm}>
            Yes, restart
          </button>
        </div>
      </div>
    </div>
  );
}

export function Hub({
  view,
  onNext,
  onOpen,
  onRestart,
}: {
  view: HubView;
  onNext: () => void;
  onOpen: (screen: Target) => void;
  onRestart: () => void;
}) {
  const [confirming, setConfirming] = useState(false);

  const restartRef = useRef<HTMLButtonElement>(null);

  const trust = Math.round(Math.max(0, Math.min(100, Number.isFinite(view.publicTrust) ? view.publicTrust : 0)));
  const budget = view.budget;
  const cost = Math.max(0, view.schemeYearlyCost);
  const overBudget = cost > budget;
  const used = budget > 0 ? Math.min(cost, budget) : 0;
  const usedPct = budget > 0 ? (used / budget) * 100 : 0;
  const budgetLabel =
    budget <= 0
      ? 'No budget left.'
      : overBudget
        ? `Your scheme costs ${formatMoney(cost)} a year, more than the ${formatMoney(budget)} you have left.`
        : `Of ${formatMoney(budget)}, your scheme will use ${formatMoney(used)} next year, leaving ${formatMoney(budget - used)}.`;
  const blocks = `${view.reviewerBlocks} reviewer block${view.reviewerBlocks === 1 ? '' : 's'}`;

  return (
    <div className="screen screen--hub">
      <header className="top-header">
        <h1 className="top-header__name">Grant Lab</h1>
        <span className="top-header__spacer" />
        <div className="year-box">
          <span className="label">
            Year {view.year} of {view.totalYears}
          </span>
          <span className="year-pips" aria-hidden="true">
            {Array.from({ length: view.totalYears }, (_, i) => (
              <span
                key={i}
                className={i < view.year - 1 ? 'year-pip year-pip--done' : i === view.year - 1 ? 'year-pip year-pip--now' : 'year-pip'}
              />
            ))}
          </span>
        </div>
        <button type="button" className="btn btn--quiet" ref={restartRef} onClick={() => setConfirming(true)}>
          Restart
        </button>
      </header>

      <main className="hub-grid">
        <section className="hub-left">
          <h2 className="sr-only">Your foundation</h2>

          <div className="meter-block meter-block--strong">
            <div className="meter-block__row">
              <span className="meter-block__name">Public trust</span>
              <span className="big-num">
                {trust}
                <span className="big-num__of"> / 100</span>
              </span>
            </div>
            <div
              className="bar"
              role="meter"
              aria-label="Public trust"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={trust}
              aria-valuetext={`${trust} out of 100`}
            >
              <div className="bar__fill" style={{ width: `${trust}%` }} />
            </div>
          </div>

          <div className="meter-block">
            <div className="meter-block__row">
              <span className="meter-block__name">Budget left</span>
              <span className="big-num">{formatMoney(budget)}</span>
            </div>
            <div className={`bar bar--split${overBudget ? ' bar--over' : ''}`} role="img" aria-label={budgetLabel}>
              <div className="bar__used" style={{ width: `${usedPct}%` }} />
              {usedPct > 0 && usedPct < 100 && <div className="bar__rest" />}
            </div>
          </div>

        </section>

        <section className="hub-right">
          <h2 className="sr-only">Menu</h2>
          <div className="tiles">
            <button type="button" className="tile tile--big" onClick={() => onOpen('scheme')}>
              <MiniPipeline />
              <span className="tile__text">
                <span className="tile__title tile__title--big">Edit Scheme</span>
                <span className="tile__desc tile__desc--dark">
                  {blocks} · {formatMoney(view.schemeYearlyCost)} a year
                </span>
              </span>
              <ArrowRight color="currentColor" size={20} />
            </button>
            <button type="button" className="tile" onClick={() => onOpen('ideas')}>
              <BookIcon />
              <span className="tile__title">Idea Collection</span>
              <span className="tile__desc">
                {view.ideasFound} of {view.ideasTotal} found
              </span>
            </button>
            <button type="button" className="tile" onClick={() => onOpen('howTo')}>
              <HelpIcon />
              <span className="tile__title">How to Play</span>
            </button>
          </div>
        </section>
      </main>

      <footer className="hub-foot">
        {view.cantAfford && (
          <p className="hub-foot__warn" role="status">
            Your scheme costs more than you have left. Make it cheaper in Edit Scheme to start the year.
          </p>
        )}
        <NextButton onClick={onNext} disabled={view.cantAfford} />
      </footer>

      {confirming && (
        <RestartDialog
          onCancel={() => {
            setConfirming(false);
            restartRef.current?.focus();
          }}
          onConfirm={() => {
            setConfirming(false);
            onRestart();
          }}
        />
      )}
    </div>
  );
}
