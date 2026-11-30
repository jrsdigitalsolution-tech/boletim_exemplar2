import { useId } from 'react';

/**
 * Logo do Colégio Prof.(a) Rosana Ponte redesenhada em vetor a partir do arquivo original (logo_escola.jpeg):
 * mesmas formas e cores, nítida em qualquer tamanho e sem o fundo branco/artefatos do JPEG.
 * - `full`: anel com "COLÉGIO" e "PROF.(A) ROSANA PONTE" (usos ≥ 64 px).
 * - `mark`: emblema sem o texto do anel, legível de 24 a 48 px (barra, favicon, avatar).
 */
export function SchoolLogo({ variant = 'full', size = 96, title }: { variant?: 'full' | 'mark'; size?: number; title?: string }) {
  const id = useId().replace(/:/g, '');
  const a11y = title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true };
  const full = variant === 'full';
  return (
    <svg viewBox="0 0 200 200" width={size} height={size} {...a11y} style={{ flex: 'none', display: 'block' }}>
      <defs>
        <linearGradient id={`${id}-left`} gradientUnits="userSpaceOnUse" x1="15" y1="123" x2="56" y2="24">
          <stop offset="0" stopColor="#09831e" />
          <stop offset="0.5" stopColor="#0bbb22" />
          <stop offset="1" stopColor="#c8e801" />
        </linearGradient>
        <linearGradient id={`${id}-right`} gradientUnits="userSpaceOnUse" x1="176" y1="50" x2="176" y2="150">
          <stop offset="0" stopColor="#035219" />
          <stop offset="0.45" stopColor="#c8e801" />
          <stop offset="0.7" stopColor="#0bbb22" />
          <stop offset="1" stopColor="#035219" />
        </linearGradient>
        <linearGradient id={`${id}-side`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c8e801" />
          <stop offset="0.5" stopColor="#0bbb22" />
          <stop offset="1" stopColor="#0d3de1" />
        </linearGradient>
        <linearGradient id={`${id}-book`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#0bbb22" />
          <stop offset="0.5" stopColor="#1a46c8" />
          <stop offset="1" stopColor="#0bbb22" />
        </linearGradient>
        <path id={`${id}-top`} d="M23.9 72.3 A81 81 0 0 1 176.1 72.3" />
        <path id={`${id}-bottom`} d="M13.5 131.5 A92 92 0 0 0 186.5 131.5" />
      </defs>

      {/* Anel externo verde institucional com os toques de limão da logo original */}
      <circle cx="100" cy="100" r="88" fill="none" stroke="#035219" strokeWidth={full ? 23 : 16} />
      <path d="M15 122.8 A88 88 0 0 1 56 23.8" fill="none" stroke={`url(#${id}-left)`} strokeWidth={full ? 23 : 16} />
      <path d="M176.2 56 A88 88 0 0 1 176.2 144" fill="none" stroke={`url(#${id}-right)`} strokeWidth={full ? 23 : 16} />

      {full && (
        <g fill="#fff" fontFamily="var(--font-display), 'Arial Black', sans-serif" fontWeight={800}>
          <text fontSize="15" letterSpacing="1.6">
            <textPath href={`#${id}-top`} startOffset="50%" textAnchor="middle">
              COLÉGIO
            </textPath>
          </text>
          <text fontSize="12.5" letterSpacing="0.5">
            <textPath href={`#${id}-bottom`} startOffset="50%" textAnchor="middle">
              PROF.(A) ROSANA PONTE
            </textPath>
          </text>
        </g>
      )}

      {/* Miolo branco com anel azul */}
      <circle cx="100" cy="100" r={full ? 75 : 80} fill="#fff" />
      <circle cx="100" cy="100" r={full ? 70.5 : 75} fill="none" stroke="#0d3de1" strokeWidth="3.6" />

      <g transform={full ? undefined : 'translate(100 100) scale(1.08) translate(-100 -100)'}>
        {/* Monograma CRP */}
        <g fill="#0d3de1" fontFamily="Georgia, 'Times New Roman', serif" fontSize="40" fontWeight={400} textAnchor="middle">
          <text x="64" y="97">C</text>
          <text x="101" y="76">R</text>
          <text x="137" y="97">P</text>
        </g>
        {/* Pirâmide (laterais em degradê limão → azul, centro verde institucional) */}
        <path d="M98 84 L76 127 L90 127 Z" fill={`url(#${id}-side)`} />
        <path d="M106 84 L114 127 L128 127 Z" fill={`url(#${id}-side)`} />
        <path d="M102 74 L93 127 L111 127 Z" fill="#035219" />
        {/* Livro aberto */}
        <path d="M46 121 L102 143 L158 121 L158 127.5 L102 149.5 L46 127.5 Z" fill={`url(#${id}-book)`} />
        <path d="M56 133 L102 152 L148 133 L148 139 L102 158 L56 139 Z" fill="#0bbb22" />
      </g>
    </svg>
  );
}
