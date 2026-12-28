export type MeetingStatus = "agendada" | "realizada" | "cancelada";

export type NpsClassification = "promotor" | "neutro" | "detrator";

export type ClientRequestKind = "solicitacao" | "reclamacao" | "alteracao" | "duvida";
export type ClientRequestStatus = "aberta" | "em_andamento" | "aguardando_cliente" | "resolvida";
export type ClientRequestPriority = "baixa" | "media" | "alta" | "urgente";

export type RenewalStatus =
  "em_acompanhamento" | "proposta_enviada" | "renovado" | "risco_churn" | "cancelado";

export type ExpansionStage = "identificada" | "apresentada" | "aprovada" | "recusada";

export type ActionPlanStatus = "aberto" | "em_execucao" | "concluido";

export interface ClientMeeting {
  id: string;
  clientName: string;
  title: string;
  meetingDate: string; // YYYY-MM-DD
  ownerName: string;
  participants: string;
  summary: string;
  nextSteps: string;
  status: MeetingStatus;
  visibleInPortal: boolean;
  createdAt: string;
}

export interface SatisfactionSurvey {
  id: string;
  clientName: string;
  respondentName: string;
  npsScore: number; // 0..10
  classification: NpsClassification;
  comment: string;
  surveyDate: string; // YYYY-MM-DD
  createdAt: string;
}

export interface ClientRequestItem {
  id: string;
  clientName: string;
  kind: ClientRequestKind;
  title: string;
  description: string;
  priority: ClientRequestPriority;
  assigneeName: string;
  status: ClientRequestStatus;
  openedFrom: "portal" | "agencia";
  responseNote?: string | undefined;
  createdAt: string;
  updatedAt: string;
}

export interface ContractRenewalItem {
  id: string;
  clientName: string;
  contractNumber: string;
  ownerName: string;
  endDate: string; // YYYY-MM-DD
  currentMrrBrl: number;
  proposedMrrBrl: number;
  status: RenewalStatus;
  cancellationReason?: string | undefined;
  renewalTaskGeneratedKey?: string | undefined;
  updatedAt: string;
}

export interface ExpansionOpportunity {
  id: string;
  clientName: string;
  serviceName: string;
  estimatedMrrBrl: number;
  ownerName: string;
  stage: ExpansionStage;
  notes: string;
  createdAt: string;
}

export interface RetentionActionPlan {
  id: string;
  clientName: string;
  triggerReason: string;
  actionSummary: string;
  ownerName: string;
  dueDate: string; // YYYY-MM-DD
  status: ActionPlanStatus;
  createdAt: string;
}

export interface ClientSharedFile {
  id: string;
  clientName: string;
  fileName: string;
  category: "Contrato" | "Relatório" | "Criativo" | "Briefing";
  uploadedBy: string;
  releasedToClient: boolean;
  createdAt: string;
}

export interface ClientAttentionSignal {
  code:
    | "entregas_atrasadas"
    | "reclamacoes_abertas"
    | "pagamentos_vencidos"
    | "contrato_vencendo"
    | "nps_baixo"
    | "sem_reunioes"
    | "solicitacoes_sem_resposta";
  label: string;
  severity: "media" | "alta";
  detail: string;
}

export interface ClientHealthSummary {
  clientName: string;
  healthLevel: "saudavel" | "atencao" | "critico";
  healthScore: number; // 0..100
  latestNps?: number | undefined;
  signals: ClientAttentionSignal[];
}

export interface AgencyRelationshipState {
  meetings: ClientMeeting[];
  surveys: SatisfactionSurvey[];
  requests: ClientRequestItem[];
  renewals: ContractRenewalItem[];
  expansions: ExpansionOpportunity[];
  actionPlans: RetentionActionPlan[];
  files: ClientSharedFile[];
  generatedAttentionTaskKeys: string[];
}
