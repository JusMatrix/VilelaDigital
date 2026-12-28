export type StageKind = "initial" | "open" | "won" | "lost";

export interface PipelineStage {
  id: string;
  organizationId: string;
  slug: string;
  name: string;
  kind: StageKind;
  position: number;
  enabled: boolean;
}

export interface Contact {
  id: string;
  organizationId: string;
  name: string;
  phoneE164: string;
  email: string;
  companyName: string;
  jobTitle: string;
  source: string;
  ownerName: string;
  tags: string[];
  lgpdOptIn: boolean;
  notes: string;
  lastInteractionAt: string;
  createdAt: string;
}

export type DealActivityType = "created" | "stage_change" | "note" | "task" | "agent";

export interface DealActivity {
  id: string;
  organizationId: string;
  dealId: string;
  type: DealActivityType;
  actorName: string;
  content: string;
  createdAt: string;
}

export interface DealProposal {
  id: string;
  title: string;
  value: number;
  validUntil: string;
  status: "rascunho" | "enviada" | "aceita" | "recusada";
  attachmentName?: string | undefined;
  createdAt: string;
}

export interface Deal {
  id: string;
  organizationId: string;
  contactId: string;
  stageId: string;
  title: string;
  companyName: string;
  value: number;
  score: number;
  source: string;
  interest: string;
  ownerName: string;
  tags: string[];
  proposals?: DealProposal[] | undefined;
  lossReason?: string | undefined;
  createdAt: string;
  updatedAt: string;
}

export interface CrmRulesConfig {
  autoAssignMode: "sdr_ia" | "round_robin" | "manual";
  minScoreQualified: number;
  whatsappBonusScore: number;
}

export type TaskPriority = "baixa" | "media" | "alta" | "urgente";
export type TaskStatus = "a_fazer" | "em_andamento" | "aguardando" | "concluida" | "cancelada";
export type TaskOrigin = "manual" | "automacao" | "agente_ia";

export interface TaskComment {
  id: string;
  authorName: string;
  body: string;
  createdAt: string;
}

export interface TaskHistoryEntry {
  id: string;
  actorName: string;
  summary: string;
  createdAt: string;
}

export interface Task {
  id: string;
  organizationId: string;
  title: string;
  description: string;
  assigneeName: string;
  department: string;
  priority: TaskPriority;
  status: TaskStatus;
  origin: TaskOrigin;
  startDate?: string | undefined;
  dueDate: string; // YYYY-MM-DD
  dealId?: string | undefined;
  contactId?: string | undefined;
  conversationId?: string | undefined;
  workflowId?: string | undefined;
  attachments?: string[] | undefined;
  history?: TaskHistoryEntry[] | undefined;
  comments: TaskComment[];
  createdAt: string;
}

export interface CommercialState {
  stages: PipelineStage[];
  contacts: Contact[];
  deals: Deal[];
  activities: DealActivity[];
  tasks: Task[];
  crmRulesByOrg?: Record<string, CrmRulesConfig> | undefined;
}

export interface GlobalSearchResult {
  id: string;
  kind: "contact" | "deal" | "task";
  title: string;
  subtitle: string;
  to: "/crm" | "/tarefas";
}
