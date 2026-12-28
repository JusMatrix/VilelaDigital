import type {
  AgencyCommercialState,
  AgencyContract,
  AgencyOpportunity,
  AgencyPipelineStage,
  AgencyProposal,
  CommercialActivity,
  ContractStatus,
  DigitalPresenceStatus,
  LeadDiagnostic,
  LeadPriority,
  ProposalLineItem,
  ProposalStatus,
  ProspectLead,
  ServiceCatalogItem,
  ServicePackage,
  ServicePackageItem,
} from "./types";

import { notifyCloudModuleChange } from "@/lib/supabase/cloudBridge";

const STORAGE_KEY = "agency_os.commercial.v1";

export const INITIAL_SERVICE_CATEGORIES = [
  "Gestão de redes sociais",
  "Tráfego pago",
  "Criação de sites",
  "Landing pages",
  "Identidade visual",
  "Produção de vídeos",
  "Gestão de presença digital",
  "Consultoria estratégica",
  "Automação de atendimento",
  "Agentes de inteligência artificial",
  "Gestão comercial",
  "Implantação de CRM",
  "Desenvolvimento de sistemas",
] as const;

export const DIGITAL_PRESENCE_LABELS: Record<DigitalPresenceStatus, string> = {
  sem_site: "Sem site identificado",
  site_desatualizado: "Site precisa de melhoria",
  redes_baixa: "Redes com baixa atividade",
  completo: "Presença estruturada",
  nao_verificado: "Não verificado",
};

export const PROPOSAL_STATUS_LABELS: Record<ProposalStatus, string> = {
  rascunho: "Rascunho",
  em_revisao: "Em revisão",
  enviada: "Enviada",
  em_negociacao: "Em negociação",
  aceita: "Aceita",
  recusada: "Recusada",
  expirada: "Expirada",
};

export const CONTRACT_STATUS_LABELS: Record<ContractStatus, string> = {
  rascunho: "Rascunho",
  aguardando_assinatura: "Aguardando assinatura",
  ativo: "Ativo",
  em_renovacao: "Em renovação",
  suspenso: "Suspenso",
  encerrado: "Encerrado",
  cancelado: "Cancelado",
};

export const DIAGNOSTIC_CATEGORIES: readonly LeadDiagnostic["category"][] = [
  "Ausência de site",
  "Melhoria no site",
  "Presença digital insuficiente",
  "Redes sociais baixa atividade",
  "Perfil Google incompleto",
  "Oportunidade de marketing",
  "Oportunidade de automação",
  "Atendimento com IA",
  "Gestão comercial",
];

function nextId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Pontuação comercial de 0 a 100 (Seção 7): aderência, diagnósticos e contato comercial disponível.
 */
export function computeLeadScore(input: {
  whatsapp: string;
  email: string;
  phone: string;
  contactName: string;
  diagnosticsCount: number;
  suggestedServicesCount: number;
  digitalPresence: DigitalPresenceStatus;
}): { score: number; priority: LeadPriority } {
  let score = 20;
  if (input.whatsapp.trim() || input.phone.trim()) score += 15;
  if (input.email.trim()) score += 10;
  if (input.contactName.trim()) score += 10;
  score += Math.min(25, input.diagnosticsCount * 10);
  score += Math.min(15, input.suggestedServicesCount * 5);
  if (
    input.digitalPresence === "sem_site" ||
    input.digitalPresence === "site_desatualizado" ||
    input.digitalPresence === "redes_baixa"
  ) {
    score += 5;
  }
  const bounded = Math.min(100, Math.max(0, score));
  const priority: LeadPriority = bounded >= 75 ? "alta" : bounded >= 45 ? "media" : "baixa";
  return { score: bounded, priority };
}

export function createDefaultAgencyStages(): AgencyPipelineStage[] {
  const defs: [string, string, AgencyPipelineStage["kind"]][] = [
    ["novo_lead", "Novo lead", "open"],
    ["em_qualificacao", "Em qualificação", "open"],
    ["qualificado", "Qualificado", "open"],
    ["primeiro_contato", "Primeiro contato", "open"],
    ["reuniao_agendada", "Reunião agendada", "open"],
    ["diagnostico_realizado", "Diagnóstico realizado", "open"],
    ["proposta_enviada", "Proposta enviada", "open"],
    ["negociacao", "Negociação", "open"],
    ["venda_ganha", "Venda ganha", "won"],
    ["venda_perdida", "Venda perdida", "lost"],
  ];
  return defs.map(([slug, name, kind], idx) => ({
    id: `astg-${slug}`,
    slug,
    name,
    kind,
    position: idx + 1,
    enabled: true,
  }));
}

export function calculatePackageTotals(
  pkg: ServicePackage,
  services: ServiceCatalogItem[],
): { setupBrl: number; monthlyBrl: number; costBrl: number; marginPct: number } {
  let setupBrl = 0;
  let monthlyBrl = 0;
  let costBrl = 0;
  for (const item of pkg.items) {
    const srv = services.find((s) => s.id === item.serviceId);
    if (!srv) continue;
    setupBrl += srv.setupPriceBrl * item.quantity;
    monthlyBrl += srv.monthlyPriceBrl * item.quantity;
    costBrl += srv.estimatedCostBrl * item.quantity;
  }
  const baseRevenue = monthlyBrl > 0 ? monthlyBrl : setupBrl;
  const marginPct = baseRevenue > 0 ? Math.round(((baseRevenue - costBrl) / baseRevenue) * 100) : 0;
  return { setupBrl, monthlyBrl, costBrl, marginPct };
}

export function calculateProposalTotals(
  items: ProposalLineItem[],
  discountPct: number,
): { setupTotalBrl: number; monthlyTotalBrl: number } {
  const factor = Math.max(0, 1 - Math.min(50, Math.max(0, discountPct)) / 100);
  const rawSetup = items.reduce((s, i) => s + i.setupUnitBrl * i.quantity, 0);
  const rawMonthly = items.reduce((s, i) => s + i.monthlyUnitBrl * i.quantity, 0);
  return {
    setupTotalBrl: Math.round(rawSetup * factor),
    monthlyTotalBrl: Math.round(rawMonthly * factor),
  };
}

export function createDemoAgencyCommercialState(): AgencyCommercialState {
  const now = "2026-12-27T10:00:00.000Z";
  const stages = createDefaultAgencyStages();

  const services: ServiceCatalogItem[] = [
    {
      id: "srv-1",
      name: "Gestão de Redes Sociais (12 posts + 4 reels)",
      category: "Gestão de redes sociais",
      description:
        "Planejamento editorial, criação visual, legendas, calendário e relatório mensal.",
      setupPriceBrl: 1200,
      monthlyPriceBrl: 2400,
      estimatedCostBrl: 950,
      estimatedHours: 24,
      deliveryDays: 30,
      deliverables: "12 posts estáticos/carrossel + 4 roteiros/vídeos curtos",
      deliverablesQty: 16,
      frequency: "mensal",
      revisionLimit: 2,
      department: "Marketing",
      projectTemplate: "Onboarding Social Media Mensal",
      active: true,
      createdAt: now,
    },
    {
      id: "srv-2",
      name: "Gestão de Tráfego Pago (Meta + Google)",
      category: "Tráfego pago",
      description: "Estruturação de campanhas, rastreamento de conversões e otimização semanal.",
      setupPriceBrl: 1500,
      monthlyPriceBrl: 2200,
      estimatedCostBrl: 800,
      estimatedHours: 16,
      deliveryDays: 10,
      deliverables: "Campanhas ativas + dashboard de aquisição + reunião quinzenal",
      deliverablesQty: 2,
      frequency: "mensal",
      revisionLimit: 2,
      department: "Marketing",
      projectTemplate: "Setup Tráfego & Pixel",
      active: true,
      createdAt: now,
    },
    {
      id: "srv-3",
      name: "Agente de Atendimento + SDR IA (WhatsApp Oficial)",
      category: "Agentes de inteligência artificial",
      description:
        "Implantação de agentes de IA conectados à base RAG e CRM com transbordo humano.",
      setupPriceBrl: 4500,
      monthlyPriceBrl: 2800,
      estimatedCostBrl: 920,
      estimatedHours: 30,
      deliveryDays: 15,
      deliverables: "2 agentes publicados + base RAG + templates HSM + monitoramento",
      deliverablesQty: 2,
      frequency: "mensal",
      revisionLimit: 3,
      department: "Inteligência Artificial",
      projectTemplate: "Implantação Agentes IA + WhatsApp",
      active: true,
      createdAt: now,
    },
    {
      id: "srv-4",
      name: "Implantação de CRM e Automação Comercial",
      category: "Implantação de CRM",
      description: "Funil personalizado, importação de base, follow-ups automáticos e treinamento.",
      setupPriceBrl: 3200,
      monthlyPriceBrl: 950,
      estimatedCostBrl: 350,
      estimatedHours: 18,
      deliveryDays: 12,
      deliverables: "Funil estruturado + 4 automações comerciais + treinamento equipe",
      deliverablesQty: 1,
      frequency: "mensal",
      revisionLimit: 2,
      department: "Operacional",
      projectTemplate: "Setup CRM Comercial",
      active: true,
      createdAt: now,
    },
    {
      id: "srv-5",
      name: "Landing Page de Alta Conversão",
      category: "Landing pages",
      description: "Copy persuasiva, design responsivo, integração com CRM e evento de conversão.",
      setupPriceBrl: 2800,
      monthlyPriceBrl: 0,
      estimatedCostBrl: 1100,
      estimatedHours: 20,
      deliveryDays: 10,
      deliverables: "1 landing page publicada com formulário integrado ao CRM",
      deliverablesQty: 1,
      frequency: "unico",
      revisionLimit: 2,
      department: "Operacional",
      projectTemplate: "Sprint Landing Page",
      active: true,
      createdAt: now,
    },
  ];

  const packages: ServicePackage[] = [
    {
      id: "pkg-1",
      name: "Pacote Crescimento IA + Tráfego",
      description: "Geração de demanda paga integrada a atendimento e qualificação via Agente IA.",
      items: [
        { serviceId: "srv-2", quantity: 1 },
        { serviceId: "srv-3", quantity: 1 },
      ],
      commercialTerms: "Contrato mínimo de 6 meses · Implantação em até 2x.",
      active: true,
      createdAt: now,
    },
    {
      id: "pkg-2",
      name: "Pacote Presença & Conversão Full",
      description: "Redes sociais, tráfego pago, landing page e CRM comercial integrado.",
      items: [
        { serviceId: "srv-1", quantity: 1 },
        { serviceId: "srv-2", quantity: 1 },
        { serviceId: "srv-4", quantity: 1 },
        { serviceId: "srv-5", quantity: 1 },
      ],
      commercialTerms: "Contrato de 12 meses · Desconto comercial de até 10% sob aprovação.",
      active: true,
      createdAt: now,
    },
  ];

  const leads: ProspectLead[] = [
    {
      id: "pl-1",
      companyName: "Instituto Odonto Sorriso",
      tradeName: "Odonto Sorriso",
      legalName: "Instituto Odonto Sorriso Ltda",
      cnpj: "",
      segment: "Clínicas e Saúde",
      city: "São Paulo",
      stateUf: "SP",
      address: "Rua Augusta, 1420",
      phone: "(11) 3456-7890",
      whatsapp: "(11) 98888-1122",
      email: "diretoria@odontosorriso.com.br",
      website: "",
      instagram: "@odontosorrisosp",
      googleProfile: "4.7 estrelas (118 avaliações) · sem link de agendamento",
      contactName: "Dra. Juliana Campos",
      source: "Pesquisa empresarial",
      ownerName: "Marina Costa",
      digitalPresence: "sem_site",
      diagnostics: [
        {
          id: "diag-1",
          category: "Ausência de site",
          evidence: "Perfil no Google Meu Negócio sem URL de site oficial.",
          source: "Google Business Profile",
          analyzedAt: "2026-12-22",
        },
        {
          id: "diag-2",
          category: "Atendimento com IA",
          evidence: "Tempo médio de resposta no WhatsApp acima de 3 horas em teste autorizado.",
          source: "Diagnóstico Comercial",
          analyzedAt: "2026-12-23",
        },
      ],
      suggestedServices: [
        "Landing Page de Alta Conversão",
        "Agente de Atendimento + SDR IA (WhatsApp Oficial)",
      ],
      score: 90,
      priority: "alta",
      nextAction: "Enviar diagnóstico e agendar reunião de 20 min",
      followUpDate: "2026-12-29",
      notes: "Clínica com 5 dentistas e alto volume de leads no Instagram.",
      consultedSources: ["Google Business Profile", "Instagram público"],
      status: "ativo",
      createdAt: "2026-12-22T10:00:00.000Z",
      updatedAt: now,
    },
    {
      id: "pl-2",
      companyName: "Construtora Horizonte Sul",
      tradeName: "Horizonte Sul",
      legalName: "",
      cnpj: "",
      segment: "Imobiliário",
      city: "Curitiba",
      stateUf: "PR",
      address: "Av. Batel, 880",
      phone: "",
      whatsapp: "(41) 99123-4455",
      email: "comercial@horizontesul.com.br",
      website: "https://horizontesul.com.br",
      instagram: "@horizontesuloficial",
      googleProfile: "Não verificado",
      contactName: "Eduardo Vasques",
      source: "Indicação",
      ownerName: "Bruno Almeida",
      digitalPresence: "redes_baixa",
      diagnostics: [
        {
          id: "diag-3",
          category: "Gestão comercial",
          evidence: "Leads de lançamentos chegam em planilhas sem distribuição para corretores.",
          source: "Entrevista de indicação",
          analyzedAt: "2026-12-24",
        },
      ],
      suggestedServices: [
        "Implantação de CRM e Automação Comercial",
        "Gestão de Tráfego Pago (Meta + Google)",
      ],
      score: 80,
      priority: "alta",
      nextAction: "Realizar reunião de diagnóstico comercial",
      followUpDate: "2026-12-30",
      notes: "Lançamento de novo condomínio previsto para fevereiro.",
      consultedSources: ["Indicação cliente ativo"],
      status: "convertido",
      convertedOpportunityId: "opp-1",
      createdAt: "2026-12-24T09:00:00.000Z",
      updatedAt: now,
    },
  ];

  const opportunities: AgencyOpportunity[] = [
    {
      id: "opp-1",
      leadId: "pl-2",
      companyName: "Construtora Horizonte Sul",
      contactName: "Eduardo Vasques",
      ownerName: "Bruno Almeida",
      source: "Indicação",
      stageId: "astg-proposta_enviada",
      interestedServices: [
        "Gestão de Tráfego Pago (Meta + Google)",
        "Agente de Atendimento + SDR IA (WhatsApp Oficial)",
      ],
      setupValueBrl: 6000,
      recurringValueBrl: 5000,
      probability: 70,
      expectedCloseDate: "2027-01-08",
      nextAction: "Follow-up da proposta comercial com diretoria",
      createdAt: "2026-12-24T11:00:00.000Z",
      updatedAt: now,
    },
    {
      id: "opp-2",
      companyName: "Rede Farmácias Vital",
      contactName: "Patrícia Gomes",
      ownerName: "Marina Costa",
      source: "Landing page",
      stageId: "astg-reuniao_agendada",
      interestedServices: ["Agente de Atendimento + SDR IA (WhatsApp Oficial)"],
      setupValueBrl: 4500,
      recurringValueBrl: 2800,
      probability: 45,
      expectedCloseDate: "2027-01-15",
      nextAction: "Apresentar arquitetura de atendimento WhatsApp + base RAG",
      createdAt: "2026-12-26T14:00:00.000Z",
      updatedAt: now,
    },
  ];

  const activities: CommercialActivity[] = [
    {
      id: "cact-1",
      opportunityId: "opp-1",
      actorName: "Bruno Almeida",
      type: "proposta",
      content: "Proposta PROP-2026-001 (v1) enviada com Pacote Crescimento IA + Tráfego.",
      createdAt: "2026-12-26T16:00:00.000Z",
    },
  ];

  const proposals: AgencyProposal[] = [
    {
      id: "prop-1",
      code: "PROP-2026-001",
      opportunityId: "opp-1",
      clientName: "Construtora Horizonte Sul",
      title: "Pacote Crescimento IA + Tráfego (Lançamento Q1)",
      version: 1,
      status: "enviada",
      items: [
        {
          id: "pli-1",
          label: "Gestão de Tráfego Pago (Meta + Google)",
          quantity: 1,
          setupUnitBrl: 1500,
          monthlyUnitBrl: 2200,
          scopeNotes: "Campanhas de captação + tracking de conversões",
        },
        {
          id: "pli-2",
          label: "Agente de Atendimento + SDR IA (WhatsApp Oficial)",
          quantity: 1,
          setupUnitBrl: 4500,
          monthlyUnitBrl: 2800,
          scopeNotes: "Qualificação 24/7 + agendamento para equipe de corretores",
        },
      ],
      discountPct: 0,
      setupTotalBrl: 6000,
      monthlyTotalBrl: 5000,
      paymentTerms: "Implantação em 2x + mensalidade todo dia 10 via boleto/Pix",
      validUntil: "2027-01-15",
      executionDeadline: "15 dias úteis após assinatura",
      createdBy: "Bruno Almeida",
      createdAt: "2026-12-26T15:30:00.000Z",
      updatedAt: now,
    },
  ];

  const contracts: AgencyContract[] = [
    {
      id: "ctr-1",
      contractNumber: "CTR-2026-001",
      clientName: "Clínica Vida Plena",
      services: [
        "Gestão de Tráfego Pago (Meta + Google)",
        "Agente de Atendimento + SDR IA (WhatsApp Oficial)",
      ],
      scope: "Gestão de mídia paga e operação assistida de agentes SDR e Atendimento via WhatsApp.",
      startDate: "2026-08-15",
      endDate: "2027-08-15",
      setupValueBrl: 5000,
      monthlyValueBrl: 4490,
      billingDay: 10,
      periodicity: "mensal",
      adjustmentIndex: "IPCA anual",
      cancellationTerms: "Aviso prévio de 30 dias após carência de 6 meses.",
      ownerName: "Marina Costa",
      status: "ativo",
      activation: {
        executedAt: "2026-08-15T10:00:00.000Z",
        clientSynced: true,
        onboardingCreated: true,
        projectsGenerated: ["Setup Tráfego & Pixel", "Implantação Agentes IA + WhatsApp"],
        initialTasksCount: 6,
        receivablesScheduled: 12,
      },
      createdAt: "2026-08-14T18:00:00.000Z",
      updatedAt: now,
    },
  ];

  return { leads, stages, opportunities, activities, services, packages, proposals, contracts };
}

export function loadAgencyCommercialState(): AgencyCommercialState {
  if (typeof window === "undefined") return createDemoAgencyCommercialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDemoAgencyCommercialState();
    const parsed = JSON.parse(raw) as Partial<AgencyCommercialState>;
    const base = createDemoAgencyCommercialState();
    return {
      leads: parsed.leads ?? base.leads,
      stages: parsed.stages ?? base.stages,
      opportunities: parsed.opportunities ?? base.opportunities,
      activities: parsed.activities ?? base.activities,
      services: parsed.services ?? base.services,
      packages: parsed.packages ?? base.packages,
      proposals: parsed.proposals ?? base.proposals,
      contracts: parsed.contracts ?? base.contracts,
    };
  } catch {
    return createDemoAgencyCommercialState();
  }
}

export function saveAgencyCommercialState(state: AgencyCommercialState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
  notifyCloudModuleChange("commercial", state);
}

export function findDuplicateProspect(
  state: AgencyCommercialState,
  input: { companyName: string; cnpj?: string; email?: string; whatsapp?: string },
): ProspectLead | null {
  const normName = input.companyName.trim().toLowerCase();
  const normCnpj = (input.cnpj ?? "").replace(/\D/g, "");
  const normEmail = (input.email ?? "").trim().toLowerCase();
  const normWa = (input.whatsapp ?? "").replace(/\D/g, "");
  return (
    state.leads.find((l) => {
      if (l.status === "arquivado") return false;
      if (normCnpj && l.cnpj.replace(/\D/g, "") === normCnpj) return true;
      if (normEmail && l.email.toLowerCase() === normEmail) return true;
      if (normWa && l.whatsapp.replace(/\D/g, "") === normWa) return true;
      if (normName && l.companyName.toLowerCase() === normName) return true;
      return false;
    }) ?? null
  );
}

export function createProspectLead(
  state: AgencyCommercialState,
  input: Omit<
    ProspectLead,
    | "id"
    | "score"
    | "priority"
    | "status"
    | "createdAt"
    | "updatedAt"
    | "diagnostics"
    | "consultedSources"
  > & { diagnostics?: LeadDiagnostic[]; consultedSources?: string[] },
): { state: AgencyCommercialState; lead?: ProspectLead; duplicate?: ProspectLead } {
  const dup = findDuplicateProspect(state, {
    companyName: input.companyName,
    cnpj: input.cnpj,
    email: input.email,
    whatsapp: input.whatsapp,
  });
  if (dup) return { state, duplicate: dup };

  const diagnostics = input.diagnostics ?? [];
  const { score, priority } = computeLeadScore({
    whatsapp: input.whatsapp,
    email: input.email,
    phone: input.phone,
    contactName: input.contactName,
    diagnosticsCount: diagnostics.length,
    suggestedServicesCount: input.suggestedServices.length,
    digitalPresence: input.digitalPresence,
  });
  const now = new Date().toISOString();
  const lead: ProspectLead = {
    ...input,
    id: nextId("pl"),
    companyName: input.companyName.trim(),
    tradeName: input.tradeName.trim() || input.companyName.trim(),
    diagnostics,
    consultedSources: input.consultedSources ?? [input.source || "Cadastro manual"],
    score,
    priority,
    status: "ativo",
    createdAt: now,
    updatedAt: now,
  };
  return {
    lead,
    state: { ...state, leads: [lead, ...state.leads] },
  };
}

export function addDiagnosticToLead(
  state: AgencyCommercialState,
  leadId: string,
  diag: Omit<LeadDiagnostic, "id">,
): AgencyCommercialState {
  return {
    ...state,
    leads: state.leads.map((l) => {
      if (l.id !== leadId) return l;
      const diagnostics = [{ ...diag, id: nextId("diag") }, ...l.diagnostics];
      const { score, priority } = computeLeadScore({
        whatsapp: l.whatsapp,
        email: l.email,
        phone: l.phone,
        contactName: l.contactName,
        diagnosticsCount: diagnostics.length,
        suggestedServicesCount: l.suggestedServices.length,
        digitalPresence: l.digitalPresence,
      });
      const consultedSources = Array.from(new Set([...l.consultedSources, diag.source]));
      return {
        ...l,
        diagnostics,
        consultedSources,
        score,
        priority,
        updatedAt: new Date().toISOString(),
      };
    }),
  };
}

export function importProspectsCsv(
  state: AgencyCommercialState,
  csvText: string,
  defaultOwner: string,
): { state: AgencyCommercialState; imported: number; skippedDuplicates: number } {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return { state, imported: 0, skippedDuplicates: 0 };
  const start = lines[0]!.toLowerCase().includes("empresa") ? 1 : 0;
  let nextState = state;
  let imported = 0;
  let skippedDuplicates = 0;

  for (let i = start; i < lines.length; i++) {
    const cols = lines[i]!.split(/[;,]/).map((c) => c.replace(/^"|"$/g, "").trim());
    const [
      companyName,
      segment = "Serviços",
      city = "",
      stateUf = "",
      contactName = "",
      whatsapp = "",
      email = "",
    ] = cols;
    if (!companyName) continue;
    const res = createProspectLead(nextState, {
      companyName,
      tradeName: companyName,
      legalName: "",
      cnpj: "",
      segment,
      city,
      stateUf,
      address: "",
      phone: "",
      whatsapp,
      email,
      website: "",
      instagram: "",
      googleProfile: "Não verificado",
      contactName,
      source: "Importação CSV",
      ownerName: defaultOwner,
      digitalPresence: "nao_verificado",
      suggestedServices: [],
      nextAction: "Validar presença digital e iniciar abordagem",
      followUpDate: new Date().toISOString().slice(0, 10),
      notes: "Importado via planilha CSV.",
    });
    if (res.duplicate) skippedDuplicates += 1;
    else {
      nextState = res.state;
      imported += 1;
    }
  }
  return { state: nextState, imported, skippedDuplicates };
}

export function generateOutreachDraft(lead: ProspectLead): string {
  const firstContact = lead.contactName ? lead.contactName.split(" ")[0] : "equipe";
  const topDiag = lead.diagnostics[0];
  const hook = topDiag
    ? `Notamos um ponto importante na operação digital da ${lead.tradeName}: ${topDiag.evidence}`
    : `Acompanhamos empresas do segmento de ${lead.segment || "serviços"} em ${lead.city || "sua região"} para escalar aquisição e atendimento com IA.`;
  const servicesLine =
    lead.suggestedServices.length > 0
      ? `Podemos apresentar uma proposta prática envolvendo ${lead.suggestedServices.join(" e ")}.`
      : "Podemos fazer um diagnóstico comercial rápido de 15 minutos sem compromisso.";
  return `Olá, ${firstContact}! Tudo bem?\n\n${hook}\n\n${servicesLine} Faz sentido agendarmos uma conversa rápida esta semana?`;
}

export function convertLeadToOpportunity(
  state: AgencyCommercialState,
  leadId: string,
  actorName: string,
): {
  state: AgencyCommercialState;
  opportunity?: AgencyOpportunity | undefined;
  alreadyConverted?: boolean | undefined;
} {
  const lead = state.leads.find((l) => l.id === leadId);
  if (!lead) return { state };
  if (lead.convertedOpportunityId) {
    const existing = state.opportunities.find((o) => o.id === lead.convertedOpportunityId);
    return { state, opportunity: existing, alreadyConverted: true };
  }
  const now = new Date().toISOString();
  const opp: AgencyOpportunity = {
    id: nextId("opp"),
    leadId: lead.id,
    companyName: lead.tradeName || lead.companyName,
    contactName: lead.contactName || "Contato comercial",
    ownerName: lead.ownerName || actorName,
    source: lead.source,
    stageId: "astg-qualificado",
    interestedServices: [...lead.suggestedServices],
    setupValueBrl: 3500,
    recurringValueBrl: 2500,
    probability: lead.priority === "alta" ? 40 : 25,
    expectedCloseDate: new Date(Date.now() + 21 * 86_400_000).toISOString().slice(0, 10),
    nextAction: lead.nextAction || "Agendar reunião de diagnóstico",
    createdAt: now,
    updatedAt: now,
  };
  const act: CommercialActivity = {
    id: nextId("cact"),
    opportunityId: opp.id,
    actorName,
    type: "criado",
    content: `Oportunidade convertida da Central de Prospecção (Lead ${lead.tradeName}, score ${lead.score}).`,
    createdAt: now,
  };
  return {
    opportunity: opp,
    state: {
      ...state,
      leads: state.leads.map((l) =>
        l.id === leadId
          ? { ...l, status: "convertido", convertedOpportunityId: opp.id, updatedAt: now }
          : l,
      ),
      opportunities: [opp, ...state.opportunities],
      activities: [act, ...state.activities],
    },
  };
}

export function moveAgencyOpportunityStage(
  state: AgencyCommercialState,
  opportunityId: string,
  targetStageId: string,
  actorName: string,
  lossReason?: string,
): { state: AgencyCommercialState; error?: string } {
  const opp = state.opportunities.find((o) => o.id === opportunityId);
  const stage = state.stages.find((s) => s.id === targetStageId);
  if (!opp || !stage) return { state, error: "Oportunidade ou etapa inválida." };
  if (stage.kind === "lost" && !lossReason?.trim()) {
    return { state, error: "Vendas perdidas exigem registro do motivo de perda (Seção 8)." };
  }
  const now = new Date().toISOString();
  const probability = stage.kind === "won" ? 100 : stage.kind === "lost" ? 0 : opp.probability;
  return {
    state: {
      ...state,
      opportunities: state.opportunities.map((o) =>
        o.id === opportunityId
          ? {
              ...o,
              stageId: targetStageId,
              probability,
              lossReason: stage.kind === "lost" ? lossReason?.trim() : o.lossReason,
              updatedAt: now,
            }
          : o,
      ),
      activities: [
        {
          id: nextId("cact"),
          opportunityId,
          actorName,
          type: "etapa",
          content: `Movida para etapa "${stage.name}"${lossReason ? ` (Motivo: ${lossReason})` : ""}.`,
          createdAt: now,
        },
        ...state.activities,
      ],
    },
  };
}

export function createServiceItem(
  state: AgencyCommercialState,
  input: Omit<ServiceCatalogItem, "id" | "active" | "createdAt">,
): AgencyCommercialState {
  const item: ServiceCatalogItem = {
    ...input,
    id: nextId("srv"),
    name: input.name.trim(),
    active: true,
    createdAt: new Date().toISOString(),
  };
  return { ...state, services: [item, ...state.services] };
}

export function createServicePackage(
  state: AgencyCommercialState,
  input: {
    name: string;
    description: string;
    items: ServicePackageItem[];
    commercialTerms: string;
  },
): AgencyCommercialState {
  const pkg: ServicePackage = {
    id: nextId("pkg"),
    name: input.name.trim(),
    description: input.description.trim(),
    items: input.items,
    commercialTerms: input.commercialTerms.trim(),
    active: true,
    createdAt: new Date().toISOString(),
  };
  return { ...state, packages: [pkg, ...state.packages] };
}

export function createAgencyProposal(
  state: AgencyCommercialState,
  input: {
    opportunityId: string;
    title: string;
    items: ProposalLineItem[];
    discountPct: number;
    paymentTerms: string;
    validUntil: string;
    executionDeadline: string;
    createdBy: string;
  },
): { state: AgencyCommercialState; proposal?: AgencyProposal } {
  const opp = state.opportunities.find((o) => o.id === input.opportunityId);
  if (!opp) return { state };
  const totals = calculateProposalTotals(input.items, input.discountPct);
  const now = new Date().toISOString();
  const code = `PROP-${new Date().getFullYear()}-${String(state.proposals.length + 1).padStart(3, "0")}`;
  const proposal: AgencyProposal = {
    id: nextId("prop"),
    code,
    opportunityId: opp.id,
    clientName: opp.companyName,
    title: input.title.trim(),
    version: 1,
    status: "rascunho",
    items: input.items,
    discountPct: input.discountPct,
    setupTotalBrl: totals.setupTotalBrl,
    monthlyTotalBrl: totals.monthlyTotalBrl,
    paymentTerms: input.paymentTerms.trim(),
    validUntil: input.validUntil,
    executionDeadline: input.executionDeadline.trim(),
    createdBy: input.createdBy,
    createdAt: now,
    updatedAt: now,
  };
  return {
    proposal,
    state: {
      ...state,
      proposals: [proposal, ...state.proposals],
      activities: [
        {
          id: nextId("cact"),
          opportunityId: opp.id,
          actorName: input.createdBy,
          type: "proposta",
          content: `Proposta ${code} (v1) criada — Implantação R$ ${totals.setupTotalBrl.toLocaleString("pt-BR")} + Mensalidade R$ ${totals.monthlyTotalBrl.toLocaleString("pt-BR")}.`,
          createdAt: now,
        },
        ...state.activities,
      ],
    },
  };
}

export function duplicateOrVersionProposal(
  state: AgencyCommercialState,
  proposalId: string,
  mode: "duplicate" | "new_version",
  actorName: string,
): AgencyCommercialState {
  const source = state.proposals.find((p) => p.id === proposalId);
  if (!source) return state;
  const now = new Date().toISOString();
  const nextProp: AgencyProposal = {
    ...source,
    id: nextId("prop"),
    code:
      mode === "new_version"
        ? source.code
        : `PROP-${new Date().getFullYear()}-${String(state.proposals.length + 1).padStart(3, "0")}`,
    title: mode === "new_version" ? source.title : `${source.title} (Cópia)`,
    version: mode === "new_version" ? source.version + 1 : 1,
    status: "rascunho",
    generatedContractId: undefined,
    createdBy: actorName,
    createdAt: now,
    updatedAt: now,
  };
  return {
    ...state,
    proposals: [nextProp, ...state.proposals],
  };
}

/**
 * Atualiza status da proposta; ao ACEITAR, gera automaticamente um rascunho de Contrato
 * preservando itens e valores aprovados (Seção 10 e Seção 23 — idempotente).
 */
export function setProposalStatus(
  state: AgencyCommercialState,
  proposalId: string,
  status: ProposalStatus,
  actorName: string,
): { state: AgencyCommercialState; generatedContract?: AgencyContract | undefined } {
  const prop = state.proposals.find((p) => p.id === proposalId);
  if (!prop) return { state };
  const now = new Date().toISOString();

  let generatedContract: AgencyContract | undefined;
  let nextContracts = state.contracts;
  let contractId = prop.generatedContractId;

  if (status === "aceita" && !contractId) {
    const start = now.slice(0, 10);
    const end = new Date(Date.now() + 365 * 86_400_000).toISOString().slice(0, 10);
    const opp = state.opportunities.find((o) => o.id === prop.opportunityId);
    generatedContract = {
      id: nextId("ctr"),
      contractNumber: `CTR-${new Date().getFullYear()}-${String(state.contracts.length + 1).padStart(3, "0")}`,
      proposalId: prop.id,
      opportunityId: prop.opportunityId,
      clientName: prop.clientName,
      services: prop.items.map((i) => `${i.label} (x${i.quantity})`),
      scope: prop.items
        .map((i) => `${i.label}: ${i.scopeNotes || "conforme proposta"}`)
        .join(" · "),
      startDate: start,
      endDate: end,
      setupValueBrl: prop.setupTotalBrl,
      monthlyValueBrl: prop.monthlyTotalBrl,
      billingDay: 10,
      periodicity: "mensal",
      adjustmentIndex: "IPCA anual",
      cancellationTerms: "Aviso prévio de 30 dias.",
      ownerName: opp?.ownerName ?? actorName,
      status: "rascunho",
      createdAt: now,
      updatedAt: now,
    };
    contractId = generatedContract.id;
    nextContracts = [generatedContract, ...state.contracts];
  }

  return {
    generatedContract,
    state: {
      ...state,
      proposals: state.proposals.map((p) =>
        p.id === proposalId ? { ...p, status, generatedContractId: contractId, updatedAt: now } : p,
      ),
      contracts: nextContracts,
      opportunities:
        status === "aceita"
          ? state.opportunities.map((o) =>
              o.id === prop.opportunityId
                ? { ...o, stageId: "astg-venda_ganha", probability: 100, updatedAt: now }
                : o,
            )
          : state.opportunities,
      activities: [
        {
          id: nextId("cact"),
          opportunityId: prop.opportunityId,
          actorName,
          type: status === "aceita" ? "contrato" : "proposta",
          content:
            status === "aceita" && generatedContract
              ? `Proposta ${prop.code} ACEITA → Rascunho de contrato ${generatedContract.contractNumber} gerado automaticamente.`
              : `Proposta ${prop.code} marcada como ${PROPOSAL_STATUS_LABELS[status]}.`,
          createdAt: now,
        },
        ...state.activities,
      ],
    },
  };
}

/**
 * Ativação idempotente de Contrato (Seção 11 + Seção 23):
 * Executa automação de onboarding, projetos iniciais e programação de recebíveis uma única vez.
 */
export function activateAgencyContract(
  state: AgencyCommercialState,
  contractId: string,
  actorName: string,
): { state: AgencyCommercialState; alreadyActivated: boolean } {
  const ctr = state.contracts.find((c) => c.id === contractId);
  if (!ctr) return { state, alreadyActivated: false };
  if (ctr.activation) {
    return {
      alreadyActivated: true,
      state: {
        ...state,
        contracts: state.contracts.map((c) =>
          c.id === contractId ? { ...c, status: "ativo", updatedAt: new Date().toISOString() } : c,
        ),
      },
    };
  }
  const now = new Date().toISOString();
  const activation = {
    executedAt: now,
    clientSynced: true,
    onboardingCreated: true,
    projectsGenerated: ctr.services.map((s) => `Projeto · ${s}`),
    initialTasksCount: Math.max(3, ctr.services.length * 3),
    receivablesScheduled:
      ctr.periodicity === "anual" ? 1 : ctr.periodicity === "trimestral" ? 4 : 12,
  };
  const nextActivities = ctr.opportunityId
    ? [
        {
          id: nextId("cact"),
          opportunityId: ctr.opportunityId,
          actorName,
          type: "contrato" as const,
          content: `Contrato ${ctr.contractNumber} ATIVADO → Onboarding criado, ${activation.projectsGenerated.length} projeto(s), ${activation.initialTasksCount} tarefas e ${activation.receivablesScheduled} recebíveis programados.`,
          createdAt: now,
        },
        ...state.activities,
      ]
    : state.activities;

  return {
    alreadyActivated: false,
    state: {
      ...state,
      contracts: state.contracts.map((c) =>
        c.id === contractId ? { ...c, status: "ativo", activation, updatedAt: now } : c,
      ),
      activities: nextActivities,
    },
  };
}
