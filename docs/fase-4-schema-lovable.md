# Fase 4 — Especificação de Banco de Dados e RLS: Automações, Notificações e Alertas (Lovable Cloud)

> **Regra do repositório (`AGENTS.md`):** não crie arquivos manualmente em `supabase/migrations/`. Utilize o schema e o prompt pronto ao final diretamente no editor do **Lovable**.

---

## 1. Entidades da Fase 4

| Tabela | Escopo | Finalidade |
|---|---|---|
| `workflows` | Multi-tenant | Fluxos automáticos (gatilho, condição simples, ação, status ativo/pausado e contador de execuções) respeitando `plans.max_automations`. |
| `workflow_executions` | Multi-tenant | Histórico de execuções com **idempotência obrigatória** (`idempotency_key`), tentativas, erro e reprocessamento controlado. |
| `notifications` | Multi-tenant | Central de notificações in-app + registro de disparo de e-mail transacional para alertas críticos. |
| `alert_rules` | Multi-tenant | Regras configuráveis de monitoramento operacional por empresa (cota IA, tarefas atrasadas, erros de agente). |

---

## 2. Schema SQL de Referência (PostgreSQL + RLS)

```sql
create type public.workflow_exec_status as enum (
  'sucesso',
  'erro',
  'duplicado_ignorado',
  'bloqueado_cota'
);
create type public.notification_severity as enum ('info', 'warning', 'critical');

-- 1) Fluxos de automação
create table public.workflows (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  trigger_event text not null,
  condition_field text,
  condition_operator text not null default 'always', -- 'always' | 'equals' | 'contains' | 'gte'
  condition_value text,
  action_type text not null,
  action_label text not null,
  requires_ai boolean not null default false,
  active boolean not null default true,
  runs_count integer not null default 0,
  last_run_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2) Histórico de execuções com idempotência obrigatória
create table public.workflow_executions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  workflow_id uuid not null references public.workflows(id) on delete cascade,
  idempotency_key text not null,
  status public.workflow_exec_status not null,
  attempts integer not null default 1,
  payload jsonb not null default '{}'::jsonb,
  result_summary text not null,
  error_message text,
  duration_ms integer not null default 0,
  created_at timestamptz not null default now()
);

-- Impede reexecução duplicada de um mesmo evento bem-sucedido no mesmo workflow
create unique index idx_workflow_exec_idempotency
  on public.workflow_executions (organization_id, workflow_id, idempotency_key)
  where status = 'sucesso';

-- 3) Central de notificações (in-app + e-mail crítico)
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  recipient_user_id uuid references public.profiles(id) on delete cascade,
  category text not null, -- 'cota_ia' | 'aprovacao' | 'automacao' | 'atendimento' | 'tarefa' | 'integracao'
  severity public.notification_severity not null default 'info',
  title text not null,
  message text not null,
  target_route text not null default '/',
  email_dispatched boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

-- 4) Regras configuráveis de alertas
create table public.alert_rules (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  metric_key text not null, -- 'quota_80' | 'quota_100' | 'overdue_tasks' | 'agent_error_rate'
  label text not null,
  threshold integer not null,
  notify_email boolean not null default true,
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  unique (organization_id, metric_key)
);

create index idx_workflows_org on public.workflows(organization_id, active);
create index idx_workflow_exec_org_created on public.workflow_executions(organization_id, created_at desc);
create index idx_notifications_org_unread on public.notifications(organization_id, created_at desc) where read_at is null;
```

---

## 3. Políticas RLS

- Ativar `row level security` em todas as 4 tabelas:
  - `workflows` e `workflow_executions`: leitura com `is_org_member(organization_id)`, gestão com `can_write_org(organization_id)`.
  - `notifications`: leitura e marcação de leitura para membros da `organization_id` (filtrando por `recipient_user_id = auth.uid()` ou `recipient_user_id is null` para notificações da empresa).
  - `alert_rules`: leitura por `is_org_member(organization_id)` e gestão por `is_org_admin(organization_id)`.

---

## 4. Prompt pronto para colar no Lovable

> Crie a migração da Fase 4 no Lovable Cloud conforme `docs/fase-4-schema-lovable.md`:
> 1. Crie os enums `workflow_exec_status` e `notification_severity` e as tabelas `workflows`, `workflow_executions`, `notifications` e `alert_rules`.
> 2. Adicione o índice único parcial `idx_workflow_exec_idempotency` em `(organization_id, workflow_id, idempotency_key) where status = 'sucesso'` para garantir idempotência de webhooks e eventos.
> 3. Aplique RLS por `organization_id` em todas as tabelas e crie a server function de disparo de automações com validação de cota 100% e envio de e-mail transacional para alertas `critical`.
> 4. Conecte `src/lib/automation/store.ts` às queries reais do Supabase.
