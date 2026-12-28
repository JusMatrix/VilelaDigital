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
import { useCommercial } from "@/lib/commercial/CommercialContext";
import { useTenant } from "@/lib/foundation/TenantContext";
import { getQuotaStatus } from "@/lib/foundation/rbac";
import { CLOUD_HYDRATED_EVENT, runWithoutCloudEcho } from "@/lib/supabase/cloudBridge";
import {
  createInitialExpansionState,
  createMarketingCampaign,
  deleteMarketingCampaign,
  deleteMarketingContent,
  generateMarketingContent,
  loadExpansionState,
  MARKETPLACE_TEMPLATES,
  reviewMarketingContent,
  runDirectorOrchestration,
  saveBrandProfile,
  saveCalendarConnection,
  saveExpansionState,
  saveWhiteLabelConfig,
  updateMarketingCampaign,
  updateMarketingCampaignStatus,
  updateMarketingContent,
} from "./store";
import type {
  BrandProfile,
  CalendarConnection,
  ContentStatus,
  ContentType,
  DirectorBriefing,
  ExpansionState,
  MarketingCampaign,
  MarketingContent,
  MarketplaceTemplate,
  WhiteLabelConfig,
} from "./types";

interface ExpansionContextValue {
  brandProfile: BrandProfile | null;
  contents: MarketingContent[];
  campaigns: MarketingCampaign[];
  briefings: DirectorBriefing[];
  whiteLabel: WhiteLabelConfig | null;
  calendar: CalendarConnection | null;
  marketplaceTemplates: MarketplaceTemplate[];
  updateBrand: (patch: Omit<BrandProfile, "organizationId">) => void;
  generateContent: (input: {
    title: string;
    contentType: ContentType;
    objective: string;
    scheduledFor?: string | undefined;
  }) => void;
  addCampaign: (input: {
    name: string;
    channel: string;
    briefing: string;
    budgetBrl: number;
  }) => void;
  setCampaignStatus: (campaignId: string, status: MarketingCampaign["status"]) => void;
  editCampaign: (campaignId: string, patch: Parameters<typeof updateMarketingCampaign>[2]) => void;
  removeCampaign: (campaignId: string) => void;
  editContent: (contentId: string, patch: Parameters<typeof updateMarketingContent>[2]) => void;
  removeContent: (contentId: string) => void;
  reviewContent: (
    contentId: string,
    status: Extract<ContentStatus, "aprovado" | "agendado" | "rejeitado">,
    options?: { editedCopy?: string; scheduledFor?: string },
  ) => void;
  installTemplate: (template: MarketplaceTemplate) => void;
  orchestrateWithDirector: (goal: string) => void;
  updateWhiteLabel: (patch: Omit<WhiteLabelConfig, "organizationId">) => void;
  updateCalendar: (patch: Omit<CalendarConnection, "organizationId">) => void;
}

const ExpansionContext = createContext<ExpansionContextValue | null>(null);

export function ExpansionProvider({ children }: { children: ReactNode }) {
  const { activeOrganization, activePlan, user, can } = useTenant();
  const { agents, conversations, addAgent } = useAiOps();
  const { deals } = useCommercial();
  const [state, setState] = useState<ExpansionState>(() => createInitialExpansionState());
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setState(loadExpansionState());
    setHydrated(true);
    const onHydrated = () => {
      runWithoutCloudEcho(() => {
        setState(loadExpansionState());
      });
    };
    window.addEventListener(CLOUD_HYDRATED_EVENT, onHydrated);
    return () => window.removeEventListener(CLOUD_HYDRATED_EVENT, onHydrated);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveExpansionState(state);
  }, [state, hydrated]);

  const orgId = activeOrganization?.id ?? null;

  const brandProfile = useMemo(
    () => (orgId ? (state.brands.find((b) => b.organizationId === orgId) ?? null) : null),
    [state.brands, orgId],
  );
  const contents = useMemo(
    () => (orgId ? state.contents.filter((c) => c.organizationId === orgId) : []),
    [state.contents, orgId],
  );
  const campaigns = useMemo(
    () => (orgId ? (state.campaigns ?? []).filter((c) => c.organizationId === orgId) : []),
    [state.campaigns, orgId],
  );
  const briefings = useMemo(
    () => (orgId ? state.briefings.filter((b) => b.organizationId === orgId) : []),
    [state.briefings, orgId],
  );
  const whiteLabel = useMemo(
    () => (orgId ? (state.whiteLabels.find((w) => w.organizationId === orgId) ?? null) : null),
    [state.whiteLabels, orgId],
  );
  const calendar = useMemo(
    () => (orgId ? (state.calendars.find((c) => c.organizationId === orgId) ?? null) : null),
    [state.calendars, orgId],
  );

  const updateBrand = useCallback(
    (patch: Omit<BrandProfile, "organizationId">) => {
      if (!orgId) return;
      setState((prev) => saveBrandProfile(prev, orgId, patch));
      toast.success("Perfil da marca atualizado para os agentes de Marketing");
    },
    [orgId],
  );

  const generateContent = useCallback(
    (input: {
      title: string;
      contentType: ContentType;
      objective: string;
      scheduledFor?: string | undefined;
    }) => {
      if (!orgId || !activeOrganization) return;
      setState(
        (prev) =>
          generateMarketingContent(prev, {
            ...input,
            organizationId: orgId,
            orgName: activeOrganization.tradeName,
          }).state,
      );
      toast.success("Rascunho gerado por IA — enviado para aprovação humana");
    },
    [orgId, activeOrganization],
  );

  const addCampaign = useCallback(
    (input: { name: string; channel: string; briefing: string; budgetBrl: number }) => {
      if (!orgId) return;
      setState((prev) => createMarketingCampaign(prev, { ...input, organizationId: orgId }).state);
      toast.success(`Campanha "${input.name}" cadastrada com briefing`);
    },
    [orgId],
  );

  const setCampaignStatus = useCallback(
    (campaignId: string, status: MarketingCampaign["status"]) => {
      setState((prev) => updateMarketingCampaignStatus(prev, campaignId, status));
      toast.success(`Status da campanha alterado para ${status}`);
    },
    [],
  );

  const reviewContent = useCallback(
    (
      contentId: string,
      status: Extract<ContentStatus, "aprovado" | "agendado" | "rejeitado">,
      options?: { editedCopy?: string; scheduledFor?: string },
    ) => {
      setState((prev) =>
        reviewMarketingContent(prev, contentId, status, user?.name ?? "Gestor", options),
      );
      toast.success(
        status === "rejeitado"
          ? "Conteúdo rejeitado"
          : status === "agendado"
            ? "Conteúdo aprovado e agendado no calendário editorial"
            : "Conteúdo aprovado",
      );
    },
    [user],
  );

  const installTemplate = useCallback(
    (template: MarketplaceTemplate) => {
      if (!can("agents:manage")) {
        toast.error("Sem permissão para instalar agentes do Marketplace.");
        return;
      }
      addAgent({
        name: template.name,
        department: template.department,
        description: template.description,
        autonomy: template.autonomy,
        model: template.model,
        temperature: 0.3,
        systemPrompt: template.systemPrompt,
        tools: template.tools,
      });
    },
    [can, addAgent],
  );

  const orchestrateWithDirector = useCallback(
    (goal: string) => {
      if (!orgId || !activeOrganization || !goal.trim()) return;
      const quota = activePlan
        ? getQuotaStatus(
            activeOrganization.usedAiExecutions,
            activePlan.monthlyAiExecutions + activeOrganization.extraAiExecutions,
          )
        : { percent: 0 };
      setState(
        (prev) =>
          runDirectorOrchestration(prev, {
            organizationId: orgId,
            orgName: activeOrganization.tradeName,
            goal,
            activeAgentNames: agents.filter((a) => a.active).map((a) => a.name),
            openDealsCount: deals.length,
            openConvsCount: conversations.length,
            quotaPercent: quota.percent,
            createdBy: user?.name ?? "Gestor",
          }).state,
      );
      toast.success("Plano multiagente gerado pelo Agente Diretor");
    },
    [orgId, activeOrganization, activePlan, agents, deals.length, conversations.length, user],
  );

  const updateWhiteLabel = useCallback(
    (patch: Omit<WhiteLabelConfig, "organizationId">) => {
      if (!orgId || !can("org:manage_settings")) {
        toast.error("Apenas administradores podem configurar White Label.");
        return;
      }
      setState((prev) => saveWhiteLabelConfig(prev, orgId, patch));
      toast.success(
        patch.enabled
          ? `White Label ativado (${patch.brandName})`
          : "White Label desativado — marca padrão restaurada",
      );
    },
    [orgId, can],
  );

  const updateCalendar = useCallback(
    (patch: Omit<CalendarConnection, "organizationId">) => {
      if (!orgId || !can("integrations:manage")) {
        toast.error("Apenas administradores podem configurar integrações.");
        return;
      }
      setState((prev) => saveCalendarConnection(prev, orgId, patch));
      toast.success(
        patch.connected
          ? "Google Calendar conectado para agendamento pelo Agente SDR"
          : "Google Calendar desconectado",
      );
    },
    [orgId, can],
  );

  const editContent = useCallback(
    (contentId: string, patch: Parameters<typeof updateMarketingContent>[2]) => {
      if (!can("crm:write")) return;
      setState((prev) => updateMarketingContent(prev, contentId, patch));
      toast.success("Peça de conteúdo atualizada");
    },
    [can],
  );

  const removeContent = useCallback(
    (contentId: string) => {
      if (!can("crm:write")) return;
      setState((prev) => deleteMarketingContent(prev, contentId));
      toast.success("Peça removida do estúdio");
    },
    [can],
  );

  const editCampaign = useCallback(
    (campaignId: string, patch: Parameters<typeof updateMarketingCampaign>[2]) => {
      if (!can("crm:write")) return;
      setState((prev) => updateMarketingCampaign(prev, campaignId, patch));
      toast.success("Campanha atualizada");
    },
    [can],
  );

  const removeCampaign = useCallback(
    (campaignId: string) => {
      if (!can("crm:write")) return;
      setState((prev) => deleteMarketingCampaign(prev, campaignId));
      toast.success("Campanha removida");
    },
    [can],
  );

  const value: ExpansionContextValue = {
    brandProfile,
    contents,
    campaigns,
    briefings,
    whiteLabel,
    calendar,
    marketplaceTemplates: MARKETPLACE_TEMPLATES,
    updateBrand,
    generateContent,
    addCampaign,
    setCampaignStatus,
    editCampaign,
    removeCampaign,
    editContent,
    removeContent,
    reviewContent,
    installTemplate,
    orchestrateWithDirector,
    updateWhiteLabel,
    updateCalendar,
  };

  return <ExpansionContext.Provider value={value}>{children}</ExpansionContext.Provider>;
}

export function useExpansion() {
  const ctx = useContext(ExpansionContext);
  if (!ctx) {
    throw new Error("useExpansion deve ser utilizado dentro de ExpansionProvider");
  }
  return ctx;
}
