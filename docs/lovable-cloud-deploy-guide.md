# Guia de Ativação em Produção — Lovable Cloud / Supabase (Go-Live)

Este documento consolida todos os passos de **infraestrutura, banco de dados, integrações reais, segurança/LGPD, testes de produção e decisões comerciais** (Seções 19, 20, 21, 28 e 30 do PRD) que dependem do ambiente **Lovable Cloud / Supabase** e de credenciais externas.

> **Regra de arquitetura (`AGENTS.md`):** Nunca crie ou edite `supabase/migrations/` manualmente pelo código local. Peça ao **Lovable** (via editor ou Lovable MCP) para aplicar os schemas e Edge Functions descritos abaixo.

---

## 1. Banco de Dados e Isolamento Multi-Tenant (RLS)

Aplique os 6 documentos de schema já especificados neste repositório, nesta ordem exata, pelo Lovable:

1. `docs/fase-1-schema-lovable.md` — `organizations`, `users`, `memberships`, `plans`, `audit_logs`, helpers `is_superadmin()` / `user_org_role()` e políticas RLS base.
2. `docs/fase-2-schema-lovable.md` — `pipeline_stages`, `contacts`, `deals`, `deal_activities`, `tasks`, índices de deduplicação `(organization_id, phone_e164/email)`.
3. `docs/fase-3-schema-lovable.md` — `conversations`, `messages`, `whatsapp_templates`, `knowledge_documents` (com `pgvector` para embeddings), `agents`, `agent_versions`, `agent_executions`, `approval_requests`, `integrations`.
4. `docs/fase-4-schema-lovable.md` — `workflows`, `workflow_executions` (com `UNIQUE (workflow_id, idempotency_key)`), `notifications`, `alert_rules`.
5. `docs/fase-5-schema-lovable.md` — `subscriptions`, `invoices`, `client_costs`, `support_tickets`, `ticket_comments` (com RLS bloqueando `is_internal = true` para clientes).
6. `docs/fase-6-schema-lovable.md` — `brand_profiles`, `marketing_contents`, `marketing_campaigns`, `director_briefings`, `white_label_configs`, `calendar_connections`.

---

## 2. Autenticação Real e Controle de Sessões

- [ ] Ativar **Supabase Auth** (E-mail/Senha + recuperação de senha + convite por e-mail via `auth.admin.inviteUserByEmail`).
- [ ] Configurar trigger `on_auth_user_created` para vincular o `auth.users.id` à tabela `memberships` quando o convidado aceitar o acesso.
- [ ] Substituir o login demo de `src/components/app/AuthGate.tsx` pela sessão real do Supabase Auth e remover a troca rápida de perfis demo em produção.
- [ ] Validar no backend a regra de empresa suspensa (`organizations.status IN ('suspenso', 'cancelado')` bloqueando novos acessos via RLS).

---

## 3. Secrets e Edge Functions (Motor Operacional Real)

Cadastrar todos os segredos exclusivamente em **Lovable Secrets** (nunca expor no frontend):

| Secret | Finalidade |
|---|---|
| `LOVABLE_API_KEY` | Chamadas server-side ao Lovable AI Gateway |
| `META_APP_SECRET` | Validação HMAC `X-Hub-Signature-256` do webhook WhatsApp |
| `META_SYSTEM_USER_TOKEN` | Envio de mensagens e templates HSM na Graph API (ou Vault isolado por `organization_id`) |
| `RESEND_API_KEY` | Envio real de e-mails transacionais (alertas 80%/100%, erros, convites) |
| `PAYMENT_GATEWAY_API_KEY` | Integração Asaas / Stripe Brasil / Pagar.me |
| `GOOGLE_OAUTH_CLIENT_SECRET` | Agendamento real do Agente SDR no Google Calendar |

### Edge Functions necessárias

1. **`ai-agent-run`**:
   - Valida `organization_id` e cota mensal (`usage_records` — 80% gera alerta, 100% pausa agente e transfere para humano).
   - Consulta `pgvector` filtrado estritamente por `organization_id` e `scope_agent_id`.
   - Chama **Lovable AI Gateway** (`LOVABLE_API_KEY`) com ferramentas autorizadas do agente.
   - Em modo `Assistido`, grava em `approval_requests` (Human-in-the-Loop) sem disparar mensagem ao cliente.
2. **`kb-ingest-document`**:
   - Recebe upload de PDF/DOCX/TXT/MD no Storage (máx. 10 MB), extrai texto, gera *chunks* + embeddings e atualiza `knowledge_documents.status = 'indexado'`.
3. **`meta-whatsapp-webhook`**:
   - Valida assinatura HMAC, identifica `organization_id` pelo `phone_number_id`, salva em `conversations`/`messages`, controla janela de 24h e enfileira execução do agente ou automação.
4. **`workflow-worker`**:
   - Executa gatilhos assíncronos, webhooks externos, agendamentos cron (`pg_cron`), deduplicação por `idempotency_key`, chamadas HTTP e retentativas controladas.
5. **`billing-webhook`**:
   - Sincroniza pagamentos/inadimplência do gateway brasileiro com `invoices` e `subscriptions`.

---

## 4. Segurança, LGPD, Backups e Observabilidade (Seção 19)

- [ ] **Backups automatizados:** ativar Point-in-Time Recovery (PITR) e backup diário no Supabase + testar restauração em staging.
- [ ] **LGPD:** configurar job periódico para aplicar `lgpd_retention_days` (definido em Configurações da Agência) e conectar a Central LGPD (`src/routes/configuracoes.tsx`) às RPCs de exportação/anonimização no banco.
- [ ] **Observabilidade:** centralizar logs de Edge Functions, latência de LLM, taxa de erro por agente e alertas de indisponibilidade de APIs externas (Meta/Gateway/AI).

---

## 5. Plano de Testes de Produção (Seção 28)

- [ ] **Segurança / RLS:** validar com dois tokens reais de empresas distintas que consultas/updates/deletes cruzados retornam 0 linhas ou erro 403, e que `ticket_comments.is_internal = true` nunca vaza para clientes.
- [ ] **Qualidade de IA:** testar perguntas com fonte RAG, sem fonte (guardrail + handoff humano), perguntas ambíguas, pedidos proibidos (desconto/inventar preço) e estouro de cota 100%.
- [ ] **Carga e Desempenho:** validar carregamento inicial < 3s, paginação em listas > 1.000 registros e pico simultâneo de webhooks sem duplicidade (`idempotency_key`).

---

## 6. Decisões Comerciais Pendentes antes do Lançamento (Seção 30)

- [ ] Definir nome comercial final e domínio principal.
- [ ] Fechar escolha do gateway de pagamento brasileiro (Asaas, Pagar.me ou Stripe Brasil).
- [ ] Validar tabela final de preços e limites dos planos (`Essencial`, `Profissional`, `Gestão`).
- [ ] Formalizar contrato de prestação de serviços + aditivo LGPD (Controladora × Operadora) e tabela oficial de SLA.
