/**
 * Espelho fiel de CONTRATOS.md — seção "Contrato SSE" / "Snapshot".
 *
 * NUNCA divergir deste contrato sem atualizar CONTRATOS.md e o backend
 * no mesmo PR. Nomes exatamente como no domínio (português).
 */

export type EstadoFicha =
  | 'Aguardando'
  | 'Chamado'
  | 'EmAtendimento'
  | 'Concluido'
  | 'Desistiu'
  | 'Ausente';

export interface Preferencia {
  barbeiroId: string;
  nome: string;
}

export interface FichaNaFila {
  fichaId: string;
  senha: string;
  clienteNome: string;
  posicao: number;
  estado: EstadoFicha;
  preferencia: Preferencia | null;
  presencaConfirmada: boolean;
  alertado: boolean;
  esperaEstimadaSegundos: number;
  elegivelPara: string[];
}

export interface Barbeiro {
  id: string;
  nome: string;
  disponivel: boolean;
  fichaAtual: string | null;
}

/**
 * Código de check-in TOTP rotativo (passo de 30s), gerado pelo backend.
 * O painel não gera, não guarda segredo, não faz cripto — apenas renderiza.
 */
export interface Checkin {
  codigo: string;
  expiraEm: string;
}

export interface Snapshot {
  versao: number;
  barbeariaId: string;
  geradoEm: string;
  barbeiros: Barbeiro[];
  fila: FichaNaFila[];
  checkin: Checkin;
}

/**
 * O que provocou o evento SSE. `null` no snapshot inicial (reconexão) —
 * não toca campainha, não anima.
 */
export interface Causa {
  ficha: string;
  senha?: string;
  barbeiro?: string;
  [chave: string]: unknown;
}

export interface MensagemSSE {
  versao: number;
  causa: Causa | null;
  fila: Snapshot;
}
