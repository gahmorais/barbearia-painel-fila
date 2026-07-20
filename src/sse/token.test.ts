import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { obterToken, limparCacheDeToken } from './token';

const respostaOk = (token: string) => ({
  ok: true,
  json: async () => ({ token }),
});

beforeEach(() => {
  limparCacheDeToken();
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('obterToken', () => {
  it('faz POST /api/auth/token com a barbearia e papel cliente', async () => {
    const fetchMock = vi.fn().mockResolvedValue(respostaOk('tok-1'));
    vi.stubGlobal('fetch', fetchMock);

    await expect(obterToken('b1')).resolves.toBe('tok-1');

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/token',
      expect.objectContaining({ method: 'POST' }),
    );
    const corpo = JSON.parse(fetchMock.mock.calls[0]![1].body);
    expect(corpo).toEqual({ barbeariaId: 'b1', usuario: 'painel-fila', papel: 'cliente' });
  });

  it('cacheia em memória: duas chamadas dentro da validade fazem um único POST', async () => {
    const fetchMock = vi.fn().mockResolvedValue(respostaOk('tok-1'));
    vi.stubGlobal('fetch', fetchMock);

    await obterToken('b1');
    await obterToken('b1');

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('renova o token depois que a validade do cache expira', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(respostaOk('tok-1'))
      .mockResolvedValueOnce(respostaOk('tok-2'));
    vi.stubGlobal('fetch', fetchMock);

    await expect(obterToken('b1')).resolves.toBe('tok-1');
    vi.advanceTimersByTime(21 * 60 * 60 * 1000); // > 20h de validade do cache
    await expect(obterToken('b1')).resolves.toBe('tok-2');

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('barbearia diferente não reaproveita o cache', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(respostaOk('tok-b1'))
      .mockResolvedValueOnce(respostaOk('tok-b2'));
    vi.stubGlobal('fetch', fetchMock);

    await expect(obterToken('b1')).resolves.toBe('tok-b1');
    await expect(obterToken('b2')).resolves.toBe('tok-b2');

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('resposta não-ok vira erro e não entra no cache', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 500, json: async () => ({}) })
      .mockResolvedValueOnce(respostaOk('tok-1'));
    vi.stubGlobal('fetch', fetchMock);

    await expect(obterToken('b1')).rejects.toThrow('500');
    await expect(obterToken('b1')).resolves.toBe('tok-1');

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
