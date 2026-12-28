import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { CLOUD_HYDRATED_EVENT } from "@/lib/supabase/cloudBridge";
import {
  createDemoAgencyOperationsState,
  createEmployee,
  createOnboardingFromTemplate,
  createOpTask,
  createProject,
  generateRecurringDeliverablesCycle,
  incrementDeliverableProgress,
  loadAgencyOperationsState,
  logTaskTimeEntry,
  moveOpTaskStatus,
  saveAgencyOperationsState,
  setEmployeeStatus,
  setOnboardingStepStatus,
} from "./store";
import type {
  AgencyEmployee,
  AgencyOperationsState,
  AgencyProject,
  EmployeeStatus,
  OnboardingStepStatus,
  OpPriority,
  OpTaskStatus,
  ProjectStatus,
  TaskComplexity,
} from "./types";

interface AgencyOpsStageContextValue {
  state: AgencyOperationsState;
  addOnboarding: (input: {
    clientName: string;
    contractNumber: string;
    serviceTemplate: string;
    ownerName: string;
  }) => void;
  updateOnboardingStep: (
    onboardingId: string,
    stepId: string,
    status: OnboardingStepStatus,
  ) => void;
  addProject: (input: Omit<AgencyProject, "id" | "status" | "createdAt">) => void;
  changeProjectStatus: (projectId: string, status: ProjectStatus) => void;
  addTask: (input: {
    projectId: string;
    title: string;
    description: string;
    assigneeName: string;
    department: string;
    priority: OpPriority;
    complexity: TaskComplexity;
    startDate: string;
    dueDate: string;
    estimatedHours: number;
  }) => void;
  changeTaskStatus: (taskId: string, status: OpTaskStatus) => void;
  addTimeEntry: (input: {
    taskId: string;
    employeeName: string;
    hours: number;
    workDate: string;
    notes: string;
  }) => { ok: boolean; error?: string };
  generateDeliverableCycle: (input: {
    clientName: string;
    contractNumber: string;
    competence: string;
    items: { itemLabel: string; contractedQty: number }[];
  }) => void;
  advanceDeliverable: (deliverableId: string, kind: "produced" | "approved") => void;
  addEmployee: (input: Omit<AgencyEmployee, "id" | "status">) => void;
  changeEmployeeStatus: (employeeId: string, status: EmployeeStatus) => void;
}

const AgencyOpsStageContext = createContext<AgencyOpsStageContextValue | null>(null);

export function AgencyOpsStageProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AgencyOperationsState>(() =>
    createDemoAgencyOperationsState(),
  );
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setState(loadAgencyOperationsState());
    setHydrated(true);
    if (typeof window === "undefined") return;
    const onCloudHydrated = () => setState(loadAgencyOperationsState());
    window.addEventListener(CLOUD_HYDRATED_EVENT, onCloudHydrated);
    return () => window.removeEventListener(CLOUD_HYDRATED_EVENT, onCloudHydrated);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveAgencyOperationsState(state);
  }, [state, hydrated]);

  const addOnboarding = useCallback(
    (input: {
      clientName: string;
      contractNumber: string;
      serviceTemplate: string;
      ownerName: string;
    }) => {
      const res = createOnboardingFromTemplate(state, input);
      if (res.duplicate) {
        toast("Onboarding já existe para este cliente e modelo de serviço");
        return;
      }
      setState(res.state);
      toast.success(`Onboarding "${input.serviceTemplate}" criado para ${input.clientName}`);
    },
    [state],
  );

  const updateOnboardingStep = useCallback(
    (onboardingId: string, stepId: string, status: OnboardingStepStatus) => {
      setState((prev) => setOnboardingStepStatus(prev, onboardingId, stepId, status));
    },
    [],
  );

  const addProject = useCallback((input: Omit<AgencyProject, "id" | "status" | "createdAt">) => {
    setState((prev) => createProject(prev, input));
    toast.success(`Projeto "${input.name}" criado`);
  }, []);

  const changeProjectStatus = useCallback((projectId: string, status: ProjectStatus) => {
    setState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => (p.id === projectId ? { ...p, status } : p)),
    }));
    toast.success("Status do projeto atualizado");
  }, []);

  const addTask = useCallback(
    (input: {
      projectId: string;
      title: string;
      description: string;
      assigneeName: string;
      department: string;
      priority: OpPriority;
      complexity: TaskComplexity;
      startDate: string;
      dueDate: string;
      estimatedHours: number;
    }) => {
      setState((prev) => createOpTask(prev, input));
      toast.success(`Tarefa "${input.title}" criada`);
    },
    [],
  );

  const changeTaskStatus = useCallback((taskId: string, status: OpTaskStatus) => {
    setState((prev) => moveOpTaskStatus(prev, taskId, status));
    toast.success(
      status === "ajustes"
        ? "Tarefa enviada para Ajustes (retrabalho contabilizado)"
        : "Status da tarefa atualizado",
    );
  }, []);

  const addTimeEntry = useCallback(
    (input: {
      taskId: string;
      employeeName: string;
      hours: number;
      workDate: string;
      notes: string;
    }) => {
      const res = logTaskTimeEntry(state, input);
      if (res.error) {
        toast.error(res.error);
        return { ok: false, error: res.error };
      }
      setState(res.state);
      toast.success(`${input.hours}h apontadas para ${input.employeeName}`);
      return { ok: true };
    },
    [state],
  );

  const generateDeliverableCycle = useCallback(
    (input: {
      clientName: string;
      contractNumber: string;
      competence: string;
      items: { itemLabel: string; contractedQty: number }[];
    }) => {
      const res = generateRecurringDeliverablesCycle(state, input);
      setState(res.state);
      if (res.createdCount === 0) {
        toast("Ciclo desta competência já foi gerado anteriormente (sem duplicidade)");
      } else {
        toast.success(
          `Gerados ${res.createdCount} item(ns) recorrentes para ${input.competence} (${res.skippedDuplicates} já existentes)`,
        );
      }
    },
    [state],
  );

  const advanceDeliverable = useCallback((deliverableId: string, kind: "produced" | "approved") => {
    setState((prev) => incrementDeliverableProgress(prev, deliverableId, kind));
    toast.success(
      kind === "approved" ? "Entrega aprovada registrada" : "Entrega produzida registrada",
    );
  }, []);

  const addEmployee = useCallback((input: Omit<AgencyEmployee, "id" | "status">) => {
    setState((prev) => createEmployee(prev, input));
    toast.success(`Colaborador ${input.name} cadastrado`);
  }, []);

  const changeEmployeeStatus = useCallback((employeeId: string, status: EmployeeStatus) => {
    setState((prev) => setEmployeeStatus(prev, employeeId, status));
    toast.success(`Situação atualizada para ${status}`);
  }, []);

  return (
    <AgencyOpsStageContext.Provider
      value={{
        state,
        addOnboarding,
        updateOnboardingStep,
        addProject,
        changeProjectStatus,
        addTask,
        changeTaskStatus,
        addTimeEntry,
        generateDeliverableCycle,
        advanceDeliverable,
        addEmployee,
        changeEmployeeStatus,
      }}
    >
      {children}
    </AgencyOpsStageContext.Provider>
  );
}

export function useAgencyOpsStage() {
  const ctx = useContext(AgencyOpsStageContext);
  if (!ctx) {
    throw new Error("useAgencyOpsStage deve ser utilizado dentro de AgencyOpsStageProvider");
  }
  return ctx;
}
