# CLAUDE.md — Painel de Fila (SPA)

Painel de parede da barbearia. Fica numa TV, ligado o dia inteiro, ninguém interage com ele. Mostra a fila em tempo real via SSE e renderiza o QR rotativo de check-in.

Leia `CONTRATOS.md` — o contrato SSE vive lá e é a alma deste app.

## Stack

TypeScript · Vite · React 18 · CSS puro (sem framework de UI) · `EventSource` nativo

Sem Redux, sem Zustand, sem TanStack Query, sem `react-router`. **Este app tem uma tela e um estado.** Qualquer biblioteca de gerenciamento de estado aqui é sintoma de que alguém está tentando derivar estado no cliente — e isso é proibido (ver abaixo).

## Comandos

```bash
npm run dev
npm run build
npm run typecheck
npm run test
```

---

## A regra que define este app

> **O snapshot é a verdade. O evento é só o gatilho da animação.**

```ts
es.onmessage = (e) => {
  const msg: MensagemSSE = JSON.parse(e.data);
  if (msg.versao <= ultimaVersao.current) return; // descarta out-of-order
  ultimaVersao.current = msg.versao;
  setFila(msg.fila);                              // SUBSTITUI. nunca faz merge.
  if (msg.causa) animar(msg.event);               // causa null = reconexão, sem campainha
};
```

É isso. O app inteiro é isso.

### Por que não delta

Quando uma ficha é chamada, a **posição de todo mundo mudou**. Aplicar delta significa reconstruir estado no cliente — e quando ele divergir (vai divergir), o painel fica errado e **ninguém reporta**, porque ninguém está olhando pra TV comparando com o banco. É o pior tipo de bug.

O snapshot tem ~2KB. A barbearia gera ~200 eventos/dia. Não existe problema de banda aqui. Existe problema de correção.

O `versao <= ultimaVersao` também resolve out-of-order: o dispatcher do outbox pode entregar fora de ordem, e isso é esperado. Uma comparação de inteiro mata a classe inteira de bug.

---

## Proibido

- ❌ Calcular posição, estimativa de espera ou elegibilidade no cliente. **Tudo vem pronto no snapshot.**
- ❌ Aplicar delta / fazer merge de estado
- ❌ `useMemo` que deriva ordenação — o backend já mandou ordenado
- ❌ `setInterval` decrementando a estimativa localmente (vai divergir do backend e mentir pro cliente)
- ❌ Duplicar a regra de elegibilidade — leia `elegivelPara[]` do snapshot
- ❌ Otimistic update. Este painel não tem input.
- ❌ `localStorage`/`sessionStorage`

Se você está escrevendo lógica neste repo, provavelmente ela pertence ao backend.

---

## Conexão

```ts
const url = `/api/barbearias/${barbeariaId}/fila/stream`;
```

- Reconexão: backoff exponencial com jitter, teto de 30s. `EventSource` reconecta sozinho, mas trate `onerror` para o indicador visual.
- **Sem `Last-Event-ID`, sem replay.** Reconectou → backend manda snapshot atual → pronto. É a vantagem inteira da arquitetura de snapshot.
- Heartbeat `: ping` a cada 15s do servidor. Se passar 45s sem nada, force reconexão — o `EventSource` não detecta conexão zumbi.
- **Indicador de conexão sempre visível.** Um painel congelado exibindo dado velho é pior do que um painel apagado: o barbeiro chama a pessoa errada. Perdeu o stream → tarja vermelha "SEM CONEXÃO" cobrindo a fila.

---

## Layout

Contexto real: TV de 40"+, leitura a **3–5 metros**, ambiente com luz forte, exibido 10h/dia.

- Fonte da senha: **≥ 120px**. O resto escala a partir disso.
- Contraste alto. Nada de cinza sobre cinza.
- Sem hover, sem tooltip, sem scroll. Cabe ou não cabe.
- Fila longa → mostra os primeiros N + "e mais X aguardando". Não pagine, não role.
- Burn-in: a TV fica anos ligada. Evite elemento estático permanente em alto brilho; alterne sutilmente a posição do rodapé/QR.

### Preferência tem que ser visível

```
A17  Gabriel M.   → João
A18  Marcos S.    qualquer
```

Isto **não** é decoração. Head-of-line blocking é comportamento correto: `A17` quer o João e fica parada enquanto o Pedro atende `A18`. Sem a preferência renderizada, isso é lido como injustiça e vira discussão no balcão. É um problema de UI, resolvido na UI.

Ficha remota sem check-in: renderize com estado visual próprio (opaca / "aguardando chegada"). Ela ocupa a ordem mas não é chamada — se parecer igual às outras, o barbeiro acha que o sistema pulou alguém.

### Estados a renderizar

| Estado | Tratamento |
|---|---|
| `Chamado` | **Destaque máximo.** Animação + som. É o único evento que a TV existe para comunicar. |
| `EmAtendimento` | Ao lado do barbeiro, fora da fila |
| `Aguardando` + presença confirmada | Normal |
| `Aguardando` + sem check-in | Opaco, "aguardando chegada" |
| `Aguardando` + alertado | Sutilmente marcado ("a caminho") |

---

## QR de check-in

O painel exibe o QR **rotativo** (TOTP, segredo por barbearia, passo de 30s). O app do cliente escaneia para confirmar presença.

- O código vem no snapshot SSE — o painel **não** gera nada, não tem segredo, não faz cripto.
- Se o stream cair, o QR está velho: **esconda o QR** junto com a tarja de "sem conexão". QR expirado que falha silenciosamente no celular do cliente gera chamado de suporte.

Motivo do rotativo: QR estático na parede é fotografado e mandado no grupo do zap em 48h — e o cliente **tem incentivo** pra isso, é exatamente o comportamento que o check-in existe pra impedir. Geofence seria pior: fura com spoof, drena bateria, pede permissão que assusta, e falha dentro de galeria.

---

## Estrutura

```
src/
  sse/          useFilaStream.ts   ← EventSource, versão, reconexão. Isolado.
  tipos/        contrato.ts        ← espelha CONTRATOS.md. NUNCA divergir.
  componentes/  Fila, Ficha, Barbeiros, QrCheckIn, IndicadorConexao
  App.tsx
```

`tipos/contrato.ts` é gerado/derivado de `CONTRATOS.md`. Mudou o contrato → muda aqui **e** no backend, no mesmo PR.

---

## Testes

- `useFilaStream` — mock de `EventSource`. Cenários obrigatórios: versão fora de ordem descartada; reconexão não toca campainha (`causa: null`); heartbeat perdido força reconnect.
- Componentes — snapshot de render a partir de fixtures do contrato.
- **Não** teste lógica de fila. Não existe lógica de fila aqui. Se existir, delete.
