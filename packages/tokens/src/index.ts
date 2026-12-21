/** Motion tokens — fonte única para durações, curvas e molas (ver MOTION_SYSTEM.md). */
export const motion = {
  duration: { instant: 0.08, fast: 0.14, base: 0.22, slow: 0.32, emphasis: 0.48 },
  ease: {
    standard: [0.2, 0, 0, 1],
    enter: [0.05, 0.7, 0.1, 1],
    exit: [0.3, 0, 0.8, 0.15],
  },
  spring: {
    gentle: { type: 'spring', stiffness: 260, damping: 30, mass: 1 },
    snappy: { type: 'spring', stiffness: 420, damping: 34 },
  },
  distance: { sm: 4, md: 12 },
  scale: { press: 0.97 },
  stagger: { list: 0.03, maxAnimated: 8 },
} as const;

/** Cores de gráfico (espelham tokens.css) para bibliotecas que exigem valores literais. */
export const chart = {
  series: '#1738c8',
  /** Segunda série (saídas do financeiro): vermelho de alerta, --color-danger (decisão do dono, 21/12/2026). */
  series2: '#a33a2b',
  /** Sobre o marinho (#0b1f5c): linha branca, texto e previsão em --blue-200 e marcador limão (decorativo). */
  onNavy: '#ffffff',
  onNavyMuted: '#c9d5fa',
  marker: '#c8e801',
  track: '#e2e7f2',
  grid: '#e2e7f2',
  axis: '#46526e',
} as const;

export type Easing = readonly [number, number, number, number];

/** Calcula o contraste WCAG entre duas cores hexadecimais (#rrggbb). */
export function contrastRatio(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

function darken(hex: string, amount: number): string {
  const n = [1, 3, 5].map((i) => Math.max(0, Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - amount))));
  return `#${n.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Tema por instituição: aplica a cor primária escolhida, escurecendo-a até atingir
 * contraste AA (4,5:1) com branco, de modo que a escolha da escola nunca quebre a acessibilidade.
 */
export function accessiblePrimary(hex: string): string {
  let c = hex.toLowerCase();
  for (let i = 0; i < 20 && contrastRatio(c, '#ffffff') < 4.5; i++) c = darken(c, 0.08);
  return c;
}

export function applyInstitutionTheme(root: HTMLElement, primaryHex: string) {
  const primary = accessiblePrimary(primaryHex);
  root.style.setProperty('--color-primary', primary);
  root.style.setProperty('--color-focus-ring', primary);
  root.style.setProperty('--color-primary-hover', darken(primary, 0.2));
}
