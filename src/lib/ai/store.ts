import { notifyCloudModuleChange } from "@/lib/supabase/cloudBridge";
import type {
  AgentExecution,
  AiAgent,
  AiOpsState,
  ApprovalRequest,
  AutonomyLevel,
  Conversation,
  ConversationChannel,
  ConversationStatus,
  DocFormat,
  IntegrationConfig,
  KnowledgeDocument,
  WhatsappTemplate,
} from "./types";

const STORAGE_KEY = "ecossistema_ia.ai_ops.v1";
export const MAX_DOC_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB (PRD v1.1 §10.4)

export const AVAILABLE_MODELS = [
  "google/gemini-2.5-flash",
  "google/gemini-2.5-pro",
  "openai/gpt-4.1-mini",
] as const;

export const AVAILABLE_TOOLS = [
  "consultar_base_conhecimento",
  "consultar_crm",
  "criar_lead",
  "atualizar_contato",
  "criar_tarefa",
  "transferir_humano",
  "enviar_template_hsm",
] as const;

export const CONVERSATION_STATUSES: ConversationStatus[] = [
  "Nova",
  "Em atendimento IA",
  "Aguardando cliente",
  "Aguardando humano",
  "Em atendimento humano",
  "Resolvida",
  "Encerrada",
];

function nextId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function isWhatsappWindowOpen(conv: Conversation, nowMs = Date.now()): boolean {
  if (conv.channel !== "WhatsApp") return true;
  if (!conv.windowExpiresAt) return false;
  const exp = new Date(conv.windowExpiresAt).getTime();
  return !Number.isNaN(exp) && exp > nowMs;
}

export function createInitialAiOpsState(): AiOpsState {
  const org1 = "org-vida-plena";
  const org2 = "org-bem-estar";
  const org3 = "org-alicerce";

  const futureWindow = new Date(Date.now() + 18 * 60 * 60 * 1000).toISOString();
  const expiredWindow = new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString();
  const futureTtl = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();

  const integrations: IntegrationConfig[] = [
    {
      id: "int-1",
      organizationId: org1,
      provider: "whatsapp_cloud_api",
      displayName: "WhatsApp Business Cloud API (Meta)",
      status: "conectado",
      wabaId: "104928374651920",
      phoneNumberId: "392817465019283",
      displayPhone: "+55 11 98765-4321",
      webhookUrl: "https://api.ecossistemaia.com.br/webhooks/meta/org-vida-plena",
      lastTestedAt: "2026-12-26T14:00:00.000Z",
    },
    {
      id: "int-2",
      organizationId: org1,
      provider: "email_transactional",
      displayName: "E-mail Transacional (Alertas e Convites)",
      status: "conectado",
      lastTestedAt: "2026-12-26T13:30:00.000Z",
    },
    {
      id: "int-3",
      organizationId: org1,
      provider: "webhook",
      displayName: "Webhooks (Site / n8n opcional)",
      status: "desconectado",
      webhookUrl: "https://api.ecossistemaia.com.br/webhooks/inbound/org-vida-plena",
    },
    {
      id: "int-4",
      organizationId: org2,
      provider: "whatsapp_cloud_api",
      displayName: "WhatsApp Business Cloud API (Meta)",
      status: "conectado",
      wabaId: "204928374651999",
      phoneNumberId: "492817465019111",
      displayPhone: "+55 11 97654-3210",
      webhookUrl: "https://api.ecossistemaia.com.br/webhooks/meta/org-bem-estar",
      lastTestedAt: "2026-12-26T11:00:00.000Z",
    },
  ];

  const templates: WhatsappTemplate[] = [
    {
      id: "tpl-1",
      organizationId: org1,
      name: "retomada_atendimento_v1",
      category: "UTILITY",
      language: "pt_BR",
      body: "Olá {{1}}, vimos seu interesse na Clínica Vida Plena. Posso ajudar a concluir seu agendamento?",
      status: "aprovado",
    },
    {
      id: "tpl-2",
      organizationId: org1,
      name: "boas_vindas_sdr",
      category: "MARKETING",
      language: "pt_BR",
      body: "Olá {{1}}! Sou o assistente da Clínica Vida Plena. Gostaria de receber informações sobre nossos horários e planos?",
      status: "aprovado",
    },
    {
      id: "tpl-3",
      organizationId: org1,
      name: "confirmacao_reuniao",
      category: "UTILITY",
      language: "pt_BR",
      body: "Olá {{1}}, confirmamos seu horário para {{2}}. Caso precise reagendar, responda esta mensagem.",
      status: "em_analise",
    },
    {
      id: "tpl-4",
      organizationId: org2,
      name: "status_pedido_farmacia",
      category: "UTILITY",
      language: "pt_BR",
      body: "Olá {{1}}, seu pedido na Farmácia Bem Estar está pronto para retirada ou entrega.",
      status: "aprovado",
    },
  ];

  const documents: KnowledgeDocument[] = [
    {
      id: "doc-1",
      organizationId: org1,
      title: "Horários e Unidades — Clínica Vida Plena",
      category: "Atendimento",
      format: "FAQ",
      sizeBytes: 18400,
      scopeAgentId: null,
      content:
        "Atendemos de segunda a sexta das 08h às 19h e aos sábados das 08h às 13h na Unidade Jardins. Não atendemos aos domingos e feriados. Agendamentos podem ser feitos pelo WhatsApp.",
      status: "indexado",
      updatedAt: "2026-12-20T10:00:00.000Z",
    },
    {
      id: "doc-2",
      organizationId: org1,
      title: "Tabela de Planos e Implantação 2026",
      category: "Comercial",
      format: "PDF",
      sizeBytes: 428000,
      scopeAgentId: "ag-sdr-1",
      content:
        "Planos oficiais: Essencial (R$ 990/mês, 1 agente, 2.000 execuções), Profissional (R$ 2.190/mês, até 3 agentes, 10.000 execuções) e Gestão (R$ 4.490/mês, múltiplos agentes, 35.000 execuções). Implantação assistida leva de 7 a 15 dias úteis. Descontos acima de 10% exigem aprovação humana.",
      status: "indexado",
      updatedAt: "2026-12-22T15:30:00.000Z",
    },
    {
      id: "doc-3",
      organizationId: org1,
      title: "Política de Transferência Humana e LGPD",
      category: "Compliance",
      format: "MD",
      sizeBytes: 9200,
      scopeAgentId: null,
      content:
        "Sempre transfira para um atendente humano quando o cliente solicitar negociação comercial especial, relatar insatisfação ou quando não houver resposta na base de conhecimento autorizada. Nunca invente preços ou prazos.",
      status: "indexado",
      updatedAt: "2026-12-24T09:00:00.000Z",
    },
    {
      id: "doc-4",
      organizationId: org2,
      title: "FAQ Entregas e Convênios — Farmácia Bem Estar",
      category: "Atendimento",
      format: "TXT",
      sizeBytes: 12000,
      scopeAgentId: null,
      content:
        "Entregamos em até 2 horas na região central. Convênios empresariais possuem faturamento mensal com vencimento dia 10.",
      status: "indexado",
      updatedAt: "2026-12-18T11:00:00.000Z",
    },
  ];

  const agents: AiAgent[] = [
    {
      id: "ag-sdr-1",
      organizationId: org1,
      name: "Agente SDR",
      department: "Comercial",
      description:
        "Qualifica leads, responde sobre planos autorizados, registra score no CRM e agenda reuniões.",
      active: true,
      autonomy: "Supervisionado",
      currentVersion: 2,
      model: "google/gemini-2.5-flash",
      temperature: 0.3,
      systemPrompt:
        "Você é o Agente SDR da Clínica Vida Plena. Qualifique o lead perguntando porte da equipe, objetivo e urgência. Use apenas informações da Base de Conhecimento. Nunca invente preços ou descontos.",
      tools: ["consultar_base_conhecimento", "consultar_crm", "criar_lead", "transferir_humano"],
      runs: 1284,
      successRate: 96.2,
      costBrl: 184.3,
      versions: [
        {
          version: 2,
          model: "google/gemini-2.5-flash",
          temperature: 0.3,
          systemPrompt:
            "Você é o Agente SDR da Clínica Vida Plena. Qualifique o lead perguntando porte da equipe, objetivo e urgência. Use apenas informações da Base de Conhecimento. Nunca invente preços ou descontos.",
          tools: [
            "consultar_base_conhecimento",
            "consultar_crm",
            "criar_lead",
            "transferir_humano",
          ],
          changelog: "Reforço de guardrail anti-alucinação e planos v1.1.",
          publishedBy: "Rodrigo Vasconcelos",
          publishedAt: "2026-12-22T16:00:00.000Z",
        },
        {
          version: 1,
          model: "google/gemini-2.5-flash",
          temperature: 0.4,
          systemPrompt:
            "Você é o Agente SDR. Receba leads e qualifique interesse comercial antes de transferir.",
          tools: ["consultar_base_conhecimento", "criar_lead"],
          changelog: "Versão inicial publicada após validação no Sandbox.",
          publishedBy: "Rodrigo Vasconcelos",
          publishedAt: "2026-11-10T10:00:00.000Z",
        },
      ],
    },
    {
      id: "ag-atend-1",
      organizationId: org1,
      name: "Agente de Atendimento",
      department: "Atendimento",
      description:
        "Responde dúvidas frequentes com citação da base autorizada e transfere casos complexos para humanos.",
      active: true,
      autonomy: "Autônomo limitado",
      currentVersion: 3,
      model: "google/gemini-2.5-flash",
      temperature: 0.2,
      systemPrompt:
        "Você é o Agente de Atendimento da Clínica Vida Plena. Responda de forma objetiva e cordial usando somente documentos indexados. Se não souber, informe e acione transferir_humano.",
      tools: ["consultar_base_conhecimento", "transferir_humano", "criar_tarefa"],
      runs: 3412,
      successRate: 94.8,
      costBrl: 312.9,
      versions: [
        {
          version: 3,
          model: "google/gemini-2.5-flash",
          temperature: 0.2,
          systemPrompt:
            "Você é o Agente de Atendimento da Clínica Vida Plena. Responda de forma objetiva e cordial usando somente documentos indexados. Se não souber, informe e acione transferir_humano.",
          tools: ["consultar_base_conhecimento", "transferir_humano", "criar_tarefa"],
          changelog: "Inclusão de horário de sábado e política de handoff.",
          publishedBy: "Ana Ribeiro",
          publishedAt: "2026-12-20T11:30:00.000Z",
        },
      ],
    },
    {
      id: "ag-followup-1",
      organizationId: org1,
      name: "Agente de Follow-up",
      department: "Comercial",
      description:
        "Sugere mensagens de retomada para oportunidades paradas — sempre exige aprovação humana.",
      active: true,
      autonomy: "Assistido",
      currentVersion: 1,
      model: "google/gemini-2.5-flash",
      temperature: 0.4,
      systemPrompt:
        "Crie sugestões curtas e respeitosas de follow-up para leads sem resposta há 3 dias, utilizando templates HSM quando necessário.",
      tools: ["consultar_crm", "enviar_template_hsm"],
      runs: 640,
      successRate: 98.1,
      costBrl: 41.6,
      versions: [
        {
          version: 1,
          model: "google/gemini-2.5-flash",
          temperature: 0.4,
          systemPrompt:
            "Crie sugestões curtas e respeitosas de follow-up para leads sem resposta há 3 dias, utilizando templates HSM quando necessário.",
          tools: ["consultar_crm", "enviar_template_hsm"],
          changelog: "Publicação inicial em modo Assistido.",
          publishedBy: "Ana Ribeiro",
          publishedAt: "2026-11-28T14:00:00.000Z",
        },
      ],
    },
    {
      id: "ag-atend-2",
      organizationId: org2,
      name: "Agente de Atendimento",
      department: "Atendimento",
      description: "Atende dúvidas de entregas e convênios da Farmácia Bem Estar.",
      active: true,
      autonomy: "Autônomo limitado",
      currentVersion: 1,
      model: "google/gemini-2.5-flash",
      temperature: 0.2,
      systemPrompt: "Responda sobre entregas e convênios usando a base da Farmácia Bem Estar.",
      tools: ["consultar_base_conhecimento", "transferir_humano"],
      runs: 2000,
      successRate: 95.4,
      costBrl: 142.0,
      versions: [
        {
          version: 1,
          model: "google/gemini-2.5-flash",
          temperature: 0.2,
          systemPrompt: "Responda sobre entregas e convênios usando a base da Farmácia Bem Estar.",
          tools: ["consultar_base_conhecimento", "transferir_humano"],
          changelog: "Versão inicial.",
          publishedBy: "Rodrigo Vasconcelos",
          publishedAt: "2026-10-01T10:00:00.000Z",
        },
      ],
    },
    {
      id: "ag-sdr-3",
      organizationId: org3,
      name: "Agente SDR Imobiliário",
      department: "Comercial",
      description: "Qualifica compradores interessados nos lançamentos da Construtora Alicerce.",
      active: true,
      autonomy: "Supervisionado",
      currentVersion: 1,
      model: "google/gemini-2.5-pro",
      temperature: 0.3,
      systemPrompt: "Qualifique interesse em imóveis da Construtora Alicerce.",
      tools: ["consultar_base_conhecimento", "criar_lead"],
      runs: 412,
      successRate: 97.0,
      costBrl: 89.5,
      versions: [
        {
          version: 1,
          model: "google/gemini-2.5-pro",
          temperature: 0.3,
          systemPrompt: "Qualifique interesse em imóveis da Construtora Alicerce.",
          tools: ["consultar_base_conhecimento", "criar_lead"],
          changelog: "Em validação de implantação.",
          publishedBy: "Rodrigo Vasconcelos",
          publishedAt: "2026-12-01T10:00:00.000Z",
        },
      ],
    },
  ];

  const conversations: Conversation[] = [
    {
      id: "conv-1",
      organizationId: org1,
      contactName: "Ana Ribeiro",
      contactPhoneE164: "+5511987654321",
      channel: "WhatsApp",
      status: "Em atendimento IA",
      assigneeName: "Agente de Atendimento",
      aiPaused: false,
      windowExpiresAt: futureWindow,
      preview: "Vocês atendem aos sábados?",
      time: "09:42",
      unread: 0,
      messages: [
        {
          id: "msg-1",
          sender: "cliente",
          senderName: "Ana Ribeiro",
          text: "Olá! Gostaria de saber sobre os planos.",
          time: "09:38",
          deliveryStatus: "lida",
        },
        {
          id: "msg-2",
          sender: "agente",
          senderName: "Agente de Atendimento",
          text: "Olá, Ana! Temos os planos Essencial, Profissional e Gestão. Posso entender melhor sua necessidade para indicar o ideal?",
          time: "09:38",
          deliveryStatus: "lida",
        },
        {
          id: "msg-3",
          sender: "cliente",
          senderName: "Ana Ribeiro",
          text: "Somos uma clínica com 4 recepcionistas. Vocês atendem aos sábados?",
          time: "09:42",
          deliveryStatus: "lida",
        },
      ],
    },
    {
      id: "conv-2",
      organizationId: org1,
      contactName: "Bruno Teixeira",
      contactPhoneE164: "+5511953334455",
      channel: "WhatsApp",
      status: "Aguardando humano",
      assigneeName: "Fila Comercial",
      aiPaused: true,
      windowExpiresAt: futureWindow,
      handoffSummary:
        "Lead recebeu proposta do Plano Profissional e solicitou negociação de condição especial na implantação.",
      handoffReason: "Solicitação de desconto/negociação (regra de compliance comercial)",
      previousAgentName: "Agente SDR",
      preview: "Quero falar com um consultor",
      time: "09:15",
      unread: 1,
      messages: [
        {
          id: "msg-4",
          sender: "cliente",
          senderName: "Bruno Teixeira",
          text: "Recebi a proposta. Dá para negociar o valor da implantação?",
          time: "09:12",
          deliveryStatus: "lida",
        },
        {
          id: "msg-5",
          sender: "agente",
          senderName: "Agente SDR",
          text: "Vou transferir você para um consultor humano que pode avaliar condições especiais com todo o histórico preservado.",
          time: "09:13",
          deliveryStatus: "entregue",
        },
        {
          id: "msg-6",
          sender: "nota_interna",
          senderName: "Marina Costa",
          text: "Podemos aprovar parcelamento em até 3x sem juros para fechar esta semana.",
          time: "09:14",
          deliveryStatus: "entregue",
        },
        {
          id: "msg-7",
          sender: "cliente",
          senderName: "Bruno Teixeira",
          text: "Quero falar com um consultor",
          time: "09:15",
          deliveryStatus: "lida",
        },
      ],
    },
    {
      id: "conv-3",
      organizationId: org1,
      contactName: "Diego Rocha",
      contactPhoneE164: "+5511944445566",
      channel: "WhatsApp",
      status: "Aguardando cliente",
      assigneeName: "Marina Costa",
      aiPaused: true,
      windowExpiresAt: expiredWindow,
      preview: "Janela de 24h expirada — utilize template HSM",
      time: "Há 2 dias",
      unread: 0,
      messages: [
        {
          id: "msg-8",
          sender: "cliente",
          senderName: "Diego Rocha",
          text: "Qual o prazo de implantação?",
          time: "24/12 11:02",
          deliveryStatus: "lida",
        },
        {
          id: "msg-9",
          sender: "agente",
          senderName: "Agente SDR",
          text: "A implantação assistida leva de 7 a 15 dias úteis.",
          time: "24/12 11:02",
          deliveryStatus: "lida",
        },
      ],
    },
    {
      id: "conv-4",
      organizationId: org2,
      contactName: "Patrícia Nogueira",
      contactPhoneE164: "+5511935556677",
      channel: "WhatsApp",
      status: "Aguardando humano",
      assigneeName: "Carlos Mendes",
      aiPaused: true,
      windowExpiresAt: futureWindow,
      handoffSummary:
        "Empresa atingiu 100% da cota mensal de IA (2.000/2.000). Conversa transferida automaticamente para a fila humana sem perda de mensagens.",
      handoffReason: "Estouro de 100% da cota mensal de IA (PRD §17.2)",
      previousAgentName: "Agente de Atendimento",
      preview: "Vocês entregam hoje até 18h?",
      time: "10:05",
      unread: 1,
      messages: [
        {
          id: "msg-10",
          sender: "cliente",
          senderName: "Patrícia Nogueira",
          text: "Vocês entregam hoje até 18h na região central?",
          time: "10:05",
          deliveryStatus: "lida",
        },
      ],
    },
  ];

  const approvals: ApprovalRequest[] = [
    {
      id: "apr-1",
      organizationId: org1,
      agentId: "ag-followup-1",
      agentName: "Agente de Follow-up",
      conversationId: "conv-3",
      actionLabel: "Enviar template HSM de retomada (WhatsApp)",
      proposedContent:
        "Olá Diego, vimos seu interesse na Clínica Vida Plena. Posso ajudar a concluir seu agendamento?",
      status: "pendente",
      expiresAt: futureTtl,
      createdAt: "2026-12-26T15:00:00.000Z",
    },
    {
      id: "apr-2",
      organizationId: org1,
      agentId: "ag-sdr-1",
      agentName: "Agente SDR",
      conversationId: "conv-2",
      actionLabel: "Resposta comercial (condição de implantação)",
      proposedContent:
        "Olá Bruno! Conseguimos avaliar o parcelamento da implantação em 3x. Posso agendar 15 min com a Marina ainda hoje?",
      status: "pendente",
      expiresAt: futureTtl,
      createdAt: "2026-12-26T15:10:00.000Z",
    },
  ];

  const executions: AgentExecution[] = [
    {
      id: "exe-1",
      organizationId: org1,
      agentId: "ag-atend-1",
      agentName: "Agente de Atendimento",
      agentVersion: 3,
      trigger: "whatsapp",
      inputText: "Olá! Gostaria de saber sobre os planos.",
      outputText:
        "Olá, Ana! Temos os planos Essencial, Profissional e Gestão. Posso entender melhor sua necessidade?",
      citedSources: ["Tabela de Planos e Implantação 2026"],
      toolsUsed: ["consultar_base_conhecimento"],
      status: "sucesso",
      durationMs: 740,
      tokensUsed: 612,
      costBrl: 0.014,
      createdAt: "2026-12-26T12:38:00.000Z",
    },
    {
      id: "exe-2",
      organizationId: org2,
      agentId: "ag-atend-2",
      agentName: "Agente de Atendimento",
      agentVersion: 1,
      trigger: "whatsapp",
      inputText: "Vocês entregam hoje até 18h na região central?",
      outputText:
        "Execução bloqueada: cota mensal de IA em 100%. Conversa encaminhada automaticamente para atendimento humano.",
      citedSources: [],
      toolsUsed: ["transferir_humano"],
      status: "bloqueado_cota",
      durationMs: 18,
      tokensUsed: 0,
      costBrl: 0,
      createdAt: "2026-12-26T13:05:00.000Z",
    },
  ];

  return {
    conversations,
    templates,
    documents,
    agents,
    executions,
    approvals,
    integrations,
  };
}

export function loadAiOpsState(): AiOpsState {
  if (typeof window === "undefined") return createInitialAiOpsState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialAiOpsState();
    const parsed = JSON.parse(raw) as Partial<AiOpsState>;
    if (!parsed.conversations || !parsed.agents || !parsed.documents) {
      return createInitialAiOpsState();
    }
    const base = createInitialAiOpsState();
    return {
      conversations: parsed.conversations,
      templates: parsed.templates ?? base.templates,
      documents: parsed.documents,
      agents: parsed.agents,
      executions: parsed.executions ?? base.executions,
      approvals: parsed.approvals ?? base.approvals,
      integrations: parsed.integrations ?? base.integrations,
    };
  } catch {
    return createInitialAiOpsState();
  }
}

export function saveAiOpsState(state: AiOpsState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
  notifyCloudModuleChange("client_ai_ops", state);
}

/**
 * Simple lexical RAG matcher scoped strictly to organizationId + agent scope (PRD §10.4).
 */
export function retrieveKnowledgeSources(
  documents: KnowledgeDocument[],
  organizationId: string,
  agentId: string,
  query: string,
): KnowledgeDocument[] {
  const tokens = query
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);

  if (tokens.length === 0) return [];

  const eligible = documents.filter(
    (d) =>
      d.organizationId === organizationId &&
      d.status === "indexado" &&
      (d.scopeAgentId === null || d.scopeAgentId === agentId),
  );

  const scored = eligible
    .map((doc) => {
      const haystack = `${doc.title} ${doc.category} ${doc.content}`
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
      const score = tokens.reduce((acc, tok) => acc + (haystack.includes(tok) ? 1 : 0), 0);
      return { doc, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, 2).map((x) => x.doc);
}

export function addKnowledgeDocument(
  state: AiOpsState,
  input: {
    organizationId: string;
    title: string;
    category: string;
    format: DocFormat;
    sizeBytes: number;
    scopeAgentId: string | null;
    content: string;
  },
  maxKbDocs: number,
): { state: AiOpsState; error?: string } {
  if (input.sizeBytes > MAX_DOC_SIZE_BYTES) {
    return { state, error: "Arquivo excede o limite de 10 MB por documento (PRD §10.4)." };
  }
  const currentCount = state.documents.filter(
    (d) => d.organizationId === input.organizationId,
  ).length;
  if (currentCount >= maxKbDocs) {
    return {
      state,
      error: `Limite de ${maxKbDocs} documentos na Base de Conhecimento do plano atingido.`,
    };
  }
  const doc: KnowledgeDocument = {
    id: nextId("doc"),
    organizationId: input.organizationId,
    title: input.title.trim(),
    category: input.category.trim() || "Geral",
    format: input.format,
    sizeBytes: input.sizeBytes,
    scopeAgentId: input.scopeAgentId,
    content: input.content.trim(),
    status: "indexado",
    updatedAt: new Date().toISOString(),
  };
  return {
    state: {
      ...state,
      documents: [doc, ...state.documents],
    },
  };
}

export function removeKnowledgeDocument(state: AiOpsState, docId: string): AiOpsState {
  return {
    ...state,
    documents: state.documents.filter((d) => d.id !== docId),
  };
}

export function updateKnowledgeDocument(
  state: AiOpsState,
  docId: string,
  patch: {
    title?: string | undefined;
    category?: string | undefined;
    format?: DocFormat | undefined;
    scopeAgentId?: string | null | undefined;
    content?: string | undefined;
  },
): AiOpsState {
  const now = new Date().toISOString();
  return {
    ...state,
    documents: state.documents.map((d) =>
      d.id === docId
        ? {
            ...d,
            title: patch.title?.trim() || d.title,
            category: patch.category?.trim() || d.category,
            format: patch.format ?? d.format,
            scopeAgentId: patch.scopeAgentId !== undefined ? patch.scopeAgentId : d.scopeAgentId,
            content: patch.content !== undefined ? patch.content.trim() : d.content,
            sizeBytes:
              patch.content !== undefined
                ? Math.max(256, new Blob([patch.content]).size)
                : d.sizeBytes,
            updatedAt: now,
          }
        : d,
    ),
  };
}

export function createAgent(
  state: AiOpsState,
  input: {
    organizationId: string;
    name: string;
    department: string;
    description: string;
    autonomy: AutonomyLevel;
    model: string;
    temperature: number;
    systemPrompt: string;
    tools: string[];
    executionLimitPerDay?: number | undefined;
    triggers?: string[] | undefined;
    publishedBy: string;
  },
  maxAgents: number,
): { state: AiOpsState; error?: string } {
  const activeCount = state.agents.filter(
    (a) => a.organizationId === input.organizationId && a.active,
  ).length;
  const shouldActivate = activeCount < maxAgents;
  const now = new Date().toISOString();
  const agent: AiAgent = {
    id: nextId("ag"),
    organizationId: input.organizationId,
    name: input.name.trim(),
    department: input.department.trim() || "Atendimento",
    description: input.description.trim(),
    active: shouldActivate,
    autonomy: input.autonomy,
    currentVersion: 1,
    model: input.model,
    temperature: input.temperature,
    systemPrompt: input.systemPrompt.trim(),
    tools: input.tools,
    executionLimitPerDay: input.executionLimitPerDay ?? 500,
    triggers: input.triggers ?? ["Nova conversa", "Novo lead"],
    runs: 0,
    successRate: 100,
    costBrl: 0,
    versions: [
      {
        version: 1,
        model: input.model,
        temperature: input.temperature,
        systemPrompt: input.systemPrompt.trim(),
        tools: input.tools,
        changelog: "Versão inicial criada.",
        publishedBy: input.publishedBy,
        publishedAt: now,
      },
    ],
  };
  return {
    state: { ...state, agents: [agent, ...state.agents] },
  };
}

export function publishAgentVersion(
  state: AiOpsState,
  agentId: string,
  input: {
    autonomy: AutonomyLevel;
    model: string;
    temperature: number;
    systemPrompt: string;
    tools: string[];
    executionLimitPerDay?: number | undefined;
    triggers?: string[] | undefined;
    changelog: string;
    publishedBy: string;
  },
): AiOpsState {
  const now = new Date().toISOString();
  return {
    ...state,
    agents: state.agents.map((a) => {
      if (a.id !== agentId) return a;
      const nextVersion = a.currentVersion + 1;
      const versionEntry = {
        version: nextVersion,
        model: input.model,
        temperature: input.temperature,
        systemPrompt: input.systemPrompt.trim(),
        tools: input.tools,
        changelog: input.changelog.trim() || `Publicação v${nextVersion}`,
        publishedBy: input.publishedBy,
        publishedAt: now,
      };
      return {
        ...a,
        autonomy: input.autonomy,
        currentVersion: nextVersion,
        model: input.model,
        temperature: input.temperature,
        systemPrompt: input.systemPrompt.trim(),
        tools: input.tools,
        executionLimitPerDay: input.executionLimitPerDay ?? a.executionLimitPerDay,
        triggers: input.triggers ?? a.triggers,
        versions: [versionEntry, ...a.versions],
      };
    }),
  };
}

export function restoreAgentVersion(
  state: AiOpsState,
  agentId: string,
  targetVersion: number,
  restoredBy: string,
): AiOpsState {
  const agent = state.agents.find((a) => a.id === agentId);
  const found = agent?.versions.find((v) => v.version === targetVersion);
  if (!agent || !found) return state;

  return publishAgentVersion(state, agentId, {
    autonomy: agent.autonomy,
    model: found.model,
    temperature: found.temperature,
    systemPrompt: found.systemPrompt,
    tools: found.tools,
    changelog: `Restaurada a partir da v${targetVersion}`,
    publishedBy: restoredBy,
  });
}

export function toggleAgentActive(
  state: AiOpsState,
  agentId: string,
  active: boolean,
  maxAgents: number,
): { state: AiOpsState; error?: string } {
  const target = state.agents.find((a) => a.id === agentId);
  if (!target) return { state };
  if (active) {
    const activeCount = state.agents.filter(
      (a) => a.organizationId === target.organizationId && a.active && a.id !== agentId,
    ).length;
    if (activeCount >= maxAgents) {
      return {
        state,
        error: `Limite de ${maxAgents} agente(s) ativo(s) no plano atingido.`,
      };
    }
  }
  return {
    state: {
      ...state,
      agents: state.agents.map((a) => (a.id === agentId ? { ...a, active } : a)),
    },
  };
}

export function simulateAgentRun(
  state: AiOpsState,
  input: {
    agentId: string;
    prompt: string;
    trigger: AgentExecution["trigger"];
    conversationId?: string | undefined;
    quotaBlocked: boolean;
  },
): { state: AiOpsState; execution: AgentExecution; approval?: ApprovalRequest } {
  const agent = state.agents.find((a) => a.id === input.agentId);
  const now = new Date().toISOString();

  if (!agent) {
    const fallbackExec: AgentExecution = {
      id: nextId("exe"),
      organizationId: "",
      agentId: input.agentId,
      agentName: "Agente",
      agentVersion: 1,
      trigger: input.trigger,
      inputText: input.prompt,
      outputText: "Agente não encontrado.",
      citedSources: [],
      toolsUsed: [],
      status: "erro",
      durationMs: 10,
      tokensUsed: 0,
      costBrl: 0,
      createdAt: now,
    };
    return { state, execution: fallbackExec };
  }

  // PRD §17.2: Cota em 100% -> pausa automática + transbordo humano sem acionar modelo
  if (input.quotaBlocked && input.trigger !== "sandbox") {
    const exec: AgentExecution = {
      id: nextId("exe"),
      organizationId: agent.organizationId,
      agentId: agent.id,
      agentName: agent.name,
      agentVersion: agent.currentVersion,
      trigger: input.trigger,
      inputText: input.prompt,
      outputText:
        "Execução bloqueada: cota mensal de IA em 100%. Conversa transferida automaticamente para a fila humana.",
      citedSources: [],
      toolsUsed: ["transferir_humano"],
      status: "bloqueado_cota",
      durationMs: 15,
      tokensUsed: 0,
      costBrl: 0,
      createdAt: now,
    };
    const nextConvs = input.conversationId
      ? state.conversations.map((c) =>
          c.id === input.conversationId
            ? {
                ...c,
                status: "Aguardando humano" as ConversationStatus,
                aiPaused: true,
                handoffReason: "Cota mensal de IA atingida (100%)",
                handoffSummary:
                  "Agente pausado automaticamente por limite de cota. Nenhuma mensagem foi perdida.",
                previousAgentName: agent.name,
              }
            : c,
        )
      : state.conversations;
    return {
      execution: exec,
      state: {
        ...state,
        conversations: nextConvs,
        executions: [exec, ...state.executions].slice(0, 100),
      },
    };
  }

  const sources = retrieveKnowledgeSources(
    state.documents,
    agent.organizationId,
    agent.id,
    input.prompt,
  );

  const toolsUsed = sources.length > 0 ? ["consultar_base_conhecimento"] : ["transferir_humano"];
  const outputText =
    sources.length > 0
      ? `Com base em "${sources[0]!.title}": ${sources[0]!.content}`
      : "Não encontrei essa informação na base de conhecimento autorizada. Vou transferir seu atendimento para um especialista humano para garantir precisão.";

  const tokensUsed = 420 + Math.min(800, input.prompt.length * 4);
  const costBrl = Number((tokensUsed * 0.000025).toFixed(4));
  const needsApproval = agent.autonomy === "Assistido" && input.trigger !== "sandbox";

  const exec: AgentExecution = {
    id: nextId("exe"),
    organizationId: agent.organizationId,
    agentId: agent.id,
    agentName: agent.name,
    agentVersion: agent.currentVersion,
    trigger: input.trigger,
    inputText: input.prompt,
    outputText,
    citedSources: sources.map((s) => s.title),
    toolsUsed,
    status: needsApproval ? "aguardando_aprovacao" : "sucesso",
    durationMs: 620,
    tokensUsed,
    costBrl,
    createdAt: now,
  };

  let nextApprovals = state.approvals;
  let createdApproval: ApprovalRequest | undefined;
  let nextConvs = state.conversations;

  if (needsApproval) {
    createdApproval = {
      id: nextId("apr"),
      organizationId: agent.organizationId,
      agentId: agent.id,
      agentName: agent.name,
      conversationId: input.conversationId,
      actionLabel: input.conversationId
        ? "Enviar resposta gerada pela IA na conversa"
        : "Executar ação sugerida pelo agente",
      proposedContent: outputText,
      status: "pendente",
      expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
      createdAt: now,
    };
    nextApprovals = [createdApproval, ...nextApprovals];
  } else if (input.conversationId && input.trigger !== "sandbox") {
    const noKnowledge = sources.length === 0;
    nextConvs = state.conversations.map((c) => {
      if (c.id !== input.conversationId) return c;
      return {
        ...c,
        status: noKnowledge ? ("Aguardando humano" as ConversationStatus) : "Em atendimento IA",
        aiPaused: noKnowledge,
        handoffReason: noKnowledge
          ? "Informação não encontrada na base de conhecimento autorizada"
          : c.handoffReason,
        handoffSummary: noKnowledge
          ? `Cliente perguntou: "${input.prompt}". Agente escalonou conforme guardrail anti-alucinação.`
          : c.handoffSummary,
        previousAgentName: noKnowledge ? agent.name : c.previousAgentName,
        preview: outputText,
        time: "agora",
        messages: [
          ...c.messages,
          {
            id: nextId("msg"),
            sender: "agente",
            senderName: agent.name,
            text: outputText,
            time: "agora",
            deliveryStatus: "entregue",
          },
        ],
      };
    });
  }

  const nextAgents = state.agents.map((a) =>
    a.id === agent.id
      ? {
          ...a,
          runs: a.runs + (input.trigger === "sandbox" ? 0 : 1),
          costBrl: Number((a.costBrl + costBrl).toFixed(2)),
        }
      : a,
  );

  return {
    execution: exec,
    ...(createdApproval ? { approval: createdApproval } : {}),
    state: {
      ...state,
      agents: nextAgents,
      conversations: nextConvs,
      approvals: nextApprovals,
      executions: [exec, ...state.executions].slice(0, 100),
    },
  };
}

export function resolveApproval(
  state: AiOpsState,
  approvalId: string,
  decision: "aprovada" | "editada_e_aprovada" | "rejeitada",
  reviewerName: string,
  editedContent?: string,
): AiOpsState {
  const target = state.approvals.find((a) => a.id === approvalId);
  if (!target || target.status !== "pendente") return state;

  const finalContent =
    decision === "editada_e_aprovada" && editedContent?.trim()
      ? editedContent.trim()
      : target.proposedContent;
  const now = new Date().toISOString();

  let nextConvs = state.conversations;
  if ((decision === "aprovada" || decision === "editada_e_aprovada") && target.conversationId) {
    nextConvs = state.conversations.map((c) => {
      if (c.id !== target.conversationId) return c;
      return {
        ...c,
        preview: finalContent,
        time: "agora",
        messages: [
          ...c.messages,
          {
            id: nextId("msg"),
            sender: "agente",
            senderName: `${target.agentName} (aprovado por ${reviewerName})`,
            text: finalContent,
            time: "agora",
            deliveryStatus: "entregue",
          },
        ],
      };
    });
  }

  return {
    ...state,
    conversations: nextConvs,
    approvals: state.approvals.map((a) =>
      a.id === approvalId
        ? {
            ...a,
            status: decision,
            finalContent: decision === "rejeitada" ? undefined : finalContent,
            reviewedBy: reviewerName,
            reviewedAt: now,
          }
        : a,
    ),
  };
}

export function sendHumanMessage(
  state: AiOpsState,
  conversationId: string,
  senderName: string,
  text: string,
  options?: { templateName?: string; attachmentName?: string; nowMs?: number },
): { state: AiOpsState; error?: string } {
  const conv = state.conversations.find((c) => c.id === conversationId);
  const trimmed = text.trim();
  if (!conv || (!trimmed && !options?.attachmentName)) return { state, error: "Mensagem vazia." };
  if (conv.status === "Resolvida" || conv.status === "Encerrada") {
    return { state, error: "Reabra a conversa antes de enviar novas mensagens." };
  }

  const windowOpen = isWhatsappWindowOpen(conv, options?.nowMs);
  if (!windowOpen && !options?.templateName) {
    return {
      state,
      error: "Janela de 24h do WhatsApp expirada. Selecione um template HSM aprovado pela Meta.",
    };
  }

  const bodyText = trimmed || `Arquivo anexado: ${options?.attachmentName}`;

  return {
    state: {
      ...state,
      conversations: state.conversations.map((c) =>
        c.id === conversationId
          ? {
              ...c,
              status: "Em atendimento humano",
              assigneeName: senderName,
              aiPaused: true,
              preview: bodyText,
              time: "agora",
              unread: 0,
              messages: [
                ...c.messages,
                {
                  id: nextId("msg"),
                  sender: "humano",
                  senderName,
                  text: bodyText,
                  time: "agora",
                  deliveryStatus: "entregue",
                  templateName: options?.templateName,
                  attachmentName: options?.attachmentName,
                },
              ],
            }
          : c,
      ),
    },
  };
}

export function transferConversationToHuman(
  state: AiOpsState,
  conversationId: string,
  targetAssigneeName: string,
  reason: string,
  actorName: string,
): AiOpsState {
  const trimmedTarget = targetAssigneeName.trim();
  if (!trimmedTarget) return state;
  const trimmedReason = reason.trim() || `Transferência manual por ${actorName}`;
  return {
    ...state,
    conversations: state.conversations.map((c) =>
      c.id === conversationId
        ? {
            ...c,
            status: "Aguardando humano",
            assigneeName: trimmedTarget,
            aiPaused: true,
            handoffReason: trimmedReason,
            handoffSummary: `Conversa transferida de ${c.assigneeName} para ${trimmedTarget}. Histórico integral preservado (${c.messages.length} mensagens).`,
            previousAgentName: c.assigneeName,
            messages: [
              ...c.messages,
              {
                id: nextId("msg"),
                sender: "nota_interna",
                senderName: actorName,
                text: `Conversa transferida para ${trimmedTarget}. Motivo: ${trimmedReason}`,
                time: "agora",
                deliveryStatus: "entregue",
              },
            ],
          }
        : c,
    ),
  };
}

export interface ExecutiveAnalysisReport {
  generatedAt: string;
  organizationName: string;
  periodLabel: string;
  facts: { label: string; value: string; source: string }[];
  inferences: string[];
  recommendations: { priority: "alta" | "media"; title: string; action: string }[];
}

/**
 * Agente Analista de Gestão (PRD §13.3): separa explicitamente fatos registrados,
 * inferências e recomendações com origem dos dados.
 */
export function generateExecutiveAnalysis(input: {
  organizationName: string;
  periodLabel: string;
  dealsCount: number;
  openDealsValue: number;
  wonDealsCount: number;
  overdueTasksCount: number;
  openConversationsCount: number;
  handoffConversationsCount: number;
  activeAgentsCount: number;
  agentErrorExecutionsCount: number;
  quotaPercent: number;
  workflowRunsCount: number;
}): ExecutiveAnalysisReport {
  const conversionPct =
    input.dealsCount > 0 ? Math.round((input.wonDealsCount / input.dealsCount) * 100) : 0;
  const handoffPct =
    input.openConversationsCount > 0
      ? Math.round((input.handoffConversationsCount / input.openConversationsCount) * 100)
      : 0;

  const facts = [
    {
      label: "Pipeline Comercial",
      value: `${input.dealsCount} oportunidades (${input.wonDealsCount} ganhas · conversão ${conversionPct}% · R$ ${input.openDealsValue.toLocaleString("pt-BR")} em aberto)`,
      source: "Módulo CRM (deals + pipeline_stages)",
    },
    {
      label: "Atendimento e Handoff",
      value: `${input.openConversationsCount} conversas abertas (${input.handoffConversationsCount} aguardando/em atendimento humano — ${handoffPct}%)`,
      source: "Módulo Atendimento (conversations)",
    },
    {
      label: "Operação de IA e Cota",
      value: `${input.activeAgentsCount} agentes ativos · ${input.agentErrorExecutionsCount} erro(s)/bloqueio(s) · cota mensal em ${input.quotaPercent}%`,
      source: "Módulo Agentes IA (agents + agent_executions + usage_records)",
    },
    {
      label: "Execução Operacional",
      value: `${input.overdueTasksCount} tarefa(s) atrasada(s) · ${input.workflowRunsCount.toLocaleString("pt-BR")} execuções de automação`,
      source: "Módulos Tarefas & Automações (tasks + workflows)",
    },
  ];

  const inferences: string[] = [];
  if (input.overdueTasksCount > 0) {
    inferences.push(
      `O acúmulo de ${input.overdueTasksCount} tarefa(s) atrasada(s) tende a reduzir a velocidade de avanço no funil comercial.`,
    );
  } else {
    inferences.push("A equipe operacional está mantendo os prazos em dia sem gargalo de tarefas.");
  }
  if (handoffPct >= 40) {
    inferences.push(
      `A taxa de transferência humana (${handoffPct}%) indica oportunidade de enriquecer a Base de Conhecimento (RAG) para dúvidas recorrentes.`,
    );
  }
  if (input.quotaPercent >= 80) {
    inferences.push(
      `Com a cota mensal em ${input.quotaPercent}%, há risco de pausa automática dos agentes antes do fechamento do ciclo.`,
    );
  }
  if (inferences.length < 2) {
    inferences.push(
      "A operação demonstra estabilidade nos agentes publicados, permitindo escalar automações de follow-up comercial.",
    );
  }

  const recommendations: ExecutiveAnalysisReport["recommendations"] = [];
  if (input.quotaPercent >= 80) {
    recommendations.push({
      priority: "alta",
      title: "Garantir continuidade da cota de IA",
      action:
        "Contratar pacote extra de execuções ou revisar gatilhos de maior volume em Configurações → Limites de IA.",
    });
  }
  if (input.overdueTasksCount > 0) {
    recommendations.push({
      priority: "alta",
      title: "Zerar fila de tarefas vencidas",
      action:
        "Priorizar as tarefas atrasadas em /tarefas e ativar alerta automático de SLA em Automações → Regras de Alertas.",
    });
  }
  if (input.handoffConversationsCount > 0) {
    recommendations.push({
      priority: "media",
      title: "Reduzir transbordos recorrentes com RAG",
      action:
        "Adicionar FAQs dos motivos mais frequentes de transferência humana na Base de Conhecimento e validar no Sandbox.",
    });
  }
  if (recommendations.length === 0) {
    recommendations.push({
      priority: "media",
      title: "Expandir automação de follow-up",
      action:
        "Ativar o Agente de Follow-up em modo Assistido para aumentar a taxa de conversão do funil.",
    });
  }

  return {
    generatedAt: new Date().toISOString(),
    organizationName: input.organizationName,
    periodLabel: input.periodLabel,
    facts,
    inferences,
    recommendations,
  };
}

export function addInternalNote(
  state: AiOpsState,
  conversationId: string,
  authorName: string,
  text: string,
): AiOpsState {
  const trimmed = text.trim();
  if (!trimmed) return state;
  return {
    ...state,
    conversations: state.conversations.map((c) =>
      c.id === conversationId
        ? {
            ...c,
            messages: [
              ...c.messages,
              {
                id: nextId("msg"),
                sender: "nota_interna",
                senderName: authorName,
                text: trimmed,
                time: "agora",
                deliveryStatus: "entregue",
              },
            ],
          }
        : c,
    ),
  };
}

export function assumeConversation(
  state: AiOpsState,
  conversationId: string,
  humanName: string,
): AiOpsState {
  return {
    ...state,
    conversations: state.conversations.map((c) =>
      c.id === conversationId
        ? {
            ...c,
            status: "Em atendimento humano",
            assigneeName: humanName,
            aiPaused: true,
            unread: 0,
          }
        : c,
    ),
  };
}

export function returnConversationToAi(
  state: AiOpsState,
  conversationId: string,
  quotaBlocked: boolean,
): { state: AiOpsState; error?: string } {
  if (quotaBlocked) {
    return {
      state,
      error:
        "Não é possível devolver à IA: a empresa atingiu 100% da cota mensal. Adicione um pacote extra primeiro.",
    };
  }
  return {
    state: {
      ...state,
      conversations: state.conversations.map((c) =>
        c.id === conversationId
          ? {
              ...c,
              status: "Em atendimento IA",
              assigneeName: c.previousAgentName ?? "Agente de Atendimento",
              aiPaused: false,
            }
          : c,
      ),
    },
  };
}

export function setConversationStatus(
  state: AiOpsState,
  conversationId: string,
  status: ConversationStatus,
): AiOpsState {
  return {
    ...state,
    conversations: state.conversations.map((c) =>
      c.id === conversationId ? { ...c, status, unread: 0 } : c,
    ),
  };
}

export function markConversationRead(state: AiOpsState, conversationId: string): AiOpsState {
  return {
    ...state,
    conversations: state.conversations.map((c) =>
      c.id === conversationId ? { ...c, unread: 0 } : c,
    ),
  };
}

export function createWhatsappTemplate(
  state: AiOpsState,
  input: Omit<WhatsappTemplate, "id" | "status" | "language">,
): AiOpsState {
  const tpl: WhatsappTemplate = {
    id: nextId("tpl"),
    organizationId: input.organizationId,
    name: input.name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, "_"),
    category: input.category,
    language: "pt_BR",
    body: input.body.trim(),
    status: "em_analise",
  };
  return { ...state, templates: [tpl, ...state.templates] };
}

export function saveWhatsappIntegration(
  state: AiOpsState,
  organizationId: string,
  patch: { wabaId: string; phoneNumberId: string; displayPhone: string },
): AiOpsState {
  const exists = state.integrations.some(
    (i) => i.organizationId === organizationId && i.provider === "whatsapp_cloud_api",
  );
  const now = new Date().toISOString();
  if (!exists) {
    return {
      ...state,
      integrations: [
        {
          id: nextId("int"),
          organizationId,
          provider: "whatsapp_cloud_api",
          displayName: "WhatsApp Business Cloud API (Meta)",
          status: "conectado",
          wabaId: patch.wabaId.trim(),
          phoneNumberId: patch.phoneNumberId.trim(),
          displayPhone: patch.displayPhone.trim(),
          webhookUrl: `https://api.ecossistemaia.com.br/webhooks/meta/${organizationId}`,
          lastTestedAt: now,
        },
        ...state.integrations,
      ],
    };
  }
  return {
    ...state,
    integrations: state.integrations.map((i) =>
      i.organizationId === organizationId && i.provider === "whatsapp_cloud_api"
        ? {
            ...i,
            status: "conectado",
            wabaId: patch.wabaId.trim(),
            phoneNumberId: patch.phoneNumberId.trim(),
            displayPhone: patch.displayPhone.trim(),
            lastTestedAt: now,
            lastError: undefined,
          }
        : i,
    ),
  };
}

export function createConversation(
  state: AiOpsState,
  input: {
    organizationId: string;
    contactName: string;
    contactPhoneE164: string;
    channel: ConversationChannel;
    initialMessage: string;
    assigneeName?: string | undefined;
  },
): { state: AiOpsState; conversation: Conversation } {
  const nowTime = new Date().toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const windowExpiresAt =
    input.channel === "WhatsApp"
      ? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
      : undefined;
  const text = input.initialMessage.trim() || "Atendimento iniciado manualmente.";
  const conversation: Conversation = {
    id: nextId("conv"),
    organizationId: input.organizationId,
    contactName: input.contactName.trim(),
    contactPhoneE164: input.contactPhoneE164.trim() || "+5511999990000",
    channel: input.channel,
    status: "Em atendimento humano",
    assigneeName: input.assigneeName?.trim() || "Equipe",
    aiPaused: true,
    windowExpiresAt,
    preview: text.slice(0, 70),
    time: nowTime,
    unread: 0,
    messages: [
      {
        id: nextId("msg"),
        sender: "humano",
        senderName: input.assigneeName?.trim() || "Equipe",
        text,
        time: nowTime,
        deliveryStatus: "enviada",
      },
    ],
  };
  return {
    conversation,
    state: {
      ...state,
      conversations: [conversation, ...state.conversations],
    },
  };
}

export function deleteConversation(state: AiOpsState, conversationId: string): AiOpsState {
  return {
    ...state,
    conversations: state.conversations.filter((c) => c.id !== conversationId),
  };
}

export function deleteAgent(state: AiOpsState, agentId: string): AiOpsState {
  return {
    ...state,
    agents: state.agents.filter((a) => a.id !== agentId),
  };
}

export function deleteWhatsappTemplate(state: AiOpsState, templateId: string): AiOpsState {
  return {
    ...state,
    templates: state.templates.filter((t) => t.id !== templateId),
  };
}
