/**
 * Limite de tentativas de senha no aparelho: depois de `max` erros em `windowMs`, o formulário
 * fica travado por `lockMs`. É só a primeira barreira (e a mensagem amigável); a trava que vale
 * está no servidor (gancho de senha e limites do Supabase Auth). Fica só em memória.
 */
export function createAttemptLimiter({ max = 5, windowMs = 15 * 60_000, lockMs = 15 * 60_000 } = {}) {
  let failures: number[] = [];
  let lockedUntil = 0;
  return {
    fail(now = Date.now()) {
      failures = [...failures.filter((t) => now - t < windowMs), now];
      if (failures.length >= max) {
        lockedUntil = now + lockMs;
        failures = [];
      }
    },
    succeed() {
      failures = [];
      lockedUntil = 0;
    },
    /** Milissegundos de bloqueio restantes (0 = liberado). */
    remaining(now = Date.now()) {
      return Math.max(0, lockedUntil - now);
    },
    /** Tentativas que ainda restam antes do bloqueio. */
    left(now = Date.now()) {
      return max - failures.filter((t) => now - t < windowMs).length;
    },
  };
}
