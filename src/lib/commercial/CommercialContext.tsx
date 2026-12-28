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
import { useTenant } from "@/lib/foundation/TenantContext";
import { CLOUD_HYDRATED_EVENT, runWithoutCloudEcho } from "@/lib/supabase/cloudBridge";
import {
  addDealNote,
  addDealProposal,
  addTaskAttachment,
  addTaskComment,
  anonymizeContactLgpd,
  createContact,
  createDeal,
  createInitialCommercialState,
  createTask,
  DEFAULT_CRM_RULES,
  deleteContact,
  deleteDeal,
  deleteTask,
  getOrgStages,
  importContactsFromCsv,
  loadCommercialState,
  moveDealStage,
  saveCommercialState,
  searchGlobal,
  updateContactDetails,
  updateContactTags,
  updateCrmRules,
  updateDealDetails,
  updatePipelineStage,
  updateProposalStatus,
  updateTaskDetails,
  updateTaskStatus,
  type CreateContactInput,
  type CreateDealInput,
  type CreateTaskInput,
} from "./store";
import type {
  CommercialState,
  Contact,
  CrmRulesConfig,
  Deal,
  DealActivity,
  DealProposal,
  GlobalSearchResult,
  PipelineStage,
  Task,
  TaskStatus,
} from "./types";

interface CommercialContextValue {
  stages: PipelineStage[];
  contacts: Contact[];
  deals: Deal[];
  activities: DealActivity[];
  tasks: Task[];
  addContact: (input: Omit<CreateContactInput, "organizationId">) => {
    ok: boolean;
    contact?: Contact;
    duplicate?: Contact;
  };
  addDeal: (input: Omit<CreateDealInput, "organizationId" | "actorName">) => Deal | null;
  moveDeal: (
    dealId: string,
    targetStageId: string,
    lossReason?: string,
  ) => { ok: boolean; error?: string };
  addNoteToDeal: (dealId: string, content: string) => void;
  addProposalToDeal: (
    dealId: string,
    input: {
      title: string;
      value: number;
      validUntil: string;
      attachmentName?: string | undefined;
    },
  ) => void;
  changeProposalStatus: (
    dealId: string,
    proposalId: string,
    status: DealProposal["status"],
  ) => void;
  editContactTags: (contactId: string, tags: string[]) => void;
  importCsvContacts: (csvText: string) => { imported: number; skippedDuplicates: number };
  anonymizeContact: (contactId: string) => void;
  crmRules: CrmRulesConfig;
  saveCrmRules: (patch: Partial<CrmRulesConfig>) => void;
  editDeal: (dealId: string, patch: Parameters<typeof updateDealDetails>[2]) => void;
  removeDeal: (dealId: string) => void;
  editContact: (contactId: string, patch: Parameters<typeof updateContactDetails>[2]) => void;
  removeContact: (contactId: string) => void;
  editStage: (stageId: string, patch: Partial<Pick<PipelineStage, "name" | "enabled">>) => void;
  addTask: (input: Omit<CreateTaskInput, "organizationId" | "actorName">) => Task | null;
  editTask: (taskId: string, patch: Parameters<typeof updateTaskDetails>[2]) => void;
  removeTask: (taskId: string) => void;
  changeTaskStatus: (taskId: string, status: TaskStatus) => void;
  attachFileToTask: (taskId: string, fileName: string) => void;
  commentOnTask: (taskId: string, body: string) => void;
  runGlobalSearch: (query: string) => GlobalSearchResult[];
}

const CommercialContext = createContext<CommercialContextValue | null>(null);

export function CommercialProvider({ children }: { children: ReactNode }) {
  const { activeOrganization, user, can } = useTenant();
  const [state, setState] = useState<CommercialState>(() => createInitialCommercialState());
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setState(loadCommercialState());
    setHydrated(true);
    const onHydrated = () => {
      runWithoutCloudEcho(() => {
        setState(loadCommercialState());
      });
    };
    window.addEventListener(CLOUD_HYDRATED_EVENT, onHydrated);
    return () => window.removeEventListener(CLOUD_HYDRATED_EVENT, onHydrated);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveCommercialState(state);
  }, [state, hydrated]);

  const orgId = activeOrganization?.id ?? null;
  const actorName = user?.name ?? "Usuário";

  const stages = useMemo(() => (orgId ? getOrgStages(state, orgId) : []), [state, orgId]);

  const contacts = useMemo(
    () => (orgId ? state.contacts.filter((c) => c.organizationId === orgId) : []),
    [state.contacts, orgId],
  );

  const deals = useMemo(
    () => (orgId ? state.deals.filter((d) => d.organizationId === orgId) : []),
    [state.deals, orgId],
  );

  const activities = useMemo(
    () => (orgId ? state.activities.filter((a) => a.organizationId === orgId) : []),
    [state.activities, orgId],
  );

  const tasks = useMemo(
    () => (orgId ? state.tasks.filter((t) => t.organizationId === orgId) : []),
    [state.tasks, orgId],
  );

  const addContact = useCallback(
    (
      input: Omit<CreateContactInput, "organizationId">,
    ): { ok: boolean; contact?: Contact; duplicate?: Contact } => {
      if (!orgId) return { ok: false };
      if (!can("crm:write")) {
        toast.error("Seu papel não permite cadastrar contatos.");
        return { ok: false };
      }
      const res = createContact(state, { ...input, organizationId: orgId });
      if (res.duplicate) {
        return { ok: false, duplicate: res.duplicate };
      }
      setState(res.state);
      toast.success(`Contato ${input.name} cadastrado`);
      return res.contact ? { ok: true, contact: res.contact } : { ok: true };
    },
    [orgId, can, state],
  );

  const addDeal = useCallback(
    (input: Omit<CreateDealInput, "organizationId" | "actorName">): Deal | null => {
      if (!orgId) return null;
      if (!can("crm:write")) {
        toast.error("Seu papel não permite criar oportunidades.");
        return null;
      }
      const res = createDeal(state, { ...input, organizationId: orgId, actorName });
      setState(res.state);
      toast.success(`Oportunidade "${res.deal.title}" criada no funil`);
      return res.deal;
    },
    [orgId, can, state, actorName],
  );

  const moveDeal = useCallback(
    (
      dealId: string,
      targetStageId: string,
      lossReason?: string,
    ): { ok: boolean; error?: string } => {
      if (!can("crm:write")) {
        return { ok: false, error: "Seu papel não permite mover oportunidades." };
      }
      const res = moveDealStage(state, dealId, targetStageId, actorName, lossReason);
      if (res.error) {
        return { ok: false, error: res.error };
      }
      setState(res.state);
      const stage = stages.find((s) => s.id === targetStageId);
      toast.success(`Movido para ${stage?.name ?? "nova etapa"}`);
      return { ok: true };
    },
    [can, state, actorName, stages],
  );

  const addNoteToDeal = useCallback(
    (dealId: string, content: string) => {
      if (!can("crm:write")) {
        toast.error("Seu papel não permite registrar notas.");
        return;
      }
      setState((prev) => addDealNote(prev, dealId, actorName, content));
      toast.success("Nota registrada na timeline");
    },
    [can, actorName],
  );

  const editDeal = useCallback(
    (dealId: string, patch: Parameters<typeof updateDealDetails>[2]) => {
      if (!can("crm:write")) {
        toast.error("Seu papel não permite editar oportunidades.");
        return;
      }
      setState((prev) => updateDealDetails(prev, dealId, patch));
      toast.success("Oportunidade atualizada");
    },
    [can],
  );

  const editStage = useCallback(
    (stageId: string, patch: Partial<Pick<PipelineStage, "name" | "enabled">>) => {
      if (!orgId || !can("org:manage_settings")) {
        toast.error("Apenas administradores podem configurar etapas do funil.");
        return;
      }
      setState((prev) => updatePipelineStage(prev, orgId, stageId, patch));
      toast.success("Funil atualizado");
    },
    [orgId, can],
  );

  const addTask = useCallback(
    (input: Omit<CreateTaskInput, "organizationId" | "actorName">): Task | null => {
      if (!orgId) return null;
      if (!can("tasks:write")) {
        toast.error("Seu papel não permite criar tarefas.");
        return null;
      }
      const res = createTask(state, { ...input, organizationId: orgId, actorName });
      setState(res.state);
      toast.success(`Tarefa "${res.task.title}" criada`);
      return res.task;
    },
    [orgId, can, state, actorName],
  );

  const changeTaskStatus = useCallback(
    (taskId: string, status: TaskStatus) => {
      if (!can("tasks:write")) {
        toast.error("Seu papel não permite alterar tarefas.");
        return;
      }
      setState((prev) => updateTaskStatus(prev, taskId, status, actorName));
    },
    [can, actorName],
  );

  const attachFileToTask = useCallback(
    (taskId: string, fileName: string) => {
      if (!can("tasks:write")) return;
      setState((prev) => addTaskAttachment(prev, taskId, fileName, actorName));
      toast.success(`Arquivo "${fileName}" anexado à tarefa`);
    },
    [can, actorName],
  );

  const addProposalToDeal = useCallback(
    (
      dealId: string,
      input: {
        title: string;
        value: number;
        validUntil: string;
        attachmentName?: string | undefined;
      },
    ) => {
      if (!can("crm:write")) return;
      setState((prev) => addDealProposal(prev, dealId, input, actorName));
      toast.success("Proposta comercial registrada na oportunidade");
    },
    [can, actorName],
  );

  const changeProposalStatus = useCallback(
    (dealId: string, proposalId: string, status: DealProposal["status"]) => {
      if (!can("crm:write")) return;
      setState((prev) => updateProposalStatus(prev, dealId, proposalId, status));
      toast.success(`Proposta atualizada para ${status}`);
    },
    [can],
  );

  const editContactTags = useCallback(
    (contactId: string, tags: string[]) => {
      if (!can("crm:write")) return;
      setState((prev) => updateContactTags(prev, contactId, tags));
      toast.success("Tags do contato atualizadas");
    },
    [can],
  );

  const importCsvContacts = useCallback(
    (csvText: string) => {
      if (!orgId || !can("crm:write")) return { imported: 0, skippedDuplicates: 0 };
      const res = importContactsFromCsv(state, orgId, csvText, actorName);
      setState(res.state);
      toast.success(
        `Importados ${res.imported} contato(s) (${res.skippedDuplicates} duplicidade(s) ignorada(s))`,
      );
      return { imported: res.imported, skippedDuplicates: res.skippedDuplicates };
    },
    [orgId, can, state, actorName],
  );

  const anonymizeContact = useCallback(
    (contactId: string) => {
      if (!can("org:manage_settings")) return;
      setState((prev) => anonymizeContactLgpd(prev, contactId));
      toast.success("Contato anonimizado conforme LGPD");
    },
    [can],
  );

  const crmRules = useMemo(
    () => (orgId ? (state.crmRulesByOrg?.[orgId] ?? DEFAULT_CRM_RULES) : DEFAULT_CRM_RULES),
    [state.crmRulesByOrg, orgId],
  );

  const saveCrmRules = useCallback(
    (patch: Partial<CrmRulesConfig>) => {
      if (!orgId || !can("org:manage_settings")) return;
      setState((prev) => updateCrmRules(prev, orgId, patch));
      toast.success("Regras de distribuição e score do CRM salvas");
    },
    [orgId, can],
  );

  const commentOnTask = useCallback(
    (taskId: string, body: string) => {
      if (!can("tasks:write")) {
        toast.error("Seu papel não permite comentar em tarefas.");
        return;
      }
      setState((prev) => addTaskComment(prev, taskId, actorName, body));
      toast.success("Comentário adicionado");
    },
    [can, actorName],
  );

  const removeDeal = useCallback(
    (dealId: string) => {
      if (!can("crm:write")) {
        toast.error("Seu papel não permite remover oportunidades.");
        return;
      }
      setState((prev) => deleteDeal(prev, dealId));
      toast.success("Oportunidade removida");
    },
    [can],
  );

  const editContact = useCallback(
    (contactId: string, patch: Parameters<typeof updateContactDetails>[2]) => {
      if (!can("crm:write")) {
        toast.error("Seu papel não permite editar contatos.");
        return;
      }
      setState((prev) => updateContactDetails(prev, contactId, patch));
      toast.success("Contato atualizado");
    },
    [can],
  );

  const removeContact = useCallback(
    (contactId: string) => {
      if (!can("crm:write")) {
        toast.error("Seu papel não permite remover contatos.");
        return;
      }
      setState((prev) => deleteContact(prev, contactId));
      toast.success("Contato removido");
    },
    [can],
  );

  const editTask = useCallback(
    (taskId: string, patch: Parameters<typeof updateTaskDetails>[2]) => {
      if (!can("tasks:write")) {
        toast.error("Seu papel não permite editar tarefas.");
        return;
      }
      setState((prev) => updateTaskDetails(prev, taskId, patch, actorName));
      toast.success("Tarefa atualizada");
    },
    [can, actorName],
  );

  const removeTask = useCallback(
    (taskId: string) => {
      if (!can("tasks:write")) {
        toast.error("Seu papel não permite remover tarefas.");
        return;
      }
      setState((prev) => deleteTask(prev, taskId));
      toast.success("Tarefa removida");
    },
    [can],
  );

  const runGlobalSearch = useCallback(
    (query: string): GlobalSearchResult[] => {
      if (!orgId) return [];
      return searchGlobal(state, orgId, query);
    },
    [state, orgId],
  );

  const value: CommercialContextValue = {
    stages,
    contacts,
    deals,
    activities,
    tasks,
    addContact,
    addDeal,
    moveDeal,
    addNoteToDeal,
    addProposalToDeal,
    changeProposalStatus,
    editContactTags,
    importCsvContacts,
    anonymizeContact,
    crmRules,
    saveCrmRules,
    editDeal,
    removeDeal,
    editContact,
    removeContact,
    editStage,
    addTask,
    editTask,
    removeTask,
    changeTaskStatus,
    attachFileToTask,
    commentOnTask,
    runGlobalSearch,
  };

  return <CommercialContext.Provider value={value}>{children}</CommercialContext.Provider>;
}

export function useCommercial() {
  const ctx = useContext(CommercialContext);
  if (!ctx) {
    throw new Error("useCommercial deve ser utilizado dentro de CommercialProvider");
  }
  return ctx;
}
