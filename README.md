# meu-lovable-clone

Construtor de aplicações full-stack com IA, inspirado no Lovable. O usuário descreve um app, a IA gera um plano de arquivos, o agente cria uma branch no GitHub, grava os arquivos e dispara um deploy de preview na Vercel.

## Arquitetura

```
meu-lovable-clone/
├── api/agent.ts        # entry point da Vercel Function (/api/agent)
├── backend/            # implementação do orquestrador
│   └── src/
│       ├── agent.ts    # fluxo: planejar → branch → arquivos → deploy
│       ├── planner.ts  # AI SDK 7 + OpenRouter (Output.object)
│       ├── github.ts   # REST API do GitHub (refs + contents)
│       ├── preview.ts  # API Vercel v13/deployments
│       ├── template.ts # app React + Supabase (auth + todos + RLS)
│       └── env.ts
├── frontend/           # Vite + React 19 + Tailwind 4
└── vercel.json         # build do Vite + function em api/
```

## Funcionalidades

- Planejamento estruturado com LLM (schema validado por Zod).
- Criação de uma branch `ai-iteration-{timestamp}` por geração.
- Leitura/escrita de arquivos via REST do GitHub, com SHA quando o arquivo já existe.
- App gerado já inclui Supabase Auth (email/senha), tabela `todos` e políticas de RLS.
- Deploy automático de preview na Vercel, com link exibido na interface.
- Métricas Custom Metrics: `agent.request`, `agent.duration_ms`, `agent.plan_tokens`.

## Rodando localmente

1. Copie `.env.example` para `.env.local` e preencha as variáveis.
2. Instale as dependências: `npm install`.
3. Rode com `npx vercel dev` (necessário para carregar `.env.local` na function) ou `npm run dev` (apenas UI, sem `/api/agent`).
4. Abra `http://localhost:3000` (vercel dev) ou `http://localhost:5173` (vite).

Para obter o token do GitHub:

```bash
gh auth token
```

Para criar um token da Vercel para deploys de preview:

```bash
vercel tokens create "lovable-agent" --json
```

## Variáveis de ambiente

| Nome | Descrição |
| --- | --- |
| `OPENROUTER_API_KEY` | Chave da API do OpenRouter |
| `OPENROUTER_MODEL` | Modelo no formato `provedor/modelo` (ex.: `deepseek/deepseek-chat-v3-0324:free`) |
| `GITHUB_TOKEN` | Token com permissão de escrita no repositório de apps gerados |
| `GITHUB_REPO` | `owner/repo` onde os arquivos gerados serão gravados |
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` | Credenciais do projeto Supabase usadas nos previews |
| `VERCEL_TOKEN` / `VERCEL_PREVIEW_PROJECT` | Projeto Vercel que recebe os previews |

## Limitações conhecidas

- O plano da IA escolhe entre um conjunto fixo de arquivos; o conteúdo vem de um template validado, não de código arbitrário gerado token a token.
- A migration SQL é gerada, mas precisa ser aplicada uma vez no SQL Editor do Supabase (a chave anon não tem permissão para criar tabelas).
- Não há sandbox de execução: o build na Vercel é a validação real do código gerado.
- Cada geração cria uma branch, mas não abre pull request automaticamente.

## Comandos úteis

```bash
npm run typecheck
npm run build
vercel --prod
```
