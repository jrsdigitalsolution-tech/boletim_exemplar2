import { z } from 'zod';

/**
 * Desativa a compilação JIT do Zod (que usa `new Function`), mantendo a CSP sem `unsafe-eval`.
 * Importado antes de qualquer schema nos pacotes que usam Zod.
 */
z.config({ jitless: true });
