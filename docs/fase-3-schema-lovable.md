# Fase 3 — Especificação de Banco de Dados e RLS: Atendimento, WhatsApp Oficial e Agentes IA (Lovable Cloud)

> **Regra do repositório (`AGENTS.md`):** não crie migrações manualmente em `supabase/migrations/` e mantenha `LOVABLE_API_KEY` e tokens da Meta exclusivamente no servidor (Secrets / Edge Functions / Server Functions). Use o schema e o prompt abaixo diretamente no editor do **Lovable**.

---

## 1. Entidades da Fase 3

| Tabela | Escopo | Finalidade |
|---|---|---|
| `integrations` | Multi-tenant | Conexões por empresa (WhatsApp Cloud API oficial, webhooks, e-mail), metadados públicos, status e último teste (tokens em cofre/segredo do servidor). |
| `whatsapp_templates` | Multi-tenant | Templates HSM sincronizados da Meta para envios proativos do Agente SDR ou fora da janela de 24h. |
| `conversations` | Multi-tenant | Caixa de entrada unificada (7 status oficiais, controle de janela 24h, pausa automática da IA, resumo e motivo de handoff). |
| `messages` | Multi-tenant | Mensagens (`cliente`, `agente`, `humano`, `nota_interna`), status de entrega e `external_id` idempotente. |
| `knowledge_bases` / `documents` / `document_chunks` | Multi-tenant | Base de conhecimento (PDF, DOCX, TXT, MD, FAQ até 10 MB) e embeddings vetoriais (`pgvector`) filtrados por `organization_id`. |
| `agents` / `agent_versions` | Multi-tenant | Agentes por departamento, autonomia (`assistido`, `supervisionado`, `autonomo_limitado`) e versões imutáveis para rollback. |
| `agent_executions` | Multi-tenant | Log completo de execuções (entrada, saída, fontes RAG, ferramentas, tokens, custo, latência, status incluindo `bloqueado_cota`). |
| `approval_requests` | Multi-tenant | Fila unificada *Human-in-the-Loop* com TTL e fallback seguro (expira sem executar). |

---

## 2. Schema SQL de Referência (PostgreSQL + pgvector + RLS)

```sql
create extension if not exists vector;

create type public.conversation_channel as enum ('whatsapp', 'instagram', 'site', 'email');
create type public.conversation_status as enum (
  'nova',
  'em_atendimento_ia',
  'aguardando_cliente',
  'aguardando_humano',
  'em_atendimento_humano',
  'resolvida',
  'encerrada'
);
create type public.message_sender as enum ('cliente', 'agente', 'humano', 'nota_interna');
create type public.delivery_status as enum ('enviando', 'enviada', 'entregue', 'lida', 'falhou');
create type public.autonomy_level as enum ('assistido', 'supervisionado', 'autonomo_limitado');
create type public.execution_status as enum ('sucesso', 'aguardando_aprovacao', 'erro', 'bloqueado_cota');
create type public.approval_status as enum ('pendente', 'aprovada', 'editada_e_aprovada', 'rejeitada', 'expirada');

-- 1) Integrações por empresa (credenciais sensíveis referenciadas via secret_ref no servidor)
create table public.integrations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  provider text not null, -- 'whatsapp_cloud_api' | 'webhook' | 'email_transactional'
  display_name text not null,
  status text not null default 'desconectado', -- 'conectado' | 'desconectado' | 'erro'
  config jsonb not null default '{}'::jsonb, -- waba_id, phone_number_id, display_phone (SEM tokens)
  secret_ref text,
  last_tested_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, provider)
);

-- 2) Templates HSM (Meta WhatsApp Cloud API)
create table public.whatsapp_templates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  category text not null, -- 'UTILITY' | 'MARKETING'
  language text not null default 'pt_BR',
  body text not null,
  status text not null default 'aprovado', -- 'aprovado' | 'em_analise' | 'rejeitado'
  created_at timestamptz not null default now(),
  unique (organization_id, name, language)
);

-- 3) Conversas
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  contact_id uuid references public.contacts(id) on delete set null,
  contact_name text not null,
  contact_phone_e164 text,
  channel public.conversation_channel not null default 'whatsapp',
  status public.conversation_status not null default 'em_atendimento_ia',
  assignee_name text,
  ai_paused boolean not null default false,
  window_expires_at timestamptz,
  handoff_summary text,
  handoff_reason text,
  previous_agent_name text,
  unread_count integer not null default 0,
  last_message_preview text,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4) Mensagens (com external_id para idempotência de webhooks Meta)
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender public.message_sender not null,
  sender_name text not null,
  body text not null,
  template_name text,
  delivery_status public.delivery_status not null default 'entregue',
  external_id text,
  created_at timestamptz not null default now()
);

create unique index idx_messages_org_external_id
  on public.messages(organization_id, external_id)
  where external_id is not null;

-- 5) Base de conhecimento (RAG)
create table public.documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null,
  category text not null default 'Geral',
  format text not null, -- 'PDF' | 'DOCX' | 'TXT' | 'MD' | 'FAQ'
  size_bytes integer not null check (size_bytes <= 10485760), -- max 10 MB
  scope_agent_id uuid, -- null = compartilhado por toda a empresa
  storage_path text,
  content_text text not null,
  status text not null default 'indexado', -- 'processando' | 'indexado' | 'erro'
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.document_chunks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  chunk_index integer not null,
  content text not null,
  embedding vector(1536),
  created_at timestamptz not null default now()
);

-- 6) Agentes e Versionamento Imutável
create table public.agents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  department text not null,
  description text not null,
  autonomy public.autonomy_level not null default 'supervisionado',
  active boolean not null default false,
  current_version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.agent_versions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  agent_id uuid not null references public.agents(id) on delete cascade,
  version integer not null,
  model text not null,
  temperature numeric(3,2) not null default 0.30,
  system_prompt text not null,
  tools text[] not null default '{}',
  changelog text not null,
  published_by text not null,
  created_at timestamptz not null default now(),
  unique (agent_id, version)
);

-- 7) Execuções de Agentes (monitoramento + custo + fontes)
create table public.agent_executions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  agent_id uuid not null references public.agents(id) on delete cascade,
  agent_version integer not null,
  trigger_source text not null, -- 'whatsapp' | 'crm' | 'sandbox' | 'automacao'
  input_text text not null,
  output_text text not null,
  cited_sources text[] not null default '{}',
  tools_used text[] not null default '{}',
  status public.execution_status not null,
  duration_ms integer not null default 0,
  tokens_used integer not null default 0,
  estimated_cost_brl numeric(10,4) not null default 0,
  created_at timestamptz not null default now()
);

-- 8) Aprovações Pendentes (Human-in-the-Loop)
create table public.approval_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  agent_id uuid not null references public.agents(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete set null,
  action_label text not null,
  proposed_content text not null,
  final_content text,
  status public.approval_status not null default 'pendente',
  expires_at timestamptz not null,
  reviewed_by text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index idx_conversations_org_status on public.conversations(organization_id, status, last_message_at desc);
create index idx_agent_executions_org_created on public.agent_executions(organization_id, created_at desc);
create index idx_approval_requests_org_status on public.approval_requests(organization_id, status);
```

---

## 3. Políticas RLS e Segurança de IA

- Todas as tabelas acima ativam `row level security` com `is_org_member(organization_id)` para `SELECT` e `can_write_org(organization_id)` (ou `is_org_admin(organization_id)` para `integrations`) para mutações.
- Toda chamada de modelo de IA ocorre exclusivamente via **Server Functions / Edge Functions** usando **Lovable AI Gateway** (`LOVABLE_API_KEY` em Secrets), validando antes da execução se `organizations.used_ai_executions < plans.monthly_ai_executions + organizations.extra_ai_executions`.
- Quando o consumo atinge **100%**, a função grava `status = 'bloqueado_cota'` em `agent_executions`, pausa o agente na conversa e move a conversa para `aguardando_humano`.

---

## 4. Prompt pronto para colar no Lovable

> Crie a migração da Fase 3 no Lovable Cloud conforme `docs/fase-3-schema-lovable.md`:
> 1. Habilite a extensão `vector` (`pgvector`) e crie os enums e tabelas `integrations`, `whatsapp_templates`, `conversations`, `messages`, `documents`, `document_chunks`, `agents`, `agent_versions`, `agent_executions` e `approval_requests`.
> 2. Aplique RLS estrito por `organization_id` em todas as tabelas (restringindo `integrations` a `is_org_admin`).
> 3. Crie o endpoint/server function de webhook da WhatsApp Cloud API oficial com verificação de assinatura, deduplicação por `external_id` e atualização de `window_expires_at = now() + interval '24 hours'`.
> 4. Crie a server function de execução de agentes usando o Lovable AI Gateway (server-side) com busca RAG filtrada por `organization_id`, verificação prévia da cota 80%/100% e gravação em `agent_executions` e `approval_requests`.
