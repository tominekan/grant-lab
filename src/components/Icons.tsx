/** Simple stroke icons (no emoji). All decorative: aria-hidden. */
const common = { 'aria-hidden': true, focusable: false } as const;

export function ArrowRight({ color = 'currentColor', size = 20 }: { color?: string; size?: number }) {
  return (
    <svg {...common} width={size} height={(size * 14) / 20} viewBox="0 0 20 14">
      <path d="M0 7h17M12 2l5 5-5 5" fill="none" stroke={color} strokeWidth="1.6" />
    </svg>
  );
}

export function ArrowLeft({ color = 'currentColor', size = 16 }: { color?: string; size?: number }) {
  return (
    <svg {...common} width={size} height={(size * 14) / 20} viewBox="0 0 20 14">
      <path d="M20 7H3M8 2L3 7l5 5" fill="none" stroke={color} strokeWidth="1.6" />
    </svg>
  );
}

export function MenuIcon() {
  return (
    <svg {...common} width="16" height="16" viewBox="0 0 16 16">
      <path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function PeopleIcon() {
  return (
    <svg {...common} width="22" height="22" viewBox="0 0 22 22">
      <circle cx="8" cy="7" r="3.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="15.5" cy="8" r="2.8" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M2 19c0-3.5 2.7-6 6-6s6 2.5 6 6M13 14.5c3.5-.8 7 1.4 7 4.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      />
    </svg>
  );
}

export function BookIcon() {
  return (
    <svg {...common} width="22" height="22" viewBox="0 0 16 16">
      <path
        d="M2 2.5h5a1.5 1.5 0 0 1 1.5 1.5v10A1.5 1.5 0 0 0 7 12.5H2zM14 2.5H9.5A1.5 1.5 0 0 0 8 4v10a1.5 1.5 0 0 1 1.5-1.5H14z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
      />
    </svg>
  );
}

export function NewsIcon() {
  return (
    <svg {...common} width="22" height="22" viewBox="0 0 22 22">
      <rect x="2.5" y="4" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M16.5 8h3v8.5a1.5 1.5 0 0 1-3 0M5.5 8h8M5.5 11h8M5.5 14h5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
      />
    </svg>
  );
}

export function HelpIcon() {
  return (
    <svg {...common} width="22" height="22" viewBox="0 0 22 22">
      <circle cx="11" cy="11" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M8.5 8.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7M11 15.5v.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
