export type ConditionOperator = "always" | "equals" | "contains" | "gte";

export type WorkflowActionType =
  | "run_agent"
  | "create_task"
  | "notify_team"
  | "send_hsm"
  | "move_deal_stage"
  | "call_webhook"
  | "generate_document"
  | "request_approval";

export interface WorkflowCondition {
  field: string;
  operator: ConditionOperator;
  value: string;
}

export interface WorkflowVersion {
  version: number;
  trigger: string;
  condition: WorkflowCondition;
  actionType: WorkflowActionType;
  actionLabel: string;
  actionConfig?: string | undefined;
  changelog: string;
  savedBy: string;
  savedAt: string;
}

export interface Workflow {
  id: string;
  organizationId: string;
  name: string;
  trigger: string;
  condition: WorkflowCondition;
  actionType: WorkflowActionType;
  actionLabel: string;
  actionConfig?: string | undefined;
  requiresAi: boolean;
  active: boolean;
  currentVersion?: number | undefined;
  versions?: WorkflowVersion[] | undefined;
  runs: number;
  lastRunLabel: string;
  createdAt: string;
}

export type WorkflowExecutionStatus =
  "sucesso" | "erro" | "duplicado_ignorado" | "bloqueado_cota" | "condicao_nao_atendida";

export interface WorkflowExecution {
  id: string;
  organizationId: string;
  workflowId: string;
  workflowName: string;
  idempotencyKey: string;
  status: WorkflowExecutionStatus;
  attempts: number;
  payloadSummary: string;
  resultSummary: string;
  errorMessage?: string | undefined;
  durationMs: number;
  createdAt: string;
}

export type NotificationSeverity = "info" | "warning" | "critical";
export type NotificationCategory =
  "cota_ia" | "aprovacao" | "automacao" | "atendimento" | "tarefa" | "integracao";

export interface AppNotification {
  id: string;
  organizationId: string;
  category: NotificationCategory;
  severity: NotificationSeverity;
  title: string;
  message: string;
  targetRoute:
    | "/"
    | "/crm"
    | "/atendimento"
    | "/agentes"
    | "/automacoes"
    | "/tarefas"
    | "/integracoes"
    | "/configuracoes";
  emailDispatched: boolean;
  read: boolean;
  createdAt: string;
}

export interface AlertRule {
  id: string;
  organizationId: string;
  metricKey: "quota_80" | "quota_100" | "overdue_tasks" | "agent_error_rate";
  label: string;
  description: string;
  threshold: number;
  unit: "%" | "tarefas";
  notifyEmail: boolean;
  enabled: boolean;
}

export interface AutomationState {
  workflows: Workflow[];
  executions: WorkflowExecution[];
  notifications: AppNotification[];
  alertRules: AlertRule[];
}
