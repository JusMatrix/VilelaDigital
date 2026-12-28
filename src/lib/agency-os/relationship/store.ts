import type { AgencyContract } from "@/lib/agency-os/commercial/types";
import type { ReceivableEntry } from "@/lib/agency-os/finance/types";
import type { AgencyContentItem } from "@/lib/agency-os/marketing/types";
import type {
  AgencyOpTask,
  AgencyProject,
  DeliverableBalance,
} from "@/lib/agency-os/operations/types";
import { formatDateBr } from "@/lib/agency-os/store";
import type {
  ActionPlanStatus,
  AgencyRelationshipState,
  ClientAttentionSignal,
  ClientHealthSummary,
  ClientMeeting,
  ClientRequestItem,
  ClientRequestKind,
  ClientRequestPriority,
  ClientRequestStatus,
  ClientSharedFile,
  ContractRenewalItem,
  ExpansionOpportunity,
  ExpansionStage,
  MeetingStatus,
  NpsClassification,
  RenewalStatus,
  RetentionActionPlan,
  SatisfactionSurvey,
} from "./types";

import { notifyCloudModuleChange } from "@/lib/supabase/cloudBridge";

const STORAGE_KEY = "agency_os.relationship.v1";

export const REQUEST_KIND_LABELS: Record<ClientRequestKind, string> = {
  solicitacao: "Solicitação",
  reclamacao: "Reclamação",
  alteracao: "Pedido de alteração",
  duvida: "Dúvida",
};

export const REQUEST_STATUS_LABELS: Record<ClientRequestStatus, string> = {
  aberta: "Aberta (sem resposta)",
  em_andamento: "Em andamento",
  aguardando_cliente: "Aguardando cliente",
  resolvida: "Resolvida",
};

export const RENEWAL_STATUS_LABELS: Record<RenewalStatus, string> = {
  em_acompanhamento: "Em acompanhamento",
  proposta_enviada: "Proposta enviada",
  renovado: "Renovado",
  risco_churn: "Risco de cancelamento",
  cancelado: "Cancelado",
};

export const EXPANSION_STAGE_LABELS: Record<ExpansionStage, string> = {
  identificada: "Identificada",
  apresentada: "Apresentada",
  aprovada: "Aprovada",
  recusada: "Recusada",
};

function nextId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function classifyNps(score: number): NpsClassification {
  if (score >= 9) return "promotor";
  if (score >= 7) return "neutro";
  return "detrator";
}

export function calculateNpsSummary(surveys: SatisfactionSurvey[]): {
  npsIndex: number;
  avgScore: number;
  promoters: number;
  neutrals: number;
  detractors: number;
} {
  if (surveys.length === 0) {
    return { npsIndex: 0, avgScore: 0, promoters: 0, neutrals: 0, detractors: 0 };
  }
  const promoters = surveys.filter((s) => s.classification === "promotor").length;
  const neutrals = surveys.filter((s) => s.classification === "neutro").length;
  const detractors = surveys.filter((s) => s.classification === "detrator").length;
  const npsIndex = Math.round(((promoters - detractors) / surveys.length) * 100);
  const avgScore = Number(
    (surveys.reduce((sum, s) => sum + s.npsScore, 0) / surveys.length).toFixed(1),
  );
  return { npsIndex, avgScore, promoters, neutrals, detractors };
}

export function createDemoAgencyRelationshipState(): AgencyRelationshipState {
  const now = "2026-12-27T10:00:00.000Z";

  const meetings: ClientMeeting[] = [
    {
      id: "mtg-1",
      clientName: "Clínica Vida Plena",
      title: "Revisão Mensal de Resultados Dez/2026",
      meetingDate: "2026-12-20",
      ownerName: "Marina Costa",
      participants: "Dra. Helena, Marina Costa, Carla Mendes",
      summary: "Taxa de agendamentos via WhatsApp IA subiu 34% no mês. Cliente satisfeita.",
      nextSteps: "Apresentar proposta de expansão para módulo de campanhas de retorno anual.",
      status: "realizada",
      visibleInPortal: true,
      createdAt: now,
    },
    {
      id: "mtg-2",
      clientName: "Construtora Alicerce",
      title: "Alinhamento de Qualificação SDR Imobiliário",
      meetingDate: "2026-12-29",
      ownerName: "Bruno Almeida",
      participants: "Carlos Diretor, Bruno Almeida",
      summary: "Revisar critérios de qualificação de leads do lançamento Parque Sul.",
      nextSteps: "Ajustar script do agente SDR e validar calendário de janeiro.",
      status: "agendada",
      visibleInPortal: true,
      createdAt: now,
    },
    {
      id: "mtg-3",
      clientName: "Farmácia Bem Estar",
      title: "Reunião de Reversão e Plano de Ação",
      meetingDate: "2026-11-10",
      ownerName: "Marina Costa",
      participants: "Roberto Gerente, Marina Costa",
      summary: "Última reunião há mais de 30 dias; necessário retomar acompanhamento quinzenal.",
      nextSteps: "Agendar call de alinhamento imediato e revisar entregas pendentes.",
      status: "realizada",
      visibleInPortal: true,
      createdAt: now,
    },
  ];

  const surveys: SatisfactionSurvey[] = [
    {
      id: "srv-nps-1",
      clientName: "Clínica Vida Plena",
      respondentName: "Dra. Helena",
      npsScore: 10,
      classification: "promotor",
      comment: "Equipe muito rápida e o agente de atendimento liberou nossa recepção.",
      surveyDate: "2026-12-21",
      createdAt: now,
    },
    {
      id: "srv-nps-2",
      clientName: "Construtora Alicerce",
      respondentName: "Carlos Diretor",
      npsScore: 8,
      classification: "neutro",
      comment: "Bom volume de leads, queremos acelerar o tempo de aprovação de criativos.",
      surveyDate: "2026-12-18",
      createdAt: now,
    },
    {
      id: "srv-nps-3",
      clientName: "Farmácia Bem Estar",
      respondentName: "Roberto Gerente",
      npsScore: 5,
      classification: "detrator",
      comment: "Sentimos falta de reuniões de acompanhamento e tivemos atraso em duas artes.",
      surveyDate: "2026-12-15",
      createdAt: now,
    },
  ];

  const requests: ClientRequestItem[] = [
    {
      id: "req-1",
      clientName: "Farmácia Bem Estar",
      kind: "reclamacao",
      title: "Atraso na entrega das artes de ofertas da semana",
      description: "Solicitamos as artes na segunda-feira e ainda não recebemos para validação.",
      priority: "alta",
      assigneeName: "Carla Mendes",
      status: "aberta",
      openedFrom: "portal",
      createdAt: "2026-12-26T14:00:00.000Z",
      updatedAt: "2026-12-26T14:00:00.000Z",
    },
    {
      id: "req-2",
      clientName: "Clínica Vida Plena",
      kind: "solicitacao",
      title: "Incluir novo médico cardiologista no menu do WhatsApp",
      description: "Dr. Paulo inicia em 05/01 e precisa constar nas opções de agendamento.",
      priority: "media",
      assigneeName: "Lucas Nogueira",
      status: "em_andamento",
      openedFrom: "portal",
      responseNote: "Fluxo atualizado em ambiente de testes, previsão de publicação amanhã.",
      createdAt: "2026-12-25T09:30:00.000Z",
      updatedAt: "2026-12-26T16:00:00.000Z",
    },
    {
      id: "req-3",
      clientName: "Construtora Alicerce",
      kind: "duvida",
      title: "Relatório de origem de leads por bairro",
      description: "É possível segmentar os leads de Google Ads por zona da cidade no próximo mês?",
      priority: "baixa",
      assigneeName: "Marina Costa",
      status: "resolvida",
      openedFrom: "portal",
      responseNote: "Confirmado! Segmentação ativada para a competência 01/2027.",
      createdAt: "2026-12-22T11:00:00.000Z",
      updatedAt: "2026-12-23T15:00:00.000Z",
    },
  ];

  const renewals: ContractRenewalItem[] = [
    {
      id: "ren-1",
      clientName: "Clínica Vida Plena",
      contractNumber: "CTR-2026-001",
      ownerName: "Marina Costa",
      endDate: "2027-06-30",
      currentMrrBrl: 4490,
      proposedMrrBrl: 5290,
      status: "em_acompanhamento",
      updatedAt: now,
    },
    {
      id: "ren-2",
      clientName: "Farmácia Bem Estar",
      contractNumber: "CTR-2026-003",
      ownerName: "Marina Costa",
      endDate: "2027-01-31",
      currentMrrBrl: 2190,
      proposedMrrBrl: 2190,
      status: "risco_churn",
      updatedAt: now,
    },
  ];

  const expansions: ExpansionOpportunity[] = [
    {
      id: "exp-1",
      clientName: "Clínica Vida Plena",
      serviceName: "Agente IA de Reativação de Pacientes + CRM",
      estimatedMrrBrl: 1800,
      ownerName: "Marina Costa",
      stage: "apresentada",
      notes: "Cliente validou interesse na reunião de 20/12; proposta comercial em preparação.",
      createdAt: now,
    },
    {
      id: "exp-2",
      clientName: "Construtora Alicerce",
      serviceName: "Produção Mensal de Vídeos Reels de Obra (4/mês)",
      estimatedMrrBrl: 2400,
      ownerName: "Bruno Almeida",
      stage: "identificada",
      notes: "Alta conversão nos criativos de obra no remarketing.",
      createdAt: now,
    },
  ];

  const actionPlans: RetentionActionPlan[] = [
    {
      id: "ap-1",
      clientName: "Farmácia Bem Estar",
      triggerReason: "NPS detrator (5) + pagamento vencido + atraso em entregas",
      actionSummary:
        "Realizar call de alinhamento executivo, entregar pacote semanal em 24h e renegociar vencimento.",
      ownerName: "Marina Costa",
      dueDate: "2026-12-30",
      status: "em_execucao",
      createdAt: now,
    },
  ];

  const files: ClientSharedFile[] = [
    {
      id: "fil-1",
      clientName: "Clínica Vida Plena",
      fileName: "Relatorio-Performance-Dez2026.pdf",
      category: "Relatório",
      uploadedBy: "Marina Costa",
      releasedToClient: true,
      createdAt: "2026-12-21T10:00:00.000Z",
    },
    {
      id: "fil-2",
      clientName: "Clínica Vida Plena",
      fileName: "Planilha-Custos-Internos-Agencia.xlsx",
      category: "Briefing",
      uploadedBy: "Rodrigo",
      releasedToClient: false, // Arquivo interno: NÃO aparece no Portal do Cliente!
      createdAt: "2026-12-21T10:05:00.000Z",
    },
    {
      id: "fil-3",
      clientName: "Construtora Alicerce",
      fileName: "Contrato-CTR-2026-002-Assinado.pdf",
      category: "Contrato",
      uploadedBy: "Bruno Almeida",
      releasedToClient: true,
      createdAt: "2026-12-05T09:00:00.000Z",
    },
    {
      id: "fil-4",
      clientName: "Farmácia Bem Estar",
      fileName: "Manual-Identidade-Ofertas.pdf",
      category: "Criativo",
      uploadedBy: "Carla Mendes",
      releasedToClient: true,
      createdAt: "2026-12-10T11:00:00.000Z",
    },
  ];

  return {
    meetings,
    surveys,
    requests,
    renewals,
    expansions,
    actionPlans,
    files,
    generatedAttentionTaskKeys: [],
  };
}

export function loadAgencyRelationshipState(): AgencyRelationshipState {
  if (typeof window === "undefined") return createDemoAgencyRelationshipState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDemoAgencyRelationshipState();
    const parsed = JSON.parse(raw) as Partial<AgencyRelationshipState>;
    const base = createDemoAgencyRelationshipState();
    return {
      meetings: parsed.meetings ?? base.meetings,
      surveys: parsed.surveys ?? base.surveys,
      requests: parsed.requests ?? base.requests,
      renewals: parsed.renewals ?? base.renewals,
      expansions: parsed.expansions ?? base.expansions,
      actionPlans: parsed.actionPlans ?? base.actionPlans,
      files: parsed.files ?? base.files,
      generatedAttentionTaskKeys: parsed.generatedAttentionTaskKeys ?? [],
    };
  } catch {
    return createDemoAgencyRelationshipState();
  }
}

export function saveAgencyRelationshipState(state: AgencyRelationshipState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
  notifyCloudModuleChange("relationship", state);
}

export function createMeeting(
  state: AgencyRelationshipState,
  input: Omit<ClientMeeting, "id" | "createdAt">,
): AgencyRelationshipState {
  const item: ClientMeeting = {
    ...input,
    id: nextId("mtg"),
    createdAt: new Date().toISOString(),
  };
  return { ...state, meetings: [item, ...state.meetings] };
}

export function updateMeetingStatus(
  state: AgencyRelationshipState,
  meetingId: string,
  status: MeetingStatus,
): AgencyRelationshipState {
  return {
    ...state,
    meetings: state.meetings.map((m) => (m.id === meetingId ? { ...m, status } : m)),
  };
}

export function createSatisfactionSurvey(
  state: AgencyRelationshipState,
  input: {
    clientName: string;
    respondentName: string;
    npsScore: number;
    comment: string;
    surveyDate: string;
  },
): { state: AgencyRelationshipState; error?: string } {
  if (input.npsScore < 0 || input.npsScore > 10) {
    return { state, error: "A nota NPS deve estar entre 0 e 10." };
  }
  const survey: SatisfactionSurvey = {
    id: nextId("srv-nps"),
    clientName: input.clientName.trim(),
    respondentName: input.respondentName.trim() || "Cliente",
    npsScore: Math.round(input.npsScore),
    classification: classifyNps(input.npsScore),
    comment: input.comment.trim(),
    surveyDate: input.surveyDate,
    createdAt: new Date().toISOString(),
  };
  return { state: { ...state, surveys: [survey, ...state.surveys] } };
}

export function createClientRequest(
  state: AgencyRelationshipState,
  input: {
    clientName: string;
    kind: ClientRequestKind;
    title: string;
    description: string;
    priority: ClientRequestPriority;
    assigneeName: string;
    openedFrom: "portal" | "agencia";
  },
): { state: AgencyRelationshipState; request?: ClientRequestItem; error?: string } {
  if (!input.title.trim()) {
    return { state, error: "Informe o título da solicitação." };
  }
  const now = new Date().toISOString();
  const request: ClientRequestItem = {
    id: nextId("req"),
    clientName: input.clientName.trim(),
    kind: input.kind,
    title: input.title.trim(),
    description: input.description.trim(),
    priority: input.priority,
    assigneeName: input.assigneeName.trim() || "Atendimento Agência",
    status: "aberta",
    openedFrom: input.openedFrom,
    createdAt: now,
    updatedAt: now,
  };
  return {
    request,
    state: { ...state, requests: [request, ...state.requests] },
  };
}

export function updateClientRequest(
  state: AgencyRelationshipState,
  requestId: string,
  patch: { status?: ClientRequestStatus; responseNote?: string; assigneeName?: string },
): AgencyRelationshipState {
  return {
    ...state,
    requests: state.requests.map((r) =>
      r.id === requestId
        ? {
            ...r,
            ...patch,
            updatedAt: new Date().toISOString(),
          }
        : r,
    ),
  };
}

export function updateRenewalStatus(
  state: AgencyRelationshipState,
  renewalId: string,
  status: RenewalStatus,
  cancellationReason?: string,
): { state: AgencyRelationshipState; error?: string } {
  if (status === "cancelado" && !cancellationReason?.trim()) {
    return {
      state,
      error: "Informe o motivo de cancelamento para encerrar o contrato.",
    };
  }
  return {
    state: {
      ...state,
      renewals: state.renewals.map((r) =>
        r.id === renewalId
          ? {
              ...r,
              status,
              cancellationReason: cancellationReason?.trim() || r.cancellationReason,
              updatedAt: new Date().toISOString(),
            }
          : r,
      ),
    },
  };
}

export function createExpansionOpportunity(
  state: AgencyRelationshipState,
  input: Omit<ExpansionOpportunity, "id" | "stage" | "createdAt">,
): AgencyRelationshipState {
  const item: ExpansionOpportunity = {
    ...input,
    id: nextId("exp"),
    stage: "identificada",
    createdAt: new Date().toISOString(),
  };
  return { ...state, expansions: [item, ...state.expansions] };
}

export function updateExpansionStage(
  state: AgencyRelationshipState,
  expansionId: string,
  stage: ExpansionStage,
): AgencyRelationshipState {
  return {
    ...state,
    expansions: state.expansions.map((e) => (e.id === expansionId ? { ...e, stage } : e)),
  };
}

export function createActionPlan(
  state: AgencyRelationshipState,
  input: Omit<RetentionActionPlan, "id" | "status" | "createdAt">,
): AgencyRelationshipState {
  const item: RetentionActionPlan = {
    ...input,
    id: nextId("ap"),
    status: "aberto",
    createdAt: new Date().toISOString(),
  };
  return { ...state, actionPlans: [item, ...state.actionPlans] };
}

export function updateActionPlanStatus(
  state: AgencyRelationshipState,
  planId: string,
  status: ActionPlanStatus,
): AgencyRelationshipState {
  return {
    ...state,
    actionPlans: state.actionPlans.map((p) => (p.id === planId ? { ...p, status } : p)),
  };
}

export function createSharedFile(
  state: AgencyRelationshipState,
  input: Omit<ClientSharedFile, "id" | "createdAt">,
): AgencyRelationshipState {
  const item: ClientSharedFile = {
    ...input,
    id: nextId("fil"),
    createdAt: new Date().toISOString(),
  };
  return { ...state, files: [item, ...state.files] };
}

export function toggleFileReleaseToClient(
  state: AgencyRelationshipState,
  fileId: string,
): AgencyRelationshipState {
  return {
    ...state,
    files: state.files.map((f) =>
      f.id === fileId ? { ...f, releasedToClient: !f.releasedToClient } : f,
    ),
  };
}

export function recordGeneratedAttentionTaskKey(
  state: AgencyRelationshipState,
  key: string,
): AgencyRelationshipState {
  if (state.generatedAttentionTaskKeys.includes(key)) return state;
  return {
    ...state,
    generatedAttentionTaskKeys: [...state.generatedAttentionTaskKeys, key],
  };
}

/**
 * Motor de indicadores de atenção (Seção 20) cruzando Etapas 2, 3, 4 e 6.
 */
export function evaluateClientHealth(params: {
  clientNames: string[];
  referenceDate: string; // YYYY-MM-DD
  relationship: AgencyRelationshipState;
  tasks: AgencyOpTask[];
  receivables: ReceivableEntry[];
  contracts: AgencyContract[];
}): ClientHealthSummary[] {
  const { clientNames, referenceDate, relationship, tasks, receivables, contracts } = params;
  const refMs = new Date(`${referenceDate}T12:00:00Z`).getTime();

  return clientNames.map((clientName) => {
    const signals: ClientAttentionSignal[] = [];

    // 1. Entregas / tarefas atrasadas (Etapa 3)
    const overdueTasks = tasks.filter(
      (t) =>
        t.clientName === clientName &&
        t.status !== "concluido" &&
        t.status !== "aprovado" &&
        t.status !== "cancelado" &&
        t.dueDate < referenceDate,
    );
    if (overdueTasks.length > 0) {
      signals.push({
        code: "entregas_atrasadas",
        label: "Entregas atrasadas",
        severity: "alta",
        detail: `${overdueTasks.length} tarefa(s) com prazo vencido.`,
      });
    }

    // 2. Reclamações abertas
    const openComplaints = relationship.requests.filter(
      (r) => r.clientName === clientName && r.kind === "reclamacao" && r.status !== "resolvida",
    );
    if (openComplaints.length > 0) {
      signals.push({
        code: "reclamacoes_abertas",
        label: "Reclamações abertas",
        severity: "alta",
        detail: `${openComplaints.length} reclamação(ões) pendente(s).`,
      });
    }

    // 3. Pagamentos vencidos (Etapa 4)
    const overdueReceivables = receivables.filter(
      (r) => r.clientName === clientName && r.status === "vencido",
    );
    if (overdueReceivables.length > 0) {
      signals.push({
        code: "pagamentos_vencidos",
        label: "Pagamentos vencidos",
        severity: "alta",
        detail: `${overdueReceivables.length} cobrança(s) vencida(s).`,
      });
    }

    // 4. Contratos próximos do fim (<= 60 dias) — cruzando Etapa 2 + Renovações
    const endDates = [
      ...contracts
        .filter((c) => c.clientName === clientName && c.status === "ativo" && c.endDate)
        .map((c) => c.endDate),
      ...relationship.renewals
        .filter(
          (r) => r.clientName === clientName && r.status !== "renovado" && r.status !== "cancelado",
        )
        .map((r) => r.endDate),
    ];
    const expiringSoon = endDates.some((d) => {
      const diffDays = (new Date(`${d}T12:00:00Z`).getTime() - refMs) / 86_400_000;
      return !Number.isNaN(diffDays) && diffDays <= 60;
    });
    if (expiringSoon) {
      signals.push({
        code: "contrato_vencendo",
        label: "Contrato próximo do fim",
        severity: "media",
        detail: "Vencimento em até 60 dias — iniciar fluxo de renovação.",
      });
    }

    // 5. Queda de resultados / NPS detrator
    const clientSurveys = relationship.surveys
      .filter((s) => s.clientName === clientName)
      .sort((a, b) => b.surveyDate.localeCompare(a.surveyDate));
    const latestSurvey = clientSurveys[0];
    if (latestSurvey && latestSurvey.npsScore <= 6) {
      signals.push({
        code: "nps_baixo",
        label: "NPS Detrator",
        severity: "alta",
        detail: `Última nota NPS ${latestSurvey.npsScore}/10 (${formatDateBr(latestSurvey.surveyDate)}).`,
      });
    }

    // 6. Ausência de reuniões nos últimos 30 dias
    const recentMeetings = relationship.meetings.filter((m) => {
      if (m.clientName !== clientName || m.status === "cancelada") return false;
      const diffDays = Math.abs(
        (refMs - new Date(`${m.meetingDate}T12:00:00Z`).getTime()) / 86_400_000,
      );
      return !Number.isNaN(diffDays) && diffDays <= 30;
    });
    if (recentMeetings.length === 0) {
      signals.push({
        code: "sem_reunioes",
        label: "Ausência de reuniões",
        severity: "media",
        detail: "Nenhuma reunião realizada ou agendada nos últimos 30 dias.",
      });
    }

    // 7. Solicitações sem resposta
    const unanswered = relationship.requests.filter(
      (r) => r.clientName === clientName && r.status === "aberta",
    );
    if (unanswered.length > 0) {
      signals.push({
        code: "solicitacoes_sem_resposta",
        label: "Solicitações sem resposta",
        severity: "media",
        detail: `${unanswered.length} solicitação(ões) aguardando primeiro retorno.`,
      });
    }

    const penalty = signals.reduce((s, sig) => s + (sig.severity === "alta" ? 24 : 12), 0);
    const healthScore = Math.max(0, 100 - penalty);
    const healthLevel = healthScore < 55 ? "critico" : healthScore < 80 ? "atencao" : "saudavel";

    return {
      clientName,
      healthLevel,
      healthScore,
      latestNps: latestSurvey?.npsScore,
      signals,
    };
  });
}

/**
 * Isolamento estrito do Portal do Cliente (Seção 19):
 * retorna APENAS os registros pertencentes ao clientName e arquivos/reuniões liberados.
 */
export function filterPortalDataForClient(params: {
  clientName: string;
  projects: AgencyProject[];
  deliverables: DeliverableBalance[];
  contents: AgencyContentItem[];
  contracts: AgencyContract[];
  receivables: ReceivableEntry[];
  relationship: AgencyRelationshipState;
}) {
  const { clientName, projects, deliverables, contents, contracts, receivables, relationship } =
    params;

  return {
    projects: projects.filter((p) => p.clientName === clientName),
    deliverables: deliverables.filter((d) => d.clientName === clientName),
    // Apenas conteúdos deste cliente que chegaram em aprovação ou pós-aprovação
    contents: contents.filter(
      (c) =>
        c.scope === "cliente" &&
        c.clientName === clientName &&
        (c.status === "aprovacao_cliente" || c.status === "aprovado" || c.status === "publicado"),
    ),
    contracts: contracts.filter((c) => c.clientName === clientName),
    receivables: receivables.filter((r) => r.clientName === clientName),
    meetings: relationship.meetings.filter((m) => m.clientName === clientName && m.visibleInPortal),
    files: relationship.files.filter((f) => f.clientName === clientName && f.releasedToClient),
    requests: relationship.requests.filter((r) => r.clientName === clientName),
    surveys: relationship.surveys.filter((s) => s.clientName === clientName),
  };
}
