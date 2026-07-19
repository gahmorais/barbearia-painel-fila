import type { Snapshot, MensagemSSE, FichaNaFila, Barbeiro } from './contrato';

/**
 * Fixtures do contrato — usadas nos testes e no mock SSE de dev.
 * Cobrem os tratamentos visuais listados no CLAUDE.md:
 * Chamado, EmAtendimento, Aguardando+confirmado, Aguardando+sem check-in,
 * Aguardando+alertado, com/sem preferência.
 */

export const barbeiroJoao: Barbeiro = {
  id: 'barbeiro-joao',
  nome: 'João',
  disponivel: false,
  fichaAtual: 'A15',
};

export const barbeiroMarcos: Barbeiro = {
  id: 'barbeiro-marcos',
  nome: 'Marcos',
  disponivel: true,
  fichaAtual: null,
};

export const fichaChamada: FichaNaFila = {
  fichaId: 'ficha-a16',
  senha: 'A16',
  clienteNome: 'Renata P.',
  posicao: 0,
  estado: 'Chamado',
  preferencia: null,
  presencaConfirmada: true,
  alertado: false,
  esperaEstimadaSegundos: 0,
  elegivelPara: ['barbeiro-marcos'],
};

export const fichaComPreferenciaConfirmada: FichaNaFila = {
  fichaId: 'ficha-a17',
  senha: 'A17',
  clienteNome: 'Gabriel M.',
  posicao: 1,
  estado: 'Aguardando',
  preferencia: { barbeiroId: 'barbeiro-joao', nome: 'João' },
  presencaConfirmada: true,
  alertado: false,
  esperaEstimadaSegundos: 900,
  elegivelPara: ['barbeiro-joao'],
};

export const fichaQualquerBarbeiro: FichaNaFila = {
  fichaId: 'ficha-a18',
  senha: 'A18',
  clienteNome: 'Marcos S.',
  posicao: 2,
  estado: 'Aguardando',
  preferencia: null,
  presencaConfirmada: true,
  alertado: false,
  esperaEstimadaSegundos: 1200,
  elegivelPara: ['barbeiro-joao', 'barbeiro-marcos'],
};

export const fichaSemCheckin: FichaNaFila = {
  fichaId: 'ficha-a19',
  senha: 'A19',
  clienteNome: 'Camila R.',
  posicao: 3,
  estado: 'Aguardando',
  preferencia: null,
  presencaConfirmada: false,
  alertado: false,
  esperaEstimadaSegundos: 1500,
  elegivelPara: [],
};

export const fichaAlertada: FichaNaFila = {
  fichaId: 'ficha-a20',
  senha: 'A20',
  clienteNome: 'Bruno T.',
  posicao: 4,
  estado: 'Aguardando',
  preferencia: null,
  presencaConfirmada: true,
  alertado: true,
  esperaEstimadaSegundos: 300,
  elegivelPara: ['barbeiro-marcos'],
};

export const snapshotBase: Snapshot = {
  versao: 100,
  barbeariaId: 'demo',
  geradoEm: '2026-07-19T14:32:10Z',
  barbeiros: [barbeiroJoao, barbeiroMarcos],
  fila: [
    fichaChamada,
    fichaComPreferenciaConfirmada,
    fichaQualquerBarbeiro,
    fichaSemCheckin,
    fichaAlertada,
  ],
  checkin: { codigo: '834021', expiraEm: '2026-07-19T14:32:30Z' },
};

/** Fila longa o suficiente para exercitar "e mais X aguardando". */
export function gerarFilaLonga(tamanho: number): FichaNaFila[] {
  const fichas: FichaNaFila[] = [];
  for (let i = 0; i < tamanho; i += 1) {
    fichas.push({
      fichaId: `ficha-longa-${i}`,
      senha: `B${i + 1}`,
      clienteNome: `Cliente ${i + 1}`,
      posicao: i,
      estado: 'Aguardando',
      preferencia: null,
      presencaConfirmada: true,
      alertado: false,
      esperaEstimadaSegundos: 600 + i * 60,
      elegivelPara: ['barbeiro-joao', 'barbeiro-marcos'],
    });
  }
  return fichas;
}

export const snapshotFilaLonga: Snapshot = {
  ...snapshotBase,
  fila: gerarFilaLonga(30),
};

export const mensagemSnapshotInicial: MensagemSSE = {
  versao: snapshotBase.versao,
  causa: null,
  fila: snapshotBase,
};

export const mensagemFichaChamada: MensagemSSE = {
  versao: snapshotBase.versao + 1,
  causa: { ficha: fichaChamada.fichaId, senha: fichaChamada.senha, barbeiro: barbeiroMarcos.id },
  fila: { ...snapshotBase, versao: snapshotBase.versao + 1 },
};
