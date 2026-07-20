import type { FichaNaFila } from '../tipos/contrato';
import { Ficha } from './Ficha';

interface FilaProps {
  fila: FichaNaFila[];
  /** Quantas fichas cabem na tela sem rolar. Ajuste de layout, não de negócio. */
  maximoVisivel?: number;
}

const MAXIMO_VISIVEL_PADRAO = 6;

/**
 * Renderiza `fila` exatamente na ordem recebida do snapshot — sem sort,
 * sem recálculo de posição. `EmAtendimento` fica fora daqui (ver
 * Barbeiros.tsx). Fila longa: primeiros N + "e mais X aguardando". Sem
 * paginação, sem scroll.
 */
export function Fila({ fila, maximoVisivel = MAXIMO_VISIVEL_PADRAO }: FilaProps) {
  const visiveis = fila.filter((f) => f.estado === 'Aguardando' || f.estado === 'Chamado');
  const mostrar = visiveis.slice(0, maximoVisivel);
  const restante = visiveis.length - mostrar.length;

  if (visiveis.length === 0) {
    return (
      <div className="fila fila--vazia">
        <p>Nenhum cliente aguardando</p>
      </div>
    );
  }

  return (
    <div className="fila">
      <ul className="fila__lista">
        {mostrar.map((ficha) => (
          <Ficha key={ficha.fichaId} ficha={ficha} />
        ))}
      </ul>
      {restante > 0 && (
        <p className="fila__mais" data-testid="fila-mais">
          e mais {restante} aguardando
        </p>
      )}
    </div>
  );
}
