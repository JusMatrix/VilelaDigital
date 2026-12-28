# Agency OS — Etapa 6 (Relacionamento, Retenção & Portal do Cliente) — Schema Relacional

> Documento de especificação DDL alinhado às Seções 19, 20, 22 e 23 do PRD.
> Conforme regras do projeto (`AGENTS.md`), alterações no banco de dados persistente são aplicadas via Lovable Cloud.

```sql
-- ============================================================
-- 1. Reuniões de Relacionamento (Seção 20 & 22)
-- ============================================================
CREATE TABLE meetings (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id         UUID NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  client_id         UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  title             TEXT NOT NULL,
  meeting_date      DATE NOT NULL,
  owner_user_id     UUID REFERENCES users(id),
  participants      TEXT NOT NULL DEFAULT '',
  summary           TEXT NOT NULL DEFAULT '',
  next_steps        TEXT NOT NULL DEFAULT '',
  status            TEXT NOT NULL CHECK (status IN ('agendada', 'realizada', 'cancelada')),
  visible_in_portal BOOLEAN NOT NULL DEFAULT TRUE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- 2. Pesquisas de Satisfação (NPS / CSAT)
-- ============================================================
CREATE TABLE satisfaction_surveys (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id         UUID NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  client_id         UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  respondent_name   TEXT NOT NULL,
  nps_score         INTEGER NOT NULL CHECK (nps_score BETWEEN 0 AND 10),
  classification    TEXT NOT NULL CHECK (classification IN ('promotor', 'neutro', 'detrator')),
  comment           TEXT NOT NULL DEFAULT '',
  survey_date       DATE NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- 3. Solicitações e Reclamações (Portal + Pós-venda)
-- ============================================================
CREATE TABLE client_requests (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id         UUID NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  client_id         UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  kind              TEXT NOT NULL CHECK (kind IN ('solicitacao', 'reclamacao', 'alteracao', 'duvida')),
  title             TEXT NOT NULL,
  description       TEXT NOT NULL,
  priority          TEXT NOT NULL CHECK (priority IN ('baixa', 'media', 'alta', 'urgente')),
  assignee_user_id  UUID REFERENCES users(id),
  status            TEXT NOT NULL CHECK (status IN ('aberta', 'em_andamento', 'aguardando_cliente', 'resolvida')),
  opened_from       TEXT NOT NULL CHECK (opened_from IN ('portal', 'agencia')),
  response_note     TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- 4. Renovações, Expansões e Planos de Ação
-- ============================================================
CREATE TABLE contract_renewals (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id             UUID NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  client_id             UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  contract_id           UUID NOT NULL REFERENCES contracts(id) ON DELETE CASCADE,
  owner_user_id         UUID REFERENCES users(id),
  end_date              DATE NOT NULL,
  current_mrr_brl       NUMERIC(12,2) NOT NULL DEFAULT 0,
  proposed_mrr_brl      NUMERIC(12,2) NOT NULL DEFAULT 0,
  status                TEXT NOT NULL CHECK (
    status IN ('em_acompanhamento', 'proposta_enviada', 'renovado', 'risco_churn', 'cancelado')
  ),
  cancellation_reason   TEXT,
  renewal_task_created  BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE expansion_opportunities (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id         UUID NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  client_id         UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  service_name      TEXT NOT NULL,
  estimated_mrr_brl NUMERIC(12,2) NOT NULL DEFAULT 0,
  owner_user_id     UUID REFERENCES users(id),
  stage             TEXT NOT NULL CHECK (stage IN ('identificada', 'apresentada', 'aprovada', 'recusada')),
  notes             TEXT NOT NULL DEFAULT '',
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE retention_action_plans (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id         UUID NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  client_id         UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  trigger_reason    TEXT NOT NULL,
  action_summary    TEXT NOT NULL,
  owner_user_id     UUID REFERENCES users(id),
  due_date          DATE NOT NULL,
  status            TEXT NOT NULL CHECK (status IN ('aberto', 'em_execucao', 'concluido')),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- 5. Arquivos Compartilhados com Controle de Liberação ao Portal
-- ============================================================
CREATE TABLE files (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id          UUID NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  client_id          UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  file_name          TEXT NOT NULL,
  category           TEXT NOT NULL, -- Contrato, Relatório, Criativo, Briefing
  uploaded_by        TEXT NOT NULL,
  released_to_client BOOLEAN NOT NULL DEFAULT FALSE,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
```
