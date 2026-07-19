import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Barbeiros } from './Barbeiros';
import { barbeiroJoao, barbeiroMarcos } from '../tipos/fixtures';

describe('Barbeiros', () => {
  it('mostra a ficha atual do barbeiro ocupado, fora da fila', () => {
    render(<Barbeiros barbeiros={[barbeiroJoao]} />);

    expect(screen.getByText('João')).toBeInTheDocument();
    expect(screen.getByText(barbeiroJoao.fichaAtual!)).toBeInTheDocument();
  });

  it('mostra "livre" para barbeiro sem ficha atual', () => {
    render(<Barbeiros barbeiros={[barbeiroMarcos]} />);

    expect(screen.getByText('livre')).toBeInTheDocument();
  });
});
