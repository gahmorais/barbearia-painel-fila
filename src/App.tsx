import { useEffect, useRef, useState } from 'react';
import { useFilaStream } from './sse/useFilaStream';
import { Fila } from './componentes/Fila';
import { Barbeiros } from './componentes/Barbeiros';
import { QrCheckIn } from './componentes/QrCheckIn';
import { IndicadorConexao } from './componentes/IndicadorConexao';
import { tocarCampainha } from './componentes/campainha';

const POSICOES_RODAPE = ['esquerda', 'centro', 'direita'] as const;
const INTERVALO_ANTI_BURNIN_MS = 4 * 60 * 1000; // 4 min

function lerBarbeariaId(): string | null {
  const params = new URLSearchParams(window.location.search);
  const id = params.get('barbearia');
  return id && id.trim() !== '' ? id.trim() : null;
}

function TelaConfiguracao() {
  return (
    <div className="tela-configuracao">
      <h1>Painel de Fila</h1>
      <p>
        Informe a barbearia na URL: <code>?barbearia=&lt;uuid&gt;</code>
      </p>
    </div>
  );
}

export default function App() {
  const [barbeariaId] = useState<string | null>(lerBarbeariaId);
  const { snapshot, conectado, ultimoEvento } = useFilaStream(barbeariaId);
  const ultimoEventoTocadoRef = useRef<number | null>(null);
  const [posicaoRodape, setPosicaoRodape] = useState<(typeof POSICOES_RODAPE)[number]>('centro');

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

  // Anti burn-in: desloca sutilmente a posição do rodapé/QR periodicamente.
  useEffect(() => {
    const intervalo = setInterval(() => {
      setPosicaoRodape((atual) => {
        const indice = POSICOES_RODAPE.indexOf(atual);
        return POSICOES_RODAPE[(indice + 1) % POSICOES_RODAPE.length];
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

      <main className="painel__conteudo">
        {snapshot ? (
          <Fila fila={snapshot.fila} />
        ) : (
          <div className="painel__carregando">
            <p>Conectando à fila…</p>
          </div>
        )}
      </main>

      {snapshot && <Barbeiros barbeiros={snapshot.barbeiros} />}

      {snapshot && conectado && (
        <footer className={`painel__rodape painel__rodape--${posicaoRodape}`}>
          <QrCheckIn checkin={snapshot.checkin} barbeariaId={barbeariaId} />
        </footer>
      )}
    </div>
  );
}
