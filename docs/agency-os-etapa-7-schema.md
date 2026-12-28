# Agency OS — Etapa 7 (Central de IA, Automações Avançadas, Integrações & Preditiva) — Schema Relacional

> Documento de especificação DDL alinhado às Seções 21, 22 e 23 e Princípios 19 e 20 do PRD.
> Conforme regras do projeto (`AGENTS.md`), alterações no banco de dados persistente são aplicadas via Lovable Cloud.

```sql
-- ============================================================
-- 1. Execuções dos Assistentes de IA por Departamento (Seção 21)
-- ============================================================
CREATE TABLE ai_assistant_runs (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id               UUID NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  assistant_role          TEXT NOT NULL CHECK (
    assistant_role IN (
      'diretor_executivo',
      'prospeccao',
      'comercial',
      'marketing',
      'operacional',
      'financeiro',
      'relacionamento'
    )
  ),
  requested_by            TEXT NOT NULL,
  prompt                  TEXT NOT NULL,
  analyzed_period         TEXT NOT NULL,
  data_sources            JSONB NOT NULL DEFAULT '[]'::jsonb,
  facts                   JSONB NOT NULL DEFAULT '[]'::jsonb,
  hypotheses              JSONB NOT NULL DEFAULT '[]'::jsonb,
  recommendations         JSONB NOT NULL DEFAULT '[]'::jsonb,
  suggested_action        TEXT,
  requires_human_approval BOOLEAN NOT NULL DEFAULT TRUE,
  approval_status         TEXT NOT NULL CHECK (
    approval_status IN ('nao_aplicavel', 'aguardando_aprovacao', 'aprovada', 'rejeitada')
  ),
  reviewed_by             TEXT,
  reviewed_at             TIMESTAMPTZ,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- 2. Regras de Automação da Agência (Seção 22 & 23)
-- ============================================================
CREATE TABLE automation_rules (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id         UUID NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  code              TEXT NOT NULL,
  name              TEXT NOT NULL,
  trigger_label     TEXT NOT NULL,
  action_label      TEXT NOT NULL,
  module_scope      TEXT NOT NULL,
  enabled           BOOLEAN NOT NULL DEFAULT TRUE,
  requires_approval BOOLEAN NOT NULL DEFAULT FALSE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (agency_id, code)
);

-- ============================================================
-- 3. Histórico de Execuções de Automação com Idempotência
-- ============================================================
CREATE TABLE automation_runs (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id         UUID NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  rule_code         TEXT NOT NULL,
  idempotency_key   TEXT NOT NULL,
  status            TEXT NOT NULL CHECK (status IN ('sucesso', 'duplicidade_evitada', 'sem_ocorrencias', 'erro')),
  summary           TEXT NOT NULL,
  affected_count    INTEGER NOT NULL DEFAULT 0,
  executed_by       TEXT NOT NULL,
  executed_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_automation_runs_idempotency
  ON automation_runs (agency_id, rule_code, idempotency_key);

-- ============================================================
-- 4. Integrações Externas da Agência (Princípio 19)
-- ============================================================
CREATE TABLE agency_integrations (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id          UUID NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  provider_key       TEXT NOT NULL,
  display_name       TEXT NOT NULL,
  category           TEXT NOT NULL,
  status             TEXT NOT NULL CHECK (
    status IN ('nao_configurada', 'configurada', 'conectada', 'erro')
  ) DEFAULT 'nao_configurada',
  endpoint_or_account TEXT NOT NULL DEFAULT '',
  has_credentials    BOOLEAN NOT NULL DEFAULT FALSE,
  last_checked_at    TIMESTAMPTZ,
  last_event         TEXT NOT NULL DEFAULT 'Aguardando configuração inicial',
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (agency_id, provider_key)
);
```
