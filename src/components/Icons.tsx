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

/** A curved arrow: back for undo, mirrored for redo. */
export function UndoIcon({ redo = false }: { redo?: boolean }) {
  return (
    <svg {...common} width="16" height="16" viewBox="0 0 16 16">
      <path
        d="M5.5 2.5L2 6l3.5 3.5M2 6h7.5a4 4 0 0 1 0 8H6"
        transform={redo ? 'matrix(-1 0 0 1 16 0)' : undefined}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  );
}

export function CloseIcon() {
  return (
    <svg {...common} width="12" height="12" viewBox="0 0 12 12">
      <path d="M1 1l10 10M11 1L1 11" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function WarningIcon() {
  return (
    <svg {...common} width="18" height="18" viewBox="0 0 18 18">
      <path d="M9 2L16.5 15.5h-15zM9 7v4M9 13v.5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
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
