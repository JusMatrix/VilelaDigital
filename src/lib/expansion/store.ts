import { notifyCloudModuleChange } from "@/lib/supabase/cloudBridge";
import type {
  BrandProfile,
  CalendarConnection,
  ContentStatus,
  ContentType,
  DirectorBriefing,
  ExpansionState,
  MarketingCampaign,
  MarketingContent,
  MarketplaceTemplate,
  WhiteLabelConfig,
} from "./types";

const STORAGE_KEY = "ecossistema_ia.expansion.v1";

export const CONTENT_TYPE_LABELS: Record<ContentType, string> = {
  post_instagram: "Post / Carrossel Instagram",
  roteiro_video: "Roteiro de Vídeo Curto (Reels)",
  campanha_whatsapp: "Campanha WhatsApp (HSM)",
  email_marketing: "E-mail Marketing",
};

export const CONTENT_STATUS_LABELS: Record<ContentStatus, string> = {
  rascunho: "Rascunho",
  aguardando_aprovacao: "Aguardando aprovação",
  aprovado: "Aprovado",
  agendado: "Agendado",
  publicado: "Publicado",
  rejeitado: "Rejeitado",
};

export const MARKETPLACE_TEMPLATES: MarketplaceTemplate[] = [
  {
    id: "mkt-sdr",
    name: "SDR IA",
    department: "Comercial",
    description:
      "Qualifica leads recebidos, faz perguntas de diagnóstico, registra informações no CRM e agenda reuniões.",
    autonomy: "Supervisionado",
    model: "google/gemini-2.5-flash",
    systemPrompt:
      "Você é o SDR IA. Qualifique leads com objetividade, nunca invente valores ou condições e agende reuniões usando ferramentas autorizadas.",
    tools: ["consultar_crm", "criar_lead", "consultar_base_conhecimento", "transferir_humano"],
    badge: "Comercial",
  },
  {
    id: "mkt-atendente",
    name: "Atendente IA",
    department: "Atendimento",
    description:
      "Responde dúvidas frequentes 24/7 com base documental autorizada e transfere casos complexos para humanos.",
    autonomy: "Autônomo limitado",
    model: "google/gemini-2.5-flash",
    systemPrompt:
      "Responda dúvidas de clientes usando somente a Base de Conhecimento autorizada. Se não souber, informe e transfira para humano.",
    tools: ["consultar_base_conhecimento", "transferir_humano", "criar_tarefa"],
    badge: "Atendimento",
  },
  {
    id: "mkt-followup",
    name: "Follow-up IA",
    department: "Comercial",
    description:
      "Retoma oportunidades sem resposta usando templates HSM aprovados sempre com aprovação humana.",
    autonomy: "Assistido",
    model: "google/gemini-2.5-flash",
    systemPrompt:
      "Crie mensagens curtas de retomada comercial respeitando opt-in LGPD e janela de 24h do WhatsApp.",
    tools: ["consultar_crm", "enviar_template_hsm"],
    badge: "Comercial",
  },
  {
    id: "mkt-copywriter",
    name: "Copywriter IA",
    department: "Marketing",
    description:
      "Produz legendas, e-mails e textos de campanha alinhados ao tom de voz e perfil de marca.",
    autonomy: "Assistido",
    model: "google/gemini-2.5-flash",
    systemPrompt:
      "Você é o Copywriter IA. Gere copies claros, persuasivos e sem promessas irreais, sempre respeitando o perfil de marca da empresa e submetendo para aprovação humana.",
    tools: ["consultar_base_conhecimento"],
    badge: "Marketing",
  },
  {
    id: "mkt-social",
    name: "Social Media IA",
    department: "Marketing",
    description:
      "Planeja calendário editorial semanal e cria roteiros curtos para Instagram/Reels.",
    autonomy: "Assistido",
    model: "google/gemini-2.5-flash",
    systemPrompt:
      "Você é o Social Media IA. Crie roteiros objetivos com gancho inicial, desenvolvimento e chamada para ação (CTA), respeitando a política da marca.",
    tools: ["consultar_base_conhecimento"],
    badge: "Marketing",
  },
  {
    id: "mkt-analista-comercial",
    name: "Analista Comercial",
    department: "Comercial",
    description:
      "Identifica gargalos no funil, motivos recorrentes de perda e oportunidades com alto potencial.",
    autonomy: "Supervisionado",
    model: "google/gemini-2.5-pro",
    systemPrompt:
      "Analise o funil de vendas distinguindo fatos registrados, inferências e recomendações práticas para o gestor comercial.",
    tools: ["consultar_crm", "criar_tarefa"],
    badge: "Comercial",
  },
  {
    id: "mkt-analista-gestao",
    name: "Analista de Gestão",
    department: "Gestão",
    description:
      "Consolida indicadores comerciais, de atendimento e consumo de IA em resumos executivos.",
    autonomy: "Supervisionado",
    model: "google/gemini-2.5-pro",
    systemPrompt:
      "Prepare resumos executivos com rastreabilidade de fonte, separando dados reais de recomendações estratégicas.",
    tools: ["consultar_base_conhecimento", "consultar_crm"],
    badge: "Inteligência",
  },
  {
    id: "mkt-assistente-op",
    name: "Assistente Operacional",
    department: "Operações",
    description:
      "Organiza tarefas pendentes, cobra prazos vencidos e gera checklists padronizados de onboarding.",
    autonomy: "Supervisionado",
    model: "google/gemini-2.5-flash",
    systemPrompt:
      "Acompanhe prazos operacionais, priorize tarefas críticas e notifique responsáveis sem duplicar cobranças.",
    tools: ["criar_tarefa", "consultar_crm"],
    badge: "Operações",
  },
  {
    id: "mkt-diretor",
    name: "Agente Diretor (Multiagente)",
    department: "Diretoria",
    description:
      "Coordena agentes especializados (SDR, Atendimento, Follow-up e Marketing) a partir de metas executivas.",
    autonomy: "Assistido",
    model: "google/gemini-2.5-pro",
    systemPrompt:
      "Você é o Agente Diretor. Decomponha objetivos de negócio em planos coordenados entre agentes especializados, sempre explicitando fatos, inferências, recomendações e pontos de aprovação humana.",
    tools: ["consultar_crm", "consultar_base_conhecimento", "criar_tarefa"],
    badge: "Multiagente",
  },
];

function nextId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createInitialExpansionState(): ExpansionState {
  const brands: BrandProfile[] = [
    {
      organizationId: "org-vida-plena",
      targetAudience: "Pacientes particulares e famílias da região dos Jardins (25–55 anos)",
      toneOfVoice: "Acolhedor, claro, confiável e objetivo",
      valueProposition: "Atendimento humanizado com agendamento ágil inclusive aos sábados",
      productsSummary:
        "Consultas clínicas, check-up preventivo, exames rápidos e acompanhamento contínuo",
    },
    {
      organizationId: "org-bem-estar",
      targetAudience: "Moradores e empresas da região central buscando entrega rápida",
      toneOfVoice: "Prático, prestativo e direto",
      valueProposition: "Entrega em até 2 horas e convênio corporativo sem burocracia",
      productsSummary: "Medicamentos, dermocosméticos e convênio empresarial mensal",
    },
    {
      organizationId: "org-alicerce",
      targetAudience: "Compradores de médio/alto padrão e investidores imobiliários",
      toneOfVoice: "Sofisticado, transparente e consultivo",
      valueProposition: "Empreendimentos de alto valor agregado com atendimento consultivo",
      productsSummary: "Apartamentos de 2 e 3 dormitórios e salas comerciais",
    },
  ];

  const contents: MarketingContent[] = [
    {
      id: "cnt-1",
      organizationId: "org-vida-plena",
      title: "Atendimento aos sábados sem fila",
      contentType: "post_instagram",
      channel: "Instagram",
      objective: "Gerar agendamentos pelo WhatsApp para sábado de manhã",
      copyText:
        "Semana corrida? Na Clínica Vida Plena também atendemos aos sábados das 08h às 13h na Unidade Jardins. Agende sua consulta em menos de 1 minuto pelo nosso WhatsApp oficial.",
      status: "aguardando_aprovacao",
      scheduledFor: "2027-01-03",
      generatedByAgent: "Copywriter IA",
      createdAt: "2026-12-26T14:00:00.000Z",
    },
    {
      id: "cnt-2",
      organizationId: "org-vida-plena",
      title: "Check-up preventivo de início de ano",
      contentType: "campanha_whatsapp",
      channel: "WhatsApp HSM",
      objective: "Reativar pacientes com opt-in LGPD",
      copyText:
        "Olá {{1}}! Comece 2027 com a saúde em dia. Estamos com agenda aberta para check-up preventivo na Clínica Vida Plena. Responda esta mensagem para escolher seu horário.",
      status: "agendado",
      scheduledFor: "2027-01-06",
      generatedByAgent: "Social Media IA",
      reviewedBy: "Ana Ribeiro",
      createdAt: "2026-12-25T16:30:00.000Z",
    },
  ];

  const briefings: DirectorBriefing[] = [
    {
      id: "dir-1",
      organizationId: "org-vida-plena",
      goal: "Aumentar conversão de leads de WhatsApp em 20% mantendo SLA abaixo de 1 minuto",
      facts: [
        "Clínica Vida Plena opera com 3 agentes ativos (SDR, Atendimento e Follow-up).",
        "Cota de IA está em 84% (8.420/10.000 execuções no mês).",
        "Existem oportunidades abertas em Proposta e Negociação com tarefas de follow-up pendentes.",
      ],
      inferences: [
        "Leads fora da janela de 24h perdem tração quando não recebem retomada via template HSM.",
        "Proximidade do limite de 100% pode pausar o Agente SDR no pico da semana se não houver pacote extra.",
      ],
      recommendations: [
        "Aprovar o template HSM de retomada e ativar follow-up assistido para oportunidades paradas > 3 dias.",
        "Contratar pacote preventivo de +2.000 execuções antes de atingir 100%.",
        "Conectar Google Calendar para o Agente SDR já oferecer horários de sábado automaticamente.",
      ],
      delegations: [
        {
          agentName: "Agente SDR",
          department: "Comercial",
          action: "Priorizar leads com score ≥ 70 e oferecer agendamento direto na agenda.",
          requiresApproval: false,
        },
        {
          agentName: "Agente de Follow-up",
          department: "Comercial",
          action: "Preparar retomadas via template HSM para leads sem resposta há 3 dias.",
          requiresApproval: true,
        },
        {
          agentName: "Copywriter IA",
          department: "Marketing",
          action: "Criar campanha de sábado para captação qualificada via WhatsApp.",
          requiresApproval: true,
        },
      ],
      createdBy: "Rodrigo Vasconcelos",
      createdAt: "2026-12-26T15:30:00.000Z",
    },
  ];

  const whiteLabels: WhiteLabelConfig[] = [
    {
      organizationId: "org-vida-plena",
      enabled: false,
      brandName: "Vida Plena AI",
      customDomain: "ia.clinicavidaplena.com.br",
      supportEmail: "suporte@clinicavidaplena.com.br",
    },
    {
      organizationId: "org-alicerce",
      enabled: true,
      brandName: "Alicerce OS",
      customDomain: "app.construtoraalicerce.com.br",
      supportEmail: "ti@construtoraalicerce.com.br",
    },
  ];

  const calendars: CalendarConnection[] = [
    {
      organizationId: "org-vida-plena",
      connected: true,
      email: "agenda@clinicavidaplena.com.br",
      defaultDurationMinutes: 30,
      erpConnectedName: "RD Station / Webhook",
    },
    {
      organizationId: "org-bem-estar",
      connected: false,
      email: "",
      defaultDurationMinutes: 30,
    },
  ];

  const campaigns: MarketingCampaign[] = [
    {
      id: "cmp-1",
      organizationId: "org-vida-plena",
      name: "Check-up Preventivo 2027",
      channel: "Instagram + WhatsApp",
      briefing:
        "Campanha focada em famílias dos Jardins destacando agendamento rápido aos sábados.",
      budgetBrl: 4500,
      status: "ativa",
      reach: 28400,
      leadsGenerated: 142,
      conversions: 38,
      createdAt: "2026-12-20T10:00:00.000Z",
    },
    {
      id: "cmp-2",
      organizationId: "org-vida-plena",
      name: "Reativação de Base Opt-in",
      channel: "WhatsApp HSM",
      briefing: "Disparo segmentado para pacientes com última consulta há mais de 6 meses.",
      budgetBrl: 1200,
      status: "planejada",
      reach: 1850,
      leadsGenerated: 64,
      conversions: 21,
      createdAt: "2026-12-24T15:00:00.000Z",
    },
  ];

  return { brands, contents, campaigns, briefings, whiteLabels, calendars };
}

export function loadExpansionState(): ExpansionState {
  if (typeof window === "undefined") return createInitialExpansionState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialExpansionState();
    const parsed = JSON.parse(raw) as Partial<ExpansionState>;
    const base = createInitialExpansionState();
    return {
      brands: parsed.brands ?? base.brands,
      contents: parsed.contents ?? base.contents,
      campaigns: parsed.campaigns ?? base.campaigns,
      briefings: parsed.briefings ?? base.briefings,
      whiteLabels: parsed.whiteLabels ?? base.whiteLabels,
      calendars: parsed.calendars ?? base.calendars,
    };
  } catch {
    return createInitialExpansionState();
  }
}

export function createMarketingCampaign(
  state: ExpansionState,
  input: {
    organizationId: string;
    name: string;
    channel: string;
    briefing: string;
    budgetBrl: number;
  },
): { state: ExpansionState; campaign: MarketingCampaign } {
  const campaign: MarketingCampaign = {
    id: nextId("cmp"),
    organizationId: input.organizationId,
    name: input.name.trim(),
    channel: input.channel.trim() || "Instagram + WhatsApp",
    briefing: input.briefing.trim(),
    budgetBrl: Math.max(0, input.budgetBrl),
    status: "planejada",
    reach: 0,
    leadsGenerated: 0,
    conversions: 0,
    createdAt: new Date().toISOString(),
  };
  return {
    campaign,
    state: {
      ...state,
      campaigns: [campaign, ...(state.campaigns ?? [])],
    },
  };
}

export function updateMarketingCampaignStatus(
  state: ExpansionState,
  campaignId: string,
  status: MarketingCampaign["status"],
): ExpansionState {
  return {
    ...state,
    campaigns: (state.campaigns ?? []).map((c) => (c.id === campaignId ? { ...c, status } : c)),
  };
}

export function saveExpansionState(state: ExpansionState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
  notifyCloudModuleChange("client_expansion", state);
}

export function saveBrandProfile(
  state: ExpansionState,
  organizationId: string,
  patch: Omit<BrandProfile, "organizationId">,
): ExpansionState {
  const exists = state.brands.some((b) => b.organizationId === organizationId);
  if (!exists) {
    return {
      ...state,
      brands: [{ organizationId, ...patch }, ...state.brands],
    };
  }
  return {
    ...state,
    brands: state.brands.map((b) => (b.organizationId === organizationId ? { ...b, ...patch } : b)),
  };
}

export function generateMarketingContent(
  state: ExpansionState,
  input: {
    organizationId: string;
    orgName: string;
    title: string;
    contentType: ContentType;
    objective: string;
    scheduledFor?: string | undefined;
  },
): { state: ExpansionState; content: MarketingContent } {
  const brand = state.brands.find((b) => b.organizationId === input.organizationId);
  const channel =
    input.contentType === "post_instagram" || input.contentType === "roteiro_video"
      ? "Instagram"
      : input.contentType === "campanha_whatsapp"
        ? "WhatsApp HSM"
        : "E-mail";
  const agentName = input.contentType === "roteiro_video" ? "Social Media IA" : "Copywriter IA";

  const tone = brand?.toneOfVoice ?? "claro, profissional e acolhedor";
  const valueProp =
    brand?.valueProposition ?? `soluções práticas e personalizadas da ${input.orgName}`;

  const copyText =
    input.contentType === "roteiro_video"
      ? `[Gancho 0-3s]: Você sabia que pode resolver ${input.objective.toLowerCase()} sem complicação?\n[Desenvolvimento]: Na ${input.orgName}, entregamos ${valueProp}.\n[CTA]: Clique no link ou chame no WhatsApp para agendar agora. (Tom: ${tone})`
      : input.contentType === "campanha_whatsapp"
        ? `Olá {{1}}! Aqui é da ${input.orgName}. Preparamos uma condição especial focada em ${input.objective.toLowerCase()}, com ${valueProp}. Responda esta mensagem para saber mais.`
        : `${input.title} — ${valueProp}. Fale com a equipe da ${input.orgName} para ${input.objective.toLowerCase()} de forma simples e rápida.`;

  const content: MarketingContent = {
    id: nextId("cnt"),
    organizationId: input.organizationId,
    title: input.title.trim(),
    contentType: input.contentType,
    channel,
    objective: input.objective.trim(),
    copyText,
    status: "aguardando_aprovacao", // PRD §12.4: aprovação humana obrigatória
    scheduledFor: input.scheduledFor || undefined,
    generatedByAgent: agentName,
    createdAt: new Date().toISOString(),
  };

  return {
    content,
    state: {
      ...state,
      contents: [content, ...state.contents],
    },
  };
}

export function reviewMarketingContent(
  state: ExpansionState,
  contentId: string,
  status: Extract<ContentStatus, "aprovado" | "agendado" | "rejeitado">,
  reviewerName: string,
  options?: { editedCopy?: string; scheduledFor?: string },
): ExpansionState {
  return {
    ...state,
    contents: state.contents.map((c) => {
      if (c.id !== contentId) return c;
      return {
        ...c,
        status,
        copyText: options?.editedCopy?.trim() ? options.editedCopy.trim() : c.copyText,
        scheduledFor: options?.scheduledFor ?? c.scheduledFor,
        reviewedBy: reviewerName,
      };
    }),
  };
}

export function runDirectorOrchestration(
  state: ExpansionState,
  input: {
    organizationId: string;
    orgName: string;
    goal: string;
    activeAgentNames: string[];
    openDealsCount: number;
    openConvsCount: number;
    quotaPercent: number;
    createdBy: string;
  },
): { state: ExpansionState; briefing: DirectorBriefing } {
  const briefing: DirectorBriefing = {
    id: nextId("dir"),
    organizationId: input.organizationId,
    goal: input.goal.trim(),
    facts: [
      `${input.orgName} possui ${input.activeAgentNames.length} agente(s) ativo(s): ${input.activeAgentNames.join(", ") || "nenhum"}.`,
      `Pipeline comercial com ${input.openDealsCount} oportunidade(s) aberta(s) e ${input.openConvsCount} conversa(s) em atendimento.`,
      `Consumo atual da cota mensal de IA em ${input.quotaPercent}%.`,
    ],
    inferences: [
      `Alinhar SDR, Atendimento e Marketing em torno da meta "${input.goal.trim()}" reduz perda de leads entre canais.`,
      input.quotaPercent >= 80
        ? "Cota próxima do teto de 100% representa risco de interrupção automática dos agentes."
        : "Há folga de cota mensal para ampliar cadências supervisionadas.",
    ],
    recommendations: [
      "Padronizar critério de qualificação no Agente SDR com agendamento automático via Google Calendar.",
      "Revisar fila de Aprovações Pendentes diariamente para acelerar follow-ups em modo Assistido.",
      "Publicar 2 peças semanais aprovadas no Estúdio de Marketing direcionando para WhatsApp.",
    ],
    delegations: [
      {
        agentName: input.activeAgentNames[0] ?? "Agente SDR",
        department: "Comercial",
        action: `Executar triagem focada na meta: ${input.goal.trim()}.`,
        requiresApproval: false,
      },
      {
        agentName: input.activeAgentNames[1] ?? "Agente de Atendimento",
        department: "Atendimento",
        action: "Responder dúvidas com citação da base RAG e escalar negociações para humano.",
        requiresApproval: false,
      },
      {
        agentName: "Copywriter IA",
        department: "Marketing",
        action: "Gerar rascunho de campanha de apoio e submeter para aprovação humana.",
        requiresApproval: true,
      },
    ],
    createdBy: input.createdBy,
    createdAt: new Date().toISOString(),
  };

  return {
    briefing,
    state: {
      ...state,
      briefings: [briefing, ...state.briefings].slice(0, 30),
    },
  };
}

export function saveWhiteLabelConfig(
  state: ExpansionState,
  organizationId: string,
  patch: Omit<WhiteLabelConfig, "organizationId">,
): ExpansionState {
  const exists = state.whiteLabels.some((w) => w.organizationId === organizationId);
  if (!exists) {
    return {
      ...state,
      whiteLabels: [{ organizationId, ...patch }, ...state.whiteLabels],
    };
  }
  return {
    ...state,
    whiteLabels: state.whiteLabels.map((w) =>
      w.organizationId === organizationId ? { ...w, ...patch } : w,
    ),
  };
}

export function saveCalendarConnection(
  state: ExpansionState,
  organizationId: string,
  patch: Omit<CalendarConnection, "organizationId">,
): ExpansionState {
  const exists = state.calendars.some((c) => c.organizationId === organizationId);
  if (!exists) {
    return {
      ...state,
      calendars: [{ organizationId, ...patch }, ...state.calendars],
    };
  }
  return {
    ...state,
    calendars: state.calendars.map((c) =>
      c.organizationId === organizationId ? { ...c, ...patch } : c,
    ),
  };
}

export function updateMarketingContent(
  state: ExpansionState,
  contentId: string,
  patch: Partial<
    Pick<MarketingContent, "title" | "copyText" | "scheduledFor" | "channel" | "objective">
  >,
): ExpansionState {
  return {
    ...state,
    contents: state.contents.map((c) =>
      c.id === contentId
        ? {
            ...c,
            ...(patch.title !== undefined ? { title: patch.title.trim() || c.title } : {}),
            ...(patch.copyText !== undefined
              ? { copyText: patch.copyText.trim() || c.copyText }
              : {}),
            ...(patch.scheduledFor !== undefined ? { scheduledFor: patch.scheduledFor } : {}),
            ...(patch.channel !== undefined ? { channel: patch.channel.trim() || c.channel } : {}),
            ...(patch.objective !== undefined ? { objective: patch.objective.trim() } : {}),
          }
        : c,
    ),
  };
}

export function deleteMarketingContent(state: ExpansionState, contentId: string): ExpansionState {
  return {
    ...state,
    contents: state.contents.filter((c) => c.id !== contentId),
  };
}

export function updateMarketingCampaign(
  state: ExpansionState,
  campaignId: string,
  patch: Partial<Pick<MarketingCampaign, "name" | "channel" | "briefing" | "budgetBrl" | "status">>,
): ExpansionState {
  return {
    ...state,
    campaigns: (state.campaigns ?? []).map((cmp) =>
      cmp.id === campaignId
        ? {
            ...cmp,
            ...(patch.name !== undefined ? { name: patch.name.trim() || cmp.name } : {}),
            ...(patch.channel !== undefined
              ? { channel: patch.channel.trim() || cmp.channel }
              : {}),
            ...(patch.briefing !== undefined ? { briefing: patch.briefing.trim() } : {}),
            ...(patch.budgetBrl !== undefined ? { budgetBrl: Math.max(0, patch.budgetBrl) } : {}),
            ...(patch.status !== undefined ? { status: patch.status } : {}),
          }
        : cmp,
    ),
  };
}

export function deleteMarketingCampaign(state: ExpansionState, campaignId: string): ExpansionState {
  return {
    ...state,
    campaigns: (state.campaigns ?? []).filter((cmp) => cmp.id !== campaignId),
  };
}
