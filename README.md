# painel-fila

Painel de parede da barbearia. Fica numa TV, ligado o dia inteiro, ninguém
interage com ele. Mostra a fila em tempo real via SSE e o QR rotativo de
check-in. Ver `CLAUDE.md` (regras do projeto) e `CONTRATOS.md` (contrato SSE).

## Rodando

```bash
npm install
npm run dev
```

Abra `http://localhost:5173/`. A barbearia exibida vem do `VITE_BARBEARIA_ID`
no `.env` (copie de `.env.example`); o parâmetro `?barbearia=<uuid>` na URL
tem precedência quando presente. Sem nenhum dos dois, o painel mostra uma
tela de instrução em vez de tentar conectar.

Por padrão o `dev` server faz proxy de `/api` para `http://localhost:8080`
(configurável via `SERVER_ADDRESS` no arquivo `.env`), então normalmente você
precisa do backend rodando.

O backend exige JWT em todas as rotas de `/barbearias/{id}/`. O painel se
autentica sozinho: no boot (e a cada reconexão) obtém um token via
`POST /auth/token` (papel `cliente`, login sem senha por enquanto) e o anexa
como `?access_token=` na URL do stream — o `EventSource` não envia headers.
O token fica só em memória e se renova antes das 24h de expiração.

### Sem backend: mock SSE

Para ver o painel funcionando sem o backend, ative o mock (fixtures locais,
snapshot inicial + eventos periódicos + heartbeat):

```bash
VITE_MOCK=1 npm run dev
```

Abra `http://localhost:5173/?barbearia=demo`. A cada ~20s o mock chama a
próxima ficha (`ficha_chamada`), disparando animação/campainha.

## Scripts

```bash
npm run dev        # servidor de desenvolvimento
npm run build       # tsc -b && vite build
npm run typecheck   # tsc --noEmit
npm run test        # vitest run
```

## Áudio da campainha (kiosk)

A campainha usa WebAudio sintetizado (sem asset binário). Navegadores
bloqueiam áudio sem gesto do usuário — como esta TV não tem interação
nenhuma, abra o Chrome do kiosk com:

```
--autoplay-policy=no-user-gesture-required
```

## Estrutura

```
src/
  sse/          useFilaStream.ts   — EventSource, versão, reconexão. Isolado.
  tipos/        contrato.ts        — espelha CONTRATOS.md. NUNCA divergir.
                fixtures.ts        — dados de exemplo p/ testes e mock SSE.
  componentes/  Fila, Ficha, Barbeiros, QrCheckIn, IndicadorConexao, campainha
  App.tsx
dev/
  mockSse.ts    — middleware Vite que simula o stream (VITE_MOCK=1)
```

## Regra que define o app

O snapshot é a verdade, o evento é só o gatilho da animação. Nenhuma lógica
de fila (posição, espera, elegibilidade, ordenação) roda no cliente — tudo
vem pronto no snapshot. Ver `CLAUDE.md` para os detalhes e o porquê.

## Fora do escopo deste repo

O snapshot SSE ganhou o campo `checkin: { codigo, expiraEm }` (ver
`CONTRATOS.md`), necessário para o QR rotativo de check-in. Essa mudança de
contrato precisa ser adotada por **backend, painel-admin e app-android** —
este PR só atualiza a cópia local de `CONTRATOS.md` e os tipos desta SPA.

Este diretório não é um repositório git; `git init` não foi executado.
