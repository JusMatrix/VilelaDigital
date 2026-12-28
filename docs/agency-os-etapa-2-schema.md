# Agency OS — Etapa 2 (Comercial): Schema Relacional e Regras de Negócio

> **Nota Lovable (`AGENTS.md`):** Aplicar este DDL via **Lovable Cloud / Supabase** após a Etapa 1 (`docs/agency-os-etapa-1-schema.md`).

---

## 1. Entidades da Etapa 2

- `leads` — Empresas prospectadas com diagnóstico comercial, pontuação (0–100), prioridade e anti-duplicidade.
- `lead_analyses` — Diagnósticos comerciais com fonte, data e evidência (sem inventar dados).
- `opportunities` — Oportunidades do CRM Comercial (10 etapas configuráveis, implantação + recorrência, probabilidade, previsão e próxima ação).
- `commercial_activities` — Histórico cronológico de interações, ligações, reuniões e mudanças de etapa.
- `services` — Catálogo de serviços da agência (13 categorias iniciais + customizáveis).
- `packages` e `package_items` — Pacotes comerciais com cálculo automático de implantação, mensalidade, custo e margem.
- `proposals`, `proposal_versions` e `proposal_items` — Construtor de propostas versionado, vinculado à oportunidade.
- `contracts` e `contract_items` — Contratos formais com controle de ativação idempotente (`activation_executed_at`).

## 2. DDL SQL de Referência

```sql
CREATE TABLE public.leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  company_name text NOT NULL,
  trade_name text NOT NULL DEFAULT '',
  legal_name text NOT NULL DEFAULT '',
  cnpj text,
  segment text NOT NULL DEFAULT '',
  city text NOT NULL DEFAULT '',
  state_uf text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  whatsapp text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  website text NOT NULL DEFAULT '',
  instagram text NOT NULL DEFAULT '',
  google_profile text NOT NULL DEFAULT '',
  contact_name text NOT NULL DEFAULT '',
  source text NOT NULL DEFAULT 'Manual',
  owner_name text NOT NULL DEFAULT '',
  digital_presence text NOT NULL DEFAULT 'nao_verificado',
  suggested_services text[] NOT NULL DEFAULT '{}',
  score integer NOT NULL DEFAULT 0 CHECK (score BETWEEN 0 AND 100),
  priority text NOT NULL DEFAULT 'media' CHECK (priority IN ('baixa','media','alta')),
  next_action text NOT NULL DEFAULT '',
  follow_up_date date,
  notes text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'ativo' CHECK (status IN ('ativo','convertido','arquivado')),
  converted_opportunity_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.lead_analyses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  lead_id uuid NOT NULL REFERENCES public.leads(id) ON DELETE CASCADE,
  category text NOT NULL,
  evidence text NOT NULL,
  source text NOT NULL,
  analyzed_at date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  name text NOT NULL,
  category text NOT NULL,
  description text NOT NULL DEFAULT '',
  setup_price_brl numeric(12,2) NOT NULL DEFAULT 0,
  monthly_price_brl numeric(12,2) NOT NULL DEFAULT 0,
  estimated_cost_brl numeric(12,2) NOT NULL DEFAULT 0,
  estimated_hours numeric(8,2) NOT NULL DEFAULT 0,
  delivery_days integer NOT NULL DEFAULT 15,
  deliverables text NOT NULL DEFAULT '',
  deliverables_qty integer NOT NULL DEFAULT 1,
  frequency text NOT NULL DEFAULT 'mensal',
  revision_limit integer NOT NULL DEFAULT 2,
  department text NOT NULL DEFAULT 'Operacional',
  project_template text NOT NULL DEFAULT '',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  commercial_terms text NOT NULL DEFAULT '',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.package_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  package_id uuid NOT NULL REFERENCES public.packages(id) ON DELETE CASCADE,
  service_id uuid NOT NULL REFERENCES public.services(id) ON DELETE RESTRICT,
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity > 0)
);

CREATE TABLE public.opportunities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  lead_id uuid REFERENCES public.leads(id) ON DELETE SET NULL,
  company_name text NOT NULL,
  contact_name text NOT NULL DEFAULT '',
  owner_name text NOT NULL,
  source text NOT NULL DEFAULT 'Prospecção',
  stage_slug text NOT NULL DEFAULT 'novo_lead',
  interested_services text[] NOT NULL DEFAULT '{}',
  setup_value_brl numeric(12,2) NOT NULL DEFAULT 0,
  recurring_value_brl numeric(12,2) NOT NULL DEFAULT 0,
  probability integer NOT NULL DEFAULT 20 CHECK (probability BETWEEN 0 AND 100),
  expected_close_date date,
  next_action text NOT NULL DEFAULT '',
  loss_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  opportunity_id uuid NOT NULL REFERENCES public.opportunities(id) ON DELETE CASCADE,
  code text NOT NULL,
  title text NOT NULL,
  version integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'rascunho',
  discount_pct numeric(5,2) NOT NULL DEFAULT 0,
  setup_total_brl numeric(12,2) NOT NULL DEFAULT 0,
  monthly_total_brl numeric(12,2) NOT NULL DEFAULT 0,
  payment_terms text NOT NULL DEFAULT '',
  valid_until date,
  execution_deadline text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.contracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  proposal_id uuid REFERENCES public.proposals(id) ON DELETE SET NULL,
  contract_number text NOT NULL,
  client_name text NOT NULL,
  scope_summary text NOT NULL DEFAULT '',
  start_date date NOT NULL,
  end_date date NOT NULL,
  setup_value_brl numeric(12,2) NOT NULL DEFAULT 0,
  monthly_value_brl numeric(12,2) NOT NULL DEFAULT 0,
  billing_day integer NOT NULL DEFAULT 10 CHECK (billing_day BETWEEN 1 AND 28),
  periodicity text NOT NULL DEFAULT 'mensal',
  adjustment_index text NOT NULL DEFAULT 'IPCA anual',
  cancellation_terms text NOT NULL DEFAULT '',
  owner_name text NOT NULL,
  status text NOT NULL DEFAULT 'rascunho',
  activation_executed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (agency_id, contract_number)
);
```
