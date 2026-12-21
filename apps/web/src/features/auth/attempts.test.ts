import { describe, expect, it } from 'vitest';
import { createAttemptLimiter } from './attempts';

describe('limite de tentativas de senha', () => {
  it('bloqueia por 15 minutos depois de 5 erros em 15 minutos', () => {
    const l = createAttemptLimiter();
    for (let i = 0; i < 4; i++) l.fail(i * 1000);
    expect(l.remaining(5000)).toBe(0);
    expect(l.left(5000)).toBe(1);
    l.fail(5000);
    expect(l.remaining(5000)).toBe(15 * 60_000);
    expect(l.remaining(5000 + 15 * 60_000)).toBe(0);
  });

  it('erros antigos (fora da janela) não contam', () => {
    const l = createAttemptLimiter();
    for (let i = 0; i < 4; i++) l.fail(0);
    l.fail(16 * 60_000);
    expect(l.remaining(16 * 60_000)).toBe(0);
    expect(l.left(16 * 60_000)).toBe(4);
  });

  it('acerto zera a contagem', () => {
    const l = createAttemptLimiter();
    for (let i = 0; i < 4; i++) l.fail(0);
    l.succeed();
    expect(l.left(1)).toBe(5);
  });
});
