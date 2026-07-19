import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { snapshotBase } from './tipos/fixtures';
import type { MensagemSSE } from './tipos/contrato';

vi.mock('qrcode', () => ({
  default: { toCanvas: vi.fn().mockResolvedValue(undefined) },
  toCanvas: vi.fn().mockResolvedValue(undefined),
}));

type Listener = (ev: MessageEvent) => void;

class FakeEventSource {
  static instances: FakeEventSource[] = [];
  onopen: ((ev: Event) => void) | null = null;
  onmessage: Listener | null = null;
  onerror: ((ev: Event) => void) | null = null;
  closed = false;
  private listeners = new Map<string, Set<Listener>>();

  constructor(public url: string) {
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
    if (eventType === 'message') this.onmessage?.(ev);
    this.listeners.get(eventType)?.forEach((l) => l(ev));
  }

  emitError() {
    this.onerror?.(new Event('error'));
  }
}

function instanciaAtual(): FakeEventSource {
  const atual = FakeEventSource.instances[FakeEventSource.instances.length - 1];
  if (!atual) throw new Error('nenhuma instância de EventSource criada');
  return atual;
}

beforeEach(() => {
  FakeEventSource.instances = [];
  vi.stubGlobal('EventSource', FakeEventSource);
});

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.pushState({}, '', '/');
});

describe('App', () => {
  it('sem ?barbearia= mostra tela de instrução, sem conectar ao stream', () => {
    window.history.pushState({}, '', '/');
    render(<App />);

    expect(screen.getByText(/informe a barbearia/i)).toBeInTheDocument();
    expect(FakeEventSource.instances).toHaveLength(0);
  });

  it('conectado renderiza a fila e o QR de check-in', async () => {
    window.history.pushState({}, '', '/?barbearia=demo');
    render(<App />);
    const es = instanciaAtual();

    await act(async () => {
      es.emitOpen();
      es.emitMensagem({ versao: snapshotBase.versao, causa: null, fila: snapshotBase });
    });

    expect(screen.getByTestId('indicador-conexao')).toHaveTextContent('AO VIVO');
    expect(screen.getByTestId('qr-checkin')).toBeInTheDocument();
    expect(screen.queryByTestId('tarja-sem-conexao')).not.toBeInTheDocument();
  });

  it('tarja "SEM CONEXÃO" cobre a fila e esconde o QR quando o stream cai', async () => {
    window.history.pushState({}, '', '/?barbearia=demo');
    render(<App />);
    const es = instanciaAtual();

    await act(async () => {
      es.emitOpen();
      es.emitMensagem({ versao: snapshotBase.versao, causa: null, fila: snapshotBase });
    });
    expect(screen.getByTestId('qr-checkin')).toBeInTheDocument();

    await act(async () => {
      es.emitError();
    });

    expect(screen.getByTestId('tarja-sem-conexao')).toHaveTextContent('SEM CONEXÃO');
    expect(screen.queryByTestId('qr-checkin')).not.toBeInTheDocument();
  });
});
