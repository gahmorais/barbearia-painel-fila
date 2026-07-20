import { useEffect, useRef, useState } from 'react';
import type { MensagemSSE, Snapshot } from '../tipos/contrato';
import { obterToken } from './token';

/** Se passar isso sem nenhuma mensagem/heartbeat, a conexão é considerada zumbi. */
export const WATCHDOG_MS = 45_000;
/** Backoff exponencial: base inicial e teto (com jitter) de 30s. */
export const BACKOFF_BASE_MS = 1_000;
export const BACKOFF_MAX_MS = 30_000;

/**
 * Nomes de evento do catálogo (CONTRATOS.md) — SSE `event:` em snake_case —
 * mais `snapshot`, o nome que o backend usa para o snapshot inicial de
 * conexão/reconexão (`causa: null`, então não anima). `es.onmessage` cobre
 * um eventual frame sem `event:` nomeado.
 */
const EVENTOS_CATALOGO = [
  'snapshot',
  'ficha_entrou_na_fila',
  'presenca_confirmada',
  'ficha_entrou_em_alerta',
  'ficha_chamada',
  'atendimento_iniciado',
  'atendimento_concluido',
  'ficha_penalizada',
  'preferencia_abandonada',
  'ficha_desistiu',
  'ficha_reposicionada',
] as const;

export interface UltimoEvento {
  nome: string;
  em: number;
}

export interface UseFilaStreamResultado {
  snapshot: Snapshot | null;
  conectado: boolean;
  ultimoEvento: UltimoEvento | null;
}

/**
 * Isolado: EventSource, versão, reconexão. Nenhuma outra lógica.
 *
 * A regra que define este app: o snapshot é a verdade, o evento é só o
 * gatilho da animação. `msg.versao <= ultimaVersao` descarta out-of-order;
 * `setSnapshot` sempre SUBSTITUI, nunca faz merge; `causa: null` não anima.
 */
export function useFilaStream(barbeariaId: string | null): UseFilaStreamResultado {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [conectado, setConectado] = useState(false);
  const [ultimoEvento, setUltimoEvento] = useState<UltimoEvento | null>(null);

  const ultimaVersaoRef = useRef(0);

  useEffect(() => {
    if (!barbeariaId) return;
    const id = barbeariaId;

    ultimaVersaoRef.current = 0;

    let cancelado = false;
    let es: EventSource | null = null;
    let watchdog: ReturnType<typeof setTimeout> | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let tentativa = 0;

    const limparWatchdog = () => {
      if (watchdog !== null) {
        clearTimeout(watchdog);
        watchdog = null;
      }
    };

    const limparReconnect = () => {
      if (reconnectTimer !== null) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
    };

    const agendarReconexao = () => {
      if (cancelado) return;
      limparReconnect();
      const base = Math.min(BACKOFF_BASE_MS * 2 ** tentativa, BACKOFF_MAX_MS);
      const jitter = Math.random() * base * 0.5;
      const espera = Math.min(base + jitter, BACKOFF_MAX_MS);
      tentativa += 1;
      reconnectTimer = setTimeout(() => {
        void conectar();
      }, espera);
    };

    const rearmarWatchdog = () => {
      limparWatchdog();
      watchdog = setTimeout(() => {
        // 45s sem nenhuma atividade (mensagem ou abertura) = conexão zumbi.
        es?.close();
        setConectado(false);
        agendarReconexao();
      }, WATCHDOG_MS);
    };

    const tratarMensagem = (e: MessageEvent) => {
      rearmarWatchdog();
      let msg: MensagemSSE;
      try {
        msg = JSON.parse(e.data);
      } catch {
        return;
      }
      if (msg.versao <= ultimaVersaoRef.current) return; // descarta out-of-order
      ultimaVersaoRef.current = msg.versao;
      setSnapshot(msg.fila); // SUBSTITUI. nunca faz merge.
      if (msg.causa) {
        setUltimoEvento({ nome: e.type, em: Date.now() }); // causa null = sem campainha
      }
    };

    async function conectar() {
      if (cancelado) return;
      let token: string;
      try {
        token = await obterToken(id);
      } catch {
        // Sem token não há stream: mesmo caminho do erro de conexão.
        setConectado(false);
        agendarReconexao();
        return;
      }
      if (cancelado) return; // hook desmontou durante o await
      const url = `/api/barbearias/${id}/fila/stream?access_token=${encodeURIComponent(token)}`;
      es = new EventSource(url);

      es.onopen = () => {
        tentativa = 0;
        setConectado(true);
        rearmarWatchdog();
      };

      es.onmessage = tratarMensagem;
      for (const nome of EVENTOS_CATALOGO) {
        es.addEventListener(nome, tratarMensagem);
      }

      // Não confia no retry nativo do EventSource: fecha e reconecta com
      // backoff próprio (exponencial + jitter, teto 30s).
      es.onerror = () => {
        setConectado(false);
        es?.close();
        agendarReconexao();
      };
    }

    void conectar();

    return () => {
      cancelado = true;
      limparWatchdog();
      limparReconnect();
      es?.close();
    };
  }, [barbeariaId]);

  return { snapshot, conectado, ultimoEvento };
}
