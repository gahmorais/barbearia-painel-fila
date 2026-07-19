import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Fila } from './Fila';
import {
  fichaComPreferenciaConfirmada,
  fichaQualquerBarbeiro,
  fichaSemCheckin,
  fichaAlertada,
  fichaChamada,
  gerarFilaLonga,
} from '../tipos/fixtures';

describe('Fila', () => {
  it('mostra a preferência sempre visível (→ Nome / qualquer)', () => {
    render(<Fila fila={[fichaComPreferenciaConfirmada, fichaQualquerBarbeiro]} />);

    expect(screen.getByText('→ João')).toBeInTheDocument();
    expect(screen.getByText('qualquer')).toBeInTheDocument();
  });

  it('renderiza ficha sem check-in com tratamento visual opaco', () => {
    render(<Fila fila={[fichaSemCheckin]} />);

    const item = screen.getByTestId(`ficha-${fichaSemCheckin.senha}`);
    expect(item.className).toContain('ficha--sem-checkin');
    expect(screen.getByText('aguardando chegada')).toBeInTheDocument();
  });

  it('marca ficha alertada como "a caminho" sem confundir com chamada', () => {
    render(<Fila fila={[fichaAlertada]} />);

    expect(screen.getByText('a caminho')).toBeInTheDocument();
    const item = screen.getByTestId(`ficha-${fichaAlertada.senha}`);
    expect(item.className).not.toContain('ficha--chamado');
  });

  it('dá destaque máximo à ficha chamada', () => {
    render(<Fila fila={[fichaChamada]} />);

    const item = screen.getByTestId(`ficha-${fichaChamada.senha}`);
    expect(item.className).toContain('ficha--chamado');
    expect(screen.getByText('CHAMADO')).toBeInTheDocument();
  });

  it('fila longa mostra os primeiros N + "e mais X aguardando", sem paginar', () => {
    const fila = gerarFilaLonga(30);
    render(<Fila fila={fila} maximoVisivel={8} />);

    expect(screen.getAllByRole('listitem')).toHaveLength(8);
    expect(screen.getByTestId('fila-mais')).toHaveTextContent('e mais 22 aguardando');
  });

  it('renderiza na ordem recebida, sem reordenar', () => {
    const fila = [fichaQualquerBarbeiro, fichaComPreferenciaConfirmada];
    render(<Fila fila={fila} />);

    const senhas = screen.getAllByRole('listitem').map((el) => el.getAttribute('data-testid'));
    expect(senhas).toEqual([
      `ficha-${fichaQualquerBarbeiro.senha}`,
      `ficha-${fichaComPreferenciaConfirmada.senha}`,
    ]);
  });
});
