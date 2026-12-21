import { useEffect, useState } from 'react';
import { createClient, type Session } from '@supabase/supabase-js';

/**
 * Conexão com o Supabase. Só existe quando o proprietário preenche, no próprio .env (fora do Git),
 * VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY. A chave "anon" é pública por natureza; quem protege
 * os dados são as permissões do banco. A chave service_role NUNCA entra no aplicativo.
 * Sem as variáveis, o app segue no modo demonstração (dados fictícios em memória).
 */
const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

function safeUrl(value: string) {
  const u = new URL(value);
  const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1';
  if (u.protocol !== 'https:' && !local) throw new Error('VITE_SUPABASE_URL precisa usar https');
  return u.origin;
}

/*
 * A sessão de login fica no sessionStorage: vale só para a aba aberta e some ao fechá-la.
 * Guarda apenas o token de acesso (nenhum dado de aluno); o login com Google precisa dele para
 * sobreviver ao retorno do Google. Exceção registrada no ADR-0017.
 */
// eslint-disable-next-line no-restricted-properties -- token de sessão por aba (ADR-0017), sem dados de alunos
const tabStorage = window.sessionStorage;

export const supabase =
  url && anonKey
    ? createClient(safeUrl(url), anonKey, {
        db: { schema: 'api' },
        auth: { flowType: 'pkce', storage: tabStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      })
    : null;

/** Sessão atual: `undefined` enquanto carrega, `null` sem login. Sem Supabase configurado, sempre `null`. */
export function useAuthSession() {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null);
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return session;
}
