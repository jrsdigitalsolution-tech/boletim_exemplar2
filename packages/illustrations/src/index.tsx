import { useId, type ReactNode, type SVGProps } from 'react';

/**
 * Biblioteca "Argila": ilustrações vetoriais com volume suave (gradientes radiais, luz difusa
 * no alto à esquerda, sombra de contato). Decorativas por padrão (aria-hidden).
 * Na produção serão substituídas por renders 3D em AVIF/WebP mantendo os mesmos nomes.
 */
export type IllustrationName = 'blocks' | 'sprout' | 'pencil' | 'book' | 'globe' | 'backpack' | 'star' | 'welcome';

interface Props extends Omit<SVGProps<SVGSVGElement>, 'children'> {
  size?: number;
  /** Quando informado, a ilustração passa a ser informativa e recebe role="img". */
  label?: string;
}

const P = {
  green: ['#a9d4bb', '#5f9c7d'],
  mint: ['#d7efe0', '#9fcbb1'],
  sun: ['#fbe2a6', '#e6ad4a'],
  sky: ['#cfe5f2', '#7fb3d3'],
  clay: ['#f6cdb8', '#d98c6a'],
  cream: ['#fffaf0', '#ecdcc3'],
  rose: ['#f7c9c9', '#d98f8f'],
} as const;
type Tone = keyof typeof P;

function Frame({ size = 120, label, children, ...rest }: Props & { children: (g: (t: Tone) => string) => ReactNode }) {
  const uid = useId().replace(/:/g, '');
  const grad = (t: Tone) => `url(#${uid}-${t})`;
  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true, focusable: false })}
      {...rest}
    >
      <defs>
        {(Object.keys(P) as Tone[]).map((t) => (
          <radialGradient key={t} id={`${uid}-${t}`} cx="32%" cy="28%" r="80%">
            <stop offset="0%" stopColor={P[t][0]} />
            <stop offset="100%" stopColor={P[t][1]} />
          </radialGradient>
        ))}
        <radialGradient id={`${uid}-shadow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#20332a" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#20332a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="60" cy="106" rx="40" ry="7" fill={`url(#${uid}-shadow)`} />
      {children(grad)}
    </svg>
  );
}

const hi = { fill: '#fff', opacity: 0.45 } as const;

export const Blocks = (p: Props) => (
  <Frame {...p}>
    {(g) => (
      <>
        <rect x="18" y="58" width="40" height="40" rx="10" fill={g('sky')} />
        <rect x="62" y="58" width="40" height="40" rx="10" fill={g('sun')} />
        <rect x="40" y="16" width="40" height="40" rx="10" fill={g('clay')} />
        <text x="38" y="86" textAnchor="middle" fontFamily="Manrope, sans-serif" fontWeight="800" fontSize="22" fill="#2f5d8a">A</text>
        <text x="82" y="86" textAnchor="middle" fontFamily="Manrope, sans-serif" fontWeight="800" fontSize="22" fill="#7a4f00">B</text>
        <text x="60" y="44" textAnchor="middle" fontFamily="Manrope, sans-serif" fontWeight="800" fontSize="22" fill="#8a3c22">C</text>
        <ellipse cx="50" cy="24" rx="8" ry="3" {...hi} />
      </>
    )}
  </Frame>
);

export const Sprout = (p: Props) => (
  <Frame {...p}>
    {(g) => (
      <>
        <path d="M34 74h52l-6 26a6 6 0 0 1-6 5H46a6 6 0 0 1-6-5z" fill={g('clay')} />
        <rect x="30" y="66" width="60" height="12" rx="6" fill={g('clay')} />
        <path d="M60 68c0-14 0-24 2-34" stroke="#4f8a6b" strokeWidth="5" strokeLinecap="round" fill="none" />
        <path d="M61 46c-16 2-26-6-28-20 16-2 26 6 28 20z" fill={g('green')} />
        <path d="M62 38c4-14 16-20 30-16-2 14-14 20-30 16z" fill={g('mint')} />
        <ellipse cx="42" cy="30" rx="6" ry="3" {...hi} transform="rotate(30 42 30)" />
      </>
    )}
  </Frame>
);

export const Pencil = (p: Props) => (
  <Frame {...p}>
    {(g) => (
      <g transform="rotate(-35 60 60)">
        <rect x="28" y="48" width="58" height="22" rx="6" fill={g('sun')} />
        <rect x="20" y="48" width="14" height="22" rx="5" fill={g('rose')} />
        <rect x="30" y="48" width="6" height="22" fill={g('cream')} />
        <path d="M86 48l20 11-20 11z" fill={g('cream')} />
        <path d="M100 56l6 3-6 3z" fill="#20332a" />
        <rect x="40" y="52" width="40" height="4" rx="2" {...hi} />
      </g>
    )}
  </Frame>
);

export const Book = (p: Props) => (
  <Frame {...p}>
    {(g) => (
      <>
        <path d="M18 34c14-6 28-6 42 2v62c-14-8-28-8-42-2z" fill={g('green')} />
        <path d="M102 34c-14-6-28-6-42 2v62c14-8 28-8 42-2z" fill={g('mint')} />
        <path d="M26 40c10-3 20-3 30 2v48c-10-5-20-5-30-2z" fill={g('cream')} />
        <path d="M94 40c-10-3-20-3-30 2v48c10-5 20-5 30-2z" fill={g('cream')} />
        <path d="M32 52h18M32 60h18M32 68h14M70 52h18M70 60h18M70 68h14" stroke="#c9b89c" strokeWidth="3" strokeLinecap="round" />
        <ellipse cx="34" cy="38" rx="8" ry="2.5" {...hi} />
      </>
    )}
  </Frame>
);

export const Globe = (p: Props) => (
  <Frame {...p}>
    {(g) => (
      <>
        <rect x="56" y="88" width="8" height="12" rx="3" fill={g('clay')} />
        <rect x="40" y="96" width="40" height="8" rx="4" fill={g('clay')} />
        <circle cx="60" cy="52" r="36" fill={g('sky')} />
        <path d="M38 36c8-6 18-4 20 4s-8 10-6 18-10 10-16 4-6-20 2-26zM70 30c10 2 18 10 18 20-6 2-10-4-16-2s-10-6-8-12 2-6 6-6zM66 70c8-4 18 0 16 8s-12 10-18 6-4-10 2-14z" fill={g('green')} />
        <path d="M22 52a38 38 0 0 0 76 0" stroke="#e6ad4a" strokeWidth="4" fill="none" strokeLinecap="round" />
        <ellipse cx="44" cy="30" rx="9" ry="4" {...hi} transform="rotate(-25 44 30)" />
      </>
    )}
  </Frame>
);

export const Backpack = (p: Props) => (
  <Frame {...p}>
    {(g) => (
      <>
        <path d="M44 26a16 16 0 0 1 32 0" stroke="#5f9c7d" strokeWidth="6" fill="none" strokeLinecap="round" />
        <rect x="26" y="26" width="68" height="76" rx="22" fill={g('green')} />
        <rect x="36" y="62" width="48" height="30" rx="10" fill={g('mint')} />
        <rect x="52" y="58" width="16" height="8" rx="4" fill={g('sun')} />
        <rect x="40" y="36" width="40" height="6" rx="3" {...hi} />
      </>
    )}
  </Frame>
);

export const Star = (p: Props) => (
  <Frame {...p}>
    {(g) => (
      <>
        <path
          d="M60 14l13 27 30 4-22 21 5 30-26-14-26 14 5-30-22-21 30-4z"
          fill={g('sun')}
          stroke="#e6ad4a"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <ellipse cx="52" cy="40" rx="7" ry="3" {...hi} transform="rotate(-20 52 40)" />
      </>
    )}
  </Frame>
);

/** Cena composta para boas-vindas. */
export const Welcome = ({ size = 200, ...p }: Props) => (
  <Frame size={size} {...p}>
    {(g) => (
      <>
        <path d="M14 60c12-5 24-5 36 2v40c-12-6-24-6-36-1z" fill={g('green')} />
        <path d="M86 60c-12-5-24-5-36 2v40c12-6 24-6 36-1z" fill={g('mint')} />
        <path d="M50 62c0-12 0-20 2-28" stroke="#4f8a6b" strokeWidth="4" strokeLinecap="round" fill="none" />
        <path d="M51 42c-12 1-19-5-21-15 12-1 19 5 21 15z" fill={g('green')} />
        <path d="M52 36c3-10 12-14 22-11-2 10-10 14-22 11z" fill={g('mint')} />
        <path d="M96 22l5 10 11 2-8 8 2 11-10-5-10 5 2-11-8-8 11-2z" fill={g('sun')} />
        <circle cx="100" cy="82" r="13" fill={g('sky')} />
        <rect x="16" y="22" width="18" height="18" rx="5" fill={g('clay')} />
      </>
    )}
  </Frame>
);

export const illustrations = {
  blocks: Blocks,
  sprout: Sprout,
  pencil: Pencil,
  book: Book,
  globe: Globe,
  backpack: Backpack,
  star: Star,
  welcome: Welcome,
} satisfies Record<IllustrationName, (p: Props) => ReactNode>;

export function Illustration({ name, ...p }: Props & { name: IllustrationName }) {
  const C = illustrations[name];
  return <C {...p} />;
}
