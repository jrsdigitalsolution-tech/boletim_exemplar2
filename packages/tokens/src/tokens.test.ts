import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { accessiblePrimary, chart, contrastRatio } from './index';

const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');
const token = (name: string) => {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`));
  if (!m) throw new Error(`token ${name} ausente`);
  return m[1]!;
};

describe('contraste dos tokens (WCAG 2.2)', () => {
  const white = '#ffffff';
  const bg = token('bg');

  it.each(['blue-700', 'blue-600', 'blue-500', 'navy-900', 'navy-800', 'green-800', 'green-600', 'ink-900', 'ink-700', 'ink-500'])('%s ≥ 4,5:1 sobre branco e fundo', (t) => {
    expect(contrastRatio(token(t), white)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(token(t), bg)).toBeGreaterThanOrEqual(4.5);
  });

  it('borda de controles ≥ 3:1 (1.4.11)', () => {
    expect(contrastRatio(token('line-400'), white)).toBeGreaterThanOrEqual(3);
  });

  it('primária sobre azul suave e verde sobre verde suave ≥ 4,5:1 (chips e seleção)', () => {
    expect(contrastRatio(token('blue-700'), token('blue-100'))).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(token('blue-700'), token('blue-50'))).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(token('green-600'), token('green-100'))).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ['success', 'success-soft'],
    ['warning', 'warning-soft'],
    ['danger', 'danger-soft'],
    ['info', 'info-soft'],
  ])('status %s sobre %s ≥ 4,5:1', (fg, bgSoft) => {
    const get = (n: string) => css.match(new RegExp(`--color-${n}:\\s*(#[0-9a-f]{6})`))![1]!;
    expect(contrastRatio(get(fg), get(bgSoft))).toBeGreaterThanOrEqual(4.5);
  });

  it('verde do livro e limão da logo reprovam para texto — uso apenas decorativo', () => {
    expect(contrastRatio(token('green-400'), white)).toBeLessThan(3);
    expect(contrastRatio(token('lime'), white)).toBeLessThan(3);
  });

  it('texto claro sobre o marinho da barra lateral ≥ 4,5:1 (branco, limão e azul-claro)', () => {
    for (const c of [white, token('lime'), token('blue-200')]) expect(contrastRatio(c, token('navy-900'))).toBeGreaterThanOrEqual(4.5);
  });

  it('texto branco sobre as cores do gradiente institucional ≥ 4,5:1', () => {
    for (const c of ['#0b1f5c', '#102a9c', '#1738c8']) expect(contrastRatio('#ffffff', c)).toBeGreaterThanOrEqual(4.5);
  });

  it('textos (inclusive o sutil) ≥ 4,5:1 sobre o tom mais escuro de cada fundo tingido de card', () => {
    const tints = [...css.matchAll(/--tint-\w+: linear-gradient\([^)]*?(#[0-9a-f]{6}) 100%\)/g)].map((m) => m[1]!);
    expect(tints).toHaveLength(5);
    for (const t of tints) for (const ink of ['ink-900', 'ink-700', 'ink-500', 'blue-700']) expect(contrastRatio(token(ink), t), `${ink} sobre ${t}`).toBeGreaterThanOrEqual(4.5);
  });

  it('tintas de texto ≥ 4,5:1 sobre os papéis de post-it (limão, azul, verde e sol claros)', () => {
    for (const paper of ['lime-100', 'blue-100', 'green-100', 'sun-100'])
      for (const ink of ['ink-900', 'ink-700', 'green-800', 'blue-700', 'navy-900']) expect(contrastRatio(token(ink), token(paper)), `${ink} sobre ${paper}`).toBeGreaterThanOrEqual(4.5);
  });

  it('série do gráfico na cor da marca ≥ 3:1 sobre branco (1.4.11)', () => {
    const series = css.match(/--color-chart-series:\s*(#[0-9a-f]{6})/)![1]!;
    expect(contrastRatio(series, white)).toBeGreaterThanOrEqual(3);
    // segunda série (saídas do financeiro) é o vermelho de alerta
    expect(chart.series2).toBe(css.match(/--color-danger:\s*(#[0-9a-f]{6})/)![1]);
    expect(contrastRatio(chart.series2, white)).toBeGreaterThanOrEqual(3);
    // cores do extrato marinho do financeiro vêm dos tokens e contrastam com o marinho
    expect([chart.onNavyMuted, chart.marker]).toEqual([token('blue-200'), token('lime')]);
    for (const c of [chart.onNavy, chart.onNavyMuted, chart.marker]) expect(contrastRatio(c, token('navy-900'))).toBeGreaterThanOrEqual(4.5);
  });

  it('tema institucional sempre resulta em primária acessível', () => {
    for (const c of ['#ffcc00', '#6da88a', '#00aaff', '#ff6b6b', '#245c45']) {
      expect(contrastRatio(accessiblePrimary(c), white)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
