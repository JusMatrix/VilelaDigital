# Agency OS — Etapa 3 (Operacional & Pessoas): Schema Relacional

> **Nota Lovable (`AGENTS.md`):** Aplicar este DDL via **Lovable Cloud / Supabase** após a Etapa 2 (`docs/agency-os-etapa-2-schema.md`).

---

## 1. Entidades da Etapa 3

- `employees` — Colaboradores, prestadores e gestores com vínculo, disponibilidade semanal, custo mensal/hora e situação.
- `onboarding_templates` e `onboarding_instances` — Modelos de implantação por serviço e execução por cliente com percentual de conclusão.
- `projects` — Projetos vinculados a cliente, contrato e serviço, com orçamento, horas previstas/realizadas e progresso.
- `op_tasks` — Tarefas com fluxo de 8 estágios (`a_fazer` → `em_producao` → `revisao_interna` → `aguardando_cliente` → `ajustes` → `aprovado` → `concluido` / `cancelado`), checklist, complexidade e contador de retrabalho.
- `time_entries` — Apontamentos de horas por tarefa e colaborador (base para custo direto e rentabilidade por cliente).
- `deliverables` — Controle de entregas recorrentes por competência mensal (`YYYY-MM`) com unicidade anti-duplicidade.

## 2. DDL SQL de Referência

```sql
CREATE TABLE public.employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  name text NOT NULL,
  role_title text NOT NULL,
  department text NOT NULL,
  employment_type text NOT NULL CHECK (employment_type IN ('CLT','PJ','Freelancer','Socio')),
  hired_at date NOT NULL,
  weekly_capacity_hours numeric(5,2) NOT NULL DEFAULT 40,
  monthly_cost_brl numeric(12,2) NOT NULL DEFAULT 0,
  hourly_cost_brl numeric(10,2) NOT NULL DEFAULT 0,
  manager_name text NOT NULL DEFAULT '',
  assigned_clients text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'ativo' CHECK (status IN ('ativo','ferias','ausencia','inativo')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.onboarding_instances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  client_name text NOT NULL,
  contract_number text,
  service_template text NOT NULL,
  owner_name text NOT NULL,
  started_at date NOT NULL DEFAULT CURRENT_DATE,
  steps jsonb NOT NULL DEFAULT '[]',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  client_name text NOT NULL,
  contract_number text,
  service_name text NOT NULL,
  name text NOT NULL,
  manager_name text NOT NULL,
  team_members text[] NOT NULL DEFAULT '{}',
  start_date date NOT NULL,
  due_date date NOT NULL,
  budget_brl numeric(12,2) NOT NULL DEFAULT 0,
  planned_hours numeric(8,2) NOT NULL DEFAULT 0,
  priority text NOT NULL DEFAULT 'media',
  status text NOT NULL DEFAULT 'em_andamento',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.op_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  client_name text NOT NULL,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  assignee_name text NOT NULL,
  department text NOT NULL,
  priority text NOT NULL DEFAULT 'media',
  complexity text NOT NULL DEFAULT 'media' CHECK (complexity IN ('baixa','media','alta')),
  start_date date NOT NULL,
  due_date date NOT NULL,
  estimated_hours numeric(6,2) NOT NULL DEFAULT 2,
  rework_count integer NOT NULL DEFAULT 0,
  checklist jsonb NOT NULL DEFAULT '[]',
  status text NOT NULL DEFAULT 'a_fazer' CHECK (status IN (
    'a_fazer','em_producao','revisao_interna','aguardando_cliente',
    'ajustes','aprovado','concluido','cancelado'
  )),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.time_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  task_id uuid NOT NULL REFERENCES public.op_tasks(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  employee_name text NOT NULL,
  hours numeric(6,2) NOT NULL CHECK (hours > 0),
  work_date date NOT NULL DEFAULT CURRENT_DATE,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.deliverables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  client_name text NOT NULL,
  contract_number text NOT NULL,
  competence text NOT NULL, -- YYYY-MM
  item_label text NOT NULL,
  contracted_qty integer NOT NULL CHECK (contracted_qty > 0),
  produced_qty integer NOT NULL DEFAULT 0,
  approved_qty integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (agency_id, contract_number, competence, item_label)
);
```
