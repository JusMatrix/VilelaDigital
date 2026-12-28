import type {
  AgencyAcquisitionGoal,
  AgencyContentItem,
  AgencyMarketingCampaign,
  AgencyMarketingMetrics,
  AgencyMarketingState,
  CampaignChannelType,
  CampaignStatus,
  ChannelPerformanceRow,
  ClientMarketingProfile,
  ContentFormat,
  ContentStatus,
  MarketingScope,
} from "./types";

import { notifyCloudModuleChange } from "@/lib/supabase/cloudBridge";

const STORAGE_KEY = "agency_os.marketing.v1";

export const CONTENT_STATUS_FLOW: readonly ContentStatus[] = [
  "planejado",
  "producao",
  "revisao_interna",
  "aprovacao_cliente",
  "aprovado",
  "publicado",
];

export const CONTENT_STATUS_LABELS: Record<ContentStatus, string> = {
  planejado: "Planejado",
  producao: "Produção",
  revisao_interna: "Revisão interna",
  aprovacao_cliente: "Aprovação do cliente",
  aprovado: "Aprovado",
  publicado: "Publicado",
};

export const CAMPAIGN_STATUS_LABELS: Record<CampaignStatus, string> = {
  planejada: "Planejada",
  ativa: "Ativa",
  pausada: "Pausada",
  concluida: "Concluída",
};

export const CHANNEL_TYPE_LABELS: Record<CampaignChannelType, string> = {
  trafego_pago: "Tráfego pago",
  organico: "Orgânico / Conteúdo",
  landing_page: "Landing Page",
  parceria: "Parcerias",
  indicacao: "Indicações",
  email: "E-mail Marketing",
};

export const CONTENT_FORMATS: readonly ContentFormat[] = [
  "Reels",
  "Carrossel",
  "Post Estático",
  "Vídeo YouTube",
  "Artigo Blog",
  "E-mail",
  "Anúncio",
];

export const MARKETING_CHANNELS = [
  "Instagram",
  "Meta Ads",
  "Google Ads",
  "LinkedIn",
  "TikTok",
  "Parcerias & Indicações",
  "Blog / SEO",
  "E-mail",
] as const;

function nextId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createDemoAgencyMarketingState(): AgencyMarketingState {
  const now = "2026-12-27T10:00:00.000Z";

  const acquisitionGoal: AgencyAcquisitionGoal = {
    competence: "2026-12",
    targetLeads: 90,
    targetMeetings: 24,
    targetContracts: 6,
    targetMaxCacBrl: 1200,
    targetInvestmentBrl: 6500,
  };

  const campaigns: AgencyMarketingCampaign[] = [
    {
      id: "cmp-ag-1",
      scope: "agencia",
      name: "Captação Diagnóstico IA B2B (Meta Ads)",
      channel: "Meta Ads",
      channelType: "trafego_pago",
      objective: "Gerar leads qualificados para diagnóstico gratuito de automação e agentes IA",
      landingPageUrl: "https://agencyos.exemplo/diagnostico-ia",
      status: "ativa",
      startDate: "2026-12-01",
      investmentBrl: 3200,
      reach: 48500,
      leadsGenerated: 52,
      meetingsScheduled: 14,
      contractsClosed: 3,
      attributedRevenueBrl: 16470,
      createdAt: now,
    },
    {
      id: "cmp-ag-2",
      scope: "agencia",
      name: "Search Fundo de Funil · Agência de IA & CRM",
      channel: "Google Ads",
      channelType: "landing_page",
      objective: "Capturar decisores pesquisando implantação de CRM e atendimento com IA",
      landingPageUrl: "https://agencyos.exemplo/crm-ia",
      status: "ativa",
      startDate: "2026-12-01",
      investmentBrl: 2400,
      reach: 19200,
      leadsGenerated: 26,
      meetingsScheduled: 9,
      contractsClosed: 2,
      attributedRevenueBrl: 11980,
      createdAt: now,
    },
    {
      id: "cmp-ag-3",
      scope: "agencia",
      name: "Programa de Parcerias & Indicações de Clientes",
      channel: "Parcerias & Indicações",
      channelType: "indicacao",
      objective: "Ativar indicações estruturadas de clientes ativos e consultores parceiros",
      status: "ativa",
      startDate: "2026-11-15",
      investmentBrl: 600,
      reach: 1200,
      leadsGenerated: 14,
      meetingsScheduled: 7,
      contractsClosed: 2,
      attributedRevenueBrl: 9800,
      createdAt: now,
    },
    // Campanhas dos CLIENTES (separadas estritamente da agência)
    {
      id: "cmp-cl-1",
      scope: "cliente",
      clientName: "Clínica Vida Plena",
      name: "Check-up Preventivo Dez/26 · Meta Ads Local",
      channel: "Meta Ads",
      channelType: "trafego_pago",
      objective: "Agendamentos particulares via WhatsApp com qualificação por Agente IA",
      status: "ativa",
      startDate: "2026-12-01",
      investmentBrl: 6000,
      reach: 72400,
      leadsGenerated: 148,
      meetingsScheduled: 86,
      contractsClosed: 54,
      attributedRevenueBrl: 43200,
      createdAt: now,
    },
    {
      id: "cmp-cl-2",
      scope: "cliente",
      clientName: "Construtora Alicerce",
      name: "Lançamento Residencial Parque Sul · Google + Meta",
      channel: "Google Ads",
      channelType: "trafego_pago",
      objective: "Captar leads qualificados para visita ao decorado",
      status: "ativa",
      startDate: "2026-12-05",
      investmentBrl: 8500,
      reach: 94000,
      leadsGenerated: 112,
      meetingsScheduled: 31,
      contractsClosed: 4,
      attributedRevenueBrl: 180000,
      createdAt: now,
    },
    {
      id: "cmp-cl-3",
      scope: "cliente",
      clientName: "Farmácia Bem Estar",
      name: "Delivery Express 30min via WhatsApp",
      channel: "Instagram",
      channelType: "organico",
      objective: "Aumentar recorrência de pedidos mensais na região central",
      status: "planejada",
      startDate: "2027-01-05",
      investmentBrl: 1800,
      reach: 18500,
      leadsGenerated: 64,
      meetingsScheduled: 0,
      contractsClosed: 39,
      attributedRevenueBrl: 11700,
      createdAt: now,
    },
  ];

  const clientProfiles: ClientMarketingProfile[] = [
    {
      clientName: "Clínica Vida Plena",
      positioning: "Clínica médica humanizada com atendimento ágil e tecnologia diagnóstica.",
      targetAudience: "Adultos 30–60 anos, classes A/B, raio de 8 km da unidade.",
      toneOfVoice: "Acolhedor, claro, educativo e sem jargões médicos complexos.",
      visualIdentity: "Azul petróleo, branco clínico, tipografia limpa e fotos reais da equipe.",
      strategicPlan: "Combinar conteúdo educativo semanal com anúncios locais focados em WhatsApp.",
      monthlyGoals: "120 leads qualificados/mês e 60 agendamentos particulares.",
      updatedAt: now,
    },
    {
      clientName: "Construtora Alicerce",
      positioning: "Empreendimentos residenciais de médio/alto padrão com entrega no prazo.",
      targetAudience: "Famílias em busca do primeiro imóvel upgrade e investidores locais.",
      toneOfVoice: "Seguro, consultivo, objetivo e focado em valorização patrimonial.",
      visualIdentity: "Grafite, terracota e renders arquitetônicos de alta definição.",
      strategicPlan: "Tráfego de intenção no Google Ads + remarketing em Reels de obra.",
      monthlyGoals: "100 leads qualificados e 25 visitas ao stand/mês.",
      updatedAt: now,
    },
    {
      clientName: "Farmácia Bem Estar",
      positioning: "Atendimento farmacêutico próximo com entrega rápida pelo WhatsApp.",
      targetAudience: "Moradores e famílias do bairro com compras recorrentes.",
      toneOfVoice: "Prático, amigável e resolutivo.",
      visualIdentity: "Verde saúde, branco e ofertas claras com CTA direto.",
      strategicPlan: "Calendário de ofertas semanais + lista de recompra assistida.",
      monthlyGoals: "80 pedidos/mês via canais digitais.",
      updatedAt: now,
    },
  ];

  const contents: AgencyContentItem[] = [
    {
      id: "cnt-1",
      scope: "agencia",
      campaignId: "cmp-ag-1",
      title: "Case real: como reduzir 62% do tempo de resposta no WhatsApp com IA",
      format: "Carrossel",
      channel: "LinkedIn",
      objective: "Gerar autoridade B2B e cliques para a landing page de diagnóstico",
      caption:
        "Empresas perdem até 40% dos leads esperando mais de 15 minutos por resposta. Veja o fluxo completo que implantamos em 14 dias.",
      assetName: "carrossel-case-whatsapp-v1.pdf",
      assigneeName: "Marina Costa",
      publishDate: "2026-12-29",
      status: "aprovado",
      version: 1,
      approvals: [
        {
          id: "apr-1",
          version: 1,
          action: "aprovado",
          fromStatus: "revisao_interna",
          toStatus: "aprovado",
          actorName: "Rodrigo (Diretoria)",
          comment: "Aprovado para publicação na terça-feira às 09h.",
          createdAt: "2026-12-26T14:20:00.000Z",
        },
      ],
      createdAt: "2026-12-20T09:00:00.000Z",
      updatedAt: "2026-12-26T14:20:00.000Z",
    },
    {
      id: "cnt-2",
      scope: "cliente",
      clientName: "Clínica Vida Plena",
      campaignId: "cmp-cl-1",
      title: "Reels: 3 sinais de que está na hora do seu check-up anual",
      format: "Reels",
      channel: "Instagram",
      objective: "Atrair pacientes locais para agendamento preventivo no WhatsApp",
      caption:
        "Cuidar da saúde antes dos sintomas aparecerem é mais simples do que parece. Clique no link da bio e agende em 1 minuto.",
      assetName: "reels-checkup-v2.mp4",
      assigneeName: "Carla Mendes",
      publishDate: "2026-12-30",
      status: "aprovacao_cliente",
      version: 2,
      lastFeedback: "Ajustar legenda inicial para mencionar convênios aceitos (aplicado na v2).",
      approvals: [
        {
          id: "apr-2",
          version: 1,
          action: "alteracao_solicitada",
          fromStatus: "aprovacao_cliente",
          toStatus: "producao",
          actorName: "Dra. Helena (Cliente)",
          comment: "Ajustar legenda inicial para mencionar convênios aceitos.",
          createdAt: "2026-12-24T11:00:00.000Z",
        },
        {
          id: "apr-3",
          version: 2,
          action: "avancar_etapa",
          fromStatus: "revisao_interna",
          toStatus: "aprovacao_cliente",
          actorName: "Carla Mendes",
          comment: "Versão 2 revisada internamente e reenviada para aprovação.",
          createdAt: "2026-12-26T16:10:00.000Z",
        },
      ],
      createdAt: "2026-12-19T10:00:00.000Z",
      updatedAt: "2026-12-26T16:10:00.000Z",
    },
    {
      id: "cnt-3",
      scope: "cliente",
      clientName: "Construtora Alicerce",
      campaignId: "cmp-cl-2",
      title: "Anúncio Vídeo Tour: Evolução da obra Parque Sul",
      format: "Anúncio",
      channel: "Meta Ads",
      objective: "Remarketing para leads que visitaram a landing page nos últimos 14 dias",
      caption:
        "Obra 78% concluída e condições especiais de entrada neste mês. Agende sua visita ao decorado.",
      assetName: "video-tour-obra-v1.mp4",
      assigneeName: "Lucas Nogueira",
      publishDate: "2027-01-03",
      status: "revisao_interna",
      version: 1,
      approvals: [],
      createdAt: "2026-12-23T15:00:00.000Z",
      updatedAt: "2026-12-26T09:00:00.000Z",
    },
    {
      id: "cnt-4",
      scope: "cliente",
      clientName: "Farmácia Bem Estar",
      campaignId: "cmp-cl-3",
      title: "Post Estático: Peça sua receita pelo WhatsApp e receba em 30 min",
      format: "Post Estático",
      channel: "Instagram",
      objective: "Divulgar conveniência do atendimento expresso",
      caption: "Envie sua receita pelo WhatsApp e receba em casa com orientação farmacêutica.",
      assigneeName: "Carla Mendes",
      publishDate: "2027-01-06",
      status: "producao",
      version: 1,
      approvals: [],
      createdAt: "2026-12-25T10:00:00.000Z",
      updatedAt: "2026-12-25T10:00:00.000Z",
    },
    {
      id: "cnt-5",
      scope: "agencia",
      campaignId: "cmp-ag-2",
      title: "Artigo: Quanto custa manter uma operação de atendimento com IA em 2027",
      format: "Artigo Blog",
      channel: "Blog / SEO",
      objective: "Captar tráfego orgânico de gestores e diretores",
      caption:
        "Guia prático de custos, ROI e governança para empresas que querem escalar com agentes inteligentes.",
      assigneeName: "Marina Costa",
      publishDate: "2026-12-22",
      status: "publicado",
      version: 1,
      approvals: [
        {
          id: "apr-4",
          version: 1,
          action: "publicado",
          fromStatus: "aprovado",
          toStatus: "publicado",
          actorName: "Marina Costa",
          comment: "Publicado no blog institucional após aprovação da diretoria.",
          createdAt: "2026-12-22T12:00:00.000Z",
        },
      ],
      createdAt: "2026-12-15T09:00:00.000Z",
      updatedAt: "2026-12-22T12:00:00.000Z",
    },
  ];

  return {
    acquisitionGoal,
    campaigns,
    clientProfiles,
    contents,
  };
}

export function loadAgencyMarketingState(): AgencyMarketingState {
  if (typeof window === "undefined") return createDemoAgencyMarketingState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDemoAgencyMarketingState();
    const parsed = JSON.parse(raw) as Partial<AgencyMarketingState>;
    const base = createDemoAgencyMarketingState();
    return {
      acquisitionGoal: parsed.acquisitionGoal ?? base.acquisitionGoal,
      campaigns: parsed.campaigns ?? base.campaigns,
      clientProfiles: parsed.clientProfiles ?? base.clientProfiles,
      contents: parsed.contents ?? base.contents,
    };
  } catch {
    return createDemoAgencyMarketingState();
  }
}

export function saveAgencyMarketingState(state: AgencyMarketingState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
  notifyCloudModuleChange("marketing", state);
}

export function createCampaign(
  state: AgencyMarketingState,
  input: {
    scope: MarketingScope;
    clientName?: string | undefined;
    name: string;
    channel: string;
    channelType: CampaignChannelType;
    objective: string;
    landingPageUrl?: string | undefined;
    startDate: string;
    investmentBrl: number;
  },
): { state: AgencyMarketingState; campaign?: AgencyMarketingCampaign; error?: string } {
  if (!input.name.trim()) {
    return { state, error: "Informe o nome da campanha." };
  }
  if (input.scope === "cliente" && !input.clientName?.trim()) {
    return { state, error: "Selecione o cliente para campanhas de cliente." };
  }
  const campaign: AgencyMarketingCampaign = {
    id: nextId(input.scope === "agencia" ? "cmp-ag" : "cmp-cl"),
    scope: input.scope,
    clientName: input.scope === "cliente" ? input.clientName?.trim() : undefined,
    name: input.name.trim(),
    channel: input.channel.trim(),
    channelType: input.channelType,
    objective: input.objective.trim(),
    landingPageUrl: input.landingPageUrl?.trim() || undefined,
    status: "ativa",
    startDate: input.startDate,
    investmentBrl: Math.max(0, input.investmentBrl),
    reach: 0,
    leadsGenerated: 0,
    meetingsScheduled: 0,
    contractsClosed: 0,
    attributedRevenueBrl: 0,
    createdAt: new Date().toISOString(),
  };
  return {
    campaign,
    state: {
      ...state,
      campaigns: [campaign, ...state.campaigns],
    },
  };
}

export function updateCampaign(
  state: AgencyMarketingState,
  campaignId: string,
  patch: Partial<
    Pick<
      AgencyMarketingCampaign,
      | "status"
      | "investmentBrl"
      | "reach"
      | "leadsGenerated"
      | "meetingsScheduled"
      | "contractsClosed"
      | "attributedRevenueBrl"
    >
  >,
): AgencyMarketingState {
  return {
    ...state,
    campaigns: state.campaigns.map((c) => (c.id === campaignId ? { ...c, ...patch } : c)),
  };
}

export function registerCampaignLeadAttribution(
  state: AgencyMarketingState,
  campaignId: string,
): AgencyMarketingState {
  return {
    ...state,
    campaigns: state.campaigns.map((c) =>
      c.id === campaignId ? { ...c, leadsGenerated: c.leadsGenerated + 1 } : c,
    ),
  };
}

export function upsertClientMarketingProfile(
  state: AgencyMarketingState,
  input: Omit<ClientMarketingProfile, "updatedAt">,
): AgencyMarketingState {
  const updated: ClientMarketingProfile = {
    ...input,
    clientName: input.clientName.trim(),
    updatedAt: new Date().toISOString(),
  };
  const exists = state.clientProfiles.some((p) => p.clientName === updated.clientName);
  return {
    ...state,
    clientProfiles: exists
      ? state.clientProfiles.map((p) => (p.clientName === updated.clientName ? updated : p))
      : [updated, ...state.clientProfiles],
  };
}

export function createContentItem(
  state: AgencyMarketingState,
  input: {
    scope: MarketingScope;
    clientName?: string | undefined;
    campaignId?: string | undefined;
    title: string;
    format: ContentFormat;
    channel: string;
    objective: string;
    caption: string;
    assetName?: string | undefined;
    assigneeName: string;
    publishDate: string;
  },
): { state: AgencyMarketingState; content?: AgencyContentItem; error?: string } {
  if (!input.title.trim()) {
    return { state, error: "Informe o título do conteúdo." };
  }
  if (input.scope === "cliente" && !input.clientName?.trim()) {
    return { state, error: "Selecione o cliente para conteúdos de cliente." };
  }
  const now = new Date().toISOString();
  const content: AgencyContentItem = {
    id: nextId("cnt"),
    scope: input.scope,
    clientName: input.scope === "cliente" ? input.clientName?.trim() : undefined,
    campaignId: input.campaignId || undefined,
    title: input.title.trim(),
    format: input.format,
    channel: input.channel,
    objective: input.objective.trim(),
    caption: input.caption.trim(),
    assetName: input.assetName?.trim() || undefined,
    assigneeName: input.assigneeName.trim() || "Equipe Marketing",
    publishDate: input.publishDate,
    status: "planejado",
    version: 1,
    approvals: [],
    createdAt: now,
    updatedAt: now,
  };
  return {
    content,
    state: {
      ...state,
      contents: [content, ...state.contents],
    },
  };
}

/**
 * Avança o conteúdo para a próxima etapa do fluxo editorial:
 * planejado -> producao -> revisao_interna -> aprovacao_cliente -> aprovado
 * Para publicar ('aprovado' -> 'publicado'), use publishContentItem (autorização explícita — Princípio 20).
 */
export function advanceContentStage(
  state: AgencyMarketingState,
  contentId: string,
  actorName: string,
  comment = "",
): { state: AgencyMarketingState; nextStatus?: ContentStatus; error?: string } {
  const target = state.contents.find((c) => c.id === contentId);
  if (!target) return { state, error: "Conteúdo não encontrado." };
  if (target.status === "aprovado") {
    return {
      state,
      error: "Conteúdo já está aprovado. Utilize a ação explícita de publicação autorizada.",
    };
  }
  if (target.status === "publicado") {
    return { state, error: "Conteúdo já foi publicado." };
  }

  const idx = CONTENT_STATUS_FLOW.indexOf(target.status);
  const nextStatus = CONTENT_STATUS_FLOW[idx + 1];
  if (!nextStatus) return { state, error: "Transição de etapa inválida." };

  const now = new Date().toISOString();
  const record = {
    id: nextId("apr"),
    version: target.version,
    action: nextStatus === "aprovado" ? ("aprovado" as const) : ("avancar_etapa" as const),
    fromStatus: target.status,
    toStatus: nextStatus,
    actorName,
    comment:
      comment.trim() ||
      `Movido de ${CONTENT_STATUS_LABELS[target.status]} para ${CONTENT_STATUS_LABELS[nextStatus]}.`,
    createdAt: now,
  };

  return {
    nextStatus,
    state: {
      ...state,
      contents: state.contents.map((c) =>
        c.id === contentId
          ? {
              ...c,
              status: nextStatus,
              approvals: [record, ...c.approvals],
              updatedAt: now,
            }
          : c,
      ),
    },
  };
}

/**
 * Automação Seção 23: Conteúdo aprovado -> libera próxima etapa (publicação autorizada).
 */
export function approveContentItem(
  state: AgencyMarketingState,
  contentId: string,
  actorName: string,
  comment = "",
): { state: AgencyMarketingState; error?: string } {
  const target = state.contents.find((c) => c.id === contentId);
  if (!target) return { state, error: "Conteúdo não encontrado." };
  if (target.status === "publicado") {
    return { state, error: "Conteúdo já foi publicado." };
  }
  const now = new Date().toISOString();
  const record = {
    id: nextId("apr"),
    version: target.version,
    action: "aprovado" as const,
    fromStatus: target.status,
    toStatus: "aprovado" as const,
    actorName,
    comment: comment.trim() || "Aprovado e liberado para a etapa de publicação.",
    createdAt: now,
  };
  return {
    state: {
      ...state,
      contents: state.contents.map((c) =>
        c.id === contentId
          ? {
              ...c,
              status: "aprovado",
              approvals: [record, ...c.approvals],
              updatedAt: now,
            }
          : c,
      ),
    },
  };
}

/**
 * Regra Seção 16: Caso o cliente solicite alteração, registrar o comentário,
 * incrementar a versão e retornar o conteúdo para 'producao'.
 */
export function requestContentRevision(
  state: AgencyMarketingState,
  contentId: string,
  actorName: string,
  comment: string,
): { state: AgencyMarketingState; error?: string } {
  const target = state.contents.find((c) => c.id === contentId);
  if (!target) return { state, error: "Conteúdo não encontrado." };
  if (!comment.trim()) {
    return {
      state,
      error: "Informe o comentário de ajuste para devolver o conteúdo à produção.",
    };
  }
  const now = new Date().toISOString();
  const nextVersion = target.version + 1;
  const record = {
    id: nextId("apr"),
    version: target.version,
    action: "alteracao_solicitada" as const,
    fromStatus: target.status,
    toStatus: "producao" as const,
    actorName,
    comment: comment.trim(),
    createdAt: now,
  };
  return {
    state: {
      ...state,
      contents: state.contents.map((c) =>
        c.id === contentId
          ? {
              ...c,
              status: "producao",
              version: nextVersion,
              lastFeedback: comment.trim(),
              approvals: [record, ...c.approvals],
              updatedAt: now,
            }
          : c,
      ),
    },
  };
}

/**
 * Publicação exige aprovação prévia e autorização explícita (Princípio 20).
 */
export function publishContentItem(
  state: AgencyMarketingState,
  contentId: string,
  actorName: string,
  comment = "",
): { state: AgencyMarketingState; error?: string } {
  const target = state.contents.find((c) => c.id === contentId);
  if (!target) return { state, error: "Conteúdo não encontrado." };
  if (target.status !== "aprovado") {
    return {
      state,
      error: "Somente conteúdos com status 'Aprovado' podem ser marcados como publicados.",
    };
  }
  const now = new Date().toISOString();
  const record = {
    id: nextId("apr"),
    version: target.version,
    action: "publicado" as const,
    fromStatus: "aprovado" as const,
    toStatus: "publicado" as const,
    actorName,
    comment: comment.trim() || "Publicação autorizada e registrada.",
    createdAt: now,
  };
  return {
    state: {
      ...state,
      contents: state.contents.map((c) =>
        c.id === contentId
          ? {
              ...c,
              status: "publicado",
              approvals: [record, ...c.approvals],
              updatedAt: now,
            }
          : c,
      ),
    },
  };
}

/**
 * Calcula indicadores de crescimento EXCLUSIVAMENTE das campanhas da própria agência (Seção 15).
 * Nunca mistura campanhas dos clientes.
 */
export function calculateAgencyMarketingMetrics(
  campaigns: AgencyMarketingCampaign[],
): AgencyMarketingMetrics {
  const own = campaigns.filter((c) => c.scope === "agencia");
  const totalInvestmentBrl = Number(own.reduce((s, c) => s + c.investmentBrl, 0).toFixed(2));
  const totalLeads = own.reduce((s, c) => s + c.leadsGenerated, 0);
  const totalMeetings = own.reduce((s, c) => s + c.meetingsScheduled, 0);
  const totalContracts = own.reduce((s, c) => s + c.contractsClosed, 0);
  const totalAttributedRevenueBrl = Number(
    own.reduce((s, c) => s + c.attributedRevenueBrl, 0).toFixed(2),
  );
  const cplBrl = totalLeads > 0 ? Number((totalInvestmentBrl / totalLeads).toFixed(2)) : 0;
  const cacBrl = totalContracts > 0 ? Number((totalInvestmentBrl / totalContracts).toFixed(2)) : 0;
  const roiPct =
    totalInvestmentBrl > 0
      ? Math.round(((totalAttributedRevenueBrl - totalInvestmentBrl) / totalInvestmentBrl) * 100)
      : 0;
  const leadToContractPct =
    totalLeads > 0 ? Number(((totalContracts / totalLeads) * 100).toFixed(1)) : 0;

  return {
    totalInvestmentBrl,
    totalLeads,
    totalMeetings,
    totalContracts,
    totalAttributedRevenueBrl,
    cplBrl,
    cacBrl,
    roiPct,
    leadToContractPct,
  };
}

/**
 * Desempenho consolidado por canal exclusivamente para Marketing da Agência.
 */
export function calculateChannelPerformance(
  campaigns: AgencyMarketingCampaign[],
): ChannelPerformanceRow[] {
  const own = campaigns.filter((c) => c.scope === "agencia");
  const byChannel = new Map<string, AgencyMarketingCampaign[]>();
  for (const c of own) {
    const list = byChannel.get(c.channel) ?? [];
    list.push(c);
    byChannel.set(c.channel, list);
  }

  return Array.from(byChannel.entries()).map(([channel, list]) => {
    const investmentBrl = Number(list.reduce((s, c) => s + c.investmentBrl, 0).toFixed(2));
    const leads = list.reduce((s, c) => s + c.leadsGenerated, 0);
    const meetings = list.reduce((s, c) => s + c.meetingsScheduled, 0);
    const contracts = list.reduce((s, c) => s + c.contractsClosed, 0);
    const attributedRevenueBrl = Number(
      list.reduce((s, c) => s + c.attributedRevenueBrl, 0).toFixed(2),
    );
    const cplBrl = leads > 0 ? Number((investmentBrl / leads).toFixed(2)) : 0;
    const cacBrl = contracts > 0 ? Number((investmentBrl / contracts).toFixed(2)) : 0;
    const roiPct =
      investmentBrl > 0
        ? Math.round(((attributedRevenueBrl - investmentBrl) / investmentBrl) * 100)
        : 0;
    const conversionPct = leads > 0 ? Number(((contracts / leads) * 100).toFixed(1)) : 0;

    return {
      channel,
      campaignsCount: list.length,
      investmentBrl,
      leads,
      meetings,
      contracts,
      attributedRevenueBrl,
      cplBrl,
      cacBrl,
      roiPct,
      conversionPct,
    };
  });
}
