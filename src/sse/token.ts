/**
 * Auto-login do painel. O backend exige JWT em toda rota
 * `/barbearias/{id}/...` e o `EventSource` não envia headers, então o token
 * vai na query `?access_token=` — obtido aqui via `POST /auth/token`
 * (login sem senha, placeholder de dev). Quando o backend ganhar credencial
 * de verdade, este módulo é o único ponto a trocar.
 *
 * Cache em memória (storage é proibido neste app), com validade menor que
 * as 24h do `exp` do backend para renovar com folga — o painel fica semanas
 * ligado e o token se renova sozinho no ciclo de reconexão.
 */
const VALIDADE_CACHE_MS = 20 * 60 * 60 * 1000;

let cache: { barbeariaId: string; token: string; obtidoEm: number } | null = null;

export async function obterToken(barbeariaId: string): Promise<string> {
  if (
    cache &&
    cache.barbeariaId === barbeariaId &&
    Date.now() - cache.obtidoEm < VALIDADE_CACHE_MS
  ) {
    return cache.token;
  }

  const resposta = await fetch('/api/auth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ barbeariaId, usuario: 'painel-fila', papel: 'cliente' }),
  });
  if (!resposta.ok) {
    throw new Error(`auth/token respondeu ${resposta.status}`);
  }
  const corpo = (await resposta.json()) as { token?: string };
  if (!corpo.token) {
    throw new Error('auth/token não retornou token');
  }

  cache = { barbeariaId, token: corpo.token, obtidoEm: Date.now() };
  return corpo.token;
}

/** Só para testes: zera o cache do módulo. */
export function limparCacheDeToken(): void {
  cache = null;
}
