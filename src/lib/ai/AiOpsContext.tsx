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
import { getQuotaStatus } from "@/lib/foundation/rbac";
import { CLOUD_HYDRATED_EVENT, runWithoutCloudEcho } from "@/lib/supabase/cloudBridge";
import {
  addInternalNote,
  addKnowledgeDocument,
  assumeConversation,
  createAgent,
  createConversation,
  createInitialAiOpsState,
  createWhatsappTemplate,
  deleteAgent,
  deleteConversation,
  deleteWhatsappTemplate,
  loadAiOpsState,
  markConversationRead,
  publishAgentVersion,
  removeKnowledgeDocument,
  resolveApproval,
  restoreAgentVersion,
  returnConversationToAi,
  saveAiOpsState,
  saveWhatsappIntegration,
  sendHumanMessage,
  setConversationStatus,
  simulateAgentRun,
  toggleAgentActive,
  transferConversationToHuman,
  updateKnowledgeDocument,
} from "./store";
import type {
  AgentExecution,
  AiAgent,
  AiOpsState,
  ApprovalRequest,
  AutonomyLevel,
  Conversation,
  ConversationChannel,
  ConversationStatus,
  DocFormat,
  IntegrationConfig,
  KnowledgeDocument,
  WhatsappTemplate,
} from "./types";

interface AiOpsContextValue {
  conversations: Conversation[];
  templates: WhatsappTemplate[];
  documents: KnowledgeDocument[];
  agents: AiAgent[];
  allAgents: AiAgent[];
  executions: AgentExecution[];
  allExecutions: AgentExecution[];
  approvals: ApprovalRequest[];
  pendingApprovalsCount: number;
  integrations: IntegrationConfig[];
  allIntegrations: IntegrationConfig[];
  quotaBlocked: boolean;
  sendReply: (
    conversationId: string,
    text: string,
    templateName?: string,
    attachmentName?: string,
  ) => { ok: boolean; error?: string };
  addNote: (conversationId: string, text: string) => void;
  assumeConv: (conversationId: string) => void;
  transferConv: (conversationId: string, targetAssigneeName: string, reason: string) => void;
  returnConvToAi: (conversationId: string) => void;
  updateConvStatus: (conversationId: string, status: ConversationStatus) => void;
  markRead: (conversationId: string) => void;
  startConversation: (input: {
    contactName: string;
    contactPhoneE164: string;
    channel: ConversationChannel;
    initialMessage: string;
  }) => Conversation | null;
  removeConversation: (conversationId: string) => void;
  removeAgent: (agentId: string) => void;
  removeTemplate: (templateId: string) => void;
  runAgent: (input: {
    agentId: string;
    prompt: string;
    trigger: AgentExecution["trigger"];
    conversationId?: string | undefined;
  }) => AgentExecution;
  handleApproval: (
    approvalId: string,
    decision: "aprovada" | "editada_e_aprovada" | "rejeitada",
    editedContent?: string,
  ) => void;
  uploadDocument: (input: {
    title: string;
    category: string;
    format: DocFormat;
    sizeBytes: number;
    scopeAgentId: string | null;
    content: string;
  }) => { ok: boolean; error?: string };
  editDocument: (
    docId: string,
    patch: {
      title?: string | undefined;
      category?: string | undefined;
      format?: DocFormat | undefined;
      scopeAgentId?: string | null | undefined;
      content?: string | undefined;
    },
  ) => void;
  deleteDocument: (docId: string) => void;
  addAgent: (input: {
    name: string;
    department: string;
    description: string;
    autonomy: AutonomyLevel;
    model: string;
    temperature: number;
    systemPrompt: string;
    tools: string[];
    executionLimitPerDay?: number | undefined;
    triggers?: string[] | undefined;
  }) => void;
  publishVersion: (
    agentId: string,
    input: {
      autonomy: AutonomyLevel;
      model: string;
      temperature: number;
      systemPrompt: string;
      tools: string[];
      executionLimitPerDay?: number | undefined;
      triggers?: string[] | undefined;
      changelog: string;
    },
  ) => void;
  restoreVersion: (agentId: string, version: number) => void;
  setAgentActive: (agentId: string, active: boolean) => void;
  saveWhatsapp: (patch: { wabaId: string; phoneNumberId: string; displayPhone: string }) => void;
  addTemplate: (input: { name: string; category: "UTILITY" | "MARKETING"; body: string }) => void;
}

const AiOpsContext = createContext<AiOpsContextValue | null>(null);

export function AiOpsProvider({ children }: { children: ReactNode }) {
  const { activeOrganization, activePlan, user, can } = useTenant();
  const [state, setState] = useState<AiOpsState>(() => createInitialAiOpsState());
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setState(loadAiOpsState());
    setHydrated(true);
    const onHydrated = () => {
      runWithoutCloudEcho(() => {
        setState(loadAiOpsState());
      });
    };
    window.addEventListener(CLOUD_HYDRATED_EVENT, onHydrated);
    return () => window.removeEventListener(CLOUD_HYDRATED_EVENT, onHydrated);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveAiOpsState(state);
  }, [state, hydrated]);

  const orgId = activeOrganization?.id ?? null;
  const actorName = user?.name ?? "Usuário";

  const quotaBlocked = useMemo(() => {
    if (!activeOrganization || !activePlan) return false;
    return (
      getQuotaStatus(
        activeOrganization.usedAiExecutions,
        activePlan.monthlyAiExecutions + activeOrganization.extraAiExecutions,
      ).level === "blocked_100"
    );
  }, [activeOrganization, activePlan]);

  const conversations = useMemo(
    () => (orgId ? state.conversations.filter((c) => c.organizationId === orgId) : []),
    [state.conversations, orgId],
  );
  const templates = useMemo(
    () => (orgId ? state.templates.filter((t) => t.organizationId === orgId) : []),
    [state.templates, orgId],
  );
  const documents = useMemo(
    () => (orgId ? state.documents.filter((d) => d.organizationId === orgId) : []),
    [state.documents, orgId],
  );
  const agents = useMemo(
    () => (orgId ? state.agents.filter((a) => a.organizationId === orgId) : []),
    [state.agents, orgId],
  );
  const executions = useMemo(
    () => (orgId ? state.executions.filter((e) => e.organizationId === orgId) : []),
    [state.executions, orgId],
  );
  const approvals = useMemo(
    () => (orgId ? state.approvals.filter((a) => a.organizationId === orgId) : []),
    [state.approvals, orgId],
  );
  const pendingApprovalsCount = useMemo(
    () => approvals.filter((a) => a.status === "pendente").length,
    [approvals],
  );
  const integrations = useMemo(
    () => (orgId ? state.integrations.filter((i) => i.organizationId === orgId) : []),
    [state.integrations, orgId],
  );

  const sendReply = useCallback(
    (conversationId: string, text: string, templateName?: string, attachmentName?: string) => {
      if (!can("inbox:reply")) {
        return { ok: false, error: "Seu papel não permite enviar mensagens." };
      }
      const opts: { templateName?: string; attachmentName?: string } = {};
      if (templateName) opts.templateName = templateName;
      if (attachmentName) opts.attachmentName = attachmentName;
      const res = sendHumanMessage(state, conversationId, actorName, text, opts);
      if (res.error) {
        toast.error(res.error);
        return { ok: false, error: res.error };
      }
      setState(res.state);
      return { ok: true };
    },
    [can, state, actorName],
  );

  const addNote = useCallback(
    (conversationId: string, text: string) => {
      if (!can("inbox:reply")) return;
      setState((prev) => addInternalNote(prev, conversationId, actorName, text));
      toast.success("Nota interna registrada (visível apenas para a equipe)");
    },
    [can, actorName],
  );

  const assumeConv = useCallback(
    (conversationId: string) => {
      if (!can("inbox:reply")) return;
      setState((prev) => assumeConversation(prev, conversationId, actorName));
      toast.success("Conversa assumida — respostas automáticas da IA pausadas");
    },
    [can, actorName],
  );

  const transferConv = useCallback(
    (conversationId: string, targetAssigneeName: string, reason: string) => {
      if (!can("inbox:reply")) return;
      setState((prev) =>
        transferConversationToHuman(prev, conversationId, targetAssigneeName, reason, actorName),
      );
      toast.success(`Conversa transferida para ${targetAssigneeName}`);
    },
    [can, actorName],
  );

  const returnConvToAi = useCallback(
    (conversationId: string) => {
      if (!can("inbox:reply")) return;
      const res = returnConversationToAi(state, conversationId, quotaBlocked);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      setState(res.state);
      toast.success("Conversa devolvida ao agente de IA");
    },
    [can, state, quotaBlocked],
  );

  const updateConvStatus = useCallback(
    (conversationId: string, status: ConversationStatus) => {
      if (!can("inbox:reply")) return;
      setState((prev) => setConversationStatus(prev, conversationId, status));
      toast.success(`Status alterado para ${status}`);
    },
    [can],
  );

  const markRead = useCallback((conversationId: string) => {
    setState((prev) => markConversationRead(prev, conversationId));
  }, []);

  const runAgent = useCallback(
    (input: {
      agentId: string;
      prompt: string;
      trigger: AgentExecution["trigger"];
      conversationId?: string | undefined;
    }): AgentExecution => {
      const res = simulateAgentRun(state, { ...input, quotaBlocked });
      setState(res.state);
      if (res.execution.status === "bloqueado_cota") {
        toast.error("Cota de IA em 100% — agente pausado e conversa transferida para humano");
      } else if (res.execution.status === "aguardando_aprovacao") {
        toast("Modo Assistido: resposta enviada para a fila de Aprovações Pendentes");
      }
      return res.execution;
    },
    [state, quotaBlocked],
  );

  const handleApproval = useCallback(
    (
      approvalId: string,
      decision: "aprovada" | "editada_e_aprovada" | "rejeitada",
      editedContent?: string,
    ) => {
      if (!can("agents:manage")) {
        toast.error("Apenas Gestores e Administradores podem aprovar ações de agentes.");
        return;
      }
      setState((prev) => resolveApproval(prev, approvalId, decision, actorName, editedContent));
      toast.success(
        decision === "rejeitada"
          ? "Ação rejeitada — nada foi enviado ao cliente"
          : "Ação aprovada e executada com sucesso",
      );
    },
    [can, actorName],
  );

  const uploadDocument = useCallback(
    (input: {
      title: string;
      category: string;
      format: DocFormat;
      sizeBytes: number;
      scopeAgentId: string | null;
      content: string;
    }) => {
      if (!orgId || !can("agents:manage")) {
        return { ok: false, error: "Sem permissão para gerenciar a base de conhecimento." };
      }
      const res = addKnowledgeDocument(
        state,
        { ...input, organizationId: orgId },
        activePlan?.maxKbDocs ?? 20,
      );
      if (res.error) {
        return { ok: false, error: res.error };
      }
      setState(res.state);
      toast.success(`Documento "${input.title}" indexado na Base de Conhecimento`);
      return { ok: true };
    },
    [orgId, can, state, activePlan],
  );

  const editDocument = useCallback(
    (
      docId: string,
      patch: {
        title?: string | undefined;
        category?: string | undefined;
        format?: DocFormat | undefined;
        scopeAgentId?: string | null | undefined;
        content?: string | undefined;
      },
    ) => {
      if (!can("agents:manage")) return;
      setState((prev) => updateKnowledgeDocument(prev, docId, patch));
      toast.success("Documento atualizado e reindexado");
    },
    [can],
  );

  const deleteDocument = useCallback(
    (docId: string) => {
      if (!can("agents:manage")) return;
      setState((prev) => removeKnowledgeDocument(prev, docId));
      toast.success("Documento removido e vetores atualizados");
    },
    [can],
  );

  const addAgent = useCallback(
    (input: {
      name: string;
      department: string;
      description: string;
      autonomy: AutonomyLevel;
      model: string;
      temperature: number;
      systemPrompt: string;
      tools: string[];
      executionLimitPerDay?: number | undefined;
      triggers?: string[] | undefined;
    }) => {
      if (!orgId || !can("agents:manage")) {
        toast.error("Sem permissão para criar agentes.");
        return;
      }
      const res = createAgent(
        state,
        { ...input, organizationId: orgId, publishedBy: actorName },
        activePlan?.maxAgents ?? 1,
      );
      setState(res.state);
      toast.success(`Agente ${input.name} criado (v1)`);
    },
    [orgId, can, state, actorName, activePlan],
  );

  const publishVersion = useCallback(
    (
      agentId: string,
      input: {
        autonomy: AutonomyLevel;
        model: string;
        temperature: number;
        systemPrompt: string;
        tools: string[];
        executionLimitPerDay?: number | undefined;
        triggers?: string[] | undefined;
        changelog: string;
      },
    ) => {
      if (!can("agents:manage")) return;
      setState((prev) => publishAgentVersion(prev, agentId, { ...input, publishedBy: actorName }));
      toast.success("Nova versão do agente publicada");
    },
    [can, actorName],
  );

  const restoreVersion = useCallback(
    (agentId: string, version: number) => {
      if (!can("agents:manage")) return;
      setState((prev) => restoreAgentVersion(prev, agentId, version, actorName));
      toast.success(`Versão v${version} restaurada`);
    },
    [can, actorName],
  );

  const setAgentActive = useCallback(
    (agentId: string, active: boolean) => {
      if (!can("agents:manage")) {
        toast.error("Sem permissão para ativar/pausar agentes.");
        return;
      }
      const res = toggleAgentActive(state, agentId, active, activePlan?.maxAgents ?? 1);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      setState(res.state);
      const agent = state.agents.find((a) => a.id === agentId);
      toast.success(`${agent?.name ?? "Agente"} ${active ? "ativado" : "pausado"}`);
    },
    [can, state, activePlan],
  );

  const saveWhatsapp = useCallback(
    (patch: { wabaId: string; phoneNumberId: string; displayPhone: string }) => {
      if (!orgId || !can("integrations:manage")) {
        toast.error("Apenas administradores podem configurar integrações.");
        return;
      }
      setState((prev) => saveWhatsappIntegration(prev, orgId, patch));
      toast.success("Conexão WhatsApp Cloud API validada e salva");
    },
    [orgId, can],
  );

  const addTemplate = useCallback(
    (input: { name: string; category: "UTILITY" | "MARKETING"; body: string }) => {
      if (!orgId || !can("integrations:manage")) return;
      setState((prev) => createWhatsappTemplate(prev, { ...input, organizationId: orgId }));
      toast.success("Template HSM enviado para aprovação da Meta");
    },
    [orgId, can],
  );

  const startConversation = useCallback(
    (input: {
      contactName: string;
      contactPhoneE164: string;
      channel: ConversationChannel;
      initialMessage: string;
    }): Conversation | null => {
      if (!orgId || !can("inbox:reply")) {
        toast.error("Sem permissão para iniciar conversas.");
        return null;
      }
      const res = createConversation(state, {
        ...input,
        organizationId: orgId,
        assigneeName: actorName,
      });
      setState(res.state);
      toast.success(`Conversa iniciada com ${res.conversation.contactName}`);
      return res.conversation;
    },
    [orgId, can, state, actorName],
  );

  const removeConversation = useCallback(
    (conversationId: string) => {
      if (!can("inbox:reply")) {
        toast.error("Sem permissão para remover conversas.");
        return;
      }
      setState((prev) => deleteConversation(prev, conversationId));
      toast.success("Conversa removida da caixa");
    },
    [can],
  );

  const removeAgent = useCallback(
    (agentId: string) => {
      if (!can("agents:manage")) {
        toast.error("Sem permissão para remover agentes.");
        return;
      }
      setState((prev) => deleteAgent(prev, agentId));
      toast.success("Agente removido");
    },
    [can],
  );

  const removeTemplate = useCallback(
    (templateId: string) => {
      if (!can("integrations:manage")) {
        toast.error("Sem permissão para remover templates.");
        return;
      }
      setState((prev) => deleteWhatsappTemplate(prev, templateId));
      toast.success("Template HSM removido");
    },
    [can],
  );

  const value: AiOpsContextValue = {
    conversations,
    templates,
    documents,
    agents,
    allAgents: state.agents,
    executions,
    allExecutions: state.executions,
    approvals,
    pendingApprovalsCount,
    integrations,
    allIntegrations: state.integrations,
    quotaBlocked,
    sendReply,
    addNote,
    assumeConv,
    transferConv,
    returnConvToAi,
    updateConvStatus,
    markRead,
    startConversation,
    removeConversation,
    runAgent,
    handleApproval,
    uploadDocument,
    editDocument,
    deleteDocument,
    addAgent,
    removeAgent,
    publishVersion,
    restoreVersion,
    setAgentActive,
    saveWhatsapp,
    addTemplate,
    removeTemplate,
  };

  return <AiOpsContext.Provider value={value}>{children}</AiOpsContext.Provider>;
}

export function useAiOps() {
  const ctx = useContext(AiOpsContext);
  if (!ctx) {
    throw new Error("useAiOps deve ser utilizado dentro de AiOpsProvider");
  }
  return ctx;
}
