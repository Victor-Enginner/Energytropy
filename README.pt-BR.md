<p align="center">
  <img src="assets/banner.svg" alt="Energytropy — um control plane free-tier-first para agentes de código" width="100%">
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/licen%C3%A7a-MIT-4AF2A1" alt="MIT"></a>
  <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/node-%3E%3D22-0B0D10" alt="Node >= 22"></a>
  <a href="CONTRIBUTING.md"><img src="https://img.shields.io/badge/PRs-bem--vindos-FF4D5E" alt="PRs bem-vindos"></a>
  <a href="README.md"><img src="https://img.shields.io/badge/lang-English-8D9AAA" alt="English"></a>
</p>

# Energytropy

[English](README.md) · **Português (Brasil)**

**Um control plane free-tier-first para agentes de código.**

O Energytropy torna um setup multi-modelo reproduzível em qualquer máquina: catálogo de
provedores, políticas explícitas de roteamento, geração de config para OpenCode/OmniRoute,
um `doctor` e um smoke benchmark pequeno. Ele **compõe** ferramentas que já funcionam
em vez de reescrever mais um gateway.

> **Status:** `v0.2.0` — o CLI está funcional e testado, e o onboarding cobre obter,
> salvar, verificar e enviar chaves de free tiers. O catálogo de provedores é um retrato
> datado, não uma promessa. Free tiers mudam; verifique antes de confiar.

---

## O problema

Um setup sério de agente de código em 2026 não é “escolher um modelo”. É uma pilha de
peças móveis:

- dez dashboards de provedores, dez chaves, dez regras de cota;
- free tiers que somem ou mudam limites sem aviso;
- um gateway que silenciosamente cai para um modelo pago;
- um arquivo de config que funciona num notebook e quebra no próximo;
- “benchmarks” que são um único prompt feliz;
- segredos copiados para dotfiles, prints e commits.

O Energytropy transforma essa pilha num pequeno control plane revisável.

## O que ele faz

| Comando | O que responde |
| --- | --- |
| `energy onboard` | Como pego as duas chaves free iniciais sem me perder? |
| `energy keys` | Qual chave está definida, ela funciona, onde fica salva e como envio ao OmniRoute? |
| `energy catalog` | Quais modelos free existem agora, com contexto, tools, limites e fonte? |
| `energy plan` | Para uma tarefa e um orçamento de contexto, quais modelos tentar, em que ordem, e por quê? |
| `energy init` | Qual `opencode.json` e qual setup de OmniRoute usar? |
| `energy doctor` | Quais chaves, comandos e endpoints estão realmente vivos? |
| `energy bench` | O modelo escolhido ainda responde a um conjunto pequeno e reproduzível de tarefas? |

## O que ele não é

- **Não é um modelo.** Não treina nem hospeda pesos.
- **Não é um gateway.** O OmniRoute é o data plane. O Energytropy é o control plane.
- **Não promete qualidade de fronteira de graça.** Free tiers são limitados, instáveis e
  às vezes treinam com seus prompts. Os últimos 10–30% do trabalho agêntico pesado ainda
  pertencem aos modelos pagos de fronteira.
- **Não é um cofre de segredos.** Chaves ficam no ambiente ou em `~/.energytropy/env`
  (somente o dono lê, fora de qualquer repositório). Nada é commitado ou impresso.
- **Não é um leaderboard.** O smoke bench prova que o encanamento funciona; não prova que
  um modelo é melhor que outro.

---

## Arquitetura

```mermaid
flowchart LR
  subgraph Voce["Você"]
    H[Humano]
    B[OpenBot<br/>time + workspaces]
  end

  subgraph Agente["Agente"]
    O[OpenCode<br/>terminal / ACP]
    C[Energytropy CLI<br/>onboard · keys · catalog · plan · init · doctor · bench]
  end

  subgraph Plano["Data plane"]
    R[OmniRoute<br/>OpenAI-compatible /v1]
    L[Ollama / LM Studio<br/>local OpenAI-compatible]
  end

  subgraph Provedores["Provedores"]
    G[Google AI Studio]
    Q[Groq]
    N[NVIDIA NIM]
    F[Cloudflare Workers AI]
    K[OpenRouter / Kilo]
    Z[Z.ai]
  end

  H --> B
  H --> O
  B --> O
  C -. gera config .-> O
  C -. checa saúde .-> R
  O --> R
  O --> L
  R --> G
  R --> Q
  R --> N
  R --> F
  R --> K
  R --> Z
```

**Por que compor em vez de reconstruir?** O OmniRoute já faz adaptadores de provedores,
fallback com consciência de cota e tradução OpenAI-compatible. O OpenCode já roda o loop
do agente. O OpenBot já dá workspaces e time. Reconstruir essas camadas criaria uma
quarta coisa para depurar. O Energytropy adiciona a disciplina que falta: catálogo,
políticas explícitas, config reproduzível, checagens de saúde e evals. Veja
[`docs/adr/0001-compose-dont-rebuild.md`](docs/adr/0001-compose-dont-rebuild.md).

---

## Início rápido

### Requisitos

- Node.js **22+** (24 recomendado)
- Git
- Opcional: [OmniRoute](https://github.com/diegosouzapw/OmniRoute),
  [OpenCode](https://opencode.ai/), [Ollama](https://ollama.com/),
  [OpenBot](https://github.com/nightly-labs/openbot)

### Instalação

```bash
git clone https://github.com/Victor-Enginner/Energytropy.git
cd Energytropy
npm install
npm run build
npm link          # opcional, expõe o comando `energy`
```

Windows PowerShell funciona igual. Se `npm link` for bloqueado por política, use
`npm run dev -- <comando>`.

### Onboarding guiado (comece aqui)

```bash
energy onboard --open
```

Duas chaves free cobrem a maior parte do trabalho de código: **Google AI Studio**
(contexto longo, visão) e **Groq** (edições muito rápidas). O `energy onboard` abre cada
página oficial de chave, pede a chave com entrada oculta, verifica com uma única
requisição e salva em `~/.energytropy/env` (`0600`, fora de qualquer repositório). Prefere
um passo por vez?

```bash
energy keys                    # tabela: provedor, env var, definida/faltando, esforço, página
energy keys guide --open       # passo a passo dos provedores iniciais
energy keys set groq           # prompt oculto, verifica e salva
energy keys verify             # recheca todas as chaves salvas
energy keys push               # envia as chaves salvas para um OmniRoute rodando
```

Nenhuma conta? Use **Ollama** ou **LM Studio** locais, ou o **Kilo Gateway** anônimo — sem
chave. Os passos de cada provedor, o esforço (fácil / telefone / cartão) e o troubleshooting
estão em [`docs/ONBOARDING.md`](docs/ONBOARDING.md) (em inglês).

### Veja o que é grátis

```bash
energy catalog --free --tools --min-context 128000
```

### Monte uma cadeia de fallback

```bash
energy plan --task coding --context 200000 --privacy any
```

Saída de exemplo (scores dependem do catálogo atual):

```text
Policy: coding — Quality-first coding with a hard preference for free and local tiers.
Task: coding · context: 200k · tools: yes · privacy: any

#  Key                                Upstream                      Score  Tier  Ctx   Why
-  ---------------------------------  ----------------------------  -----  ----  ----  --------------------------------------------
1  google-ai-studio/gemini-3.8-flash  gemini-3.8-flash              0.83   free  1.0M  4/5 coding, 1.0M ctx, tools, free, vision
2  nvidia-nim/glm-5.3-flash           zai-org/glm-5.3-flash         0.81   free  1.0M  4/5 coding, 1.0M ctx, tools, free, reasoning
3  nvidia-nim/nemotron-3-ultra-550b   nvidia/nemotron-3-ultra-550b  0.79   free  1.0M  4/5 coding, 1.0M ctx, tools, free, reasoning
...
```

### Gere a config

```bash
energy init --target all
```

Isso escreve:

- `opencode.json` — OpenCode apontando para o endpoint OpenAI-compatible do OmniRoute;
- `ENERGYTROPY.md` — checklist de setup do OmniRoute;
- `.env.energytropy.example` — nomes de chaves necessárias, nunca valores.

Use `--dry-run` para pré-visualizar e `--force` para sobrescrever.

### Suba o data plane

```bash
npm install -g omniroute
omniroute
```

No dashboard do OmniRoute:

1. Conecte pelo menos três provedores free — ou rode `energy keys push` antes para
   entregar as chaves salvas pelo `energy onboard`.
2. Esconda modelos pagos em **Settings → Routing**.
3. Crie uma endpoint key.
4. Mantenha o gateway em `127.0.0.1`.

Defina a chave localmente:

```bash
# macOS / Linux
export OMNIROUTE_API_KEY="..."

# Windows PowerShell
$env:OMNIROUTE_API_KEY="..."
```

### Verifique

```bash
energy doctor --verify-keys --gateway http://127.0.0.1:20128/v1 --network
energy bench --base-url http://127.0.0.1:20128/v1 --model auto/coding:free
```

---

## Comandos

| Comando | Descrição |
| --- | --- |
| `energy onboard [--open] [--no-verify] [--dry-run]` | Setup guiado das duas chaves iniciais, com verificação e entrada oculta. |
| `energy keys [list] [--json]` | Tabela de status: env var, definida/faltando, esforço, página da chave. |
| `energy keys guide [id...] [--all] [--open]` | Página oficial e passos ordenados de um ou mais provedores. |
| `energy keys set <provider> [--no-verify] [--force] [--out FILE]` | Verifica (quando aplicável) e salva a chave em `~/.energytropy/env` via prompt oculto ou stdin. |
| `energy keys verify [--json]` | Checa cada chave salva contra o provedor; exit 1 se alguma for rejeitada. |
| `energy keys push [id...] [--dry-run]` | Adiciona as chaves salvas a um OmniRoute rodando via `omniroute providers add --credential-stdin`. |
| `energy catalog [--free] [--local] [--tools] [--vision] [--min-context N] [--provider ID] [--json]` | Lista o catálogo normalizado. |
| `energy plan [--task coding\|reasoning\|fast\|vision\|chat] [--context N] [--policy ID] [--privacy any\|local\|remote] [--limit N] [--json] [--write FILE]` | Pontua e ordena candidatos; imprime a cadeia de fallback. |
| `energy init [--target opencode\|omniroute\|all] [--base-url URL] [--model ID] [--output DIR] [--force] [--dry-run]` | Gera OpenCode, OmniRoute e templates de env. |
| `energy doctor [--verify-keys] [--gateway URL] [--network] [--json]` | Checa Node, catálogo, env vars, chaves salvas, comandos e saúde do gateway. |
| `energy bench [--base-url URL] [--model ID] [--tasks FILE] [--out FILE] [--dry-run] [--json] [--allow-fail]` | Roda o smoke benchmark JSONL. |
| `energy version` | Mostra a versão do CLI. |

Todos os comandos são determinísticos e offline por padrão, exceto `doctor --network`,
`keys verify` / `keys set` / `onboard` (verificação), `keys push` e `bench`. Nenhum prompt
sai da sua máquina a menos que você rode `bench`.

---

## Catálogo de provedores

O catálogo vive em [`config/providers.yaml`](config/providers.yaml). Ele é pequeno e
revisável de propósito. Adicione um provedor via PR; inclua fonte e data de verificação.

| Provedor | Tier | Bom para | Caveat |
| --- | --- | --- | --- |
| Google AI Studio | free | contexto longo, visão, planejamento | cotas variam por modelo/projeto; conteúdo free pode melhorar produtos Google |
| Groq | free | edições rápidas e iteração | limites diários pequenos; lista de modelos rotaciona |
| NVIDIA NIM | free | raciocínio GLM/Nemotron | verificação por telefone é comum |
| Cloudflare Workers AI | free | tarefas de texto baratas | orçamento diário de “Neurons”; troque `ACCOUNT_ID` |
| OpenRouter | free | uma chave, muitos modelos `:free` | 20 RPM; 50 RPD até comprar 10 créditos |
| Kilo Gateway | free | fallback anônimo | 200 req/hora por IP; disponibilidade varia |
| Z.ai | free | GLM Flash | limite de concorrência; conta internacional separada |
| Cerebras | trial | Qwen muito rápido | $5 de crédito trial; cartão normalmente exigido |
| Ollama | local | privacidade, offline, último salto | limitado ao hardware; configure `num_ctx >= 64k` |
| LM Studio | local | modelos locais no desktop | suporte a tool calling depende do modelo |

**Regra dos free tiers:** se um provedor exige cookie, sessão raspada ou bypass dos
termos, ele não entra neste catálogo. Use chaves oficiais e tiers gratuitos oficiais.

Detalhes em [`docs/PROVIDERS.md`](docs/PROVIDERS.md).

---

## Políticas de roteamento

Uma política é uma visão filtrada e ponderada do catálogo. É entediante e auditável de
propósito.

| Política | Viés | Filtros padrão |
| --- | --- | --- |
| `coding` | qualidade de código, contexto, confiabilidade | tools, contexto 64k, só local/free/trial |
| `fast` | latência | tools, contexto 32k |
| `reasoning` | raciocínio + contexto | tools, contexto 128k |
| `local-first` | privacidade local | tools, contexto 64k |
| `cheap` | capacidade free | tools, contexto 32k |
| `vision` | entrada de imagem | tools + vision, contexto 64k |

Score:

```text
score = Σ(peso × fator) / Σ(peso)

fator(coding)        = coding / 5
fator(context)       = min(1, contexto_do_modelo / max(2 × contexto_pedido, 64k))
fator(speed)         = speed / 5
fator(reliability)   = reliability / 5
fator(free)          = 0 para pago, 1 caso contrário
fator(local)         = 1 para modelos locais
```

As políticas vivem em [`config/policies/`](config/policies/). Veja
[`docs/ROUTING.md`](docs/ROUTING.md) para o contrato completo e como adicionar uma.

---

## Disciplina de tokens e cotas

Free tiers falham de três formas: rate limits, limites de contexto e colapso silencioso de
qualidade. O Energytropy torna o orçamento explícito:

- **Contexto:** `energy plan --context` filtra modelos que não cabem na tarefa. A config
  gerada do OpenCode usa compactação conservadora (`keep 15k`, `buffer 15%`).
- **Saída:** `energy bench --max-tokens` usa 512 por padrão no smoke test. Tarefas reais
  devem ter um teto explícito; não deixe um modelo escrever 32k tokens por acidente.
- **Fallback:** o plano é ordenado. O OmniRoute aplica o fallback em runtime; o modelo
  local no Ollama é o último salto.
- **Um modelo pesado por vez:** não rode planejador, executor, revisor e três subagentes
  na mesma cota free.
- **Meça por sucesso:** tokens por tarefa bem-sucedida é mais útil que tokens por dia.

Veja [`docs/TOKENS.md`](docs/TOKENS.md).

---

## Avaliação

`energy bench` roda um arquivo JSONL de tarefas pequenas contra qualquer endpoint
OpenAI-compatible:

```bash
energy bench \
  --base-url http://127.0.0.1:20128/v1 \
  --model auto/coding:free \
  --tasks evals/smoke.jsonl \
  --out bench-results.json
```

Reporta taxa de aprovação, latência, uso de tokens e as respostas cruas. O arquivo
[`evals/smoke.jsonl`](evals/smoke.jsonl) incluído é uma **checagem de encanamento**, não
um leaderboard.

Para avaliar sério, adicione tarefas dos seus próprios repositórios: um bug real, um diff
real, um teste que falha, uma revisão real. Veja [`docs/EVALS.md`](docs/EVALS.md).

---

## Segurança

- **Sem segredos no git.** Chaves são lidas de variáveis de ambiente ou do arquivo
  `~/.energytropy/env` (somente o dono lê) e aparecem só em forma mascarada.
- **Free tiers não são privados.** Muitos registram ou treinam com prompts. Não envie
  código de cliente, credenciais ou dados pessoais.
- **Prompt injection é real.** Um repositório pode conter texto que instrui o agente a
  exfiltrar dados. Trate conteúdo de repositório como entrada não confiável.
- **Sandbox para trabalho não confiável.** Use VM, container ou usuário dedicado do SO.
- **Revise permissões.** O OpenCode pode rodar comandos de shell. Comece com `ask`, não
  `allow`.
- **Respeite os termos de serviço.** Sem raspagem de cookies, sem compartilhamento de
  conta, sem “Claude grátis” via bypass.

Leia [`SECURITY.md`](SECURITY.md) e [`docs/SECURITY.md`](docs/SECURITY.md).

---

## Princípios de design

1. **Componha, não reconstrua.** Use a melhor camada open-source para cada trabalho.
2. **Free primeiro, pago opt-in.** Um modelo pago deve ser escolha explícita, nunca
   fallback silencioso.
3. **Explícito vence esperto.** Uma política YAML que você lê é melhor que heurística
   escondida.
4. **Meça o encanamento.** Um smoke bench pega chaves mortas e endpoints quebrados cedo.
5. **Tecnologia entediante e portátil.** Node + YAML + JSON; Windows, macOS e Linux.
6. **Sem segredos, sem surpresas.** Credenciais só em env e mensagens de erro claras.

A linguagem visual está em [`docs/DESIGN.md`](docs/DESIGN.md): superfícies de grafite,
verde sinal para capacidade free/local, vermelho entropia para pago ou falha e tipografia
monoespaçada em primeiro lugar.

---

## Roadmap

- **v0.1:** catálogo, políticas, planejador, gerador de config, doctor, smoke bench.
- **v0.2 (atual):** onboarding guiado — `energy onboard`, `energy keys`
  (list/guide/set/verify/push) e `doctor --verify-keys`.
- **v0.3:** ledger local de uso, cache de saúde de provedores, mais provedores free, JSON
  Schema do catálogo, `energy eval` com tarefas de repositório.
- **v0.4:** modo proxy opcional só se evals provarem que o OmniRoute é insuficiente;
  receitas de time para planejador/executor/revisor.
- **v1.0:** schema de config estável, API de plugins, CI em Windows/macOS/Linux, releases
  assinadas.

Veja [`docs/ROADMAP.md`](docs/ROADMAP.md).

---

## Contribuindo

As contribuições mais úteis são entediantes:

- adicionar ou corrigir um provedor free com fonte e `verified_at`;
- adicionar uma política com caso de uso claro;
- adicionar uma tarefa de eval de um repositório real;
- melhorar portabilidade Windows/macOS/Linux;
- reportar endpoint quebrado ou limite enganoso.

Leia [`CONTRIBUTING.md`](CONTRIBUTING.md). Rode:

```bash
npm run typecheck
npm test
npm run build
```

Não abra PR com chave real. Não adicione provedor que viole os termos dele.

---

## Agradecimentos

O Energytropy se apoia em trabalho open-source:

- [OmniRoute](https://github.com/diegosouzapw/OmniRoute) — gateway e engine de roteamento MIT.
- [OpenCode](https://opencode.ai/) — agente de código no terminal e ACP.
- [OpenBot](https://github.com/nightly-labs/openbot) — workspace de agentes local-first.
- [Ollama](https://ollama.com/) e [LM Studio](https://lmstudio.ai/) — inferência local.
- As comunidades e catálogos de free tiers que mantêm os números honestos.

## Licença

MIT. Veja [`LICENSE`](LICENSE).
