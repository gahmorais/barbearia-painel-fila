import type { Plugin, Connect } from 'vite';
import type { ServerResponse } from 'node:http';
import type { MensagemSSE, Snapshot } from '../src/tipos/contrato';
import { snapshotBase } from '../src/tipos/fixtures';

/**
 * Middleware de dev que simula `GET /api/barbearias/:id/fila/stream`
 * a partir das fixtures — snapshot inicial (`causa: null`), depois
 * eventos periódicos com `versao` incrementando, e heartbeat `: ping`
 * a cada 15s. Só ativo com `VITE_MOCK=1` (ver vite.config.ts).
 *
 * Existe só para permitir ver o painel funcionando sem o backend.
 * Nenhuma lógica daqui é lógica de fila real — é um roteiro de demo.
 */

const ROTA = /^\/api\/barbearias\/[^/]+\/fila\/stream\/?$/;

function clonarSnapshot(versao: number): Snapshot {
  return { ...snapshotBase, versao };
}

function escreverEvento(res: ServerResponse, msg: MensagemSSE, evento?: string) {
  if (evento) {
    res.write(`event: ${evento}\n`);
  }
  res.write(`data: ${JSON.stringify(msg)}\n\n`);
}

export function mockSsePlugin(): Plugin {
  return {
    name: 'mock-sse-fila',
    configureServer(server) {
      const handler: Connect.NextHandleFunction = (req, res, next) => {
        if (!req.url || !ROTA.test(req.url.split('?')[0] ?? '')) {
          next();
          return;
        }

        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
        });

        let versao = snapshotBase.versao;
        let fechado = false;

        // Snapshot inicial — causa null, sem campainha.
        escreverEvento(res, { versao, causa: null, fila: clonarSnapshot(versao) });

        const heartbeat = setInterval(() => {
          if (fechado) return;
          res.write(': ping\n\n');
        }, 15_000);

        // Roteiro de demo: chama a primeira ficha da fila a cada 20s.
        const roteiro = setInterval(() => {
          if (fechado) return;
          versao += 1;
          const snap = clonarSnapshot(versao);
          const primeiraAguardando = snap.fila.find((f) => f.estado === 'Aguardando');
          if (primeiraAguardando) {
            primeiraAguardando.estado = 'Chamado';
          }
          escreverEvento(
            res,
            {
              versao,
              causa: primeiraAguardando
                ? { ficha: primeiraAguardando.fichaId, senha: primeiraAguardando.senha }
                : { ficha: 'desconhecida' },
              fila: snap,
            },
            'ficha_chamada',
          );
        }, 20_000);

        req.on('close', () => {
          fechado = true;
          clearInterval(heartbeat);
          clearInterval(roteiro);
        });
      };

      server.middlewares.use(handler);
    },
  };
}
