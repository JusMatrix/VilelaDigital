# Agency OS — Etapa 4 (Financeiro): Schema Relacional

> **Nota Lovable (`AGENTS.md`):** Aplicar este DDL via **Lovable Cloud / Supabase** após a Etapa 3 (`docs/agency-os-etapa-3-schema.md`).

---

## 1. Entidades da Etapa 4

- `financial_categories` e `cost_centers` — Plano de contas gerencial e centros de custo (Operacional, Comercial, Marketing, Administrativo, IA/Infra).
- `receivables` e `payments` — Contas a receber com suporte a **múltiplos pagamentos parciais**, estornos, flag `is_media_pass_through` (separação de repasse de mídia da receita própria) e índice único para evitar duplicidade de cobranças recorrentes.
- `payables` — Contas a pagar separadas em `custo_direto` vs. `despesa_indireta`, com competência, vencimento, liquidação e comprovante.
- `commissions` — Comissões comerciais vinculadas a vendedor e contrato.
- `monthly_closures` — Fechamento mensal por competência (`YYYY-MM`) bloqueando lançamentos retroativos.

## 2. DDL SQL de Referência

```sql
CREATE TABLE public.cost_centers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  name text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  UNIQUE (agency_id, name)
);

CREATE TABLE public.receivables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  client_name text NOT NULL,
  contract_number text,
  project_name text,
  kind text NOT NULL CHECK (kind IN (
    'mensalidade','implantacao','projeto_pontual','parcelamento','servico_adicional','repasse_midia'
  )),
  description text NOT NULL,
  category text NOT NULL,
  cost_center text NOT NULL DEFAULT 'Comercial',
  competence text NOT NULL, -- YYYY-MM
  due_date date NOT NULL,
  amount_brl numeric(12,2) NOT NULL CHECK (amount_brl >= 0),
  paid_amount_brl numeric(12,2) NOT NULL DEFAULT 0,
  is_media_pass_through boolean NOT NULL DEFAULT false,
  payment_method text NOT NULL DEFAULT 'Pix',
  status text NOT NULL DEFAULT 'aberto' CHECK (status IN (
    'previsto','aberto','parcial','liquidado','vencido','cancelado'
  )),
  recurrence_key text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (agency_id, recurrence_key)
);

CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  receivable_id uuid NOT NULL REFERENCES public.receivables(id) ON DELETE CASCADE,
  amount_brl numeric(12,2) NOT NULL,
  paid_at date NOT NULL DEFAULT CURRENT_DATE,
  method text NOT NULL DEFAULT 'Pix',
  is_reversal boolean NOT NULL DEFAULT false,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.payables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  supplier_name text NOT NULL,
  client_name text,
  contract_number text,
  description text NOT NULL,
  category text NOT NULL,
  cost_center text NOT NULL,
  cost_nature text NOT NULL CHECK (cost_nature IN ('custo_direto','despesa_indireta','imposto')),
  competence text NOT NULL, -- YYYY-MM
  due_date date NOT NULL,
  paid_at date,
  amount_brl numeric(12,2) NOT NULL CHECK (amount_brl >= 0),
  paid_amount_brl numeric(12,2) NOT NULL DEFAULT 0,
  payment_method text NOT NULL DEFAULT 'Pix',
  receipt_name text,
  status text NOT NULL DEFAULT 'aberto' CHECK (status IN (
    'previsto','aberto','parcial','liquidado','vencido','cancelado'
  )),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.commissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  seller_name text NOT NULL,
  client_name text NOT NULL,
  contract_number text NOT NULL,
  competence text NOT NULL,
  base_amount_brl numeric(12,2) NOT NULL,
  rate_pct numeric(5,2) NOT NULL,
  commission_brl numeric(12,2) NOT NULL,
  status text NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente','pago')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.monthly_closures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  competence text NOT NULL,
  closed_by text NOT NULL,
  closed_at timestamptz NOT NULL DEFAULT now(),
  own_revenue_brl numeric(12,2) NOT NULL,
  total_expenses_brl numeric(12,2) NOT NULL,
  operating_result_brl numeric(12,2) NOT NULL,
  UNIQUE (agency_id, competence)
);
```
