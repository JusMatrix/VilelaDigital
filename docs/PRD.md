# PRD — PRODUCT REQUIREMENTS DOCUMENT
# ECOSSISTEMA DE IA
**Plataforma SaaS de Inteligência Artificial, Agentes Inteligentes e Automação Empresarial**

**Versão:** 1.1  
**Status:** Especificação consolidada para desenvolvimento do MVP  
**Tipo de produto:** SaaS B2B Multiempresa  
**Mercado inicial:** Brasil  
**Idioma inicial:** Português brasileiro (`pt-BR`)  
**Modelo de negócio:** SaaS + Agência de IA + Serviços de implantação e gestão  
**Público-alvo:** Pequenas, médias e grandes empresas de diferentes segmentos  
**Changelog (v1.0 → v1.1):**
- Oficializada arquitetura técnica (`TanStack Start` + `Lovable Cloud / Supabase` + `Lovable AI Gateway` + automações nativas, `n8n` opcional).
- Definida estratégia do canal inicial via **WhatsApp Cloud API oficial (Meta)** com gestão de templates HSM para o Agente SDR.
- Fechada regra de negócio para estouro de cota de IA (alertas em 80% e 100%, pausa automática de agentes e transferência para humano, com opção de pacote extra).
- Simplificado modelo do CRM no MVP para **Contatos + Oportunidades** (`Lead` como etapa inicial do funil).
- Oficializados planos **Essencial / Profissional / Gestão** e **onboarding 100% assistido pela agência** no MVP.
- Especificados fluxos de **Aprovação Humana (Human-in-the-Loop)**, **Base de Conhecimento (RAG)**, **Impersonation / Separação Agência × Cliente** e **Notificações**.
- Atualizados Modelo de Dados (Seção 21) e Tabela de Decisões (Seção 30).

---

# 1. VISÃO GERAL DO PRODUTO

## 1.1. Descrição

O Ecossistema de IA é uma plataforma SaaS que conecta inteligência artificial, agentes especializados, automações, atendimento, CRM, marketing e gestão empresarial em um único ambiente.

A plataforma permite que empresas configurem, utilizem e acompanhem agentes de inteligência artificial capazes de executar tarefas específicas, automatizar processos, organizar informações e apoiar decisões empresariais.

O sistema também é utilizado internamente pela equipe proprietária do Ecossistema de IA (agência) para administrar clientes, contratos, implantações, agentes, consumo, suporte e resultados.

## 1.2. Problema que o produto pretende resolver

Muitas empresas utilizam ferramentas desconectadas para administrar suas operações, resultando em:

- Atendimento descentralizado.
- Perda de oportunidades comerciais e falta de acompanhamento de leads.
- Excesso de tarefas manuais e processos repetitivos.
- Falta de integração entre sistemas e dificuldade para acompanhar indicadores.
- Falta de padronização operacional.
- Baixa utilização estratégica de IA e dificuldade para administrar múltiplas ferramentas isoladas.

A plataforma reduz essa fragmentação ao oferecer um ambiente centralizado para administrar processos e agentes inteligentes.

## 1.3. Proposta de valor

**Conectar pessoas, processos, sistemas e agentes de inteligência artificial para tornar as empresas mais organizadas, produtivas e eficientes.**

## 1.4. Diferenciais pretendidos

1. Plataforma integrada, em vez de ferramentas isoladas.
2. Agentes especializados por departamento.
3. Agentes conectados a informações empresariais autorizadas (RAG com rastreabilidade de fonte).
4. Automação de processos entre diferentes módulos.
5. Centralização de dados e indicadores.
6. Gestão multiempresa com isolamento rigoroso (RLS) em infraestrutura única.
7. Personalização por cliente dentro de uma base padronizada.
8. Supervisão humana (*Human-in-the-Loop*) e controle de autonomia dos agentes.
9. Gestão transparente de custos, consumo e limites de inteligência artificial.
10. Expansão gradual para arquitetura multiagente.

---

# 2. OBJETIVOS DO PRODUTO

## 2.1. Objetivo principal

Construir uma plataforma SaaS que permita às empresas centralizar e automatizar atividades comerciais, operacionais e administrativas utilizando agentes de inteligência artificial.

## 2.2. Objetivos específicos

- Gerenciar empresas, planos, limites e usuários com isolamento multi-tenant.
- Centralizar contatos e oportunidades em funil configurável.
- Administrar atendimentos com transferência estruturada entre IA e humanos.
- Criar, testar, versionar e monitorar agentes de IA.
- Executar automações confiáveis com histórico e idempotência.
- Integrar ferramentas externas com credenciais isoladas por empresa.
- Gerar relatórios, alertas e indicadores operacionais.
- Controlar custos e consumo de IA por empresa e por agente.
- Permitir que a agência administre toda a carteira de clientes e implantações.

## 2.3. Objetivos de negócio

- Gerar receita recorrente por assinatura (MRR).
- Vender projetos de implantação assistida.
- Oferecer gestão mensal de agentes e automações.
- Reduzir o custo operacional de implantação via padronização.
- Transformar serviços recorrentes em funcionalidades nativas da plataforma.
- Aumentar retenção e expansão de contratos (pacotes extras de IA e upgrades de plano).

## 2.4. Indicadores de sucesso

| Indicador | Objetivo |
|---|---|
| Empresas cadastradas | Crescimento da base |
| Empresas ativas | Utilização efetiva |
| Usuários ativos (WAU/MAU) | Engajamento |
| Agentes ativos | Adoção de IA |
| Execuções de agentes | Volume operacional |
| Automações executadas | Produtividade |
| Taxa de sucesso das execuções | Confiabilidade |
| Atendimentos resolvidos por IA | Eficiência |
| Oportunidades gerenciadas no CRM | Utilização comercial |
| Custo médio por execução / empresa | Eficiência financeira e margem |
| Receita recorrente mensal (MRR) | Crescimento |
| Cancelamentos (Churn) | Retenção |

As metas numéricas serão calibradas após a validação com os primeiros clientes piloto.

---

# 3. PÚBLICO-ALVO E PERSONAS

## 3.1. Público-alvo

Posicionamento horizontal para PMEs e médias/grandes empresas no Brasil, segmentado por maturidade e necessidade operacional:

- Empresas com alto volume de atendimento (especialmente WhatsApp).
- Empresas com equipes comerciais que precisam estruturar funil e follow-up.
- Prestadores de serviços e clínicas/escritórios/imobiliárias.
- Empresas com processos administrativos repetitivos e ferramentas fragmentadas.
- Empresas que desejam adotar IA com controle de custo e supervisão humana.

## 3.2. Personas

- **Persona 1 — Administrador da empresa cliente:** gerencia usuários, permissões, configurações, integrações, consumo e resultados da própria empresa.
- **Persona 2 — Gestor comercial:** administra funil, vendedores, oportunidades, follow-ups, metas e o Agente SDR.
- **Persona 3 — Gestor de atendimento:** acompanha fila de conversas, atendentes, SLA de resposta, qualidade das respostas da IA e transferências humanas.
- **Persona 4 — Operador:** executa tarefas diárias, atende conversas assumidas da IA e atualiza oportunidades no CRM.
- **Persona 5 — Administrador do Ecossistema (Agência):** gerencia carteira de empresas, planos, implantações, agentes, integrações, consumo global, margem e suporte técnico.

---

# 4. ARQUITETURA GERAL DO PRODUTO

A plataforma opera em **uma única aplicação web** organizada em três camadas/ambientes lógicos:

## 4.1. Ambiente Administrativo (Modo Agência)

Acessível exclusivamente ao papel `Superadministrador`. Reúne:

- Dashboard administrativo global (empresas, MRR, consumo global, erros, chamados).
- Empresas clientes e onboarding assistido.
- Planos, assinaturas e limites de utilização.
- Gestão de implantações e chamados de suporte.
- Monitoramento global de agentes, integrações e custos.
- Acesso auditado (*impersonation*) ao ambiente de qualquer empresa cliente.

## 4.2. Ambiente do Cliente (Contexto de Empresa Ativa)

Acessível aos usuários vinculados a uma empresa (`organization_id`) conforme seu papel e plano contratado:

- Dashboard operacional.
- CRM (Contatos e Oportunidades).
- Atendimento (Caixa de entrada unificada).
- Agentes IA (Configuração, Base de Conhecimento, Sandbox, Versões e Execuções).
- Automações.
- Aprovações Pendentes (*Human-in-the-Loop*).
- Tarefas.
- Integrações.
- Inteligência e Relatórios.
- Marketing *(escopo reduzido/pós-MVP)*.
- Configurações (Empresa, Usuários, Permissões e Limites de IA).

## 4.3. Camada Operacional de Inteligência Artificial (Server-Side)

Executada estritamente no servidor (nunca no navegador), responsável por:

- Receber eventos e solicitações (mensagens, gatilhos de CRM/automação, testes no sandbox).
- Validar limites do plano e cota da empresa **antes** de acionar o modelo.
- Consultar a Base de Conhecimento autorizada (RAG) respeitando o `organization_id`.
- Invocar modelos exclusivamente via **Lovable AI Gateway** (mantendo chaves e segredos fora do frontend).
- Executar ferramentas autorizadas com validação de permissões e nível de autonomia.
- Enfileirar ações que exijam aprovação humana em `approval_requests`.
- Registrar logs estruturados, tokens, latência, fontes utilizadas, custo estimado e erros em `agent_executions` e `usage_records`.

---

# 5. ESTRUTURA DE NAVEGAÇÃO E EXPERIÊNCIA

## 5.1. Separação de Navegação (Agência × Cliente)

A aplicação utiliza um único shell compartilhado (`AppShell`) com **troca explícita de escopo** no seletor de contexto (`CompanySwitch`):

- **Escopo Agência (somente `Superadministrador`):**
  1. Painel Global
  2. Empresas
  3. Implantações *(ou aba em Empresas no MVP)*
  4. Planos e Consumo
  5. Suporte
  6. Auditoria e Configurações Globais
- **Escopo Empresa (todos os usuários autorizados na empresa ativa):**
  1. Painel (Dashboard)
  2. CRM
  3. Atendimento
  4. Agentes IA
  5. Automações
  6. Tarefas
  7. Inteligência
  8. Marketing *(visível conforme plano/fase)*
  9. Integrações
  10. Relatórios
  11. Configurações

**Regras de visibilidade e *impersonation*:**
- O menu exibe apenas os módulos liberados pelo **plano da empresa** e pelo **papel do usuário**.
- Quando um `Superadministrador` seleciona uma empresa cliente no seletor de contexto, a interface exibe um **banner fixo no topo** indicando *"Modo suporte administrativo — Visualizando: [Nome da Empresa]"*, com botão rápido para retornar ao Modo Agência.
- A entrada, ações sensíveis e saída do modo administrativo sobre um cliente são obrigatoriamente gravadas em `audit_logs`.

## 5.2. Estrutura visual e componentes globais

- Menu lateral fixo (desktop) e gaveta deslizante (`Sheet`) no mobile/tablet.
- Cabeçalho superior com: busca global (contatos, oportunidades, conversas e tarefas da empresa ativa), central de notificações (incluindo atalho para **Aprovações Pendentes**) e perfil do usuário.
- Identidade visual inicial baseada no tema **dark-only** com tokens semânticos em `oklch` (já estabelecido em `src/styles.css`), garantindo contraste WCAG AA e consistência até eventual rebranding comercial.
- Todos os módulos devem implementar: indicadores de carregamento (*skeletons*), estados vazios orientados à ação, tratamento amigável de erros e feedback imediato via `toast` (todo o conteúdo e páginas de erro em `pt-BR`).

---

# 6. MÓDULO DASHBOARD

## 6.1. Objetivo

Apresentar visão consolidada, confiável e filtrável da operação da empresa ativa (ou da operação global, no Modo Agência).

## 6.2. Indicadores

- **Comercial:** oportunidades criadas (novos leads), qualificadas, abertas, ganhas, perdidas, valor em funil e taxa de conversão.
- **Atendimento:** conversas recebidas, em andamento (IA vs. humano), resolvidas, tempo médio de 1ª resposta e taxa de transferência para humanos.
- **Inteligência Artificial:** agentes ativos, execuções concluídas vs. com erro, taxa de sucesso, consumo de unidades/tokens vs. limite do plano e custo estimado.
- **Operacional:** tarefas pendentes, tarefas atrasadas, aprovações pendentes, automações executadas e alertas ativos.

## 6.3. Funcionalidades e Regras

- Filtros reais e reativos por **período** (`7 dias`, `30 dias`, `90 dias`, personalizado), **departamento**, **usuário** e **agente**.
- Comparação percentual com o período anterior equivalente.
- Drill-down: clicar em um indicador navega para a lista filtrada correspondente (ex.: "Tarefas atrasadas" abre `/tarefas?status=atrasada`).
- Exportação real em CSV (MVP) e PDF (Fase 5).
- Isolamento rigoroso por `organization_id` e estados vazios informativos em gráficos sem registros.

---

# 7. MÓDULO EMPRESAS E ONBOARDING (MODO AGÊNCIA)

## 7.1. Objetivo e Modelo de Onboarding

No MVP, o onboarding de novas empresas será **100% assistido pela agência** (sem auto-cadastro público). Apenas o `Superadministrador` cria organizações, vincula o plano contratado e convida o primeiro `Administrador da empresa`.

## 7.2. Cadastro empresarial

Campos obrigatórios e opcionais:
- Nome empresarial (Razão Social) e Nome fantasia.
- CNPJ (validado quando informado).
- Segmento e descrição da atividade.
- Telefone, e-mail comercial, site e endereço.
- Responsável principal.
- Plano contratado (`Essencial`, `Profissional`, `Gestão`) e limites efetivos (incluindo pacotes extras).
- Status: `Prospect`, `Em negociação`, `Implantação`, `Ativo`, `Suspenso`, `Cancelado`.
- Data de contratação e observações internas.

## 7.3. Funcionalidades e Regras

- Criar, editar, suspender e reativar empresas.
- Suspender uma empresa bloqueia imediatamente login/sessões dos seus usuários e pausa automações e agentes associados.
- Convidar/vincular usuários iniciais por e-mail.
- Visualizar em abas da ficha da empresa: **Resumo e Consumo**, **Usuários**, **Agentes**, **Integrações**, **Projeto de Implantação** e **Chamados de Suporte**.

---

# 8. MÓDULO CRM (CONTATOS E OPORTUNIDADES)

## 8.1. Decisão de Modelagem do MVP

Para simplificar a operação e evitar duplicidade de cadastros no MVP, o CRM opera com **duas entidades principais**:

1. **Contatos (`contacts`):** pessoas físicas ou representantes cadastrados na empresa, com histórico unificado de conversas e oportunidades.
2. **Oportunidades (`deals`):** negócios no funil comercial vinculados a um Contato. **Todo "Lead" entra no sistema como uma Oportunidade na etapa inicial (`Novo lead`)**, dispensando uma tabela separada de `leads` no MVP.

## 8.2. Cadastro de Contatos (`contacts`)

Campos: nome, telefone (normalizado em E.164 para pareamento com WhatsApp), e-mail, empresa do contato, cargo, origem, responsável, tags, consentimento/opt-in LGPD, observações, data de cadastro e última interação.

## 8.3. Cadastro de Oportunidades (`deals`)

Campos: título/empresa, contato vinculado (`contact_id`), valor estimado (BRL), origem, interesse/produto, responsável (`owner_id` humano ou agente), etapa atual do funil (`stage_id`), score de qualificação (0–100), motivo de perda (obrigatório ao mover para `Perdido`), tags, histórico de alterações e tarefas vinculadas.

## 8.4. Funil comercial configurável

Cada empresa inicia com um funil padrão configurável (podendo renomear, reordenar ou ocultar etapas intermediárias):

1. `Novo lead` *(entrada de leads)*
2. `Primeiro contato`
3. `Em qualificação`
4. `Qualificado`
5. `Reunião agendada`
6. `Proposta enviada`
7. `Negociação`
8. `Ganho` *(etapa final positiva)*
9. `Perdido` *(etapa final negativa — exige motivo de perda)*

## 8.5. Funcionalidades

- Cadastro manual, captura por formulário/webhook e criação automática via Atendimento/Agente SDR.
- Visualização em **Kanban** (com movimentação entre etapas) e **Lista** (com paginação, busca e filtros por etapa, origem, responsável, tag e período).
- Detecção de duplicidade por telefone (E.164) ou e-mail ao cadastrar contato.
- Timeline unificada na ficha da oportunidade (mudanças de etapa, notas, conversas, execuções de agentes e tarefas).
- Importação e exportação em CSV.

## 8.6. Agente SDR no CRM

- Recebe novas oportunidades, inicia ou continua conversa respeitando regras de opt-in e templates HSM do WhatsApp.
- Faz perguntas de qualificação, atualiza score/campos permitidos, registra resumo na timeline, agenda reuniões (quando integrado ao Google Calendar) e encaminha para vendedor humano quando qualificado.
- **Guardrail obrigatório:** não pode inventar preços, descontos ou prazos fora da Base de Conhecimento autorizada.

---

# 9. MÓDULO DE ATENDIMENTO

## 9.1. Canal Inicial do MVP: WhatsApp Cloud API Oficial (Meta)

Para garantir estabilidade, conformidade com as políticas da Meta e segurança jurídica (LGPD), o canal inicial do MVP será a **WhatsApp Business Cloud API oficial**.

**Implicações operacionais incorporadas ao produto:**
- **Janela de atendimento de 24 horas:** mensagens livres (IA ou humanas) só podem ser enviadas dentro de 24h após a última mensagem do cliente.
- **Templates HSM (mensagens ativas):** fora da janela de 24h — ou quando o Agente SDR inicia uma conversa proativa — o envio deve utilizar um **template aprovado pela Meta** (gerenciado na tabela `whatsapp_templates` dentro de Integrações/Atendimento).
- **Credenciais isoladas:** cada empresa conecta seu próprio número / WABA (*WhatsApp Business Account*) via token armazenado de forma segura no servidor.
- **Canais complementares previstos:** Chat Web, Formulários e E-mail (pós-canal inicial).

## 9.2. Caixa de Entrada Unificada

- Lista de conversas com busca por contato/conteúdo e filtros por **status**, **canal**, **responsável** e **não lidas**.
- Atualização imediata de `unread`, `preview`, `last_message_at` e status ao ler, receber ou enviar mensagens.
- Envio de mensagens de texto, arquivos suportados e seleção de templates HSM quando a janela de 24h estiver expirada (com indicador visual do tempo restante da janela).
- **Notas internas** (visíveis apenas para a equipe, destacadas visualmente e nunca enviadas ao cliente).
- Atribuição de responsável, transferência entre atendentes e encerramento com resumo.
- Tratamento explícito de status de entrega (`enviando`, `enviada`, `entregue`, `lida`, `falhou` com botão de reenvio).

## 9.3. Status das Conversas

1. `Nova`
2. `Em atendimento IA`
3. `Aguardando cliente`
4. `Aguardando humano` *(fila de transbordo)*
5. `Em atendimento humano`
6. `Resolvida`
7. `Encerrada`

## 9.4. Transferência Humano / IA (*Handoff*)

- Gatilhos de transferência automática: pedido explícito do cliente, baixa confiança / falta de informação na base de conhecimento, sentimento negativo/crítico, regra de automação ou **estouro de 100% da cota de IA da empresa**.
- Ao assumir manualmente ou enviar resposta humana em uma conversa em `Em atendimento IA`, o status muda automaticamente para `Em atendimento humano` e o agente **pausa imediatamente** novas respostas automáticas naquela conversa (até devolução explícita à IA ou reabertura configurada).
- Toda transferência registra um bloco estruturado no topo da conversa: **resumo gerado pela IA**, **motivo da transferência**, **dados já coletados** e **agente anterior**.

---

# 10. MÓDULO DE AGENTES DE IA

## 10.1. Biblioteca Inicial

- **MVP (obrigatórios):** **Agente SDR** e **Agente de Atendimento**.
- **Fases seguintes:** Follow-up IA, Analista comercial, Copywriter IA, Social Media IA, Analista de gestão, Assistente operacional e (Fase 6) Agente Diretor.

## 10.2. Configuração e Versionamento (`agents` + `agent_versions`)

Campos do agente: nome, descrição, departamento, objetivo, instruções (*system prompt*), modelo de IA (dentre os modelos homologados no Lovable AI Gateway), temperatura/parâmetros, bases de conhecimento vinculadas, ferramentas autorizadas, nível de autonomia, gatilhos, limites por execução/dia e status (`Rascunho`, `Publicado`, `Pausado`).

- Toda publicação gera uma nova versão imutável em `agent_versions`.
- É possível comparar e restaurar qualquer versão anterior publicada.

## 10.3. Níveis de Autonomia e Aprovação Humana (*Human-in-the-Loop*)

1. **Assistido:** o agente gera a proposta de ação/resposta e cria um item na fila de **Aprovações Pendentes** (`approval_requests`). Nada é enviado ou alterado externamente até aprovação humana.
2. **Supervisionado:** executa ações de baixo risco previamente autorizadas (ex.: responder FAQ, atualizar score no CRM) e registra logs; ações marcadas como sensíveis vão para aprovação.
3. **Autônomo limitado:** executa o fluxo completo dentro das ferramentas, guardrails e limites financeiros/operacionais definidos pelo plano e pela empresa.

**Regras da Fila de Aprovações Pendentes:**
- Acessível no topo (sino de notificações) e nos módulos de Agentes/Atendimento/Tarefas.
- Ações disponíveis para `Gestor` e `Administrador`: **Aprovar**, **Editar e Aprovar** ou **Rejeitar** (com motivo opcional para melhoria do prompt).
- **Expiração (TTL):** padrão configurável de 24h (ou 2h para atendimento síncrono). Ao expirar sem resposta, a ação **não é executada** automaticamente; é marcada como `Expirada` e a conversa/tarefa correspondente é sinalizada para ação humana.

## 10.4. Base de Conhecimento (RAG)

- **Formatos suportados no MVP:** PDF (texto selecionável), DOCX, TXT, Markdown (`.md`) e cadastro direto de **Perguntas e Respostas (FAQ)**.
- **Limites técnicos no MVP:** até **10 MB por arquivo**; cota de documentos definida por plano (Seção 17.2).
- **Escopo:** cada empresa pode manter bases compartilhadas (ex.: "Institucional e Políticas") e bases específicas por agente/departamento, organizadas por categorias.
- **Processamento:** ingestão, quebra em trechos (*chunking*) e indexação assíncronas com indicador de status (`Processando`, `Indexado`, `Erro`). Atualização ou remoção de documento re-indexa/remove os vetores imediatamente.
- **Rastreabilidade:** cada resposta que consultar a base registra os trechos/documentos usados (visíveis no Sandbox e nos logs de execução).

## 10.5. Ambiente de Testes (Sandbox) e Monitoramento

- Antes de publicar uma versão, o administrador testa o agente em chat simulado, visualizando resposta, fontes da base de conhecimento consultadas, chamadas de ferramentas simuladas/autorizadas, latência, tokens e custo estimado.
- Cada execução real registra em `agent_executions`: empresa, agente, versão, gatilho/usuário, entrada, saída, ferramentas acionadas, fontes consultadas, status (`sucesso`, `aguardando_aprovacao`, `erro`, `bloqueado_cota`), duração, tokens e custo estimado.

---

# 11. MÓDULO DE AUTOMAÇÕES

## 11.1. Escopo do MVP vs. Evolução

- **MVP:** motor nativo na própria plataforma (event-driven + jobs assíncronos) com interface estruturada de **Gatilho → Condições simples → Ações internas/notificações**. O `n8n` fica como opção complementar/externa via webhooks quando um cliente exigir integrações sob medida.
- **Fase 6:** construtor visual de fluxos baseado em nós e conexões.

## 11.2. Gatilhos, Condições e Ações (MVP)

- **Gatilhos:** nova oportunidade/lead, mudança de etapa no CRM, oportunidade parada há $N$ dias, nova conversa, pedido de atendente humano, tarefa vencida, webhook recebido e agendamento por horário.
- **Condições:** comparação simples por campo (ex.: origem, etapa, score, tag, canal, horário comercial).
- **Ações:** atribuir responsável, mover etapa no CRM, criar tarefa, enviar notificação interna/e-mail, acionar agente de IA, enviar template WhatsApp aprovado, solicitar aprovação humana ou chamar webhook externo.

## 11.3. Confiabilidade e Controle

- Registro completo em `workflow_executions` (status, entrada, saída, tentativas, duração e erro).
- **Idempotência obrigatória:** cada evento carrega uma chave de deduplicação (`idempotency_key`) para impedir execuções repetidas em reentregas de webhooks.
- Retentativa com *backoff* exponencial para falhas transitórias e limite de profundidade para prevenir loops infinitos.

---

# 12. MÓDULO DE MARKETING *(Pós-MVP / Escopo Reduzido Inicial)*

- **Objetivo:** apoiar planejamento editorial, briefings, geração de roteiros/legendas com IA e fluxo de aprovação de materiais.
- **MVP:** fora do escopo obrigatório inicial (mantido desabilitado ou restrito à geração simples de rascunhos com aprovação humana, sem publicação automática em redes sociais).
- **Fase 6:** calendário editorial completo, agentes especializados (Copywriter, Social Media) e agendamento via APIs oficiais.

---

# 13. MÓDULO DE INTELIGÊNCIA E ALERTAS

## 13.1. Relatórios e Consolidação

- Consolida métricas comerciais, de atendimento, de agentes e de custo por empresa e período.
- Em fases posteriores, o **Agente Analista** gera resumos executivos distinguindo explicitamente: **fatos registrados** (com fonte), **inferências** e **recomendações**.

## 13.2. Central de Notificações e Alertas

- **Canais no MVP:**
  - **In-app:** central de notificações no cabeçalho com contador de não lidas, filtro e marcação de leitura.
  - **E-mail transacional:** obrigatório para alertas críticos (80% e 100% da cota de IA, falha de integração/WhatsApp, erro recorrente de agente e aprovação pendente de alta prioridade).
  - **Pós-MVP:** alertas via WhatsApp e webhooks.
- **Alertas configuráveis:** queda de conversão, leads sem atendimento acima do SLA, tarefas atrasadas, falha de integração, taxa de erro de agente acima do limiar e consumo de IA próximo do limite.

---

# 14. MÓDULO DE TAREFAS

## 14.1. Estrutura

- **Campos:** título, descrição, `organization_id`, responsável, departamento, prioridade (`Baixa`, `Média`, `Alta`, `Urgente`), status (`A fazer`, `Em andamento`, `Aguardando`, `Concluída`, `Cancelada`), data de início, prazo, origem (`Manual`, `Automação`, `Agente IA`) e vínculo opcional com Contato, Oportunidade ou Conversa.
- **Funcionalidades (MVP):** criar, editar, filtrar (por responsável, status, prioridade e vencimento), alterar status, comentar, consultar histórico e criar automaticamente via fluxos de automação/CRM.

---

# 15. MÓDULO DE INTEGRAÇÕES

## 15.1. Escopo por Fase

- **MVP:** WhatsApp Business Cloud API (Meta) + Webhooks de entrada/saída (para formulários, site e `n8n` opcional) + E-mail transacional.
- **Próximas fases:** Google Calendar (agendamento pelo Agente SDR), gateways de pagamento brasileiros, CRMs externos e ERPs via API.

## 15.2. Segurança de Credenciais

- Todas as credenciais, tokens e chaves de webhook são armazenados exclusivamente no servidor (criptografados/segredos gerenciados), **isolados por `organization_id`**.
- Nenhuma credencial ou `LOVABLE_API_KEY` pode ser exposta ao código do navegador.
- Cada integração oferece ação de **Testar conexão**, status em tempo real, registro de erros e alerta automático em caso de expiração/falha de token.

---

# 16. MÓDULO DE USUÁRIOS E PERMISSÕES (RBAC)

## 16.1. Papéis Padrão

| Papel | Escopo | Permissões Principais |
|---|---|---|
| **Superadministrador** | Global (Agência) | Gerencia todas as empresas, planos, implantações, suporte e entra em empresas via *impersonation* auditado. |
| **Administrador da empresa** | Empresa ativa | Gerencia usuários, permissões, integrações, agentes, limites de IA e configurações da própria empresa. |
| **Gestor** | Empresa / Departamento | Gerencia CRM, atendimento, agentes (operações/aprovações), tarefas, automações e relatórios do seu escopo. |
| **Operador** | Empresa / Departamento | Atende conversas, atualiza oportunidades e executa tarefas atribuídas. |
| **Visualizador** | Empresa ativa | Somente leitura em dashboards e relatórios autorizados. |

## 16.2. Regras de Acesso

- Um usuário pode pertencer a uma ou mais empresas por meio da tabela `memberships` (cada vínculo define o papel naquela empresa).
- Todas as verificações de permissão e isolamento de empresa são aplicadas **no backend e no banco (RLS)** — nunca apenas ocultando botões na interface.
- Autenticação via Supabase Auth com recuperação de senha, revogação imediata de acesso e registro de ações sensíveis em `audit_logs`.

---

# 17. MÓDULO DE PLANOS, ASSINATURAS E CONTROLE DE COTA DE IA

## 17.1. Planos Oficiais

| Plano | Perfil | Limites de Referência (MVP — calibráveis pela Agência) |
|---|---|---|
| **Essencial** | Pequenas operações iniciando com IA | Até 5 usuários · 1 agente ativo · 20 docs na base · 2.000 execuções IA/mês · 5 automações · 1 integração WhatsApp |
| **Profissional** | Operação comercial + atendimento integrados | Até 15 usuários · até 3 agentes ativos · 100 docs na base · 10.000 execuções IA/mês · 20 automações · WhatsApp + Agenda/Webhooks |
| **Gestão** | Múltiplos departamentos e alta escala | Usuários configuráveis · múltiplos agentes · 500 docs na base · cota personalizada de execuções IA · automações avançadas e relatórios completos |

*(Valores comerciais finais permanecem parametrizáveis no painel administrativo; os limites acima servem como baseline configurável por plano/contrato).*

## 17.2. Regra de Estouro de Cota de IA (Oficializada)

Para proteger simultaneamente a margem da agência e a operação do cliente sem surpresas na fatura:

1. **Em 80% da cota mensal:** o sistema dispara alerta automático (in-app + e-mail) para o `Administrador da empresa` e para a Agência, oferecendo contratação de pacote extra ou upgrade.
2. **Em 100% da cota mensal:**
   - Dispara alerta crítico (in-app + e-mail).
   - **Pausa automaticamente novas execuções de agentes de IA** daquela empresa (registrando status `bloqueado_cota` quando acionados).
   - **Transferência automática para humano:** conversas em andamento ou novas mensagens recebidas no Atendimento são encaminhadas diretamente para a fila `Aguardando humano` com aviso interno informando o atingimento da cota, sem perder nenhuma mensagem do cliente.
3. **Retomada:** a agência (ou o cliente via solicitação de pacote adicional) pode adicionar créditos/pacote extra ou realizar upgrade de plano, reativando imediatamente os agentes sem esperar o próximo ciclo.

---

# 18. AMBIENTE ADMINISTRATIVO DO ECOSSISTEMA (AGÊNCIA)

- **Dashboard Administrativo Global:** total de empresas por status, MRR contratado, novos clientes, churn, consumo global de IA, custo estimado vs. receita por cliente, agentes com erro recorrente e chamados pendentes.
- **Gestão de Implantações (`implementation_projects`):** checklist padronizado de etapas (Setup empresa → Conexão WhatsApp → Base de Conhecimento → Treino/Sandbox dos Agentes → Go-Live), responsável, prazo, pendências e histórico.
- **Gestão de Suporte (`support_tickets`):** chamados abertos por clientes ou internamente pela agência, com classificação, prioridade, SLA, comentários e histórico.
- **Visão Financeira Operacional:** acompanhamento de planos contratados, valores de implantação, custo real de IA por empresa (`usage_records`) e margem estimada (integração de cobrança recorrente prevista na Fase 5).

---

# 19. REQUISITOS NÃO FUNCIONAIS

- **Segurança & Multi-tenancy:** isolamento obrigatório via Row-Level Security (RLS) por `organization_id` no Postgres, validação de papel no servidor, proteção CSRF em server functions, criptografia em trânsito (HTTPS/TLS), proteção de credenciais no servidor, backups automatizados e `audit_logs`.
- **LGPD:** papéis claros (Cliente = Controlador; Agência/Ecossistema = Operador), registro de opt-in/consentimento em contatos, minimização de dados enviados a modelos de IA, exclusão lógica (`deleted_at`) com janela de retenção configurável, exportação e anonimização sob solicitação do titular, e auditoria de acesso administrativo (*impersonation*).
- **Desempenho:** carregamento inicial em até 3s em conexão padrão, paginação obrigatória em listas extensas, processamento assíncrono para RAG/automações/IA e feedback visual imediato sem perda de dados em falhas.
- **Responsividade:** experiência completa em desktop, tablet e smartphone, com atenção prioritária a CRM, Atendimento, Aprovações e Tarefas no mobile.
- **Observabilidade:** logs estruturados de erro (SSR, client e server functions), latência de agentes/integrações, consumo por empresa e alertas de indisponibilidade de APIs externas (Meta/IA).

---

# 20. ARQUITETURA TÉCNICA OFICIAL

## 20.1. Stack Definida

| Camada | Tecnologia Oficial | Observações |
|---|---|---|
| **Frontend & SSR** | **TanStack Start** (React 19 + TanStack Router + TanStack Query + TypeScript) | Já estruturado no repositório (`src/routes`, `src/server.ts`, `src/start.ts`). |
| **UI & Design System** | **Tailwind CSS v4** + **shadcn/ui** + **Lucide** + **Recharts** + **Sonner** | Tokens semânticos `oklch` em `src/styles.css` (tema dark-only). |
| **Backend, Banco & Auth** | **Lovable Cloud (Supabase: Postgres + Auth + Storage + RLS)** | Isolamento multi-tenant no banco via RLS; schema gerenciado pelo fluxo Lovable. |
| **Camada de IA** | **Lovable AI Gateway** (chamado exclusivamente no servidor) | Suporte multi-modelo, rastreamento de tokens/custo e chave protegida em Secrets. |
| **Base de Conhecimento (RAG)** | **Supabase Storage + pgvector (Postgres)** | Armazenamento de arquivos por empresa e busca vetorial filtrada por `organization_id`. |
| **Automações** | **Motor nativo (eventos + fila/jobs no backend)** | `n8n` mantido como ferramenta opcional para integrações personalizadas via webhook. |
| **Canal WhatsApp (MVP)** | **WhatsApp Business Cloud API oficial (Meta)** | Webhooks validados por assinatura + gestão de templates HSM por empresa. |
| **Testes** | **Vitest** + **Testing Library** | Cobertura de rotas, regras de negócio, isolamento multi-tenant e cenários de IA. |

## 20.2. Princípios Arquiteturais

1. **Segurança no servidor:** autorização, RLS, chamadas de IA e credenciais de integração nunca confiam no cliente.
2. **Desacoplamento de provedores:** provedores de IA e mensageria encapsulados por interfaces internas para permitir troca ou contingência futura.
3. **Execuções assíncronas e idempotentes:** webhooks (WhatsApp/CRM) respondem rapidamente (`200 OK`) e processam agentes/automações de forma assíncrona com deduplicação.
4. **Versionamento e auditoria por padrão:** alterações em agentes, automações e ações sensíveis sempre deixam rastro.

---

# 21. MODELO DE DADOS (REVISADO PARA O MVP)

Todas as tabelas de domínio empresarial possuem obrigatoriamente `id` (UUID), `organization_id` (FK para `organizations`), `created_at`, `updated_at`, `created_by` e, quando aplicável, `deleted_at`, com políticas **RLS** ativas.

| Entidade | Escopo | Finalidade |
|---|---|---|
| `organizations` | Global | Empresas clientes (cadastro, status, plano ativo, limites). |
| `users` | Global | Perfil dos usuários (espelhando `auth.users`). |
| `memberships` | Multi-tenant | Vínculo usuário ↔ empresa + papel (`role_id`). |
| `roles` / `permissions` | Global/Tenant | Controle RBAC (papéis padrão e permissões por módulo/ação). |
| `plans` / `subscriptions` | Global | Planos (`Essencial`, `Profissional`, `Gestão`), limites e assinatura da empresa. |
| `contacts` | Multi-tenant | Contatos da empresa (telefone E.164, e-mail, opt-in LGPD, tags). |
| `pipelines` / `pipeline_stages` | Multi-tenant | Funis e etapas configuráveis por empresa. |
| `deals` | Multi-tenant | Oportunidades (incluindo leads na etapa inicial `Novo lead`, valor, score, motivo de perda). |
| `deal_activities` | Multi-tenant | Timeline de alterações, notas e eventos da oportunidade. |
| `conversations` | Multi-tenant | Conversas por canal, status, responsável, janela de 24h WhatsApp e resumo de handoff. |
| `messages` | Multi-tenant | Mensagens (`cliente`, `agente`, `humano`, `nota_interna`), status de entrega e `external_id`. |
| `whatsapp_templates` | Multi-tenant | Templates HSM sincronizados da Meta para envios ativos do SDR / fora da janela 24h. |
| `agents` | Multi-tenant | Cadastro de agentes por empresa/departamento e autonomia. |
| `agent_versions` | Multi-tenant | Versões imutáveis de instruções, modelo, parâmetros e ferramentas autorizadas. |
| `agent_executions` | Multi-tenant | Log de execuções (entrada, saída, fontes, ferramentas, tokens, custo, latência, status). |
| `approval_requests` | Multi-tenant | Fila de ações aguardando aprovação humana (*Human-in-the-Loop*), com TTL e decisão. |
| `knowledge_bases` / `documents` / `document_chunks` | Multi-tenant | Bases de conhecimento, arquivos/FAQs e embeddings (`pgvector`) para RAG. |
| `workflows` / `workflow_executions` | Multi-tenant | Automações (gatilho, condições, ações) e histórico com `idempotency_key`. |
| `integrations` | Multi-tenant | Conexões por empresa (referência segura às credenciais, status e erros). |
| `tasks` | Multi-tenant | Tarefas humanas/automatizadas vinculáveis a contatos, oportunidades ou conversas. |
| `notifications` | Multi-tenant | Notificações in-app por usuário (lida/não lida, tipo, link de destino). |
| `usage_records` | Multi-tenant | Contabilização de execuções, tokens e custos de IA para controle de cota (80%/100%). |
| `audit_logs` | Global/Tenant | Auditoria de ações sensíveis, alterações de permissão e sessões de *impersonation*. |
| `implementation_projects` | Agência | Projetos de implantação por empresa cliente. |
| `support_tickets` | Agência/Tenant | Chamados de suporte entre empresas clientes e a agência. |

---

# 22. REGRAS GERAIS DE NEGÓCIO

1. Toda empresa possui identificador único (`organization_id`) e isolamento total de dados via RLS.
2. Nenhuma empresa acessa dados, arquivos, embeddings ou credenciais de outra.
3. Novos clientes no MVP entram exclusivamente por onboarding assistido da agência.
4. Todo acesso administrativo da agência ao ambiente de um cliente exige *impersonation* visível e auditado.
5. Agentes só invocam ferramentas explicitamente autorizadas na sua versão publicada.
6. Toda execução de IA contabiliza consumo em `usage_records` e respeita a regra de cota (alerta 80%, pausa + transbordo humano em 100%).
7. Ações no modo `Assistido` ou marcadas como sensíveis exigem aprovação humana explícita em `approval_requests` (expirando sem executar).
8. Mensagens proativas no WhatsApp fora da janela de 24h só podem ser enviadas via template HSM aprovado e com respeito ao opt-in LGPD.
9. Ao assumir uma conversa, o atendente humano pausa imediatamente as respostas automáticas da IA naquela conversa.
10. Todo webhook externo é processado de forma idempotente para evitar duplicidades.
11. Alterações relevantes em agentes e automações são versionadas e passíveis de restauração.

---

# 23. ESCOPO DO MVP

## 23.1. Incluído no MVP

- **Fundação & Agência:** Login/Auth, isolamento multi-tenant (RLS), troca de contexto Agência × Empresa com auditoria, cadastro assistido de empresas, usuários, RBAC, planos (`Essencial`, `Profissional`, `Gestão`) e controle de cota de IA (80%/100%).
- **Dashboard:** Indicadores reais de Comercial, Atendimento, IA e Operacional com filtros funcionais, drill-down, exportação CSV e notificações in-app + e-mail crítico.
- **CRM:** Contatos + Oportunidades (`Lead` como etapa inicial), Kanban configurável com motivo de perda, lista com busca/filtros, timeline e tarefas vinculadas.
- **Atendimento:** Caixa de entrada unificada integrada à **WhatsApp Cloud API oficial**, templates HSM, janela de 24h, notas internas, status completos e handoff estruturado IA ↔ Humano.
- **Agentes IA:** Cadastro, versionamento, **Base de Conhecimento (RAG)** (PDF/DOCX/TXT/MD/FAQ), **Sandbox de testes**, fila de **Aprovações Pendentes**, monitoramento de execuções/custos e os 2 agentes iniciais (**SDR** e **Atendimento**).
- **Automações:** Gatilhos, condições simples, ações internas/notificações/IA, histórico e idempotência.
- **Tarefas:** CRUD completo vinculado a oportunidades e conversas.

## 23.2. Explicitamente Fora do MVP

- Auto-cadastro público (*self-service*) e cobrança automatizada com gateway de pagamento (Fase 5).
- Módulo de Marketing completo e publicação automática em redes sociais (Fase 6).
- Construtor visual de automações em canvas/nós (Fase 6).
- Agente Diretor multiagente, Marketplace de agentes, White Label e App mobile nativo (Fase 6).
- Inteligência preditiva e gestão financeira/fiscal completa.

---

# 24. ROADMAP DE DESENVOLVIMENTO

- **Fase 1 — Fundação & Multi-tenancy:** schema inicial no Lovable Cloud/Supabase com RLS, Auth, RBAC, troca de escopo Agência × Empresa (*impersonation* auditado), CRUD assistido de Empresas, Usuários, Planos e Limites.
- **Fase 2 — Operação Comercial (CRM + Tarefas):** Contatos, Oportunidades em Kanban/Lista configurável, detecção de duplicidade, timeline, Tarefas vinculadas e busca global.
- **Fase 3 — Atendimento + WhatsApp Oficial + 2 Agentes IA:** Integração WhatsApp Cloud API (webhooks + templates HSM + janela 24h), Caixa de entrada completa, Base de Conhecimento (RAG), Sandbox, Versionamento, Agente de Atendimento, Agente SDR, Aprovações Pendentes e regra de cota 80%/100%.
- **Fase 4 — Automações, Dashboard Real & Notificações:** Motor nativo de automações com idempotência e logs, KPIs reais com filtros/comparação/exportação CSV e central de notificações (in-app + e-mail).
- **Fase 5 — Monetização & Operação da Agência:** Integração com gateway de pagamento brasileiro, implantações estruturadas, chamados de suporte, relatórios avançados em PDF e gestão de margem.
- **Fase 6 — Expansão:** Marketing com IA, novos agentes especializados, Google Calendar/ERPs, construtor visual de fluxos, Agente Diretor, Marketplace e White Label.

---

# 25. CRITÉRIOS DE ACEITAÇÃO DO MVP E DEFINITION OF DONE

O MVP está pronto para operação comercial piloto quando:

1. Empresas são criadas pela agência, com isolamento validado por testes automatizados de RLS (usuário da empresa A nunca lê/escreve dados da empresa B).
2. Usuários acessam conforme RBAC e módulos do plano; *impersonation* da agência exibe banner e grava `audit_logs`.
3. Contatos e oportunidades fluem no CRM com funil configurável, histórico e tarefas.
4. Mensagens reais do WhatsApp oficial chegam e saem pela caixa de entrada, respeitando janela de 24h e templates HSM.
5. Agente de Atendimento responde usando somente a Base de Conhecimento autorizada (citando fonte no log) e transfere para humano preservando resumo e pausando a IA.
6. Agente SDR qualifica oportunidades e registra dados no CRM respeitando autonomia e fila de aprovações.
7. Estouro de cota dispara alerta em 80% e, em 100%, pausa agentes e encaminha novas conversas para fila humana sem perda de mensagem.
8. Automações básicas executam com log, tratamento de erro e sem duplicidade.
9. Dashboard reflete dados reais filtrados por período/departamento/usuário/agente.
10. Toda funcionalidade cumpre o **DoD**: fluxo principal + validação + RBAC/RLS + estados de loading/vazio/erro em `pt-BR` + responsividade + testes funcionais/segurança passando.

---

# 26. RISCOS E MITIGAÇÕES

| Risco | Mitigação |
|---|---|
| Escopo excessivo | Foco estrito nas Fases 1–4; Marketing completo, billing e canvas visual adiados |
| Estouro de custo de IA / erosão de margem | Alerta em 80%, pausa + transbordo humano em 100% e medição real por execução/empresa |
| Alucinação ou resposta incorreta de agentes | RAG com fonte rastreável, Sandbox obrigatório antes da publicação, modo Assistido e handoff humano |
| Bloqueio ou rejeição de templates no WhatsApp | Uso exclusivo da Cloud API oficial (Meta), opt-in registrado e validação prévia de templates HSM |
| Vazamento entre clientes | RLS obrigatório no Postgres por `organization_id` + testes automatizados de isolamento + auditoria de *impersonation* |
| Execuções duplicadas de webhooks | Chave de idempotência obrigatória em `messages` e `workflow_executions` |

---

# 27. PREMISSAS E DECISÕES CONSOLIDADAS (ATUALIZAÇÃO DA SEÇÃO 30)

| Tema | Status | Definição / Próxima Ação |
|---|---|---|
| Plataforma de desenvolvimento | **Definido** | TanStack Start + React 19 + Tailwind CSS v4 (repositório atual) |
| Banco de dados e Auth | **Definido** | Lovable Cloud (Supabase Postgres + Auth + Storage + RLS) |
| Provedor de IA | **Definido** | Lovable AI Gateway (server-side, multi-modelo) |
| Motor de automações | **Definido** | Motor nativo no MVP; `n8n` opcional para integrações customizadas |
| Provedor de WhatsApp (MVP) | **Definido** | WhatsApp Business Cloud API oficial (Meta) com templates HSM |
| Modelo do CRM (MVP) | **Definido** | Contatos + Oportunidades (`Lead` = etapa inicial do funil) |
| Regra de estouro de cota IA | **Definido** | Alertas 80%/100% + pausa automática de agentes + transbordo humano + opção de pacote extra |
| Nomenclatura de planos | **Definido** | `Essencial`, `Profissional` e `Gestão` |
| Onboarding no MVP | **Definido** | 100% assistido pela agência |
| Fluxo de aprovação humana | **Definido** | Fila unificada `approval_requests` com TTL e fallback seguro |
| Identidade visual inicial | **Definido** | Tema dark-only em `oklch` (`src/styles.css`), sujeito a rebranding comercial futuro |
| Nome comercial definitivo | **Pendente** | Decisão de marca/domínio antes do lançamento público |
| Preços finais e limites exatos | **Pendente** | Calibrar após custos reais dos clientes piloto (baseline já parametrizável) |
| Gateway de pagamento (BR) | **Pendente** | Definir antes da Fase 5 (ex.: Asaas, Pagar.me ou Stripe Brasil) |
| SLA comercial e política jurídica LGPD | **Pendente** | Revisão jurídica do contrato de DPA (Controlador/Operador) e prazos de retenção |

---

**FIM DO DOCUMENTO — PRD V1.1**
