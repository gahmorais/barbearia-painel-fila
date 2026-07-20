import type { FichaNaFila } from '../tipos/contrato';

interface FichaProps {
  ficha: FichaNaFila;
}

/**
 * Ficha na fila. Estados visuais (CLAUDE.md § Estados a renderizar):
 * - Chamado: destaque máximo, pulsante.
 * - Aguardando + sem check-in: opaca, "aguardando chegada".
 * - Aguardando + alertado: marca sutil "a caminho".
 * - Aguardando + confirmado: normal.
 *
 * Preferência é sempre visível (→ Nome / qualquer) — nunca decoração
 * opcional: é o que evita a leitura de "injustiça" no balcão.
 */
export function Ficha({ ficha }: FichaProps) {
  const chamado = ficha.estado === 'Chamado';
  const semCheckin = ficha.estado === 'Aguardando' && !ficha.presencaConfirmada;
  const alertado = ficha.estado === 'Aguardando' && ficha.presencaConfirmada && ficha.alertado;

  const classes = ['ficha'];
  if (chamado) classes.push('ficha--chamado');
  if (semCheckin) classes.push('ficha--sem-checkin');
  if (alertado) classes.push('ficha--alertado');

  return (
    <li className={classes.join(' ')} data-testid={`ficha-${ficha.senha}`}>
      <span className="ficha__senha">{ficha.senha}</span>
      <span className="ficha__info">
        <span className="ficha__cliente">{ficha.clienteNome}</span>
        <span className="ficha__preferencia">
          {ficha.preferencia ? `→ ${ficha.preferencia.nome}` : 'qualquer'}
        </span>
      </span>
      {chamado && <span className="ficha__tag ficha__tag--chamado">CHAMADO</span>}
      {semCheckin && <span className="ficha__tag ficha__tag--info">aguardando chegada</span>}
      {alertado && <span className="ficha__tag ficha__tag--info">a caminho</span>}
    </li>
  );
}
