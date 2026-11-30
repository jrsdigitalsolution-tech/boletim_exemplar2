export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/**
 * Serialização canônica (subconjunto do RFC 8785 / JCS): chaves ordenadas por code point,
 * sem espaços. Números devem ser finitos; valores decimais oficiais trafegam como string.
 */
export function canonicalize(value: Json): string {
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new TypeError('Número não finito não é serializável');
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(',')}]`;
  const keys = Object.keys(value).sort();
  return `{${keys
    .map((k) => {
      const v = value[k];
      if (v === undefined) throw new TypeError(`Valor indefinido em "${k}"`);
      return `${JSON.stringify(k)}:${canonicalize(v)}`;
    })
    .join(',')}}`;
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const hashDocument = (doc: Json) => sha256Hex(canonicalize(doc));
