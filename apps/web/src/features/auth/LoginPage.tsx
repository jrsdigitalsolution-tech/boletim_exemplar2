import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Lock, ShieldCheck } from 'lucide-react';
import { Button, TextField } from '@semear/ui';
import { SchoolLogo } from '../../brand/SchoolLogo';
import { useDocumentTitle } from '../../lib/hooks';
import { supabase, useAuthSession } from '../../lib/supabase';
import { createAttemptLimiter } from './attempts';
import s from './Login.module.css';

/** Botão do Google com a marca oficial "G" (exigida pelas diretrizes de login do Google). */
function GoogleMark() {
  return (
    <svg aria-hidden width="18" height="18" viewBox="0 0 48 48">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.2l7.9 6.2C12.5 13.6 17.8 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.1 5.3-4.6 7l7.2 5.6c4.2-3.9 7.1-9.6 7.1-17.1z" />
      <path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C1 16.6 0 20.2 0 24s1 7.4 2.7 10.8l7.9-6.2z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.2-5.6c-2.2 1.5-5 2.4-8.7 2.4-6.2 0-11.5-4.1-13.4-9.9l-7.9 6.2C6.6 42.6 14.6 48 24 48z" />
    </svg>
  );
}

const minutes = (ms: number) => {
  const total = Math.ceil(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

/** Traduz as respostas do Supabase Auth em mensagens claras, sem revelar se o e-mail existe. */
function messageFor(err: { message: string; status?: number }) {
  if (err.status === 429) return 'Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.';
  if (/invalid login credentials/i.test(err.message)) return 'E-mail ou senha incorretos.';
  if (/email not confirmed/i.test(err.message)) return 'Confirme o seu e-mail pelo link enviado pela escola.';
  if (/bloquead|autorizado/i.test(err.message)) return err.message; // mensagens dos ganchos do banco (já em português)
  return 'Não foi possível entrar agora. Verifique a conexão e tente de novo.';
}

export function LoginPage() {
  useDocumentTitle('Entrar');
  const navigate = useNavigate();
  const session = useAuthSession();
  const limiter = useMemo(() => createAttemptLimiter(), []);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'senha' | 'google' | null>(null);
  const [lock, setLock] = useState(0);

  // Contagem regressiva do bloqueio local (atualiza a cada segundo só enquanto bloqueado).
  useEffect(() => {
    if (lock <= 0) return;
    const t = window.setInterval(() => setLock(limiter.remaining()), 1000);
    return () => window.clearInterval(t);
  }, [lock, limiter]);

  // Logado no Supabase: confirma no banco que a conta tem acesso (teste de ponta a ponta) antes de entrar.
  useEffect(() => {
    if (!session || !supabase) return;
    const client = supabase;
    let active = true;
    client.rpc('quem_sou_eu').then(({ error: err }) => {
      if (!active) return;
      if (!err) return navigate('/', { replace: true });
      setError(err.code === 'PT403' ? 'Esta conta não tem acesso ao Semear. Procure a secretaria.' : messageFor(err));
      void client.auth.signOut();
    });
    return () => {
      active = false;
    };
  }, [session, navigate]);

  const ready = !!supabase;
  const locked = lock > 0;

  async function withPassword(e: FormEvent) {
    e.preventDefault();
    if (!supabase || locked) return;
    if (!email.trim() || !password) {
      setError('Informe o e-mail e a senha.');
      return;
    }
    setBusy('senha');
    setError(null);
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(null);
    if (!err) return limiter.succeed(); // a entrada acontece depois da conferência no banco (efeito acima)
    limiter.fail();
    setPassword('');
    const left = limiter.left();
    setLock(limiter.remaining());
    setError(limiter.remaining() > 0 ? null : `${messageFor(err)}${left <= 2 ? ` Restam ${left} tentativa${left === 1 ? '' : 's'}.` : ''}`);
  }

  async function withGoogle() {
    if (!supabase) return;
    setBusy('google');
    setError(null);
    const redirectTo = `${window.location.origin}${import.meta.env.BASE_URL}entrar`;
    const { error: err } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
    if (err) {
      setBusy(null);
      setError(messageFor(err));
    }
  }

  return (
    <div className={s.page}>
      <aside className={s.brand} aria-hidden>
        <SchoolLogo size={132} />
        <p className={s.brandName}>Colégio Prof.(a) Rosana Ponte</p>
        <p className={s.brandLine}>Boletins, chamada e acompanhamento em um só lugar.</p>
      </aside>

      <main className={s.panel}>
        <div className={s.card}>
          <span className={s.logoMobile}>
            <SchoolLogo size={88} title="Colégio Prof.(a) Rosana Ponte" />
          </span>
          <h1 className={s.title}>Entrar no Semear</h1>
          <p className={s.subtitle}>Use a conta que a escola autorizou.</p>

          {!ready && (
            <p className={s.notice} role="note">
              O login ainda não foi ligado ao servidor da escola. Por enquanto, use a demonstração.
            </p>
          )}

          <Button variant="secondary" size="lg" className={s.google} icon={<GoogleMark />} onPress={withGoogle} isDisabled={!ready || locked} isPending={busy === 'google'}>
            Entrar com Google
          </Button>

          <p className={s.divider}>
            <span>ou com e-mail e senha</span>
          </p>

          <form className={s.form} onSubmit={withPassword} noValidate aria-describedby={error ? 'erro-login' : undefined}>
            <TextField label="E-mail" type="email" name="email" autoComplete="username" value={email} onChange={setEmail} isDisabled={!ready || locked} />
            <TextField label="Senha" type="password" name="password" autoComplete="current-password" value={password} onChange={setPassword} isDisabled={!ready || locked} />
            {error && (
              <p id="erro-login" className={s.error} role="alert">
                {error}
              </p>
            )}
            {locked && (
              <p className={s.locked} role="status">
                <Lock aria-hidden size={16} /> Muitas tentativas. Por segurança, tente de novo em {minutes(lock)}.
              </p>
            )}
            <Button type="submit" size="lg" className={s.submit} isDisabled={!ready || locked} isPending={busy === 'senha'}>
              Entrar
            </Button>
          </form>

          {!ready && (
            <Button variant="ghost" className={s.demo} onPress={() => navigate('/')}>
              Abrir a demonstração
            </Button>
          )}

          <p className={s.help}>
            <ShieldCheck aria-hidden size={16} /> Só entra quem a escola cadastrou. Esqueceu a senha ou não tem acesso? Fale com a secretaria.
          </p>
        </div>
        <p className={s.seal}>Dados fictícios — protótipo sem validade oficial.</p>
      </main>
    </div>
  );
}
