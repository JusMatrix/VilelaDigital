# Fase 2 — Especificação de Banco de Dados e RLS: Operação Comercial (Lovable Cloud)

> **Regra do repositório (`AGENTS.md`):** não crie migrações manualmente em `supabase/migrations/`. Utilize o schema abaixo (e o prompt pronto ao final) diretamente no editor do **Lovable** após provisionar a Fase 1.

---

## 1. Entidades da Fase 2

| Tabela | Escopo | Finalidade |
|---|---|---|
| `contacts` | Multi-tenant | Contatos comerciais com telefone normalizado E.164, e-mail, opt-in LGPD, tags e detecção de duplicidade por empresa. |
| `pipeline_stages` | Multi-tenant | Etapas configuráveis do funil por empresa (padrão com as 9 etapas do PRD v1.1). |
| `deals` | Multi-tenant | Oportunidades do funil (leads entram na etapa `Novo lead`), valor BRL, score 0–100 e motivo obrigatório ao marcar como `Perdido`. |
| `deal_activities` | Multi-tenant | Timeline de eventos da oportunidade (mudança de etapa, notas manuais, tarefas e interações). |
| `tasks` | Multi-tenant | Tarefas humanas e automatizadas com prioridade, prazo, 5 status e vínculo opcional a contato/oportunidade/conversa. |
| `task_comments` | Multi-tenant | Comentários e acompanhamento em cada tarefa. |

---

## 2. Schema SQL de Referência (PostgreSQL + RLS)

```sql
create type public.stage_kind as enum ('initial', 'open', 'won', 'lost');
create type public.task_priority as enum ('baixa', 'media', 'alta', 'urgente');
create type public.task_status as enum ('a_fazer', 'em_andamento', 'aguardando', 'concluida', 'cancelada');
create type public.task_origin as enum ('manual', 'automacao', 'agente_ia');

-- 1) Contatos
create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  phone_e164 text,
  email text,
  company_name text,
  job_title text,
  source text not null default 'Manual',
  owner_name text not null,
  tags text[] not null default '{}',
  lgpd_opt_in boolean not null default false,
  notes text,
  last_interaction_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create unique index idx_contacts_org_email
  on public.contacts (organization_id, lower(email))
  where email is not null and deleted_at is null;

create unique index idx_contacts_org_phone
  on public.contacts (organization_id, phone_e164)
  where phone_e164 is not null and deleted_at is null;

-- 2) Etapas configuráveis do funil
create table public.pipeline_stages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  slug text not null,
  name text not null,
  kind public.stage_kind not null default 'open',
  position integer not null,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  unique (organization_id, slug)
);

-- 3) Oportunidades (Deals / Leads)
create table public.deals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  contact_id uuid not null references public.contacts(id) on delete restrict,
  stage_id uuid not null references public.pipeline_stages(id) on delete restrict,
  title text not null,
  company_name text not null,
  value_cents integer not null default 0 check (value_cents >= 0),
  score integer not null default 50 check (score between 0 and 100),
  source text not null default 'Manual',
  interest text,
  owner_name text not null,
  tags text[] not null default '{}',
  loss_reason text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- 4) Timeline de atividades do Deal
create table public.deal_activities (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  deal_id uuid not null references public.deals(id) on delete cascade,
  type text not null, -- 'stage_change' | 'note' | 'task' | 'agent' | 'created'
  actor_name text not null,
  content text not null,
  created_at timestamptz not null default now()
);

-- 5) Tarefas
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null,
  description text,
  assignee_name text not null,
  department text not null default 'Comercial',
  priority public.task_priority not null default 'media',
  status public.task_status not null default 'a_fazer',
  origin public.task_origin not null default 'manual',
  due_date date not null,
  deal_id uuid references public.deals(id) on delete set null,
  contact_id uuid references public.contacts(id) on delete set null,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- 6) Comentários em tarefas
create table public.task_comments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,
  author_name text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create index idx_deals_org_stage on public.deals(organization_id, stage_id) where deleted_at is null;
create index idx_deal_activities_deal on public.deal_activities(deal_id, created_at desc);
create index idx_tasks_org_status_due on public.tasks(organization_id, status, due_date) where deleted_at is null;
```

---

## 3. Políticas RLS (Isolamento por `organization_id`)

```sql
alter table public.contacts enable row level security;
alter table public.pipeline_stages enable row level security;
alter table public.deals enable row level security;
alter table public.deal_activities enable row level security;
alter table public.tasks enable row level security;
alter table public.task_comments enable row level security;

-- Helper para escrita comercial (exclui papel viewer)
create or replace function public.can_write_org(target_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_superadmin() or exists (
    select 1
    from public.memberships m
    join public.organizations o on o.id = m.organization_id
    where m.organization_id = target_org_id
      and m.user_id = auth.uid()
      and m.status = 'active'
      and m.role in ('org_admin', 'manager', 'operator')
      and o.deleted_at is null
      and o.status not in ('suspenso', 'cancelado')
  );
$$;

-- Leitura para membros ativos da empresa; escrita apenas para papéis com permissão (não-viewer)
create policy "contacts_select" on public.contacts for select to authenticated using (public.is_org_member(organization_id));
create policy "contacts_write" on public.contacts for all to authenticated using (public.can_write_org(organization_id)) with check (public.can_write_org(organization_id));

create policy "stages_select" on public.pipeline_stages for select to authenticated using (public.is_org_member(organization_id));
create policy "stages_write" on public.pipeline_stages for all to authenticated using (public.is_org_admin(organization_id)) with check (public.is_org_admin(organization_id));

create policy "deals_select" on public.deals for select to authenticated using (public.is_org_member(organization_id));
create policy "deals_write" on public.deals for all to authenticated using (public.can_write_org(organization_id)) with check (public.can_write_org(organization_id));

create policy "deal_activities_select" on public.deal_activities for select to authenticated using (public.is_org_member(organization_id));
create policy "deal_activities_write" on public.deal_activities for insert to authenticated with check (public.can_write_org(organization_id));

create policy "tasks_select" on public.tasks for select to authenticated using (public.is_org_member(organization_id));
create policy "tasks_write" on public.tasks for all to authenticated using (public.can_write_org(organization_id)) with check (public.can_write_org(organization_id));

create policy "task_comments_select" on public.task_comments for select to authenticated using (public.is_org_member(organization_id));
create policy "task_comments_write" on public.task_comments for insert to authenticated with check (public.can_write_org(organization_id));
```

---

## 4. Prompt pronto para colar no Lovable

> Crie a migração da Fase 2 no Lovable Cloud conforme `docs/fase-2-schema-lovable.md`:
> 1. Crie os enums `stage_kind`, `task_priority`, `task_status` e `task_origin`.
> 2. Crie as tabelas `contacts`, `pipeline_stages`, `deals`, `deal_activities`, `tasks` e `task_comments` com índices de unicidade parcial (e-mail e telefone E.164 por empresa) e isolamento por `organization_id`.
> 3. Crie um trigger ao inserir uma nova `organization` para popular automaticamente as 9 etapas padrão em `pipeline_stages` (`Novo lead` até `Ganho`/`Perdido`).
> 4. Ative RLS em todas as tabelas com `is_org_member(organization_id)` para leitura e `can_write_org(organization_id)` para escrita (bloqueando papel `viewer`).
> 5. Conecte `src/lib/commercial/store.ts` às queries reais do Supabase.
