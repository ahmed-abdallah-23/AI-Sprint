// رسومات خطية بسيطة (SVG) للـ empty states، بلون الذهبي
interface Props {
  kind: 'projects' | 'board' | 'team' | 'search';
  size?: number;
}

export default function Illustration({ kind, size = 120 }: Props) {
  const common = { fill: 'none', stroke: 'var(--gold)', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" className="illustration">
      <circle cx="60" cy="60" r="52" fill="var(--gold-soft)" stroke="none" />
      {kind === 'projects' && (
        <g {...common}>
          <path d="M26 40a6 6 0 0 1 6-6h16l8 9h32a6 6 0 0 1 6 6v33a6 6 0 0 1-6 6H32a6 6 0 0 1-6-6z" />
          <path d="M60 58v18M51 67h18" />
        </g>
      )}
      {kind === 'board' && (
        <g {...common}>
          <rect x="24" y="30" width="20" height="60" rx="4" />
          <rect x="50" y="30" width="20" height="38" rx="4" />
          <rect x="76" y="30" width="20" height="50" rx="4" />
          <path d="M29 40h10M29 48h10M55 40h10M81 40h10M81 48h10" />
        </g>
      )}
      {kind === 'team' && (
        <g {...common}>
          <circle cx="45" cy="46" r="11" />
          <circle cx="78" cy="50" r="8" />
          <path d="M24 88c0-12 9-20 21-20s21 8 21 20M66 70c3-2 7-3 12-3 10 0 18 7 18 18" />
        </g>
      )}
      {kind === 'search' && (
        <g {...common}>
          <circle cx="54" cy="54" r="22" />
          <path d="m71 71 20 20M44 54h20" />
        </g>
      )}
    </svg>
  );
}
