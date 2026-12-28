import { notifyCloudModuleChange } from "@/lib/supabase/cloudBridge";
import type {
  AlertRule,
  AppNotification,
  AutomationState,
  Workflow,
  WorkflowActionType,
  WorkflowCondition,
  WorkflowExecution,
} from "./types";

const STORAGE_KEY = "ecossistema_ia.automation.v1";

export const TRIGGER_OPTIONS = [
  "Novo lead criado",
  "Alteração de etapa no CRM",
  "Oportunidade parada há 3 dias",
  "Nova conversa no WhatsApp",
  "Cliente pede atendente humano",
  "Tarefa vencida",
  "Webhook recebido",
] as const;

export const ACTION_OPTIONS: readonly {
  type: WorkflowActionType;
  label: string;
  requiresAi: boolean;
}[] = [
  { type: "run_agent", label: "Acionar Agente de IA", requiresAi: true },
  { type: "create_task", label: "Criar tarefa para equipe", requiresAi: false },
  { type: "notify_team", label: "Enviar alerta in-app + e-mail", requiresAi: false },
  { type: "send_hsm", label: "Enviar template HSM (WhatsApp)", requiresAi: false },
  { type: "move_deal_stage", label: "Atualizar etapa no CRM", requiresAi: false },
  { type: "call_webhook", label: "Chamar API / Webhook externo (n8n)", requiresAi: false },
  { type: "generate_document", label: "Gerar documento / proposta PDF", requiresAi: false },
  { type: "request_approval", label: "Solicitar aprovação humana", requiresAi: false },
];

function nextId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createDefaultAlertRulesForOrg(organizationId: string): AlertRule[] {
  return [
    {
      id: `${organizationId}-rule-q80`,
      organizationId,
      metricKey: "quota_80",
      label: "Alerta preventivo de cota IA",
      description: "Notifica in-app e por e-mail quando o consumo atingir o limiar.",
      threshold: 80,
      unit: "%",
      notifyEmail: true,
      enabled: true,
    },
    {
      id: `${organizationId}-rule-q100`,
      organizationId,
      metricKey: "quota_100",
      label: "Cota IA esgotada (transbordo humano)",
      description: "Pausa agentes, transfere atendimento para humano e dispara e-mail crítico.",
      threshold: 100,
      unit: "%",
      notifyEmail: true,
      enabled: true,
    },
    {
      id: `${organizationId}-rule-tasks`,
      organizationId,
      metricKey: "overdue_tasks",
      label: "Acúmulo de tarefas atrasadas",
      description: "Avisa o gestor quando houver tarefas vencidas acima do limite.",
      threshold: 3,
      unit: "tarefas",
      notifyEmail: true,
      enabled: true,
    },
    {
      id: `${organizationId}-rule-err`,
      organizationId,
      metricKey: "agent_error_rate",
      label: "Taxa de erro de agentes",
      description: "Dispara alerta técnico se falhas de execução ultrapassarem o percentual.",
      threshold: 10,
      unit: "%",
      notifyEmail: true,
      enabled: true,
    },
  ];
}

export function createInitialAutomationState(): AutomationState {
  const org1 = "org-vida-plena";
  const org2 = "org-bem-estar";
  const org3 = "org-alicerce";

  const workflows: Workflow[] = [
    {
      id: "wf-1",
      organizationId: org1,
      name: "Novo lead → Qualificação SDR",
      trigger: "Novo lead criado",
      condition: { field: "origem", operator: "contains", value: "WhatsApp" },
      actionType: "run_agent",
      actionLabel: "Acionar Agente SDR",
      requiresAi: true,
      active: true,
      runs: 412,
      lastRunLabel: "há 4 min",
      createdAt: "2026-10-01T10:00:00.000Z",
    },
    {
      id: "wf-2",
      organizationId: org1,
      name: "Oportunidade parada 3 dias → Follow-up",
      trigger: "Oportunidade parada há 3 dias",
      condition: { field: "score", operator: "gte", value: "60" },
      actionType: "send_hsm",
      actionLabel: "Enviar template HSM (retomada_atendimento_v1)",
      requiresAi: false,
      active: true,
      runs: 188,
      lastRunLabel: "há 1 h",
      createdAt: "2026-10-12T14:00:00.000Z",
    },
    {
      id: "wf-3",
      organizationId: org1,
      name: "Pedido de humano → Notificar equipe",
      trigger: "Cliente pede atendente humano",
      condition: { field: "", operator: "always", value: "" },
      actionType: "notify_team",
      actionLabel: "Notificar fila comercial (in-app + e-mail)",
      requiresAi: false,
      active: true,
      runs: 76,
      lastRunLabel: "há 22 min",
      createdAt: "2026-10-20T09:00:00.000Z",
    },
    {
      id: "wf-4",
      organizationId: org1,
      name: "Negócio ganho → Tarefas de onboarding",
      trigger: "Alteração de etapa no CRM",
      condition: { field: "etapa", operator: "equals", value: "Ganho" },
      actionType: "create_task",
      actionLabel: "Criar checklist de implantação",
      requiresAi: false,
      active: false,
      runs: 24,
      lastRunLabel: "há 2 dias",
      createdAt: "2026-11-01T11:00:00.000Z",
    },
    {
      id: "wf-5",
      organizationId: org2,
      name: "Nova conversa WhatsApp → Agente Atendimento",
      trigger: "Nova conversa no WhatsApp",
      condition: { field: "", operator: "always", value: "" },
      actionType: "run_agent",
      actionLabel: "Acionar Agente de Atendimento",
      requiresAi: true,
      active: true,
      runs: 510,
      lastRunLabel: "há 15 min",
      createdAt: "2026-10-05T10:00:00.000Z",
    },
  ];

  const executions: WorkflowExecution[] = [
    {
      id: "wex-1",
      organizationId: org1,
      workflowId: "wf-1",
      workflowName: "Novo lead → Qualificação SDR",
      idempotencyKey: "evt-lead-dl1-20261226",
      status: "sucesso",
      attempts: 1,
      payloadSummary: "origem=WhatsApp · contato=Ana Ribeiro",
      resultSummary: "Agente SDR acionado com sucesso (score inicial 72).",
      durationMs: 420,
      createdAt: "2026-12-26T15:12:00.000Z",
    },
    {
      id: "wex-2",
      organizationId: org1,
      workflowId: "wf-1",
      workflowName: "Novo lead → Qualificação SDR",
      idempotencyKey: "evt-lead-dl1-20261226",
      status: "duplicado_ignorado",
      attempts: 1,
      payloadSummary: "Reentrega webhook Meta (idempotency_key já processada)",
      resultSummary: "Evento duplicado ignorado automaticamente sem reexecutar ação.",
      durationMs: 8,
      createdAt: "2026-12-26T15:12:02.000Z",
    },
    {
      id: "wex-3",
      organizationId: org1,
      workflowId: "wf-2",
      workflowName: "Oportunidade parada 3 dias → Follow-up",
      idempotencyKey: "evt-stale-dl3-20261226",
      status: "erro",
      attempts: 1,
      payloadSummary: "score=79 · oportunidade=Restaurante Sabor & Arte",
      resultSummary: "Falha transitória ao contactar Graph API Meta (HTTP 503).",
      errorMessage: "Timeout Meta Graph API — elegível para reprocessamento.",
      durationMs: 3120,
      createdAt: "2026-12-26T14:30:00.000Z",
    },
    {
      id: "wex-4",
      organizationId: org2,
      workflowId: "wf-5",
      workflowName: "Nova conversa WhatsApp → Agente Atendimento",
      idempotencyKey: "evt-msg-conv4-20261226",
      status: "bloqueado_cota",
      attempts: 1,
      payloadSummary: "contato=Patrícia Nogueira",
      resultSummary: "Cota mensal de IA em 100% — conversa redirecionada à fila humana.",
      durationMs: 14,
      createdAt: "2026-12-26T13:05:00.000Z",
    },
  ];

  const notifications: AppNotification[] = [
    {
      id: "ntf-1",
      organizationId: org1,
      category: "cota_ia",
      severity: "warning",
      title: "Consumo de IA em 84% da cota mensal",
      message: "Clínica Vida Plena atingiu 8.420 de 10.000 execuções. Considere pacote extra.",
      targetRoute: "/configuracoes",
      emailDispatched: true,
      read: false,
      createdAt: "2026-12-26T14:50:00.000Z",
    },
    {
      id: "ntf-2",
      organizationId: org1,
      category: "aprovacao",
      severity: "info",
      title: "2 ações aguardando aprovação humana",
      message: "Agente de Follow-up e Agente SDR enviaram propostas para revisão.",
      targetRoute: "/agentes",
      emailDispatched: false,
      read: false,
      createdAt: "2026-12-26T15:10:00.000Z",
    },
    {
      id: "ntf-3",
      organizationId: org1,
      category: "automacao",
      severity: "critical",
      title: "Falha transitória em automação de Follow-up",
      message: "Timeout Meta Graph API na execução evt-stale-dl3-20261226. Reprocessar disponível.",
      targetRoute: "/automacoes",
      emailDispatched: true,
      read: false,
      createdAt: "2026-12-26T14:31:00.000Z",
    },
    {
      id: "ntf-4",
      organizationId: org2,
      category: "cota_ia",
      severity: "critical",
      title: "Cota mensal de IA atingida (100%)",
      message: "Agentes pausados automaticamente com transbordo humano ativo.",
      targetRoute: "/configuracoes",
      emailDispatched: true,
      read: false,
      createdAt: "2026-12-26T13:05:00.000Z",
    },
  ];

  const alertRules: AlertRule[] = [
    ...createDefaultAlertRulesForOrg(org1),
    ...createDefaultAlertRulesForOrg(org2),
    ...createDefaultAlertRulesForOrg(org3),
  ];

  return { workflows, executions, notifications, alertRules };
}

export function loadAutomationState(): AutomationState {
  if (typeof window === "undefined") return createInitialAutomationState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialAutomationState();
    const parsed = JSON.parse(raw) as Partial<AutomationState>;
    if (!parsed.workflows || !parsed.executions || !parsed.notifications) {
      return createInitialAutomationState();
    }
    return {
      workflows: parsed.workflows,
      executions: parsed.executions,
      notifications: parsed.notifications,
      alertRules: parsed.alertRules ?? createInitialAutomationState().alertRules,
    };
  } catch {
    return createInitialAutomationState();
  }
}

export function saveAutomationState(state: AutomationState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
  notifyCloudModuleChange("client_automation", state);
}

export function evaluateCondition(
  condition: WorkflowCondition,
  payload: Record<string, string | number>,
): boolean {
  if (condition.operator === "always" || !condition.field.trim()) return true;
  const rawVal = payload[condition.field.trim()];
  if (rawVal === undefined) return false;

  const actualStr = String(rawVal).toLowerCase();
  const expectedStr = condition.value.trim().toLowerCase();

  if (condition.operator === "equals") return actualStr === expectedStr;
  if (condition.operator === "contains") return actualStr.includes(expectedStr);
  if (condition.operator === "gte") {
    const a = Number(rawVal);
    const b = Number(condition.value);
    return !Number.isNaN(a) && !Number.isNaN(b) && a >= b;
  }
  return false;
}

export function createWorkflow(
  state: AutomationState,
  input: {
    organizationId: string;
    name: string;
    trigger: string;
    condition: WorkflowCondition;
    actionType: WorkflowActionType;
    actionLabel: string;
    actionConfig?: string | undefined;
    requiresAi: boolean;
  },
  maxAutomations: number,
): { state: AutomationState; error?: string } {
  const activeCount = state.workflows.filter(
    (w) => w.organizationId === input.organizationId && w.active,
  ).length;
  if (activeCount >= maxAutomations) {
    return {
      state,
      error: `Limite de ${maxAutomations} automação(ões) ativa(s) no plano atingido.`,
    };
  }
  const now = new Date().toISOString();
  const wf: Workflow = {
    id: nextId("wf"),
    organizationId: input.organizationId,
    name: input.name.trim(),
    trigger: input.trigger,
    condition: input.condition,
    actionType: input.actionType,
    actionLabel: input.actionLabel.trim(),
    actionConfig: input.actionConfig?.trim() || undefined,
    requiresAi: input.requiresAi,
    active: true,
    currentVersion: 1,
    versions: [
      {
        version: 1,
        trigger: input.trigger,
        condition: input.condition,
        actionType: input.actionType,
        actionLabel: input.actionLabel.trim(),
        actionConfig: input.actionConfig?.trim() || undefined,
        changelog: "Versão inicial criada.",
        savedBy: "Equipe",
        savedAt: now,
      },
    ],
    runs: 0,
    lastRunLabel: "nunca",
    createdAt: now,
  };
  return {
    state: {
      ...state,
      workflows: [wf, ...state.workflows],
    },
  };
}

export function updateWorkflowWithVersion(
  state: AutomationState,
  workflowId: string,
  patch: {
    trigger: string;
    condition: WorkflowCondition;
    actionType: WorkflowActionType;
    actionLabel: string;
    actionConfig?: string | undefined;
    requiresAi: boolean;
    changelog?: string | undefined;
  },
  actorName: string,
): AutomationState {
  const now = new Date().toISOString();
  return {
    ...state,
    workflows: state.workflows.map((w) => {
      if (w.id !== workflowId) return w;
      const baseVersions = w.versions ?? [
        {
          version: w.currentVersion ?? 1,
          trigger: w.trigger,
          condition: w.condition,
          actionType: w.actionType,
          actionLabel: w.actionLabel,
          actionConfig: w.actionConfig,
          changelog: "Versão inicial",
          savedBy: "Sistema",
          savedAt: w.createdAt,
        },
      ];
      const nextVersion = (w.currentVersion ?? baseVersions.length) + 1;
      return {
        ...w,
        trigger: patch.trigger,
        condition: patch.condition,
        actionType: patch.actionType,
        actionLabel: patch.actionLabel.trim(),
        actionConfig: patch.actionConfig?.trim() || undefined,
        requiresAi: patch.requiresAi,
        currentVersion: nextVersion,
        versions: [
          {
            version: nextVersion,
            trigger: patch.trigger,
            condition: patch.condition,
            actionType: patch.actionType,
            actionLabel: patch.actionLabel.trim(),
            actionConfig: patch.actionConfig?.trim() || undefined,
            changelog: patch.changelog?.trim() || `Atualização v${nextVersion}`,
            savedBy: actorName,
            savedAt: now,
          },
          ...baseVersions,
        ],
      };
    }),
  };
}

export function restoreWorkflowVersion(
  state: AutomationState,
  workflowId: string,
  version: number,
  actorName: string,
): AutomationState {
  const wf = state.workflows.find((w) => w.id === workflowId);
  const found = wf?.versions?.find((v) => v.version === version);
  if (!wf || !found) return state;
  return updateWorkflowWithVersion(
    state,
    workflowId,
    {
      trigger: found.trigger,
      condition: found.condition,
      actionType: found.actionType,
      actionLabel: found.actionLabel,
      actionConfig: found.actionConfig,
      requiresAi: wf.requiresAi,
      changelog: `Restaurado a partir da v${version}`,
    },
    actorName,
  );
}

export function toggleWorkflowActive(
  state: AutomationState,
  workflowId: string,
  active: boolean,
  maxAutomations: number,
): { state: AutomationState; error?: string } {
  const target = state.workflows.find((w) => w.id === workflowId);
  if (!target) return { state };
  if (active) {
    const activeCount = state.workflows.filter(
      (w) => w.organizationId === target.organizationId && w.active && w.id !== workflowId,
    ).length;
    if (activeCount >= maxAutomations) {
      return {
        state,
        error: `Limite de ${maxAutomations} automação(ões) ativa(s) no plano atingido.`,
      };
    }
  }
  return {
    state: {
      ...state,
      workflows: state.workflows.map((w) => (w.id === workflowId ? { ...w, active } : w)),
    },
  };
}

export function executeWorkflow(
  state: AutomationState,
  input: {
    workflowId: string;
    idempotencyKey: string;
    payload: Record<string, string | number>;
    quotaBlocked: boolean;
  },
): { state: AutomationState; execution: WorkflowExecution } {
  const wf = state.workflows.find((w) => w.id === input.workflowId);
  const now = new Date().toISOString();
  const payloadSummary =
    Object.entries(input.payload)
      .map(([k, v]) => `${k}=${v}`)
      .join(" · ") || "evento padrão";

  if (!wf) {
    const errExec: WorkflowExecution = {
      id: nextId("wex"),
      organizationId: "",
      workflowId: input.workflowId,
      workflowName: "Fluxo desconhecido",
      idempotencyKey: input.idempotencyKey,
      status: "erro",
      attempts: 1,
      payloadSummary,
      resultSummary: "Automação não encontrada.",
      errorMessage: "Workflow inexistente",
      durationMs: 5,
      createdAt: now,
    };
    return { state, execution: errExec };
  }

  // Idempotency guard (PRD §11.6)
  const key = input.idempotencyKey.trim();
  const alreadySucceeded = state.executions.some(
    (ex) =>
      ex.organizationId === wf.organizationId &&
      ex.workflowId === wf.id &&
      ex.idempotencyKey === key &&
      ex.status === "sucesso",
  );

  if (alreadySucceeded) {
    const dupExec: WorkflowExecution = {
      id: nextId("wex"),
      organizationId: wf.organizationId,
      workflowId: wf.id,
      workflowName: wf.name,
      idempotencyKey: key,
      status: "duplicado_ignorado",
      attempts: 1,
      payloadSummary,
      resultSummary: `Chave "${key}" já processada com sucesso — execução duplicada bloqueada.`,
      durationMs: 6,
      createdAt: now,
    };
    return {
      execution: dupExec,
      state: { ...state, executions: [dupExec, ...state.executions].slice(0, 120) },
    };
  }

  // Condition evaluation
  if (!evaluateCondition(wf.condition, input.payload)) {
    const skippedExec: WorkflowExecution = {
      id: nextId("wex"),
      organizationId: wf.organizationId,
      workflowId: wf.id,
      workflowName: wf.name,
      idempotencyKey: key,
      status: "condicao_nao_atendida",
      attempts: 1,
      payloadSummary,
      resultSummary: `Condição (${wf.condition.field} ${wf.condition.operator} ${wf.condition.value}) não atendida.`,
      durationMs: 12,
      createdAt: now,
    };
    return {
      execution: skippedExec,
      state: { ...state, executions: [skippedExec, ...state.executions].slice(0, 120) },
    };
  }

  // Quota 100% check for AI actions
  if (wf.requiresAi && input.quotaBlocked) {
    const blockedExec: WorkflowExecution = {
      id: nextId("wex"),
      organizationId: wf.organizationId,
      workflowId: wf.id,
      workflowName: wf.name,
      idempotencyKey: key,
      status: "bloqueado_cota",
      attempts: 1,
      payloadSummary,
      resultSummary: "Execução bloqueada: empresa em 100% da cota mensal de IA.",
      durationMs: 14,
      createdAt: now,
    };
    const criticalNotification: AppNotification = {
      id: nextId("ntf"),
      organizationId: wf.organizationId,
      category: "cota_ia",
      severity: "critical",
      title: `Automação pausada por cota: ${wf.name}`,
      message: "Cota mensal de IA em 100%. Adicione um pacote extra para retomar fluxos com IA.",
      targetRoute: "/configuracoes",
      emailDispatched: true,
      read: false,
      createdAt: now,
    };
    return {
      execution: blockedExec,
      state: {
        ...state,
        executions: [blockedExec, ...state.executions].slice(0, 120),
        notifications: [criticalNotification, ...state.notifications].slice(0, 80),
      },
    };
  }

  const okExec: WorkflowExecution = {
    id: nextId("wex"),
    organizationId: wf.organizationId,
    workflowId: wf.id,
    workflowName: wf.name,
    idempotencyKey: key,
    status: "sucesso",
    attempts: 1,
    payloadSummary,
    resultSummary: `Ação executada: ${wf.actionLabel}.`,
    durationMs: 185,
    createdAt: now,
  };

  let nextNotifications: AppNotification[] = state.notifications;
  if (wf.actionType === "notify_team") {
    const newNotification: AppNotification = {
      id: nextId("ntf"),
      organizationId: wf.organizationId,
      category: "automacao",
      severity: "info",
      title: `Automação: ${wf.name}`,
      message: `Disparada para ${payloadSummary}.`,
      targetRoute: "/automacoes",
      emailDispatched: false,
      read: false,
      createdAt: now,
    };
    nextNotifications = [newNotification, ...nextNotifications].slice(0, 80);
  }

  return {
    execution: okExec,
    state: {
      ...state,
      workflows: state.workflows.map((w) =>
        w.id === wf.id ? { ...w, runs: w.runs + 1, lastRunLabel: "agora" } : w,
      ),
      executions: [okExec, ...state.executions].slice(0, 120),
      notifications: nextNotifications,
    },
  };
}

export function retryWorkflowExecution(
  state: AutomationState,
  executionId: string,
): AutomationState {
  const target = state.executions.find((e) => e.id === executionId);
  if (!target || target.status !== "erro") return state;

  return {
    ...state,
    workflows: state.workflows.map((w) =>
      w.id === target.workflowId ? { ...w, runs: w.runs + 1, lastRunLabel: "agora" } : w,
    ),
    executions: state.executions.map((ex) =>
      ex.id === executionId
        ? {
            ...ex,
            status: "sucesso",
            attempts: ex.attempts + 1,
            resultSummary: `Reprocessado com sucesso na tentativa #${ex.attempts + 1}.`,
            errorMessage: undefined,
          }
        : ex,
    ),
  };
}

export function markNotificationRead(
  state: AutomationState,
  notificationId: string,
): AutomationState {
  return {
    ...state,
    notifications: state.notifications.map((n) =>
      n.id === notificationId ? { ...n, read: true } : n,
    ),
  };
}

export function markAllNotificationsRead(
  state: AutomationState,
  organizationId: string,
): AutomationState {
  return {
    ...state,
    notifications: state.notifications.map((n) =>
      n.organizationId === organizationId ? { ...n, read: true } : n,
    ),
  };
}

export function updateAlertRule(
  state: AutomationState,
  ruleId: string,
  patch: Partial<Pick<AlertRule, "threshold" | "notifyEmail" | "enabled">>,
): AutomationState {
  return {
    ...state,
    alertRules: state.alertRules.map((r) => (r.id === ruleId ? { ...r, ...patch } : r)),
  };
}

export function exportRowsToCsv(headers: string[], rows: (string | number)[][]): string {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  return [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
}

export function deleteWorkflow(state: AutomationState, workflowId: string): AutomationState {
  return {
    ...state,
    workflows: state.workflows.filter((w) => w.id !== workflowId),
  };
}
