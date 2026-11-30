import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConflictError, NetworkError } from './api';
import { useAutosave } from './useAutosave';

type Saved = { rowVersion: number };
const serverSummary = { id: 'rc', studentId: 's', classId: 'c', periodId: 'p', state: 'IN_PROGRESS' as const, updatedAt: '', updatedByName: 'Outra pessoa', rowVersion: 9, pendingCount: 0 };

describe('useAutosave', () => {
  let online = true;
  beforeEach(() => {
    vi.useFakeTimers();
    online = true;
    vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => online);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const flushTimers = async (ms: number) => {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });
  };

  it('aplica debounce e envia apenas o valor mais recente', async () => {
    const save = vi.fn(async (_v: string, rv: number): Promise<Saved> => ({ rowVersion: rv + 1 }));
    const { result } = renderHook(() => useAutosave<string, Saved>({ initialRowVersion: 1, save, delayMs: 1000 }));
    act(() => result.current.schedule('a'));
    act(() => result.current.schedule('ab'));
    act(() => result.current.schedule('abc'));
    expect(result.current.status).toBe('dirty');
    expect(result.current.hasUnsaved).toBe(true);
    await flushTimers(1000);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith('abc', 1);
    expect(result.current.status).toBe('saved');
    expect(result.current.hasUnsaved).toBe(false);
  });

  it('usa a versão devolvida pelo servidor no salvamento seguinte', async () => {
    const save = vi.fn(async (_v: string, rv: number): Promise<Saved> => ({ rowVersion: rv + 1 }));
    const { result } = renderHook(() => useAutosave<string, Saved>({ initialRowVersion: 4, save, delayMs: 10 }));
    act(() => result.current.schedule('x'));
    await flushTimers(10);
    act(() => result.current.schedule('y'));
    await flushTimers(10);
    expect(save.mock.calls.map((c) => c[1])).toEqual([4, 5]);
  });

  it('sem conexão mantém o pendente e salva quando a conexão volta (sem perda silenciosa)', async () => {
    const save = vi.fn(async (_v: string, rv: number): Promise<Saved> => ({ rowVersion: rv + 1 }));
    const { result } = renderHook(() => useAutosave<string, Saved>({ initialRowVersion: 1, save, delayMs: 10 }));
    online = false;
    act(() => result.current.schedule('texto importante'));
    await flushTimers(50);
    expect(save).not.toHaveBeenCalled();
    expect(result.current.status).toBe('offline');
    expect(result.current.hasUnsaved).toBe(true);
    online = true;
    await act(async () => {
      window.dispatchEvent(new Event('online'));
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(save).toHaveBeenCalledWith('texto importante', 1);
    expect(result.current.status).toBe('saved');
  });

  it('falha de rede durante o envio preserva o valor', async () => {
    const save = vi.fn<(v: string, rv: number) => Promise<Saved>>().mockRejectedValueOnce(new NetworkError()).mockResolvedValue({ rowVersion: 2 });
    const { result } = renderHook(() => useAutosave<string, Saved>({ initialRowVersion: 1, save, delayMs: 10 }));
    act(() => result.current.schedule('v1'));
    await flushTimers(10);
    expect(result.current.status).toBe('offline');
    await act(async () => {
      window.dispatchEvent(new Event('online'));
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(save).toHaveBeenLastCalledWith('v1', 1);
    expect(result.current.status).toBe('saved');
  });

  it('erro transitório é repetido com backoff', async () => {
    const save = vi.fn<(v: string, rv: number) => Promise<Saved>>().mockRejectedValueOnce(new Error('500')).mockResolvedValue({ rowVersion: 2 });
    const { result } = renderHook(() => useAutosave<string, Saved>({ initialRowVersion: 1, save, delayMs: 10, retryDelaysMs: [100] }));
    act(() => result.current.schedule('v'));
    await flushTimers(10);
    expect(result.current.status).toBe('error');
    await flushTimers(50); // antes do backoff: não deve repetir
    expect(save).toHaveBeenCalledTimes(1);
    expect(result.current.hasUnsaved).toBe(true);
    await flushTimers(50);
    expect(save).toHaveBeenCalledTimes(2);
    expect(result.current.status).toBe('saved');
  });

  it('conflito bloqueia novos envios até a decisão e nunca sobrescreve sozinho', async () => {
    const draft = { kind: 'INFANTIL' as const, fields: {}, attendance: { totalClasses: 1, absences: 0 }, generalOpinion: 'versão do servidor' };
    const save = vi
      .fn<(v: string, rv: number) => Promise<Saved>>()
      .mockRejectedValueOnce(new ConflictError({ summary: serverSummary, draft }, serverSummary.rowVersion))
      .mockResolvedValue({ rowVersion: 10 });
    const { result } = renderHook(() => useAutosave<string, Saved>({ initialRowVersion: 3, save, delayMs: 10 }));
    act(() => result.current.schedule('minha versão'));
    await flushTimers(10);
    expect(result.current.status).toBe('conflict');
    expect(result.current.conflict?.local).toBe('minha versão');
    act(() => result.current.schedule('minha versão editada'));
    await flushTimers(100);
    expect(save).toHaveBeenCalledTimes(1);
    expect(result.current.conflict?.local).toBe('minha versão editada');
    await act(async () => {
      result.current.resolveConflict('keep-mine');
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(save).toHaveBeenLastCalledWith('minha versão editada', 9);
    expect(result.current.status).toBe('saved');
  });

  it('flush salva imediatamente e informa sucesso', async () => {
    const save = vi.fn(async (_v: string, rv: number): Promise<Saved> => ({ rowVersion: rv + 1 }));
    const { result } = renderHook(() => useAutosave<string, Saved>({ initialRowVersion: 1, save, delayMs: 10_000 }));
    act(() => result.current.schedule('agora'));
    let ok = false;
    await act(async () => {
      ok = await result.current.flush();
    });
    expect(ok).toBe(true);
    expect(save).toHaveBeenCalledWith('agora', 1);
  });
});
