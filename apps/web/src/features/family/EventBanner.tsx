import type { FamilyEvent, FamilyEventTheme } from '../../lib/api';
import s from './Family.module.css';

/** Cartaz da escola quando houver; senão, a arte do tema. */
export function EventArt({ event, className, decorative }: { event: FamilyEvent; className?: string; decorative?: boolean }) {
  if (event.poster) return <img src={event.poster.url} alt={decorative ? '' : event.poster.alt} className={className} draggable={false} decoding="async" />;
  return <EventBanner theme={event.theme} className={className} />;
}

/** Arte do banner de cada tema, desenhada no código (sem fotos e sem crianças). Decorativa: o texto fica fora dela. */
export function EventBanner({ theme, className }: { theme: FamilyEventTheme; className?: string }) {
  return (
    <svg viewBox="0 0 360 150" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden focusable="false">
      {theme === 'natal' && <Natal />}
      {theme === 'colonia' && <Colonia />}
    </svg>
  );
}

const stars = [[24, 22], [70, 48], [118, 18], [160, 60], [202, 26], [40, 84], [140, 96], [230, 70], [96, 120], [190, 112]];

function Natal() {
  return (
    <>
      <rect width="360" height="150" className={s.artNavy} />
      {stars.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i % 3 ? 1.6 : 2.6} className={i % 2 ? s.artLime : s.artWhite} />
      ))}
      <rect x="279" y="128" width="12" height="16" className={s.artClay} />
      <polygon points="285,34 252,84 318,84" className={s.artGreen} />
      <polygon points="285,58 242,112 328,112" className={s.artGreen} />
      <polygon points="285,84 232,136 338,136" className={s.artGreen} />
      <polygon points="285,18 290,30 303,30 293,38 297,51 285,43 273,51 277,38 267,30 280,30" className={s.artSun} />
      <circle cx="270" cy="78" r="4" className={s.artClay} />
      <circle cx="300" cy="100" r="4" className={s.artLime} />
      <circle cx="262" cy="124" r="4" className={s.artSky} />
      <circle cx="312" cy="128" r="4" className={s.artClay} />
      <path d="M0 136 Q90 118 180 134 T360 130 V150 H0Z" className={s.artWhite} />
    </>
  );
}

function Colonia() {
  return (
    <>
      <rect width="360" height="150" className={s.artSky} />
      <g className={s.artSunStroke}>
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i * Math.PI) / 4;
          return <line key={i} x1={300 + Math.cos(a) * 32} y1={40 + Math.sin(a) * 32} x2={300 + Math.cos(a) * 42} y2={40 + Math.sin(a) * 42} />;
        })}
      </g>
      <circle cx="300" cy="40" r="24" className={s.artSun} />
      <ellipse cx="70" cy="30" rx="26" ry="9" className={s.artWhite} />
      <ellipse cx="190" cy="22" rx="20" ry="7" className={s.artWhite} />
      <path d="M120 70 C110 90 126 104 112 122" className={s.artNavyStroke} />
      <polygon points="120,40 136,58 120,76 104,58" className={s.artClay} />
      <path d="M0 112 Q80 78 170 104 T360 96 V150 H0Z" className={s.artGreenLight} />
      <path d="M0 132 Q110 108 220 128 T360 122 V150 H0Z" className={s.artGreen} />
    </>
  );
}
