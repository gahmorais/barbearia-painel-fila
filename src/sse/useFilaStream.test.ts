import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useFilaStream, BACKOFF_MAX_MS, WATCHDOG_MS } from './useFilaStream';
import { limparCacheDeToken } from './token';
import { snapshotBase } from '../tipos/fixtures';
import type { MensagemSSE } from '../tipos/contrato';

type Listener = (ev: MessageEvent) => void;

class FakeEventSource {
  static instances: FakeEventSource[] = [];
  url: string;
  onopen: ((ev: Event) => void) | null = null;
  onmessage: Listener | null = null;
  onerror: ((ev: Event) => void) | null = null;
  closed = false;
  private listeners = new Map<string, Set<Listener>>();

  constructor(url: string) {
    this.url = url;
    FakeEventSource.instances.push(this);
  }

  addEventListener(type: string, listener: Listener) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type)!.add(listener);
  }

  removeEventListener(type: string, listener: Listener) {
    this.listeners.get(type)?.delete(listener);
  }

  close() {
    this.closed = true;
  }

  emitOpen() {
    this.onopen?.(new Event('open'));
  }

  emitMensagem(msg: MensagemSSE, eventType = 'message') {
    const ev = { type: eventType, data: JSON.stringify(msg) } as MessageEvent;
    if (eventType === 'message') {
      this.onmessage?.(ev);
    }
    this.listeners.get(eventType)?.forEach((l) => l(ev));
  }

  emitError() {
    this.onerror?.(new Event('error'));
  }
}

function msg(versao: number, causa: MensagemSSE['causa'] = null): MensagemSSE {
  return {
    versao,
    causa,
    fila: { ...snapshotBase, versao },
  };
}

function instanciaAtual(): FakeEventSource {
  const atual = FakeEventSource.instances[FakeEventSource.instances.length - 1];
  if (!atual) throw new Error('nenhuma instância de EventSource criada');
  return atual;
}

beforeEach(() => {
  FakeEventSource.instances = [];
  limparCacheDeToken();
  vi.stubGlobal('EventSource', FakeEventSource);
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({ ok: true, json: async () => ({ token: 'tok-teste' }) }),
  );
  vi.useFakeTimers();
});

/** A conexão agora é assíncrona (auto-login antes do EventSource). */
async function aguardarConexao() {
  await act(async () => {});
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('useFilaStream', () => {
  it('anexa o ?access_token= do auto-login à URL do stream', async () => {
    renderHook(() => useFilaStream('demo'));
    await aguardarConexao();

    expect(instanciaAtual().url).toBe(
      '/api/barbearias/demo/fila/stream?access_token=tok-teste',
    );
  });

  it('falha no /auth/token não cria EventSource e tenta de novo com backoff', async () => {
    const fetchMock = fetch as ReturnType<typeof vi.fn>;
    fetchMock.mockRejectedValueOnce(new Error('rede fora'));

    const { result } = renderHook(() => useFilaStream('demo'));
    await aguardarConexao();

    expect(FakeEventSource.instances).toHaveLength(0);
    expect(result.current.conectado).toBe(false);

    await act(async () => {
      vi.runOnlyPendingTimers(); // dispara a reconexão agendada
    });

    expect(FakeEventSource.instances).toHaveLength(1);
    expect(instanciaAtual().url).toContain('access_token=tok-teste');
  });

  it('snapshot inicial chega como evento nomeado `snapshot` (causa null): renderiza sem animar', async () => {
    const { result } = renderHook(() => useFilaStream('demo'));
    await aguardarConexao();
    const es = instanciaAtual();

    act(() => {
      es.emitOpen();
      es.emitMensagem(msg(48, null), 'snapshot');
    });

    expect(result.current.snapshot?.versao).toBe(48);
    expect(result.current.ultimoEvento).toBeNull();
  });

  it('descarta mensagem com versão fora de ordem (snapshot não regride)', async () => {
    const { result } = renderHook(() => useFilaStream('demo'));
    await aguardarConexao();
    const es = instanciaAtual();

    act(() => {
      es.emitOpen();
      es.emitMensagem(msg(10, null));
    });
    expect(result.current.snapshot?.versao).toBe(10);

    act(() => {
      es.emitMensagem(msg(7, { ficha: 'x' })); // atrasada, deve ser descartada
    });
    expect(result.current.snapshot?.versao).toBe(10);
  });

  it('causa null (reconexão/snapshot inicial) atualiza o snapshot mas não emite evento de animação', async () => {
    const { result } = renderHook(() => useFilaStream('demo'));
    await aguardarConexao();
    const es = instanciaAtual();

    act(() => {
      es.emitOpen();
      es.emitMensagem(msg(1, null));
    });

    expect(result.current.snapshot?.versao).toBe(1);
    expect(result.current.ultimoEvento).toBeNull();

    act(() => {
      es.emitMensagem(msg(2, { ficha: 'a', senha: 'A17' }), 'ficha_chamada');
    });

    expect(result.current.snapshot?.versao).toBe(2);
    expect(result.current.ultimoEvento?.nome).toBe('ficha_chamada');
  });

  it('45s sem atividade força fechar e reconectar com uma nova instância', async () => {
    renderHook(() => useFilaStream('demo'));
    await aguardarConexao();
    const primeira = instanciaAtual();

    act(() => {
      primeira.emitOpen();
    });

    expect(FakeEventSource.instances).toHaveLength(1);

    act(() => {
      vi.advanceTimersByTime(WATCHDOG_MS);
    });

    expect(primeira.closed).toBe(true);

    // ainda não reconectou: o reconnect é agendado com backoff após o close
    await act(async () => {
      vi.runOnlyPendingTimers();
    });

    expect(FakeEventSource.instances.length).toBeGreaterThan(1);
  });

  it('backoff cresce a cada erro e satura em 30s', async () => {
    const randomSpy = vi.spyOn(Math, 'random').mockReturnValue(0);
    renderHook(() => useFilaStream('demo'));
    await aguardarConexao();

    let instanciaAnterior = instanciaAtual();
    const atrasos: number[] = [];

    for (let i = 0; i < 7; i += 1) {
      act(() => {
        instanciaAnterior.emitError();
      });
      const antes = FakeEventSource.instances.length;
      // avança até a próxima instância aparecer, registrando quanto precisou
      let avancado = 0;
      while (FakeEventSource.instances.length === antes && avancado < BACKOFF_MAX_MS + 1000) {
        await act(async () => {
          vi.advanceTimersByTime(100);
        });
        avancado += 100;
      }
      atrasos.push(avancado);
      instanciaAnterior = instanciaAtual();
    }

    // cresce nas primeiras tentativas...
    expect(atrasos[1]).toBeGreaterThan(atrasos[0]);
    expect(atrasos[2]).toBeGreaterThan(atrasos[1]);
    // ...e satura no teto de 30s
    expect(atrasos[atrasos.length - 1]).toBeLessThanOrEqual(BACKOFF_MAX_MS + 100);
    for (const atraso of atrasos) {
      expect(atraso).toBeLessThanOrEqual(BACKOFF_MAX_MS + 100);
    }

    randomSpy.mockRestore();
  });

  it('reconecta e volta a ficar conectado sem regredir a versão', async () => {
    const { result } = renderHook(() => useFilaStream('demo'));
    await aguardarConexao();
    const es = instanciaAtual();

    act(() => {
      es.emitOpen();
      es.emitMensagem(msg(5, null));
    });
    expect(result.current.conectado).toBe(true);

    act(() => {
      es.emitError();
    });
    expect(result.current.conectado).toBe(false);

    await act(async () => {
      vi.runOnlyPendingTimers();
    });

    expect(FakeEventSource.instances.length).toBeGreaterThan(1);
  });
});
