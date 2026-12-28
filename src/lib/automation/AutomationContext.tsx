import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { useAiOps } from "@/lib/ai/AiOpsContext";
import { useTenant } from "@/lib/foundation/TenantContext";
import { CLOUD_HYDRATED_EVENT, runWithoutCloudEcho } from "@/lib/supabase/cloudBridge";
import {
  createDefaultAlertRulesForOrg,
  createInitialAutomationState,
  createWorkflow,
  deleteWorkflow,
  executeWorkflow,
  loadAutomationState,
  markAllNotificationsRead,
  markNotificationRead,
  restoreWorkflowVersion,
  retryWorkflowExecution,
  saveAutomationState,
  toggleWorkflowActive,
  updateAlertRule,
  updateWorkflowWithVersion,
} from "./store";
import type {
  AlertRule,
  AppNotification,
  AutomationState,
  Workflow,
  WorkflowActionType,
  WorkflowCondition,
  WorkflowExecution,
} from "./types";

interface AutomationContextValue {
  workflows: Workflow[];
  executions: WorkflowExecution[];
  notifications: AppNotification[];
  unreadNotificationsCount: number;
  alertRules: AlertRule[];
  addWorkflow: (input: {
    name: string;
    trigger: string;
    condition: WorkflowCondition;
    actionType: WorkflowActionType;
    actionLabel: string;
    actionConfig?: string | undefined;
    requiresAi: boolean;
  }) => { ok: boolean; error?: string };
  saveWorkflowVersion: (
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
  ) => void;
  rollbackWorkflowVersion: (workflowId: string, version: number) => void;
  setWorkflowActive: (workflowId: string, active: boolean) => void;
  removeWorkflow: (workflowId: string) => void;
  triggerWorkflowTest: (input: {
    workflowId: string;
    idempotencyKey: string;
    payload: Record<string, string | number>;
  }) => WorkflowExecution;
  retryExecution: (executionId: string) => void;
  readNotification: (notificationId: string) => void;
  readAllNotifications: () => void;
  editAlertRule: (
    ruleId: string,
    patch: Partial<Pick<AlertRule, "threshold" | "notifyEmail" | "enabled">>,
  ) => void;
}

const AutomationContext = createContext<AutomationContextValue | null>(null);

export function AutomationProvider({ children }: { children: ReactNode }) {
  const { activeOrganization, activePlan, user, can } = useTenant();
  const { quotaBlocked } = useAiOps();
  const [state, setState] = useState<AutomationState>(() => createInitialAutomationState());
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setState(loadAutomationState());
    setHydrated(true);
    const onHydrated = () => {
      runWithoutCloudEcho(() => {
        setState(loadAutomationState());
      });
    };
    window.addEventListener(CLOUD_HYDRATED_EVENT, onHydrated);
    return () => window.removeEventListener(CLOUD_HYDRATED_EVENT, onHydrated);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveAutomationState(state);
  }, [state, hydrated]);

  const orgId = activeOrganization?.id ?? null;

  const workflows = useMemo(
    () => (orgId ? state.workflows.filter((w) => w.organizationId === orgId) : []),
    [state.workflows, orgId],
  );
  const executions = useMemo(
    () => (orgId ? state.executions.filter((e) => e.organizationId === orgId) : []),
    [state.executions, orgId],
  );
  const notifications = useMemo(
    () => (orgId ? state.notifications.filter((n) => n.organizationId === orgId) : []),
    [state.notifications, orgId],
  );
  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );
  const alertRules = useMemo(() => {
    if (!orgId) return [];
    const existing = state.alertRules.filter((r) => r.organizationId === orgId);
    return existing.length > 0 ? existing : createDefaultAlertRulesForOrg(orgId);
  }, [state.alertRules, orgId]);

  const addWorkflow = useCallback(
    (input: {
      name: string;
      trigger: string;
      condition: WorkflowCondition;
      actionType: WorkflowActionType;
      actionLabel: string;
      actionConfig?: string | undefined;
      requiresAi: boolean;
    }) => {
      if (!orgId || !can("automations:manage")) {
        return { ok: false, error: "Sem permissão para criar automações." };
      }
      const res = createWorkflow(
        state,
        { ...input, organizationId: orgId },
        activePlan?.maxAutomations ?? 5,
      );
      if (res.error) return { ok: false, error: res.error };
      setState(res.state);
      toast.success(`Automação "${input.name}" criada e ativada (v1)`);
      return { ok: true };
    },
    [orgId, can, state, activePlan],
  );

  const saveWorkflowVersion = useCallback(
    (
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
    ) => {
      if (!can("automations:manage")) return;
      setState((prev) =>
        updateWorkflowWithVersion(prev, workflowId, patch, user?.name ?? "Gestor"),
      );
      toast.success("Nova versão do fluxo publicada no Construtor Visual");
    },
    [can, user],
  );

  const rollbackWorkflowVersion = useCallback(
    (workflowId: string, version: number) => {
      if (!can("automations:manage")) return;
      setState((prev) => restoreWorkflowVersion(prev, workflowId, version, user?.name ?? "Gestor"));
      toast.success(`Versão v${version} da automação restaurada`);
    },
    [can, user],
  );

  const setWorkflowActive = useCallback(
    (workflowId: string, active: boolean) => {
      if (!can("automations:manage")) {
        toast.error("Sem permissão para alterar automações.");
        return;
      }
      const res = toggleWorkflowActive(state, workflowId, active, activePlan?.maxAutomations ?? 5);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      setState(res.state);
      const wf = state.workflows.find((w) => w.id === workflowId);
      toast.success(`${wf?.name ?? "Automação"} ${active ? "ativada" : "pausada"}`);
    },
    [can, state, activePlan],
  );

  const triggerWorkflowTest = useCallback(
    (input: {
      workflowId: string;
      idempotencyKey: string;
      payload: Record<string, string | number>;
    }): WorkflowExecution => {
      const res = executeWorkflow(state, { ...input, quotaBlocked });
      setState(res.state);
      if (res.execution.status === "sucesso") {
        toast.success(`Executado com sucesso (${res.execution.idempotencyKey})`);
      } else if (res.execution.status === "duplicado_ignorado") {
        toast("Idempotência: evento duplicado ignorado sem reexecutar");
      } else if (res.execution.status === "bloqueado_cota") {
        toast.error("Execução bloqueada: cota de IA em 100%");
      } else {
        toast(res.execution.resultSummary);
      }
      return res.execution;
    },
    [state, quotaBlocked],
  );

  const retryExecution = useCallback(
    (executionId: string) => {
      if (!can("automations:manage")) return;
      setState((prev) => retryWorkflowExecution(prev, executionId));
      toast.success("Execução reprocessada com sucesso");
    },
    [can],
  );

  const readNotification = useCallback((notificationId: string) => {
    setState((prev) => markNotificationRead(prev, notificationId));
  }, []);

  const readAllNotifications = useCallback(() => {
    if (!orgId) return;
    setState((prev) => markAllNotificationsRead(prev, orgId));
    toast.success("Todas as notificações marcadas como lidas");
  }, [orgId]);

  const editAlertRule = useCallback(
    (ruleId: string, patch: Partial<Pick<AlertRule, "threshold" | "notifyEmail" | "enabled">>) => {
      if (!orgId || !can("org:manage_settings")) {
        toast.error("Apenas administradores podem editar regras de alerta.");
        return;
      }
      setState((prev) => {
        const hasRules = prev.alertRules.some((r) => r.organizationId === orgId);
        const ensured = hasRules
          ? prev
          : {
              ...prev,
              alertRules: [...prev.alertRules, ...createDefaultAlertRulesForOrg(orgId)],
            };
        return updateAlertRule(ensured, ruleId, patch);
      });
      toast.success("Regra de alerta atualizada");
    },
    [orgId, can],
  );

  const removeWorkflow = useCallback(
    (workflowId: string) => {
      if (!can("automations:manage")) {
        toast.error("Sem permissão para remover automações.");
        return;
      }
      setState((prev) => deleteWorkflow(prev, workflowId));
      toast.success("Fluxo de automação removido");
    },
    [can],
  );

  const value: AutomationContextValue = {
    workflows,
    executions,
    notifications,
    unreadNotificationsCount,
    alertRules,
    addWorkflow,
    saveWorkflowVersion,
    rollbackWorkflowVersion,
    setWorkflowActive,
    removeWorkflow,
    triggerWorkflowTest,
    retryExecution,
    readNotification,
    readAllNotifications,
    editAlertRule,
  };

  return <AutomationContext.Provider value={value}>{children}</AutomationContext.Provider>;
}

export function useAutomation() {
  const ctx = useContext(AutomationContext);
  if (!ctx) {
    throw new Error("useAutomation deve ser utilizado dentro de AutomationProvider");
  }
  return ctx;
}
