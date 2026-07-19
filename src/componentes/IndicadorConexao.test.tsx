import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { IndicadorConexao } from './IndicadorConexao';

describe('IndicadorConexao', () => {
  it('conectado: mostra AO VIVO e não cobre a tela', () => {
    render(<IndicadorConexao conectado={true} />);

    expect(screen.getByTestId('indicador-conexao')).toHaveTextContent('AO VIVO');
    expect(screen.queryByTestId('tarja-sem-conexao')).not.toBeInTheDocument();
  });

  it('desconectado: sempre visível, e cobre a fila com tarja vermelha', () => {
    render(<IndicadorConexao conectado={false} />);

    expect(screen.getByTestId('indicador-conexao')).toHaveTextContent('SEM CONEXÃO');
    expect(screen.getByTestId('tarja-sem-conexao')).toHaveTextContent('SEM CONEXÃO');
  });
});
