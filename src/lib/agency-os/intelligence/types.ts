export type AssistantRole =
  | "diretor_executivo"
  | "prospeccao"
  | "comercial"
  | "marketing"
  | "operacional"
  | "financeiro"
  | "relacionamento";

export type AiApprovalStatus = "nao_aplicavel" | "aguardando_aprovacao" | "aprovada" | "rejeitada";

export interface AiAssistantRun {
  id: string;
  assistantRole: AssistantRole;
  assistantLabel: string;
  requestedBy: string;
  prompt: string;
  analyzedPeriod: string;
  dataSources: string[];
  facts: string[];
  hypotheses: string[];
  recommendations: string[];
  suggestedAction?: string | undefined;
  requiresHumanApproval: boolean;
  approvalStatus: AiApprovalStatus;
  reviewedBy?: string | undefined;
  reviewedAt?: string | undefined;
  createdAt: string;
}

export interface AgencyAutomationRule {
  code: string;
  name: string;
  triggerLabel: string;
  actionLabel: string;
  moduleScope: "Comercial" | "Operacional" | "Financeiro" | "Marketing" | "Relacionamento";
  enabled: boolean;
  requiresApproval: boolean;
}

export interface AgencyAutomationRun {
  id: string;
  ruleCode: string;
  ruleName: string;
  idempotencyKey: string;
  status: "sucesso" | "duplicidade_evitada" | "sem_ocorrencias" | "erro";
  summary: string;
  affectedCount: number;
  executedBy: string;
  executedAt: string;
}

export type ExternalIntegrationStatus = "nao_configurada" | "configurada" | "conectada" | "erro";

export interface AgencyExternalIntegration {
  id: string;
  providerKey: string;
  displayName: string;
  category: "Mensageria" | "Financeiro" | "Agenda" | "Mídia Paga" | "E-mail" | "IA" | "ERP";
  status: ExternalIntegrationStatus;
  endpointOrAccount: string;
  hasCredentials: boolean;
  lastCheckedAt?: string | undefined;
  lastEvent: string;
}

export interface PredictiveForecastMonth {
  monthLabel: string;
  conservativeRevenueBrl: number;
  baseRevenueBrl: number;
  optimisticRevenueBrl: number;
  projectedCashBrl: number;
}

export interface PredictiveSnapshot {
  analyzedPeriod: string;
  currentMrrBrl: number;
  weightedPipelineMrrBrl: number;
  mrrAtChurnRiskBrl: number;
  atRiskClientsCount: number;
  overloadedEmployeesCount: number;
  forecastMonths: PredictiveForecastMonth[];
}

export interface AgencyIntelligenceState {
  aiRuns: AiAssistantRun[];
  automationRules: AgencyAutomationRule[];
  automationRuns: AgencyAutomationRun[];
  integrations: AgencyExternalIntegration[];
}
