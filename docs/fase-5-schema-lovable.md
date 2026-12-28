# Fase 5 — Especificação de Banco de Dados e RLS: Monetização, Margem e Suporte (Lovable Cloud)

> **Regra do repositório (`AGENTS.md`):** não crie arquivos em `supabase/migrations/` manualmente e mantenha chaves de gateway de pagamento (Asaas, Pagar.me ou Stripe Brasil) exclusivamente nos Secrets do servidor (Lovable Cloud). Use o schema e o prompt abaixo no editor do **Lovable**.

---

## 1. Entidades da Fase 5

| Tabela | Escopo | Finalidade |
|---|---|---|
| `subscriptions` | Multi-tenant | Assinatura ativa da empresa (plano, ciclo, valor mensal, taxa de implantação, status de adimplência e referência do gateway BR). |
| `invoices` | Multi-tenant | Faturas de mensalidade, implantação ou pacote extra de IA com controle de vencimento, pagamento e inadimplência. |
| `client_costs` | Agência | Custos operacionais mensais por empresa (consumo de IA, mensageria WhatsApp, infra/storage) para cálculo de margem bruta. |
| `support_tickets` | Agência / Tenant | Chamados de suporte abertos por clientes ou pela agência com categoria, prioridade, SLA e timestamps de resposta/resolução. |
| `support_ticket_comments` | Agência / Tenant | Histórico de mensagens do chamado com flag `is_internal` (notas internas da agência ocultas aos clientes via RLS). |

---

## 2. Schema SQL de Referência (PostgreSQL + RLS)

```sql
create type public.billing_status as enum ('ativa', 'pendente', 'inadimplente', 'suspensa', 'cancelada');
create type public.invoice_kind as enum ('mensalidade', 'implantacao', 'pacote_ia');
create type public.invoice_status as enum ('aberta', 'paga', 'atrasada', 'cancelada');
create type public.ticket_priority as enum ('baixa', 'media', 'alta', 'critica');
create type public.ticket_status as enum ('aberto', 'em_analise', 'aguardando_cliente', 'resolvido', 'encerrado');

-- 1) Assinaturas
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid unique not null references public.organizations(id) on delete cascade,
  plan_code public.plan_code not null references public.plans(code),
  billing_cycle text not null default 'mensal', -- 'mensal' | 'anual'
  status public.billing_status not null default 'ativa',
  gateway_provider text not null default 'asaas', -- 'asaas' | 'pagarme' | 'stripe_br' | 'manual'
  external_subscription_id text,
  monthly_amount_cents integer not null default 0,
  setup_fee_cents integer not null default 0,
  next_billing_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2) Faturas
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  subscription_id uuid references public.subscriptions(id) on delete set null,
  kind public.invoice_kind not null,
  description text not null,
  amount_cents integer not null check (amount_cents >= 0),
  due_date date not null,
  paid_at timestamptz,
  status public.invoice_status not null default 'aberta',
  external_invoice_id text,
  payment_url text,
  created_at timestamptz not null default now()
);

-- 3) Custos operacionais mensais por cliente (visão exclusiva da Agência)
create table public.client_costs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  reference_month text not null, -- YYYY-MM
  ai_cost_cents integer not null default 0,
  whatsapp_cost_cents integer not null default 0,
  infra_cost_cents integer not null default 0,
  updated_at timestamptz not null default now(),
  unique (organization_id, reference_month)
);

-- 4) Chamados de suporte
create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  subject text not null,
  description text not null,
  category text not null default 'tecnico', -- 'tecnico' | 'ia_agente' | 'whatsapp' | 'financeiro' | 'implantacao'
  priority public.ticket_priority not null default 'media',
  status public.ticket_status not null default 'aberto',
  requester_name text not null,
  assignee_name text not null default 'Equipe Ecossistema IA',
  sla_hours integer not null default 12,
  first_response_at timestamptz,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5) Comentários em chamados (notas internas isoladas via RLS)
create table public.support_ticket_comments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  ticket_id uuid not null references public.support_tickets(id) on delete cascade,
  author_name text not null,
  author_role public.role_code not null,
  body text not null,
  is_internal boolean not null default false,
  created_at timestamptz not null default now()
);

create index idx_invoices_org_status on public.invoices(organization_id, status, due_date desc);
create index idx_tickets_org_status on public.support_tickets(organization_id, status, priority);
```

---

## 3. Políticas RLS (Proteção de Margem e Notas Internas)

- `client_costs`: acesso **exclusivo para `is_superadmin()`** (clientes nunca visualizam custos internos ou margem da agência).
- `subscriptions` e `invoices`: leitura para `is_org_admin(organization_id)` ou `is_superadmin()`; escrita apenas `is_superadmin()` (e webhooks autenticados do gateway de pagamento).
- `support_tickets`: leitura e abertura para `is_org_member(organization_id)`; encerramento/atribuição global para `is_superadmin()`.
- `support_ticket_comments`: `SELECT` exige `is_superadmin() OR (is_org_member(organization_id) AND is_internal = false)` — garantindo no banco que notas internas da agência nunca vazem para o cliente.

---

## 4. Prompt pronto para colar no Lovable

> Crie a migração da Fase 5 no Lovable Cloud conforme `docs/fase-5-schema-lovable.md`:
> 1. Crie os enums `billing_status`, `invoice_kind`, `invoice_status`, `ticket_priority` e `ticket_status`.
> 2. Crie as tabelas `subscriptions`, `invoices`, `client_costs`, `support_tickets` e `support_ticket_comments`.
> 3. Aplique RLS garantindo que `client_costs` seja acessível apenas por `is_superadmin()` e que comentários com `is_internal = true` sejam ocultos de clientes.
> 4. Adicione webhook server-side do gateway de pagamento escolhido (Asaas / Pagar.me / Stripe BR) para conciliar `invoices.status` e atualizar `subscriptions.status` automaticamente.
> 5. Conecte `src/lib/agency/store.ts` às queries reais do Supabase.
