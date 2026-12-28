import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { CLOUD_HYDRATED_EVENT } from "@/lib/supabase/cloudBridge";
import { useAgencyOs } from "@/lib/agency-os/AgencyOsContext";
import { useAgencyOpsStage } from "@/lib/agency-os/operations/AgencyOpsStageContext";
import {
  createActionPlan,
  createClientRequest,
  createDemoAgencyRelationshipState,
  createExpansionOpportunity,
  createMeeting,
  createSatisfactionSurvey,
  createSharedFile,
  loadAgencyRelationshipState,
  recordGeneratedAttentionTaskKey,
  saveAgencyRelationshipState,
  toggleFileReleaseToClient,
  updateActionPlanStatus,
  updateClientRequest,
  updateExpansionStage,
  updateMeetingStatus,
  updateRenewalStatus,
} from "./store";
import type {
  ActionPlanStatus,
  AgencyRelationshipState,
  ClientMeeting,
  ClientRequestKind,
  ClientRequestPriority,
  ClientRequestStatus,
  ClientSharedFile,
  ExpansionOpportunity,
  ExpansionStage,
  MeetingStatus,
  RenewalStatus,
  RetentionActionPlan,
} from "./types";

interface AgencyRelationshipContextValue {
  state: AgencyRelationshipState;
  addMeeting: (input: Omit<ClientMeeting, "id" | "createdAt">) => void;
  setMeetingStatus: (meetingId: string, status: MeetingStatus) => void;
  addSurvey: (input: {
    clientName: string;
    respondentName: string;
    npsScore: number;
    comment: string;
    surveyDate: string;
  }) => { ok: boolean; error?: string };
  addRequest: (input: {
    clientName: string;
    kind: ClientRequestKind;
    title: string;
    description: string;
    priority: ClientRequestPriority;
    assigneeName: string;
    openedFrom: "portal" | "agencia";
  }) => { ok: boolean; error?: string };
  respondRequest: (
    requestId: string,
    patch: { status?: ClientRequestStatus; responseNote?: string; assigneeName?: string },
  ) => void;
  setRenewalStatus: (
    renewalId: string,
    status: RenewalStatus,
    cancellationReason?: string,
  ) => { ok: boolean; error?: string };
  addExpansion: (input: Omit<ExpansionOpportunity, "id" | "stage" | "createdAt">) => void;
  setExpansionStage: (expansionId: string, stage: ExpansionStage) => void;
  addActionPlan: (input: Omit<RetentionActionPlan, "id" | "status" | "createdAt">) => void;
  setActionPlanStatus: (planId: string, status: ActionPlanStatus) => void;
  addSharedFile: (input: Omit<ClientSharedFile, "id" | "createdAt">) => void;
  toggleFileRelease: (fileId: string) => void;
  generateOperationalTaskForClient: (input: {
    key: string;
    clientName: string;
    title: string;
    description: string;
    assigneeName: string;
  }) => { ok: boolean; skipped?: boolean };
}

const AgencyRelationshipContext = createContext<AgencyRelationshipContextValue | null>(null);

export function AgencyRelationshipProvider({ children }: { children: ReactNode }) {
  const { state: agencyOs, activeRoleConfig } = useAgencyOs();
  const { state: ops, addTask } = useAgencyOpsStage();
  const [state, setState] = useState<AgencyRelationshipState>(() =>
    createDemoAgencyRelationshipState(),
  );
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setState(loadAgencyRelationshipState());
    setHydrated(true);
    if (typeof window === "undefined") return;
    const onCloudHydrated = () => setState(loadAgencyRelationshipState());
    window.addEventListener(CLOUD_HYDRATED_EVENT, onCloudHydrated);
    return () => window.removeEventListener(CLOUD_HYDRATED_EVENT, onCloudHydrated);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveAgencyRelationshipState(state);
  }, [state, hydrated]);

  const defaultOwner =
    agencyOs.users.find((u) => u.roleCode === activeRoleConfig.code)?.name ??
    agencyOs.users[0]?.name ??
    "Gestor de Relacionamento";

  const addMeeting = useCallback((input: Omit<ClientMeeting, "id" | "createdAt">) => {
    setState((prev) => createMeeting(prev, input));
    toast.success("Reunião registrada no histórico de relacionamento");
  }, []);

  const setMeetingStatus = useCallback((meetingId: string, status: MeetingStatus) => {
    setState((prev) => updateMeetingStatus(prev, meetingId, status));
    toast.success("Status da reunião atualizado");
  }, []);

  const addSurvey = useCallback(
    (input: Parameters<typeof createSatisfactionSurvey>[1]) => {
      const res = createSatisfactionSurvey(state, input);
      if (res.error) {
        toast.error(res.error);
        return { ok: false, error: res.error };
      }
      setState(res.state);
      toast.success(`Pesquisa NPS (${input.npsScore}/10) registrada`);
      return { ok: true };
    },
    [state],
  );

  const addRequest = useCallback(
    (input: Parameters<typeof createClientRequest>[1]) => {
      const res = createClientRequest(state, input);
      if (res.error) {
        toast.error(res.error);
        return { ok: false, error: res.error };
      }
      setState(res.state);
      toast.success(
        input.openedFrom === "portal"
          ? "Solicitação enviada para a equipe da agência"
          : "Solicitação registrada no pós-venda",
      );
      return { ok: true };
    },
    [state],
  );

  const respondRequest = useCallback(
    (
      requestId: string,
      patch: { status?: ClientRequestStatus; responseNote?: string; assigneeName?: string },
    ) => {
      setState((prev) => updateClientRequest(prev, requestId, patch));
      toast.success("Solicitação atualizada");
    },
    [],
  );

  const setRenewalStatus = useCallback(
    (renewalId: string, status: RenewalStatus, cancellationReason?: string) => {
      const res = updateRenewalStatus(state, renewalId, status, cancellationReason);
      if (res.error) {
        toast.error(res.error);
        return { ok: false, error: res.error };
      }
      setState(res.state);
      toast.success("Status de renovação atualizado");
      return { ok: true };
    },
    [state],
  );

  const addExpansion = useCallback(
    (input: Omit<ExpansionOpportunity, "id" | "stage" | "createdAt">) => {
      setState((prev) => createExpansionOpportunity(prev, input));
      toast.success("Oportunidade de expansão cadastrada");
    },
    [],
  );

  const setExpansionStage = useCallback((expansionId: string, stage: ExpansionStage) => {
    setState((prev) => updateExpansionStage(prev, expansionId, stage));
    toast.success("Etapa de expansão atualizada");
  }, []);

  const addActionPlan = useCallback(
    (input: Omit<RetentionActionPlan, "id" | "status" | "createdAt">) => {
      setState((prev) => createActionPlan(prev, input));
      toast.success("Plano de ação de retenção criado");
    },
    [],
  );

  const setActionPlanStatus = useCallback((planId: string, status: ActionPlanStatus) => {
    setState((prev) => updateActionPlanStatus(prev, planId, status));
    toast.success("Status do plano de ação atualizado");
  }, []);

  const addSharedFile = useCallback((input: Omit<ClientSharedFile, "id" | "createdAt">) => {
    setState((prev) => createSharedFile(prev, input));
    toast.success(
      input.releasedToClient
        ? "Arquivo enviado e liberado no Portal do Cliente"
        : "Arquivo salvo como interno (não visível no Portal)",
    );
  }, []);

  const toggleFileRelease = useCallback((fileId: string) => {
    setState((prev) => toggleFileReleaseToClient(prev, fileId));
    toast.success("Visibilidade do arquivo no Portal atualizada");
  }, []);

  /**
   * Automação Seções 20 & 23: gera tarefa operacional (Etapa 3) para atenção/renovação sem duplicidade.
   */
  const generateOperationalTaskForClient = useCallback(
    (input: {
      key: string;
      clientName: string;
      title: string;
      description: string;
      assigneeName: string;
    }) => {
      if (state.generatedAttentionTaskKeys.includes(input.key)) {
        toast("Tarefa operacional já gerada para este alerta (duplicidade evitada)");
        return { ok: true, skipped: true };
      }
      const targetProject =
        ops.projects.find((p) => p.clientName === input.clientName) ?? ops.projects[0];
      if (!targetProject) {
        toast.error("Cadastre ao menos um projeto na Etapa 3 para vincular a tarefa.");
        return { ok: false };
      }
      const today = new Date().toISOString().slice(0, 10);
      const due = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
      addTask({
        projectId: targetProject.id,
        title: input.title,
        description: input.description,
        assigneeName: input.assigneeName || defaultOwner,
        department: "Relacionamento",
        priority: "alta",
        complexity: "media",
        startDate: today,
        dueDate: due,
        estimatedHours: 2,
      });
      setState((prev) => recordGeneratedAttentionTaskKey(prev, input.key));
      return { ok: true, skipped: false };
    },
    [state.generatedAttentionTaskKeys, ops.projects, addTask, defaultOwner],
  );

  return (
    <AgencyRelationshipContext.Provider
      value={{
        state,
        addMeeting,
        setMeetingStatus,
        addSurvey,
        addRequest,
        respondRequest,
        setRenewalStatus,
        addExpansion,
        setExpansionStage,
        addActionPlan,
        setActionPlanStatus,
        addSharedFile,
        toggleFileRelease,
        generateOperationalTaskForClient,
      }}
    >
      {children}
    </AgencyRelationshipContext.Provider>
  );
}

export function useAgencyRelationship() {
  const ctx = useContext(AgencyRelationshipContext);
  if (!ctx) {
    throw new Error(
      "useAgencyRelationship deve ser utilizado dentro de AgencyRelationshipProvider",
    );
  }
  return ctx;
}
