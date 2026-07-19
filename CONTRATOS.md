# CONTRATOS — Sistema de Fila de Barbearia

> Fonte canônica da linguagem ubíqua e dos contratos entre os 4 sistemas.
> Copie este arquivo na raiz de cada repositório. **Alterações aqui exigem revisão nos 4.**

---

## Linguagem ubíqua

Domínio em **português**. Infraestrutura em **inglês**. Sem exceção, sem mistura na mesma palavra.

| Termo | Significa | NÃO é |
|---|---|---|
| **Barbearia** | Tenant. Unidade de isolamento e configuração. | "loja", "empresa", "tenant" no domínio |
| **Barbeiro** | Profissional que atende. | "funcionário", "user" |
| **Cliente** | Pessoa que entra na fila. | "usuário", "customer" |
| **Fila** | Agregado raiz. Uma barbearia + um dia de operação. | "queue", uma lista |
| **Ficha** | A posição de um cliente na fila. Entidade dentro de `Fila`. | "senha", "ticket", "atendimento" |
| **Senha** | A identificação pública e curta da ficha (`A17`). | o ID da ficha |
| **Ordem** | Inteiro monotônico de chegada. Persistido. | a posição |
| **Posição** | Índice visível ao cliente. **Derivado, calculado na leitura.** | uma coluna |
| **Preferência** | Barbeiro específico que o cliente quer. `nil` = qualquer um. | uma fila separada |
| **Elegibilidade** | Se uma ficha pode ser chamada por um barbeiro agora. | um estado |
| **Alerta** | Aviso antecipado ("sua vez está chegando"). | a chamada |
| **Chamada** | "É a sua vez, agora." | o alerta |
| **Presença** | Fato datado de check-in confirmado. | um estado |
| **Penalidade** | O que acontece com quem não compareceu. | "punição", "no-show" |
| **Atendimento** | Do início ao fim do corte. | a ficha |

**Nunca** use no código: `queue`, `ticket`, `position`, `customer`, `no_show`, `slot`, `appointment`.

---

## Estados da Ficha

```
Aguardando ──chamar──> Chamado ──iniciar──> EmAtendimento ──concluir──> Concluido
    │                     │  │
    │                     │  └──rechamar──> Chamado (tentativa+1)
    │                     └──expirar──> [Penalidade]
    ├──expirarComparecimento──> [Penalidade]
    └──desistir──> Desistiu
```

`Penalidade` aplicada resulta em `Aguardando` (nova ordem, fim da fila) ou `Ausente` (terminal).

**Estados terminais:** `Concluido`, `Desistiu`, `Ausente`.

### O que NÃO é estado

Estado é o que **muda comportamento**. Fato datado é o que apenas **registra que algo aconteceu**:

- `PresencaConfirmadaEm *time.Time` — fato datado
- `AlertadoEm *time.Time` — fato datado
- `Preferencia *BarbeiroID` — atributo

Nenhum dos três é estado. Não crie `EstadoAlertado`, `EstadoPresente`, `EstadoAguardandoRemoto`.

---

## Elegibilidade

**Um único predicado** decide as três dimensões (estado, presença, preferência):

```
elegivel(ficha, barbeiro, politica) =
      ficha.estado == Aguardando
  AND (NOT politica.exigeCheckIn OR ficha.presencaConfirmadaEm != null)
  AND (ficha.preferencia == null OR ficha.preferencia == barbeiro)
```

Ficha inelegível é **pulada**, nunca reordenada. Ela não bloqueia ninguém e não perde a ordem.

Esta regra existe em **um** lugar: no domínio do backend. SPA, app e admin **não replicam** — eles recebem `elegivel` calculado no snapshot.

---

## Catálogo de eventos de integração

Nome no **passado**. Fato consumado, nunca imperativo. Versionado no tipo (`FichaChamada.v1`) e **imortal** — esses eventos são reprocessados um ano depois.

| Tipo | Payload | Push? |
|---|---|---|
| `FichaEntrouNaFila.v1` | `ficha, senha, cliente, preferencia, ordem` | — |
| `PresencaConfirmada.v1` | `ficha` | — |
| `FichaEntrouEmAlerta.v1` | `ficha, esperaEstimadaSegundos` | ✅ "Sua vez está chegando" |
| `FichaChamada.v1` | `ficha, barbeiro, tentativa` | ✅ "É a sua vez" |
| `AtendimentoIniciado.v1` | `ficha, barbeiro, servicos[]` | — |
| `AtendimentoConcluido.v1` | `ficha, barbeiro, duracaoSegundos` | — |
| `FichaPenalizada.v1` | `ficha, motivo, penalidade` | ✅ "Você perdeu a vez" |
| `PreferenciaAbandonada.v1` | `ficha` | — |
| `FichaDesistiu.v1` | `ficha` | — |
| `FichaReposicionada.v1` | `ficha, deOrdem, paraOrdem, porUsuario, motivo` | — |

`FichaReposicionada` **sempre** carrega `porUsuario` e `motivo`. É o evento que resolve discussão no balcão daqui a seis meses. Não é opcional.

**Push é seletivo.** Só os 3 marcados. Regra: push apenas quando o destinatário é o dono da ficha **e** o evento exige ação dele. Cliente que recebe push porque *outra pessoa* entrou na fila desinstala o app.

---

## Contrato SSE

`GET /barbearias/{barbeariaId}/fila/stream`

```
id: 4821
event: ficha_chamada
data: {"versao":142,"causa":{"ficha":"...","senha":"A17","barbeiro":"..."},"fila":{...}}

: ping
```

- `event` — nome do evento em `snake_case`. Dispara animação/campainha.
- `causa` — o que provocou. `null` no snapshot inicial (**não toca campainha ao reconectar**).
- `fila` — **snapshot completo. Fonte única da renderização.**
- `versao` — versão do agregado, monotônica por barbearia.
- Heartbeat `: ping` a cada 15s (proxy mata conexão ociosa).

### Snapshot

```json
{
  "versao": 142,
  "barbeariaId": "uuid",
  "geradoEm": "2026-07-17T14:32:10Z",
  "barbeiros": [
    { "id": "uuid", "nome": "João", "disponivel": false, "fichaAtual": "A15" }
  ],
  "fila": [
    {
      "fichaId": "uuid",
      "senha": "A17",
      "clienteNome": "Gabriel M.",
      "posicao": 1,
      "estado": "Aguardando",
      "preferencia": { "barbeiroId": "uuid", "nome": "João" },
      "presencaConfirmada": true,
      "alertado": false,
      "esperaEstimadaSegundos": 900,
      "elegivelPara": ["uuid-joao"]
    }
  ],
  "checkin": { "codigo": "834021", "expiraEm": "2026-07-17T14:32:30Z" }
}
```

`posicao`, `esperaEstimadaSegundos` e `elegivelPara` são **calculados pelo backend**. Nenhum cliente recalcula.

`checkin` é o código TOTP do QR rotativo exibido no painel de parede (passo de 30s, segredo por barbearia). Gerado **só no backend** — nenhum consumidor deriva ou guarda o segredo. `expiraEm` é o instante em que este código deixa de ser válido; o painel esconde o QR se o stream cair, para não exibir um código vencido.

`fichaId` é o identificador para comandos de staff (reposicionar, chamar, iniciar, concluir etc.); `senha` continua sendo a identificação pública mostrada ao cliente.

### Regra inviolável dos consumidores

**Snapshot, nunca delta.**

```js
if (msg.versao <= ultimaVersao) return;  // descarta out-of-order
ultimaVersao = msg.versao;
render(msg.fila);                        // substitui, nunca faz merge
if (msg.causa) animar(msg.event);
```

Motivo: quando uma ficha é chamada, a posição de **todo mundo** mudou. Aplicar delta = divergência silenciosa — o painel fica errado e ninguém reporta.

Custo: ~2KB por snapshot, ~200 eventos/dia por barbearia. **Você não tem problema de banda. Tem problema de correção.**

Bônus: isso mata uma classe inteira de bug distribuído. O `bigserial` do outbox tem gap de sequence e ordem de commit ≠ ordem de id — o dispatcher **pode** despachar fora de ordem. Numa arquitetura de delta isso destrói o cliente. Com snapshot + versão, o cliente descarta o atrasado com uma comparação de inteiro.

---

## Multi-tenant: identificador agora, isolamento depois

O MVP é single-tenant. Mas:

**Faça agora** (custa quase nada, custa caríssimo depois):
- `barbeariaId` em todo agregado, evento, payload e linha de tabela — `NOT NULL`
- Índices sempre compostos: `(barbearia_id, ordem)`, nunca `(ordem)`
- Claim `barbearia_id` no token desde o dia 1, mesmo com um valor só
- Rotas namespaced: `/barbearias/{id}/...`
- Canal SSE namespaced
- Config como `ConfiguracaoBarbearia` carregada por ID

**Não faça agora** (é infra de isolamento, não contamina o domínio depois):
- RLS, schema-per-tenant, middleware de resolução de tenant, billing, onboarding

**Zero variável de ambiente com regra de negócio.** `TOLERANCIA_CHAMADA=5m` no `.env` é a dívida que obriga a reescrever tudo no dia do segundo cliente.
