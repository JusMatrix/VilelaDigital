# Fase 1 — Especificação de Banco de Dados, Auth e RLS (Lovable Cloud)

> **Regra do repositório (`AGENTS.md`):** o schema e as migrações em `supabase/migrations/` são gerenciados pelo **Lovable Cloud**. Não crie arquivos de migração manualmente; use a especificação abaixo (ou o prompt pronto ao final) diretamente no editor do Lovable para provisionar as tabelas e políticas RLS.

---

## 1. Entidades da Fase 1 (Fundação & Multi-tenancy)

| Tabela | Escopo | Finalidade |
|---|---|---|
| `plans` | Global | Planos oficiais (`essencial`, `profissional`, `gestao`), limites de usuários, agentes, docs RAG, automações e cota mensal de IA. |
| `organizations` | Global | Cadastro empresarial (razão social, nome fantasia, CNPJ, segmento, status `prospect` → `cancelado`, fuso/horário, plano ativo, cota extra). |
| `profiles` | Global | Perfil do usuário vinculado 1:1 com `auth.users`, incluindo flag `is_superadmin` (acesso ao Modo Agência). |
| `memberships` | Multi-tenant | Vínculo `user_id ↔ organization_id` com papel RBAC (`org_admin`, `manager`, `operator`, `viewer`) e status (`active`, `invited`, `revoked`). |
| `implementation_projects` | Agência | Checklist e progresso do onboarding assistido de cada empresa cliente (5 etapas). |
| `audit_logs` | Global / Tenant | Trilha imutável de auditoria para ações sensíveis, alterações de permissão, suspensão de empresas e sessões de *impersonation* da agência. |

---

## 2. Schema SQL de Referência (PostgreSQL + RLS)

```sql
-- Enums de domínio (PRD v1.1)
create type public.plan_code as enum ('essencial', 'profissional', 'gestao');

create type public.organization_status as enum (
  'prospect',
  'em_negociacao',
  'implantacao',
  'ativo',
  'suspenso',
  'cancelado'
);

create type public.role_code as enum (
  'superadmin',
  'org_admin',
  'manager',
  'operator',
  'viewer'
);

create type public.membership_status as enum ('active', 'invited', 'revoked');

-- 1) Planos
create table public.plans (
  id uuid primary key default gen_random_uuid(),
  code public.plan_code unique not null,
  name text not null,
  description text not null,
  monthly_price_cents integer not null default 0,
  max_users integer not null,
  max_agents integer not null,
  max_kb_docs integer not null,
  max_automations integer not null,
  monthly_ai_executions integer not null,
  modules text[] not null default array['painel','crm','atendimento','agentes','automacoes','tarefas','integracoes','relatorios','configuracoes'],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2) Empresas (Tenants)
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  legal_name text not null,
  trade_name text not null,
  cnpj text,
  segment text not null,
  phone text,
  email text not null,
  website text,
  owner_name text not null,
  timezone text not null default 'America/Sao_Paulo',
  business_hours text not null default 'Seg a Sex, 08h às 18h',
  plan_code public.plan_code not null references public.plans(code),
  extra_ai_executions integer not null default 0,
  used_ai_executions integer not null default 0,
  status public.organization_status not null default 'implantacao',
  contracted_at date not null default current_date,
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- 3) Perfis de usuário (espelhando auth.users)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text unique not null,
  avatar_initials text not null,
  is_superadmin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4) Vínculos usuário <-> empresa (RBAC)
create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  invited_email text not null,
  invited_name text not null,
  role public.role_code not null check (role <> 'superadmin'),
  department text,
  status public.membership_status not null default 'invited',
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, invited_email)
);

-- 5) Projetos de implantação assistida
create table public.implementation_projects (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid unique not null references public.organizations(id) on delete cascade,
  owner_name text not null,
  current_step integer not null default 1 check (current_step between 1 and 5),
  checklist jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6) Auditoria (imutável)
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete set null,
  actor_id uuid references auth.users(id) on delete set null,
  actor_name text not null,
  actor_role public.role_code not null,
  action text not null,
  target_type text not null,
  target_id text,
  summary text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index idx_memberships_org on public.memberships(organization_id);
create index idx_memberships_user on public.memberships(user_id);
create index idx_audit_logs_org_created on public.audit_logs(organization_id, created_at desc);
```

---

## 3. Funções Auxiliares e Políticas RLS (Isolamento Multi-tenant)

```sql
-- Verifica se o usuário autenticado é Superadministrador da Agência
create or replace function public.is_superadmin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and is_superadmin = true
  );
$$;

-- Verifica se o usuário pertence à empresa ativa (e se a empresa não está suspensa/cancelada)
create or replace function public.is_org_member(target_org_id uuid)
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
      and o.deleted_at is null
      and o.status not in ('suspenso', 'cancelado')
  );
$$;

-- Verifica se o usuário tem papel administrativo na empresa
create or replace function public.is_org_admin(target_org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_superadmin() or exists (
    select 1
    from public.memberships m
    where m.organization_id = target_org_id
      and m.user_id = auth.uid()
      and m.status = 'active'
      and m.role = 'org_admin'
  );
$$;

-- Ativar RLS em todas as tabelas
alter table public.plans enable row level security;
alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.memberships enable row level security;
alter table public.implementation_projects enable row level security;
alter table public.audit_logs enable row level security;

-- Plans: leitura para autenticados; escrita apenas Superadmin
create policy "plans_select_authenticated" on public.plans
  for select to authenticated using (true);
create policy "plans_manage_superadmin" on public.plans
  for all to authenticated using (public.is_superadmin()) with check (public.is_superadmin());

-- Organizations: leitura para membros da própria empresa ou Superadmin; criação/suspensão apenas Superadmin
create policy "orgs_select_member_or_superadmin" on public.organizations
  for select to authenticated using (public.is_org_member(id));
create policy "orgs_insert_superadmin" on public.organizations
  for insert to authenticated with check (public.is_superadmin());
create policy "orgs_update_admin" on public.organizations
  for update to authenticated using (public.is_org_admin(id)) with check (public.is_org_admin(id));

-- Memberships: leitura para membros da empresa; escrita para org_admin ou Superadmin
create policy "memberships_select_org" on public.memberships
  for select to authenticated using (public.is_org_member(organization_id));
create policy "memberships_manage_admin" on public.memberships
  for all to authenticated using (public.is_org_admin(organization_id)) with check (public.is_org_admin(organization_id));

-- Implementation projects: leitura para membros da empresa; gestão para Superadmin
create policy "impl_select_org" on public.implementation_projects
  for select to authenticated using (public.is_org_member(organization_id));
create policy "impl_manage_superadmin" on public.implementation_projects
  for all to authenticated using (public.is_superadmin()) with check (public.is_superadmin());

-- Audit logs: leitura por org_admin da própria empresa ou Superadmin; apenas INSERT permitido (sem UPDATE/DELETE)
create policy "audit_select_admin" on public.audit_logs
  for select to authenticated using (
    public.is_superadmin() or (organization_id is not null and public.is_org_admin(organization_id))
  );
create policy "audit_insert_authenticated" on public.audit_logs
  for insert to authenticated with check (actor_id = auth.uid());
```

---

## 4. Prompt pronto para colar no Lovable

> Ative o Lovable Cloud (Supabase Auth + Postgres) e crie a migração da Fase 1 conforme o arquivo `docs/fase-1-schema-lovable.md`:
> 1. Crie os enums `plan_code`, `organization_status`, `role_code` e `membership_status`.
> 2. Crie as tabelas `plans`, `organizations`, `profiles`, `memberships`, `implementation_projects` e `audit_logs` com seus índices e chaves estrangeiras.
> 3. Crie o trigger de `auth.users` para popular `public.profiles` automaticamente no primeiro login e faça seed dos 3 planos oficiais (`essencial`, `profissional`, `gestao`).
> 4. Ative RLS em todas as tabelas com as funções `is_superadmin()`, `is_org_member(uuid)` e `is_org_admin(uuid)` garantindo isolamento estrito por `organization_id` e bloqueio de empresas com status `suspenso` ou `cancelado`.
> 5. Conecte o middleware `attachSupabaseAuth` em `src/start.ts` e substitua os métodos do repositório em `src/lib/foundation/store.ts` pelas queries reais do Supabase.
