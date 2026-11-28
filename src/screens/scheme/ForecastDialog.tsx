import { useEffect, useRef } from 'react';
import { formatMoney } from '../../components/format';
import type { ForecastResult } from '../../sim/forecast';
import { trapTab } from './focusTrap';

type Ok = Extract<ForecastResult, { ok: true }>;

const num = (n: number) => (Number.isFinite(n) ? n : 0);
const score = (n: number) => `${num(n).toFixed(1)} / 10`;

interface Props {
  result: Ok;
  budget: number;
  onKeep: () => void;
  onConfirm: () => void;
}

export function ForecastDialog({ result, budget, onKeep, onConfirm }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  const { now, after, canAfford } = result;

  useEffect(() => {
    keepRef.current?.focus();
  }, []);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onKeep();
      return;
    }
    trapTab(e, ref.current);
  };

  const rows: { name: string; now: string; after: string; accent?: boolean }[] = [
    { name: 'Speed', now: score(now.speed), after: score(after.speed) },
    { name: 'Cost', now: formatMoney(num(now.costDollars)), after: formatMoney(num(after.costDollars)) },
    { name: 'Quality', now: score(now.quality), after: score(after.quality) },
    { name: 'Diversity', now: score(now.diversity), after: score(after.diversity), accent: true },
    { name: 'Proposals in limbo', now: String(num(now.backlog)), after: String(num(after.backlog)) },
  ];

  return (
    <div className="se-overlay" onKeyDown={onKeyDown}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="se-forecast-title" className="se-forecast">
        <div className="se-forecast__bar">
          <h2 id="se-forecast-title">Forecast</h2>
          <span>Average of 20 simulated years</span>
        </div>
        <p className="se-forecast__lead">Here is what your new scheme should do.</p>
        {!canAfford && (
          <p className="se-forecast__warn" id="se-afford">
            You can&rsquo;t afford this scheme: it costs about {formatMoney(num(after.costDollars))} a year and you have{' '}
            {formatMoney(budget)}.
          </p>
        )}
        <table className="se-forecast__table">
          <thead>
            <tr>
              <td />
              <th scope="col">Now</th>
              <th scope="col">After</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name} className={r.accent ? 'is-accent' : undefined}>
                <th scope="row">{r.name}</th>
                <td>{r.now}</td>
                <td className="se-forecast__after">{r.after}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Budget left after this year</th>
              <td>{formatMoney(now.budgetLeft)}</td>
              <td className="se-forecast__after">{formatMoney(after.budgetLeft)}</td>
            </tr>
          </tfoot>
        </table>
        <div className="se-forecast__actions">
          <button type="button" ref={keepRef} className="se-btn" onClick={onKeep}>
            Keep editing
          </button>
          <button type="button" className="se-btn se-btn--primary" disabled={!canAfford} aria-describedby={canAfford ? undefined : 'se-afford'} onClick={onConfirm}>
            Confirm and return to hub
          </button>
        </div>
      </div>
    </div>
  );
}
