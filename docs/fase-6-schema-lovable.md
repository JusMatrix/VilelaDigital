# Fase 6 — Especificação de Banco de Dados e RLS: Expansão (Lovable Cloud)

> **Regra do repositório (`AGENTS.md`):** não crie arquivos em `supabase/migrations/` manualmente e mantenha credenciais OAuth (Google Calendar / ERPs) exclusivamente nos Secrets do servidor. Utilize o schema e o prompt abaixo no editor do **Lovable**.

---

## 1. Entidades da Fase 6

| Tabela | Escopo | Finalidade |
|---|---|---|
| `brand_profiles` | Multi-tenant | Perfil de marca (público-alvo, tom de voz, proposta de valor e produtos) usado nos prompts dos agentes de Marketing. |
| `marketing_contents` | Multi-tenant | Peças geradas por IA (posts, roteiros, campanhas WhatsApp, e-mails) com fluxo obrigatório de aprovação humana e agendamento editorial. |
| `agent_templates` | Global | Catálogo do **Marketplace de Agentes** (Copywriter, Social Media, Analista Comercial, Analista de Gestão, Assistente Operacional, Agente Diretor). |
| `director_briefings` | Multi-tenant | Planos multiagente gerados pelo **Agente Diretor**, separando fatos registrados, inferências, recomendações e delegações. |
| `whitelabel_settings` | Multi-tenant | Personalização de marca por empresa/parceiro (nome exibido, domínio customizado, logo e status ativo). |
| `calendar_connections` | Multi-tenant | Conexão OAuth server-side com Google Calendar para agendamento autônomo pelo Agente SDR. |

---

## 2. Schema SQL de Referência (PostgreSQL + RLS)

```sql
create type public.content_type as enum ('post_instagram', 'roteiro_video', 'campanha_whatsapp', 'email_marketing');
create type public.content_status as enum ('rascunho', 'aguardando_aprovacao', 'aprovado', 'agendado', 'publicado', 'rejeitado');

-- 1) Perfil de marca para Marketing IA
create table public.brand_profiles (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid unique not null references public.organizations(id) on delete cascade,
  target_audience text not null,
  tone_of_voice text not null,
  value_proposition text not null,
  products_summary text not null,
  updated_at timestamptz not null default now()
);

-- 2) Conteúdos e calendário editorial (com aprovação humana)
create table public.marketing_contents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null,
  content_type public.content_type not null,
  channel text not null,
  objective text not null,
  copy_text text not null,
  status public.content_status not null default 'aguardando_aprovacao',
  scheduled_for date,
  generated_by_agent text not null default 'Copywriter IA',
  reviewed_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3) Marketplace global de agentes
create table public.agent_templates (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  department text not null,
  description text not null,
  recommended_autonomy public.autonomy_level not null default 'supervisionado',
  default_model text not null default 'google/gemini-2.5-flash',
  default_prompt text not null,
  default_tools text[] not null default '{}',
  is_multiagent boolean not null default false,
  created_at timestamptz not null default now()
);

-- 4) Orquestrações do Agente Diretor
create table public.director_briefings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  goal text not null,
  facts text[] not null default '{}',
  inferences text[] not null default '{}',
  recommendations text[] not null default '{}',
  delegations jsonb not null default '[]'::jsonb,
  created_by text not null,
  created_at timestamptz not null default now()
);

-- 5) White Label
create table public.whitelabel_settings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid unique not null references public.organizations(id) on delete cascade,
  enabled boolean not null default false,
  brand_name text not null,
  custom_domain text,
  support_email text,
  updated_at timestamptz not null default now()
);

-- 6) Conexões de Agenda (Google Calendar)
create table public.calendar_connections (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid unique not null references public.organizations(id) on delete cascade,
  provider text not null default 'google_calendar',
  connected_email text,
  status text not null default 'desconectado',
  secret_ref text,
  updated_at timestamptz not null default now()
);
```

---

## 3. Políticas RLS

- `brand_profiles`, `marketing_contents`, `director_briefings`: leitura por `is_org_member(organization_id)`, escrita por `can_write_org(organization_id)`.
- `agent_templates`: leitura global para autenticados; gestão exclusiva de `is_superadmin()`.
- `whitelabel_settings` e `calendar_connections`: leitura por `is_org_member(organization_id)`, gestão exclusiva por `is_org_admin(organization_id)` ou `is_superadmin()`.

---

## 4. Prompt pronto para colar no Lovable

> Crie a migração da Fase 6 no Lovable Cloud conforme `docs/fase-6-schema-lovable.md`:
> 1. Crie os enums `content_type` e `content_status` e as tabelas `brand_profiles`, `marketing_contents`, `agent_templates`, `director_briefings`, `whitelabel_settings` e `calendar_connections`.
> 2. Aplique RLS por `organization_id` em todas as tabelas multi-tenant e faça seed dos 6 templates do Marketplace em `agent_templates`.
> 3. Conecte a geração de copy de Marketing e o Agente Diretor ao Lovable AI Gateway (server-side) e o OAuth do Google Calendar via conector nativo / Secrets do Lovable.
