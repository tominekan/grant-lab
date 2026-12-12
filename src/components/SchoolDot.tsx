export const ELITE = 'From the five elite schools';
export const ELSEWHERE = 'From everywhere else';

/** Orange for the five elite schools, navy for everywhere else. Decorative: say which in text too. */
export function SchoolDot({ elite }: { elite: boolean }) {
  return <span className={`school-dot${elite ? ' school-dot--elite' : ''}`} title={elite ? ELITE : ELSEWHERE} aria-hidden="true" />;
}
