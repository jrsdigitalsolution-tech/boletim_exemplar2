import { useCallback, useEffect, useRef, useState } from 'react';
import type { SaveStatus } from '@semear/ui';
import { ConflictError, NetworkError, type ReportCardConflict } from './api';

export interface AutosaveOptions<T, S> {
  initialRowVersion: number;
  save: (value: T, rowVersion: number) => Promise<{ rowVersion: number }>;
  onSaved?: (result: S) => void;
  delayMs?: number;
  retryDelaysMs?: readonly number[];
}

export interface ConflictState<T, C> {
  local: T;
  server: C;
  /** Versão do servidor no momento do conflito (base do próximo envio). */
  rowVersion: number;
}

/**
 * Salvamento automático sem perda silenciosa:
 * - debounce e coalescência (apenas a versão mais recente é enviada);
 * - fila SOMENTE em memória (nenhum dado vai para localStorage/IndexedDB);
 * - sem conexão: mantém o pendente e reenvia ao voltar a conexão;
 * - falha transitória: novas tentativas com backoff;
 * - conflito (409): nunca sobrescreve; expõe as duas versões para decisão do usuário.
 */
const DEFAULT_RETRY_MS = [2000, 5000, 10000] as const;

export function useAutosave<T, S extends { rowVersion: number }, C = ReportCardConflict>({
  initialRowVersion,
  save,
  onSaved,
  delayMs = 1500,
  retryDelaysMs = DEFAULT_RETRY_MS,
}: AutosaveOptions<T, S>) {
  const [status, setStatus] = useState<SaveStatus>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [conflict, setConflict] = useState<ConflictState<T, C> | null>(null);
  const conflictRef = useRef<ConflictState<T, C> | null>(null);
  const updateConflict = useCallback((c: ConflictState<T, C> | null) => {
    conflictRef.current = c;
    setConflict(c);
  }, []);
  const st = useRef({
    pending: null as T | null,
    rowVersion: initialRowVersion,
    inflight: null as Promise<void> | null,
    timer: undefined as ReturnType<typeof setTimeout> | undefined,
    retry: 0,
    blocked: false,
  });
  const saveRef = useRef(save);
  const onSavedRef = useRef(onSaved);
  useEffect(() => {
    saveRef.current = save;
    onSavedRef.current = onSaved;
  });

  // Referência estável para reagendamentos feitos de dentro do próprio `run`.
  const runRef = useRef<() => Promise<void>>(() => Promise.resolve());
  const run = useCallback((): Promise<void> => {
    const s = st.current;
    if (s.inflight) return s.inflight;
    if (s.pending === null || s.blocked) return Promise.resolve();
    if (navigator.onLine === false) {
      setStatus('offline');
      return Promise.resolve();
    }
    const value = s.pending;
    s.pending = null;
    setStatus('saving');
    s.inflight = (async () => {
      let succeeded = false;
      try {
        const result = (await saveRef.current(value, s.rowVersion)) as S;
        succeeded = true;
        s.rowVersion = result.rowVersion;
        s.retry = 0;
        setLastSavedAt(new Date());
        onSavedRef.current?.(result);
        setStatus(s.pending === null ? 'saved' : 'dirty');
      } catch (e) {
        s.pending ??= value; // nada é descartado em caso de falha
        if (e instanceof ConflictError) {
          s.blocked = true;
          updateConflict({ local: s.pending, server: e.server as C, rowVersion: e.serverRowVersion });
          setStatus('conflict');
        } else if (e instanceof NetworkError || navigator.onLine === false) {
          setStatus('offline');
        } else {
          setStatus('error');
          const delay = retryDelaysMs[Math.min(s.retry++, retryDelaysMs.length - 1)];
          clearTimeout(s.timer);
          s.timer = setTimeout(() => void runRef.current(), delay);
        }
      } finally {
        s.inflight = null;
      }
      // Alterações feitas durante um envio bem-sucedido seguem o debounce normal.
      if (succeeded && s.pending !== null && !s.blocked) {
        clearTimeout(s.timer);
        s.timer = setTimeout(() => void runRef.current(), delayMs);
      }
    })();
    return s.inflight;
  }, [delayMs, retryDelaysMs, updateConflict]); // dependências estáveis: o timer pendente nunca é cancelado por re-render
  useEffect(() => {
    runRef.current = run;
  }, [run]);

  /** Agenda o salvamento do valor mais recente. */
  const schedule = useCallback(
    (value: T) => {
      const s = st.current;
      s.pending = value;
      if (s.blocked) {
        if (conflictRef.current) updateConflict({ ...conflictRef.current, local: value });
        return;
      }
      setStatus(navigator.onLine === false ? 'offline' : 'dirty');
      clearTimeout(s.timer);
      s.timer = setTimeout(() => void run(), delayMs);
    },
    [delayMs, run, updateConflict],
  );

  /** Salva imediatamente o pendente (ex.: antes de trocar de aluno). Retorna `true` se tudo foi salvo. */
  const flush = useCallback(async () => {
    const s = st.current;
    clearTimeout(s.timer);
    if (s.inflight) await s.inflight;
    if (s.pending !== null) await run();
    return st.current.pending === null && !st.current.blocked;
  }, [run]);

  const resolveConflict = useCallback(
    (choice: 'keep-mine' | 'use-server') => {
      const s = st.current;
      const c = conflictRef.current;
      if (!c) return;
      s.rowVersion = c.rowVersion;
      s.blocked = false;
      s.pending = choice === 'keep-mine' ? c.local : null;
      updateConflict(null);
      if (choice === 'keep-mine') {
        setStatus('dirty');
        void Promise.resolve().then(run);
      } else {
        setStatus('saved');
      }
    },
    [run, updateConflict],
  );

  useEffect(() => {
    const online = () => {
      if (st.current.pending !== null && !st.current.blocked) void run();
    };
    const offline = () => {
      if (st.current.pending !== null) setStatus('offline');
    };
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    return () => {
      window.removeEventListener('online', online);
      window.removeEventListener('offline', offline);
    };
  }, [run]);

  useEffect(() => {
    const s = st.current;
    return () => clearTimeout(s.timer); // apenas ao desmontar
  }, []);

  /** Adota a versão do servidor como base dos próximos envios (após um conflito resolvido fora do salvamento automático). */
  const rebase = useCallback((rowVersion: number) => {
    st.current.rowVersion = rowVersion;
  }, []);

  const hasUnsaved = status === 'dirty' || status === 'saving' || status === 'error' || status === 'offline' || status === 'conflict';
  return { status, lastSavedAt, conflict, schedule, flush, resolveConflict, rebase, hasUnsaved };
}
