import { notifyCloudModuleChange } from "@/lib/supabase/cloudBridge";
import type {
  CommercialState,
  Contact,
  CrmRulesConfig,
  Deal,
  DealActivity,
  DealProposal,
  GlobalSearchResult,
  PipelineStage,
  StageKind,
  Task,
  TaskOrigin,
  TaskPriority,
  TaskStatus,
} from "./types";

const STORAGE_KEY = "ecossistema_ia.commercial.v1";

export const LOSS_REASONS = [
  "Preço / Orçamento",
  "Escolheu concorrente",
  "Sem retorno do lead",
  "Sem fit com a solução",
  "Projeto adiado",
  "Outro",
] as const;

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  baixa: "Baixa",
  media: "Média",
  alta: "Alta",
  urgente: "Urgente",
};

export const TASK_PRIORITY_STYLES: Record<TaskPriority, string> = {
  baixa: "bg-secondary text-muted-foreground",
  media: "bg-primary/15 text-primary",
  alta: "bg-warning/15 text-warning",
  urgente: "bg-destructive/15 text-destructive",
};

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  a_fazer: "A fazer",
  em_andamento: "Em andamento",
  aguardando: "Aguardando",
  concluida: "Concluída",
  cancelada: "Cancelada",
};

export const TASK_ORIGIN_LABELS: Record<TaskOrigin, string> = {
  manual: "Manual",
  automacao: "Automação",
  agente_ia: "Agente IA",
};

export function createDefaultStagesForOrg(organizationId: string): PipelineStage[] {
  const defs: { slug: string; name: string; kind: StageKind; enabled: boolean }[] = [
    { slug: "novo_lead", name: "Novo lead", kind: "initial", enabled: true },
    { slug: "primeiro_contato", name: "Primeiro contato", kind: "open", enabled: false },
    { slug: "em_qualificacao", name: "Em qualificação", kind: "open", enabled: false },
    { slug: "qualificado", name: "Qualificado", kind: "open", enabled: true },
    { slug: "reuniao_agendada", name: "Reunião agendada", kind: "open", enabled: false },
    { slug: "proposta_enviada", name: "Proposta enviada", kind: "open", enabled: true },
    { slug: "negociacao", name: "Negociação", kind: "open", enabled: true },
    { slug: "ganho", name: "Ganho", kind: "won", enabled: true },
    { slug: "perdido", name: "Perdido", kind: "lost", enabled: true },
  ];

  return defs.map((d, idx) => ({
    id: `${organizationId}-stg-${d.slug}`,
    organizationId,
    slug: d.slug,
    name: d.name,
    kind: d.kind,
    position: idx + 1,
    enabled: d.enabled,
  }));
}

export function normalizePhoneE164(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("55") && (digits.length === 12 || digits.length === 13)) {
    return `+${digits}`;
  }
  if (digits.length === 10 || digits.length === 11) {
    return `+55${digits}`;
  }
  return `+${digits}`;
}

export function isTaskOverdue(
  task: Task,
  todayIso = new Date().toISOString().slice(0, 10),
): boolean {
  if (task.status === "concluida" || task.status === "cancelada") return false;
  return task.dueDate < todayIso;
}

function nextId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createInitialCommercialState(): CommercialState {
  const org1 = "org-vida-plena";
  const org2 = "org-bem-estar";
  const org3 = "org-alicerce";

  const stages: PipelineStage[] = [
    ...createDefaultStagesForOrg(org1),
    ...createDefaultStagesForOrg(org2),
    ...createDefaultStagesForOrg(org3),
  ];

  const contacts: Contact[] = [
    {
      id: "ct-1",
      organizationId: org1,
      name: "Ana Ribeiro",
      phoneE164: "+5511987654321",
      email: "ana.ribeiro@vidaplena.med.br",
      companyName: "Unidade Jardins",
      jobTitle: "Diretora Clínica",
      source: "WhatsApp",
      ownerName: "Agente SDR",
      tags: ["VIP", "WhatsApp"],
      lgpdOptIn: true,
      notes: "Interessada em automação de agendamentos para 4 recepcionistas.",
      lastInteractionAt: "2026-11-29T12:42:00.000Z",
      createdAt: "2026-11-20T10:00:00.000Z",
    },
    {
      id: "ct-2",
      organizationId: org1,
      name: "Júlia Prado",
      phoneE164: "+5511971112233",
      email: "julia@construtoraalicerce.com.br",
      companyName: "Construtora Alicerce",
      jobTitle: "Head Comercial",
      source: "Instagram",
      ownerName: "Agente SDR",
      tags: ["Outbound", "Alta prioridade"],
      lgpdOptIn: true,
      notes: "Solicitou demonstração do Agente SDR integrado ao funil.",
      lastInteractionAt: "2026-11-28T16:15:00.000Z",
      createdAt: "2026-11-18T14:20:00.000Z",
    },
    {
      id: "ct-3",
      organizationId: org1,
      name: "Luiza Campos",
      phoneE164: "+5511962223344",
      email: "luiza@saborarte.com.br",
      companyName: "Restaurante Sabor & Arte",
      jobTitle: "Sócia-fundadora",
      source: "Google",
      ownerName: "Marina Costa",
      tags: ["Proposta"],
      lgpdOptIn: true,
      notes: "Avaliando proposta do plano Profissional.",
      lastInteractionAt: "2026-11-27T11:30:00.000Z",
      createdAt: "2026-11-12T09:10:00.000Z",
    },
    {
      id: "ct-4",
      organizationId: org1,
      name: "Bruno Teixeira",
      phoneE164: "+5511953334455",
      email: "bruno@autocenterprime.com.br",
      companyName: "Auto Center Prime",
      jobTitle: "Gerente Geral",
      source: "WhatsApp",
      ownerName: "Rafael Souza",
      tags: ["Negociação"],
      lgpdOptIn: true,
      notes: "Em negociação de condições de implantação.",
      lastInteractionAt: "2026-11-29T09:15:00.000Z",
      createdAt: "2026-11-08T15:00:00.000Z",
    },
    {
      id: "ct-5",
      organizationId: org1,
      name: "Diego Rocha",
      phoneE164: "+5511944445566",
      email: "diego@imobiliariahorizonte.com.br",
      companyName: "Imobiliária Horizonte",
      jobTitle: "Diretor Comercial",
      source: "Indicação",
      ownerName: "Marina Costa",
      tags: ["Cliente"],
      lgpdOptIn: true,
      notes: "Contrato assinado para 2 agentes.",
      lastInteractionAt: "2026-11-25T17:00:00.000Z",
      createdAt: "2026-11-01T10:30:00.000Z",
    },
    {
      id: "ct-6",
      organizationId: org2,
      name: "Patrícia Nogueira",
      phoneE164: "+5511935556677",
      email: "patricia@clinicasaude.com.br",
      companyName: "Clínica Saúde Total",
      jobTitle: "Compradora",
      source: "WhatsApp",
      ownerName: "Carlos Mendes",
      tags: ["Convênio"],
      lgpdOptIn: true,
      notes: "Pedido recorrente de medicamentos corporativos.",
      lastInteractionAt: "2026-11-28T13:00:00.000Z",
      createdAt: "2026-11-21T08:00:00.000Z",
    },
    {
      id: "ct-7",
      organizationId: org3,
      name: "Eduardo Martins",
      phoneE164: "+5511926667788",
      email: "eduardo@investimoveis.com.br",
      companyName: "Invest Imóveis",
      jobTitle: "Investidor",
      source: "Site",
      ownerName: "Agente SDR",
      tags: ["Lançamento"],
      lgpdOptIn: true,
      notes: "Interesse em 2 unidades do Residencial Parque.",
      lastInteractionAt: "2026-11-29T10:00:00.000Z",
      createdAt: "2026-11-26T11:00:00.000Z",
    },
  ];

  const deals: Deal[] = [
    {
      id: "dl-1",
      organizationId: org1,
      contactId: "ct-1",
      stageId: `${org1}-stg-novo_lead`,
      title: "Automação de Recepção · Jardins",
      companyName: "Unidade Jardins",
      value: 18400,
      score: 72,
      source: "WhatsApp",
      interest: "Plano Profissional + Agente Atendimento",
      ownerName: "Agente SDR",
      tags: ["WhatsApp", "Clínica"],
      createdAt: "2026-11-20T10:05:00.000Z",
      updatedAt: "2026-11-29T12:42:00.000Z",
    },
    {
      id: "dl-2",
      organizationId: org1,
      contactId: "ct-2",
      stageId: `${org1}-stg-qualificado`,
      title: "SDR IA + Qualificação Imobiliária",
      companyName: "Construtora Alicerce",
      value: 42000,
      score: 88,
      source: "Instagram",
      interest: "Plano Gestão",
      ownerName: "Agente SDR",
      tags: ["Enterprise", "SDR"],
      createdAt: "2026-11-18T14:25:00.000Z",
      updatedAt: "2026-11-28T16:15:00.000Z",
    },
    {
      id: "dl-3",
      organizationId: org1,
      contactId: "ct-3",
      stageId: `${org1}-stg-proposta_enviada`,
      title: "Atendimento WhatsApp + Cardápio",
      companyName: "Restaurante Sabor & Arte",
      value: 12800,
      score: 79,
      source: "Google",
      interest: "Plano Profissional",
      ownerName: "Marina Costa",
      tags: ["Proposta"],
      createdAt: "2026-11-12T09:15:00.000Z",
      updatedAt: "2026-11-27T11:30:00.000Z",
    },
    {
      id: "dl-4",
      organizationId: org1,
      contactId: "ct-4",
      stageId: `${org1}-stg-negociacao`,
      title: "Funil Comercial + Follow-up IA",
      companyName: "Auto Center Prime",
      value: 23500,
      score: 83,
      source: "WhatsApp",
      interest: "Plano Profissional",
      ownerName: "Rafael Souza",
      tags: ["Negociação"],
      createdAt: "2026-11-08T15:10:00.000Z",
      updatedAt: "2026-11-29T09:15:00.000Z",
    },
    {
      id: "dl-5",
      organizationId: org1,
      contactId: "ct-5",
      stageId: `${org1}-stg-ganho`,
      title: "Implantação Ecossistema IA",
      companyName: "Imobiliária Horizonte",
      value: 27900,
      score: 95,
      source: "Indicação",
      interest: "Plano Gestão",
      ownerName: "Marina Costa",
      tags: ["Onboarding"],
      createdAt: "2026-11-01T10:35:00.000Z",
      updatedAt: "2026-11-25T17:00:00.000Z",
    },
    {
      id: "dl-6",
      organizationId: org2,
      contactId: "ct-6",
      stageId: `${org2}-stg-qualificado`,
      title: "Convênio Corporativo Mensal",
      companyName: "Clínica Saúde Total",
      value: 14500,
      score: 84,
      source: "WhatsApp",
      interest: "Fornecimento recorrente",
      ownerName: "Carlos Mendes",
      tags: ["B2B"],
      createdAt: "2026-11-21T08:10:00.000Z",
      updatedAt: "2026-11-28T13:00:00.000Z",
    },
    {
      id: "dl-7",
      organizationId: org3,
      contactId: "ct-7",
      stageId: `${org3}-stg-novo_lead`,
      title: "Residencial Parque · 2 Unidades",
      companyName: "Invest Imóveis",
      value: 680000,
      score: 90,
      source: "Site",
      interest: "Apartamento 3 dormitórios",
      ownerName: "Agente SDR",
      tags: ["Alto padrão"],
      createdAt: "2026-11-26T11:05:00.000Z",
      updatedAt: "2026-11-29T10:00:00.000Z",
    },
  ];

  const activities: DealActivity[] = [
    {
      id: "act-1",
      organizationId: org1,
      dealId: "dl-1",
      type: "agent",
      actorName: "Agente SDR",
      content:
        "Lead qualificado parcialmente via WhatsApp (4 recepcionistas, interesse em sábados).",
      createdAt: "2026-11-29T12:42:00.000Z",
    },
    {
      id: "act-2",
      organizationId: org1,
      dealId: "dl-2",
      type: "stage_change",
      actorName: "Agente SDR",
      content: "Moveu oportunidade de Novo lead para Qualificado (Score 88).",
      createdAt: "2026-11-28T16:15:00.000Z",
    },
    {
      id: "act-3",
      organizationId: org1,
      dealId: "dl-4",
      type: "note",
      actorName: "Rafael Souza",
      content: "Cliente pediu parcelamento da taxa de implantação em 3x. Aguardando validação.",
      createdAt: "2026-11-29T09:20:00.000Z",
    },
  ];

  const tasks: Task[] = [
    {
      id: "tsk-1",
      organizationId: org1,
      title: "Ligar para Júlia Prado (demo SDR)",
      description: "Apresentar fluxo de qualificação via WhatsApp Cloud API e templates HSM.",
      assigneeName: "Marina Costa",
      department: "Comercial",
      priority: "alta",
      status: "a_fazer",
      origin: "automacao",
      dueDate: "2026-12-27",
      dealId: "dl-2",
      contactId: "ct-2",
      comments: [
        {
          id: "tc-1",
          authorName: "Agente SDR",
          body: "Lead confirmou disponibilidade no período da tarde.",
          createdAt: "2026-11-28T16:20:00.000Z",
        },
      ],
      createdAt: "2026-11-28T16:16:00.000Z",
    },
    {
      id: "tsk-2",
      organizationId: org1,
      title: "Enviar proposta revisada · Auto Center Prime",
      description: "Incluir condição especial de implantação em 3 parcelas conforme alinhado.",
      assigneeName: "Rafael Souza",
      department: "Comercial",
      priority: "urgente",
      status: "em_andamento",
      origin: "manual",
      dueDate: "2026-12-26",
      dealId: "dl-4",
      contactId: "ct-4",
      comments: [],
      createdAt: "2026-11-29T09:25:00.000Z",
    },
    {
      id: "tsk-3",
      organizationId: org1,
      title: "Aprovar resposta do Agente de Follow-up",
      description: "Mensagem de retomada para Restaurante Sabor & Arte aguardando revisão humana.",
      assigneeName: "Ana Ribeiro",
      department: "Atendimento",
      priority: "alta",
      status: "aguardando",
      origin: "agente_ia",
      dueDate: "2026-12-20",
      dealId: "dl-3",
      contactId: "ct-3",
      comments: [],
      createdAt: "2026-11-27T14:00:00.000Z",
    },
    {
      id: "tsk-4",
      organizationId: org1,
      title: "Kickoff de onboarding · Imobiliária Horizonte",
      description: "Agendar reunião de setup da base de conhecimento e permissões.",
      assigneeName: "Marina Costa",
      department: "Implantação",
      priority: "media",
      status: "concluida",
      origin: "automacao",
      dueDate: "2026-11-26",
      dealId: "dl-5",
      contactId: "ct-5",
      comments: [],
      createdAt: "2026-11-25T17:05:00.000Z",
    },
    {
      id: "tsk-5",
      organizationId: org2,
      title: "Validar tabela de preços do convênio",
      description: "Enviar planilha atualizada para Clínica Saúde Total.",
      assigneeName: "Carlos Mendes",
      department: "Comercial",
      priority: "media",
      status: "a_fazer",
      origin: "manual",
      dueDate: "2026-12-28",
      dealId: "dl-6",
      contactId: "ct-6",
      comments: [],
      createdAt: "2026-11-28T13:10:00.000Z",
    },
  ];

  return { stages, contacts, deals, activities, tasks };
}

export function loadCommercialState(): CommercialState {
  if (typeof window === "undefined") return createInitialCommercialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialCommercialState();
    const parsed = JSON.parse(raw) as Partial<CommercialState>;
    if (!parsed.stages || !parsed.contacts || !parsed.deals || !parsed.tasks) {
      return createInitialCommercialState();
    }
    return {
      stages: parsed.stages,
      contacts: parsed.contacts,
      deals: parsed.deals,
      activities: parsed.activities ?? [],
      tasks: parsed.tasks,
      crmRulesByOrg: parsed.crmRulesByOrg ?? {},
    };
  } catch {
    return createInitialCommercialState();
  }
}

export function saveCommercialState(state: CommercialState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
  notifyCloudModuleChange("client_commercial", state);
}

export function getOrgStages(state: CommercialState, organizationId: string): PipelineStage[] {
  const existing = state.stages
    .filter((s) => s.organizationId === organizationId)
    .sort((a, b) => a.position - b.position);
  if (existing.length > 0) return existing;
  return createDefaultStagesForOrg(organizationId);
}

export function findDuplicateContact(
  state: CommercialState,
  organizationId: string,
  email: string,
  phone: string,
): Contact | null {
  const normEmail = email.trim().toLowerCase();
  const normPhone = normalizePhoneE164(phone);
  return (
    state.contacts.find((c) => {
      if (c.organizationId !== organizationId) return false;
      if (normEmail && c.email.toLowerCase() === normEmail) return true;
      if (normPhone && c.phoneE164 === normPhone) return true;
      return false;
    }) ?? null
  );
}

export interface CreateContactInput {
  organizationId: string;
  name: string;
  phone: string;
  email: string;
  companyName: string;
  jobTitle?: string;
  source: string;
  ownerName: string;
  tags?: string[];
  lgpdOptIn: boolean;
  notes?: string;
}

export function createContact(
  state: CommercialState,
  input: CreateContactInput,
): { state: CommercialState; contact?: Contact; duplicate?: Contact } {
  const duplicate = findDuplicateContact(state, input.organizationId, input.email, input.phone);
  if (duplicate) {
    return { state, duplicate };
  }
  const now = new Date().toISOString();
  const contact: Contact = {
    id: nextId("ct"),
    organizationId: input.organizationId,
    name: input.name.trim(),
    phoneE164: normalizePhoneE164(input.phone),
    email: input.email.trim().toLowerCase(),
    companyName: input.companyName.trim(),
    jobTitle: input.jobTitle?.trim() ?? "",
    source: input.source.trim() || "Manual",
    ownerName: input.ownerName.trim(),
    tags: input.tags ?? [],
    lgpdOptIn: input.lgpdOptIn,
    notes: input.notes?.trim() ?? "",
    lastInteractionAt: now,
    createdAt: now,
  };
  return {
    contact,
    state: {
      ...state,
      contacts: [contact, ...state.contacts],
    },
  };
}

export interface CreateDealInput {
  organizationId: string;
  contactId: string;
  title: string;
  companyName: string;
  value: number;
  score: number;
  source: string;
  interest: string;
  ownerName: string;
  stageId?: string;
  tags?: string[];
  actorName: string;
}

export function createDeal(
  state: CommercialState,
  input: CreateDealInput,
): { state: CommercialState; deal: Deal } {
  const hasStages = state.stages.some((s) => s.organizationId === input.organizationId);
  const ensuredStages = hasStages
    ? state.stages
    : [...state.stages, ...createDefaultStagesForOrg(input.organizationId)];
  const orgStages = ensuredStages
    .filter((s) => s.organizationId === input.organizationId)
    .sort((a, b) => a.position - b.position);
  const initialStage =
    (input.stageId ? orgStages.find((s) => s.id === input.stageId) : undefined) ??
    orgStages.find((s) => s.kind === "initial") ??
    orgStages[0]!;

  const now = new Date().toISOString();
  const deal: Deal = {
    id: nextId("dl"),
    organizationId: input.organizationId,
    contactId: input.contactId,
    stageId: initialStage.id,
    title: input.title.trim(),
    companyName: input.companyName.trim(),
    value: Math.max(0, input.value),
    score: Math.min(100, Math.max(0, input.score)),
    source: input.source.trim() || "Manual",
    interest: input.interest.trim(),
    ownerName: input.ownerName.trim(),
    tags: input.tags ?? [],
    createdAt: now,
    updatedAt: now,
  };

  const activity: DealActivity = {
    id: nextId("act"),
    organizationId: input.organizationId,
    dealId: deal.id,
    type: "created",
    actorName: input.actorName,
    content: `Oportunidade criada na etapa ${initialStage.name}.`,
    createdAt: now,
  };

  return {
    deal,
    state: {
      ...state,
      stages: ensuredStages,
      deals: [deal, ...state.deals],
      activities: [activity, ...state.activities],
    },
  };
}

export function moveDealStage(
  state: CommercialState,
  dealId: string,
  targetStageId: string,
  actorName: string,
  lossReason?: string,
): { state: CommercialState; error?: string } {
  const deal = state.deals.find((d) => d.id === dealId);
  if (!deal) return { state, error: "Oportunidade não encontrada." };

  const orgStages = getOrgStages(state, deal.organizationId);
  const fromStage = orgStages.find((s) => s.id === deal.stageId);
  const toStage = orgStages.find((s) => s.id === targetStageId);
  if (!toStage) return { state, error: "Etapa de destino inválida." };

  if (toStage.kind === "lost" && !lossReason?.trim()) {
    return { state, error: "Informe o motivo de perda para mover para Perdido." };
  }

  const now = new Date().toISOString();
  const activity: DealActivity = {
    id: nextId("act"),
    organizationId: deal.organizationId,
    dealId: deal.id,
    type: "stage_change",
    actorName,
    content:
      toStage.kind === "lost"
        ? `Moveu de ${fromStage?.name ?? "—"} para ${toStage.name} · Motivo: ${lossReason?.trim()}.`
        : `Moveu de ${fromStage?.name ?? "—"} para ${toStage.name}.`,
    createdAt: now,
  };

  return {
    state: {
      ...state,
      deals: state.deals.map((d) =>
        d.id === dealId
          ? {
              ...d,
              stageId: toStage.id,
              lossReason: toStage.kind === "lost" ? lossReason?.trim() : undefined,
              updatedAt: now,
            }
          : d,
      ),
      activities: [activity, ...state.activities],
    },
  };
}

export function addDealNote(
  state: CommercialState,
  dealId: string,
  actorName: string,
  content: string,
): CommercialState {
  const trimmed = content.trim();
  if (!trimmed) return state;
  const deal = state.deals.find((d) => d.id === dealId);
  if (!deal) return state;

  const now = new Date().toISOString();
  const activity: DealActivity = {
    id: nextId("act"),
    organizationId: deal.organizationId,
    dealId: deal.id,
    type: "note",
    actorName,
    content: trimmed,
    createdAt: now,
  };
  return {
    ...state,
    deals: state.deals.map((d) => (d.id === dealId ? { ...d, updatedAt: now } : d)),
    activities: [activity, ...state.activities],
  };
}

export function updateDealDetails(
  state: CommercialState,
  dealId: string,
  patch: Partial<Pick<Deal, "title" | "value" | "score" | "ownerName" | "interest" | "tags">>,
): CommercialState {
  const now = new Date().toISOString();
  return {
    ...state,
    deals: state.deals.map((d) => (d.id === dealId ? { ...d, ...patch, updatedAt: now } : d)),
  };
}

export function updatePipelineStage(
  state: CommercialState,
  organizationId: string,
  stageId: string,
  patch: Partial<Pick<PipelineStage, "name" | "enabled">>,
): CommercialState {
  const hasStages = state.stages.some((s) => s.organizationId === organizationId);
  const ensured = hasStages
    ? state.stages
    : [...state.stages, ...createDefaultStagesForOrg(organizationId)];

  return {
    ...state,
    stages: ensured.map((s) => {
      if (s.id !== stageId || s.organizationId !== organizationId) return s;
      // Core stages (initial, won, lost) cannot be disabled
      const canDisable = s.kind === "open";
      return {
        ...s,
        name: patch.name?.trim() ? patch.name.trim() : s.name,
        enabled: canDisable && patch.enabled !== undefined ? patch.enabled : s.enabled,
      };
    }),
  };
}

export interface CreateTaskInput {
  organizationId: string;
  title: string;
  description: string;
  assigneeName: string;
  department: string;
  priority: TaskPriority;
  origin: TaskOrigin;
  startDate?: string | undefined;
  dueDate: string;
  dealId?: string | undefined;
  contactId?: string | undefined;
  conversationId?: string | undefined;
  workflowId?: string | undefined;
  attachments?: string[] | undefined;
  actorName: string;
}

export function createTask(
  state: CommercialState,
  input: CreateTaskInput,
): { state: CommercialState; task: Task } {
  const now = new Date().toISOString();
  const task: Task = {
    id: nextId("tsk"),
    organizationId: input.organizationId,
    title: input.title.trim(),
    description: input.description.trim(),
    assigneeName: input.assigneeName.trim(),
    department: input.department.trim() || "Comercial",
    priority: input.priority,
    status: "a_fazer",
    origin: input.origin,
    startDate: input.startDate || now.slice(0, 10),
    dueDate: input.dueDate,
    dealId: input.dealId,
    contactId: input.contactId,
    conversationId: input.conversationId,
    workflowId: input.workflowId,
    attachments: input.attachments,
    history: [
      {
        id: nextId("th"),
        actorName: input.actorName,
        summary: `Tarefa criada (${TASK_ORIGIN_LABELS[input.origin]}) atribuída a ${input.assigneeName}.`,
        createdAt: now,
      },
    ],
    comments: [],
    createdAt: now,
  };

  let activities = state.activities;
  if (input.dealId) {
    activities = [
      {
        id: nextId("act"),
        organizationId: input.organizationId,
        dealId: input.dealId,
        type: "task",
        actorName: input.actorName,
        content: `Tarefa criada: "${task.title}" (prazo ${task.dueDate}, resp. ${task.assigneeName}).`,
        createdAt: now,
      },
      ...activities,
    ];
  }

  return {
    task,
    state: {
      ...state,
      tasks: [task, ...state.tasks],
      activities,
    },
  };
}

export function updateTaskStatus(
  state: CommercialState,
  taskId: string,
  status: TaskStatus,
  actorName = "Equipe",
): CommercialState {
  const now = new Date().toISOString();
  return {
    ...state,
    tasks: state.tasks.map((t) =>
      t.id === taskId
        ? {
            ...t,
            status,
            history: [
              {
                id: nextId("th"),
                actorName,
                summary: `Status alterado de ${TASK_STATUS_LABELS[t.status]} para ${TASK_STATUS_LABELS[status]}.`,
                createdAt: now,
              },
              ...(t.history ?? []),
            ],
          }
        : t,
    ),
  };
}

export function addTaskAttachment(
  state: CommercialState,
  taskId: string,
  fileName: string,
  actorName: string,
): CommercialState {
  const trimmed = fileName.trim();
  if (!trimmed) return state;
  const now = new Date().toISOString();
  return {
    ...state,
    tasks: state.tasks.map((t) =>
      t.id === taskId
        ? {
            ...t,
            attachments: [...(t.attachments ?? []), trimmed],
            history: [
              {
                id: nextId("th"),
                actorName,
                summary: `Anexou arquivo "${trimmed}".`,
                createdAt: now,
              },
              ...(t.history ?? []),
            ],
          }
        : t,
    ),
  };
}

export const DEFAULT_CRM_RULES: CrmRulesConfig = {
  autoAssignMode: "sdr_ia",
  minScoreQualified: 70,
  whatsappBonusScore: 15,
};

export function updateCrmRules(
  state: CommercialState,
  organizationId: string,
  patch: Partial<CrmRulesConfig>,
): CommercialState {
  const current = state.crmRulesByOrg?.[organizationId] ?? DEFAULT_CRM_RULES;
  return {
    ...state,
    crmRulesByOrg: {
      ...(state.crmRulesByOrg ?? {}),
      [organizationId]: { ...current, ...patch },
    },
  };
}

export function addDealProposal(
  state: CommercialState,
  dealId: string,
  input: {
    title: string;
    value: number;
    validUntil: string;
    attachmentName?: string | undefined;
  },
  actorName: string,
): CommercialState {
  const target = state.deals.find((d) => d.id === dealId);
  if (!target) return state;
  const now = new Date().toISOString();
  const proposal: DealProposal = {
    id: nextId("prop"),
    title: input.title.trim(),
    value: Math.max(0, input.value),
    validUntil: input.validUntil,
    status: "enviada",
    attachmentName: input.attachmentName,
    createdAt: now,
  };
  return {
    ...state,
    deals: state.deals.map((d) =>
      d.id === dealId
        ? { ...d, value: proposal.value || d.value, proposals: [proposal, ...(d.proposals ?? [])] }
        : d,
    ),
    activities: [
      {
        id: nextId("act"),
        organizationId: target.organizationId,
        dealId,
        type: "note",
        actorName,
        content: `Proposta registrada: "${proposal.title}" (R$ ${proposal.value.toLocaleString("pt-BR")}, válida até ${proposal.validUntil}).`,
        createdAt: now,
      },
      ...state.activities,
    ],
  };
}

export function updateProposalStatus(
  state: CommercialState,
  dealId: string,
  proposalId: string,
  status: DealProposal["status"],
): CommercialState {
  return {
    ...state,
    deals: state.deals.map((d) =>
      d.id === dealId
        ? {
            ...d,
            proposals: (d.proposals ?? []).map((p) => (p.id === proposalId ? { ...p, status } : p)),
          }
        : d,
    ),
  };
}

export function updateContactTags(
  state: CommercialState,
  contactId: string,
  tags: string[],
): CommercialState {
  return {
    ...state,
    contacts: state.contacts.map((c) => (c.id === contactId ? { ...c, tags } : c)),
  };
}

export function importContactsFromCsv(
  state: CommercialState,
  organizationId: string,
  csvText: string,
  ownerName: string,
): { state: CommercialState; imported: number; skippedDuplicates: number } {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return { state, imported: 0, skippedDuplicates: 0 };

  const startIdx = lines[0]!.toLowerCase().includes("nome") ? 1 : 0;
  let nextState = state;
  let imported = 0;
  let skippedDuplicates = 0;

  for (let i = startIdx; i < lines.length; i++) {
    const cols = lines[i]!.split(/[;,]/).map((c) => c.replace(/^"|"$/g, "").trim());
    const [
      name,
      email = "",
      phone = "",
      companyName = "",
      source = "Importação CSV",
      rawTags = "",
    ] = cols;
    if (!name) continue;
    const tags = rawTags
      .split("|")
      .map((t) => t.trim())
      .filter(Boolean);
    const res = createContact(nextState, {
      organizationId,
      name,
      email,
      phone,
      companyName,
      source: source || "Importação CSV",
      ownerName,
      tags,
      lgpdOptIn: true,
    });
    if (res.duplicate) {
      skippedDuplicates += 1;
    } else {
      nextState = res.state;
      imported += 1;
    }
  }
  return { state: nextState, imported, skippedDuplicates };
}

export function anonymizeContactLgpd(state: CommercialState, contactId: string): CommercialState {
  return {
    ...state,
    contacts: state.contacts.map((c) =>
      c.id === contactId
        ? {
            ...c,
            name: `Titular Anonimizado (${c.id.slice(-4)})`,
            email: `anonimizado+${c.id}@lgpd.local`,
            phoneE164: "",
            notes: "Dados pessoais anonimizados conforme solicitação do titular (LGPD).",
            lgpdOptIn: false,
            tags: ["LGPD-Anonimizado"],
          }
        : c,
    ),
  };
}

export function addTaskComment(
  state: CommercialState,
  taskId: string,
  authorName: string,
  body: string,
): CommercialState {
  const trimmed = body.trim();
  if (!trimmed) return state;
  return {
    ...state,
    tasks: state.tasks.map((t) =>
      t.id === taskId
        ? {
            ...t,
            comments: [
              ...t.comments,
              { id: nextId("tc"), authorName, body: trimmed, createdAt: new Date().toISOString() },
            ],
          }
        : t,
    ),
  };
}

export function searchGlobal(
  state: CommercialState,
  organizationId: string,
  query: string,
): GlobalSearchResult[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const results: GlobalSearchResult[] = [];

  for (const deal of state.deals) {
    if (deal.organizationId !== organizationId) continue;
    if (
      deal.title.toLowerCase().includes(q) ||
      deal.companyName.toLowerCase().includes(q) ||
      deal.ownerName.toLowerCase().includes(q) ||
      deal.source.toLowerCase().includes(q)
    ) {
      results.push({
        id: deal.id,
        kind: "deal",
        title: deal.title,
        subtitle: `${deal.companyName} · ${deal.ownerName}`,
        to: "/crm",
      });
    }
  }

  for (const contact of state.contacts) {
    if (contact.organizationId !== organizationId) continue;
    if (
      contact.name.toLowerCase().includes(q) ||
      contact.email.toLowerCase().includes(q) ||
      contact.phoneE164.includes(q) ||
      contact.companyName.toLowerCase().includes(q)
    ) {
      results.push({
        id: contact.id,
        kind: "contact",
        title: contact.name,
        subtitle: `${contact.companyName || contact.email} · ${contact.phoneE164 || contact.source}`,
        to: "/crm",
      });
    }
  }

  for (const task of state.tasks) {
    if (task.organizationId !== organizationId) continue;
    if (
      task.title.toLowerCase().includes(q) ||
      task.assigneeName.toLowerCase().includes(q) ||
      task.department.toLowerCase().includes(q)
    ) {
      results.push({
        id: task.id,
        kind: "task",
        title: task.title,
        subtitle: `${task.assigneeName} · Prazo ${task.dueDate}`,
        to: "/tarefas",
      });
    }
  }

  return results.slice(0, 8);
}

export function exportDealsCsv(
  deals: Deal[],
  contacts: Contact[],
  stages: PipelineStage[],
): string {
  const escape = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const header = [
    "ID",
    "Oportunidade",
    "Empresa",
    "Contato",
    "Telefone",
    "E-mail",
    "Etapa",
    "Valor (BRL)",
    "Score",
    "Origem",
    "Responsável",
    "Motivo de perda",
  ].join(",");

  const rows = deals.map((d) => {
    const contact = contacts.find((c) => c.id === d.contactId);
    const stage = stages.find((s) => s.id === d.stageId);
    return [
      d.id,
      d.title,
      d.companyName,
      contact?.name ?? "",
      contact?.phoneE164 ?? "",
      contact?.email ?? "",
      stage?.name ?? "",
      d.value,
      d.score,
      d.source,
      d.ownerName,
      d.lossReason ?? "",
    ]
      .map(escape)
      .join(",");
  });

  return [header, ...rows].join("\n");
}

export function deleteDeal(state: CommercialState, dealId: string): CommercialState {
  return {
    ...state,
    deals: state.deals.filter((d) => d.id !== dealId),
    activities: state.activities.filter((a) => a.dealId !== dealId),
  };
}

export function updateContactDetails(
  state: CommercialState,
  contactId: string,
  patch: Partial<
    Pick<
      Contact,
      "name" | "phoneE164" | "email" | "companyName" | "jobTitle" | "source" | "ownerName" | "notes"
    >
  >,
): CommercialState {
  return {
    ...state,
    contacts: state.contacts.map((c) => {
      if (c.id !== contactId) return c;
      return {
        ...c,
        ...(patch.name !== undefined ? { name: patch.name.trim() || c.name } : {}),
        ...(patch.phoneE164 !== undefined
          ? { phoneE164: normalizePhoneE164(patch.phoneE164) }
          : {}),
        ...(patch.email !== undefined ? { email: patch.email.trim().toLowerCase() } : {}),
        ...(patch.companyName !== undefined ? { companyName: patch.companyName.trim() } : {}),
        ...(patch.jobTitle !== undefined ? { jobTitle: patch.jobTitle.trim() } : {}),
        ...(patch.source !== undefined ? { source: patch.source.trim() || c.source } : {}),
        ...(patch.ownerName !== undefined
          ? { ownerName: patch.ownerName.trim() || c.ownerName }
          : {}),
        ...(patch.notes !== undefined ? { notes: patch.notes.trim() } : {}),
      };
    }),
  };
}

export function deleteContact(state: CommercialState, contactId: string): CommercialState {
  return {
    ...state,
    contacts: state.contacts.filter((c) => c.id !== contactId),
  };
}

export function updateTaskDetails(
  state: CommercialState,
  taskId: string,
  patch: Partial<
    Pick<
      Task,
      "title" | "description" | "assigneeName" | "department" | "priority" | "startDate" | "dueDate"
    >
  >,
  actorName: string,
): CommercialState {
  const now = new Date().toISOString();
  return {
    ...state,
    tasks: state.tasks.map((t) => {
      if (t.id !== taskId) return t;
      const historyEntry = {
        id: nextId("thist"),
        actorName,
        summary: "Dados da tarefa atualizados",
        createdAt: now,
      };
      return {
        ...t,
        ...(patch.title !== undefined ? { title: patch.title.trim() || t.title } : {}),
        ...(patch.description !== undefined ? { description: patch.description.trim() } : {}),
        ...(patch.assigneeName !== undefined
          ? { assigneeName: patch.assigneeName.trim() || t.assigneeName }
          : {}),
        ...(patch.department !== undefined
          ? { department: patch.department.trim() || t.department }
          : {}),
        ...(patch.priority !== undefined ? { priority: patch.priority } : {}),
        ...(patch.startDate !== undefined ? { startDate: patch.startDate } : {}),
        ...(patch.dueDate !== undefined ? { dueDate: patch.dueDate } : {}),
        history: [historyEntry, ...(t.history ?? [])],
      };
    }),
  };
}

export function deleteTask(state: CommercialState, taskId: string): CommercialState {
  return {
    ...state,
    tasks: state.tasks.filter((t) => t.id !== taskId),
  };
}
