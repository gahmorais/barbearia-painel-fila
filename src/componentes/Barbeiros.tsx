import type { Barbeiro } from '../tipos/contrato';

interface BarbeirosProps {
  barbeiros: Barbeiro[];
}

/** Lista com cada barbeiro e a ficha que está atendendo agora, fora da fila. */
export function Barbeiros({ barbeiros }: BarbeirosProps) {
  return (
    <ul className="barbeiros">
      {barbeiros.map((barbeiro) => (
        <li key={barbeiro.id} className="barbeiros__item">
          <span className="barbeiros__nome">{barbeiro.nome}</span>
          {barbeiro.fichaAtual ? (
            <span className="barbeiros__atendendo">
              <span className="barbeiros__rotulo">atendendo</span>
              <span className="barbeiros__senha">{barbeiro.fichaAtual}</span>
            </span>
          ) : (
            <span className="barbeiros__livre">livre</span>
          )}
        </li>
      ))}
    </ul>
  );
}
