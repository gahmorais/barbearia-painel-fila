import { useEffect, useRef, useState } from 'react';
import { useFilaStream } from './sse/useFilaStream';
import { Fila } from './componentes/Fila';
import { Barbeiros } from './componentes/Barbeiros';
import { QrCheckIn } from './componentes/QrCheckIn';
import { IndicadorConexao } from './componentes/IndicadorConexao';
import { tocarCampainha } from './componentes/campainha';

const POSICOES_QR = ['a', 'b', 'c'] as const;
const INTERVALO_ANTI_BURNIN_MS = 4 * 60 * 1000; // 4 min

/** `?barbearia=` na URL tem precedência; sem ela, vale o VITE_BARBEARIA_ID do .env. */
function lerBarbeariaId(): string | null {
  const params = new URLSearchParams(window.location.search);
  const daUrl = params.get('barbearia')?.trim();
  if (daUrl) return daUrl;
  const doEnv = import.meta.env.VITE_BARBEARIA_ID?.trim();
  return doEnv || null;
}

function TelaConfiguracao() {
  return (
    <div className="tela-configuracao">
      <h1>Painel de Fila</h1>
      <p>
        Informe a barbearia na URL (<code>?barbearia=&lt;uuid&gt;</code>) ou no{' '}
        <code>.env</code> (<code>VITE_BARBEARIA_ID</code>)
      </p>
    </div>
  );
}

export default function App() {
  const [barbeariaId] = useState<string | null>(lerBarbeariaId);
  const { snapshot, conectado, ultimoEvento } = useFilaStream(barbeariaId);
  const ultimoEventoTocadoRef = useRef<number | null>(null);
  const [posicaoQr, setPosicaoQr] = useState<(typeof POSICOES_QR)[number]>('a');

  // causa !== null já filtrado pelo hook (ultimoEvento só existe quando
  // houve causa) — aqui só decide se esse evento específico toca som.
  useEffect(() => {
    if (!ultimoEvento) return;
    if (ultimoEvento.em === ultimoEventoTocadoRef.current) return;
    ultimoEventoTocadoRef.current = ultimoEvento.em;
    if (ultimoEvento.nome === 'ficha_chamada') {
      tocarCampainha();
    }
  }, [ultimoEvento]);

  // Anti burn-in: desloca o QR alguns pixels periodicamente (fica sempre
  // no canto inferior direito, só muda o offset).
  useEffect(() => {
    const intervalo = setInterval(() => {
      setPosicaoQr((atual) => {
        const indice = POSICOES_QR.indexOf(atual);
        return POSICOES_QR[(indice + 1) % POSICOES_QR.length];
      });
    }, INTERVALO_ANTI_BURNIN_MS);
    return () => clearInterval(intervalo);
  }, []);

  if (!barbeariaId) {
    return <TelaConfiguracao />;
  }

  return (
    <div className="painel">
      <IndicadorConexao conectado={conectado} />

      <main className="painel__fila">
        <h2 className="painel__titulo">Fila de espera</h2>
        {snapshot ? (
          <Fila fila={snapshot.fila} />
        ) : (
          <div className="painel__carregando">
            <p>Conectando à fila…</p>
          </div>
        )}
      </main>

      <aside className="painel__lateral">
        <section className="painel__barbeiros">
          <h2 className="painel__titulo">Barbeiros</h2>
          {snapshot && <Barbeiros barbeiros={snapshot.barbeiros} />}
        </section>

        {snapshot && conectado && (
          <footer className={`painel__qr painel__qr--${posicaoQr}`}>
            <QrCheckIn checkin={snapshot.checkin} barbeariaId={barbeariaId} />
          </footer>
        )}
      </aside>
    </div>
  );
}
