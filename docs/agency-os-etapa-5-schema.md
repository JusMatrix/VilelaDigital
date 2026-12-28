# Agency OS — Etapa 5 (Marketing da Agência & Marketing dos Clientes) — Schema Relacional

> Documento de especificação DDL alinhado às Seções 15, 16, 22 e 23 do PRD.
> Conforme regras do projeto (`AGENTS.md`), alterações no banco de dados persistente são aplicadas via Lovable Cloud.

```sql
-- ============================================================
-- 1. Perfis / Briefings de Marketing dos Clientes (Seção 16)
-- ============================================================
CREATE TABLE client_marketing_profiles (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id         UUID NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  client_id         UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  positioning       TEXT NOT NULL DEFAULT '',
  target_audience   TEXT NOT NULL DEFAULT '',
  tone_of_voice     TEXT NOT NULL DEFAULT '',
  visual_identity   TEXT NOT NULL DEFAULT '',
  strategic_plan    TEXT NOT NULL DEFAULT '',
  monthly_goals     TEXT NOT NULL DEFAULT '',
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (agency_id, client_id)
);

-- ============================================================
-- 2. Campanhas (Agência vs Clientes — separação estrita por scope)
-- ============================================================
CREATE TABLE campaigns (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id              UUID NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  scope                  TEXT NOT NULL CHECK (scope IN ('agencia', 'cliente')),
  client_id              UUID REFERENCES clients(id) ON DELETE CASCADE,
  name                   TEXT NOT NULL,
  channel                TEXT NOT NULL,
  campaign_type          TEXT NOT NULL DEFAULT 'aquisicao', -- trafego_pago, organico, landing_page, parceria, indicacao, email
  objective              TEXT NOT NULL,
  landing_page_url       TEXT,
  status                 TEXT NOT NULL CHECK (status IN ('planejada', 'ativa', 'pausada', 'concluida')),
  start_date             DATE NOT NULL,
  end_date               DATE,
  investment_brl         NUMERIC(12,2) NOT NULL DEFAULT 0,
  reach                  INTEGER NOT NULL DEFAULT 0,
  leads_generated        INTEGER NOT NULL DEFAULT 0,
  meetings_scheduled     INTEGER NOT NULL DEFAULT 0,
  contracts_closed       INTEGER NOT NULL DEFAULT 0,
  attributed_revenue_brl NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (
    (scope = 'agencia' AND client_id IS NULL) OR
    (scope = 'cliente' AND client_id IS NOT NULL)
  )
);

-- ============================================================
-- 3. Conteúdos & Calendário Editorial (Seção 16)
-- ============================================================
CREATE TABLE content_items (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id         UUID NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  scope             TEXT NOT NULL CHECK (scope IN ('agencia', 'cliente')),
  client_id         UUID REFERENCES clients(id) ON DELETE CASCADE,
  campaign_id       UUID REFERENCES campaigns(id) ON DELETE SET NULL,
  title             TEXT NOT NULL,
  format            TEXT NOT NULL, -- Reels, Carrossel, Post Estático, Vídeo, Artigo, E-mail, Anúncio
  channel           TEXT NOT NULL, -- Instagram, LinkedIn, TikTok, Meta Ads, Google Ads, Blog, E-mail
  objective         TEXT NOT NULL,
  caption           TEXT NOT NULL DEFAULT '',
  asset_name        TEXT,
  assignee_user_id  UUID REFERENCES users(id),
  publish_date      DATE NOT NULL,
  status            TEXT NOT NULL CHECK (
    status IN (
      'planejado',
      'producao',
      'revisao_interna',
      'aprovacao_cliente',
      'aprovado',
      'publicado'
    )
  ),
  version           INTEGER NOT NULL DEFAULT 1,
  last_feedback     TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- 4. Histórico de Aprovações e Solicitações de Alteração
-- ============================================================
CREATE TABLE approvals (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id         UUID NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  content_item_id   UUID NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,
  version           INTEGER NOT NULL,
  action            TEXT NOT NULL CHECK (
    action IN ('avancar_etapa', 'aprovado', 'alteracao_solicitada', 'publicado')
  ),
  from_status       TEXT NOT NULL,
  to_status         TEXT NOT NULL,
  actor_name        TEXT NOT NULL,
  comment           TEXT NOT NULL DEFAULT '',
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- 5. Metas de Aquisição da Agência (Seção 15)
-- ============================================================
CREATE TABLE marketing_acquisition_goals (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id               UUID NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
  competence              TEXT NOT NULL, -- YYYY-MM
  target_leads            INTEGER NOT NULL DEFAULT 0,
  target_meetings         INTEGER NOT NULL DEFAULT 0,
  target_contracts        INTEGER NOT NULL DEFAULT 0,
  target_max_cac_brl      NUMERIC(12,2) NOT NULL DEFAULT 0,
  target_investment_brl   NUMERIC(12,2) NOT NULL DEFAULT 0,
  UNIQUE (agency_id, competence)
);
```
