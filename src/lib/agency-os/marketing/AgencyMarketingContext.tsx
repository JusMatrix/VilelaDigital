import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { CLOUD_HYDRATED_EVENT } from "@/lib/supabase/cloudBridge";
import { useAgencyOs } from "@/lib/agency-os/AgencyOsContext";
import { useAgencyCommercial } from "@/lib/agency-os/commercial/AgencyCommercialContext";
import {
  advanceContentStage,
  approveContentItem,
  CONTENT_STATUS_LABELS,
  createCampaign,
  createContentItem,
  createDemoAgencyMarketingState,
  loadAgencyMarketingState,
  publishContentItem,
  registerCampaignLeadAttribution,
  requestContentRevision,
  saveAgencyMarketingState,
  updateCampaign,
  upsertClientMarketingProfile,
} from "./store";
import type {
  AgencyAcquisitionGoal,
  AgencyMarketingCampaign,
  AgencyMarketingState,
  CampaignChannelType,
  ClientMarketingProfile,
  ContentFormat,
  MarketingScope,
} from "./types";

interface AgencyMarketingContextValue {
  state: AgencyMarketingState;
  updateAcquisitionGoal: (goal: AgencyAcquisitionGoal) => void;
  addCampaign: (input: {
    scope: MarketingScope;
    clientName?: string | undefined;
    name: string;
    channel: string;
    channelType: CampaignChannelType;
    objective: string;
    landingPageUrl?: string | undefined;
    startDate: string;
    investmentBrl: number;
  }) => { ok: boolean; error?: string };
  patchCampaign: (
    campaignId: string,
    patch: Partial<
      Pick<
        AgencyMarketingCampaign,
        | "status"
        | "investmentBrl"
        | "reach"
        | "leadsGenerated"
        | "meetingsScheduled"
        | "contractsClosed"
        | "attributedRevenueBrl"
      >
    >,
  ) => void;
  captureLeadToCrm: (input: {
    campaignId: string;
    companyName: string;
    contactName: string;
    segment: string;
    city: string;
    stateUf: string;
    whatsapp: string;
    email: string;
    notes?: string | undefined;
  }) => { ok: boolean; error?: string };
  saveClientProfile: (profile: Omit<ClientMarketingProfile, "updatedAt">) => void;
  addContent: (input: {
    scope: MarketingScope;
    clientName?: string | undefined;
    campaignId?: string | undefined;
    title: string;
    format: ContentFormat;
    channel: string;
    objective: string;
    caption: string;
    assetName?: string | undefined;
    assigneeName: string;
    publishDate: string;
  }) => { ok: boolean; error?: string };
  advanceContent: (contentId: string, comment?: string) => void;
  approveContent: (contentId: string, comment?: string) => void;
  requestRevision: (contentId: string, comment: string) => { ok: boolean; error?: string };
  publishContent: (contentId: string, comment?: string) => void;
}

const AgencyMarketingContext = createContext<AgencyMarketingContextValue | null>(null);

export function AgencyMarketingProvider({ children }: { children: ReactNode }) {
  const { state: agencyOs, activeRoleConfig } = useAgencyOs();
  const { addLead } = useAgencyCommercial();
  const [state, setState] = useState<AgencyMarketingState>(() => createDemoAgencyMarketingState());
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setState(loadAgencyMarketingState());
    setHydrated(true);
    if (typeof window === "undefined") return;
    const onCloudHydrated = () => setState(loadAgencyMarketingState());
    window.addEventListener(CLOUD_HYDRATED_EVENT, onCloudHydrated);
    return () => window.removeEventListener(CLOUD_HYDRATED_EVENT, onCloudHydrated);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveAgencyMarketingState(state);
  }, [state, hydrated]);

  const actorName =
    agencyOs.users.find((u) => u.roleCode === activeRoleConfig.code)?.name ??
    agencyOs.users[0]?.name ??
    "Equipe Marketing";

  const updateAcquisitionGoal = useCallback((goal: AgencyAcquisitionGoal) => {
    setState((prev) => ({ ...prev, acquisitionGoal: goal }));
    toast.success("Metas de aquisição da agência atualizadas");
  }, []);

  const addCampaign = useCallback(
    (input: Parameters<typeof createCampaign>[1]) => {
      const res = createCampaign(state, input);
      if (res.error) {
        toast.error(res.error);
        return { ok: false, error: res.error };
      }
      setState(res.state);
      toast.success(
        input.scope === "agencia"
          ? "Campanha da agência criada"
          : `Campanha criada para ${input.clientName}`,
      );
      return { ok: true };
    },
    [state],
  );

  const patchCampaign = useCallback(
    (campaignId: string, patch: Parameters<typeof updateCampaign>[2]) => {
      setState((prev) => updateCampaign(prev, campaignId, patch));
      toast.success("Campanha atualizada");
    },
    [],
  );

  /**
   * Integração real Seção 15: Leads captados por campanhas da agência entram no CRM Comercial (Etapa 2).
   */
  const captureLeadToCrm = useCallback(
    (input: {
      campaignId: string;
      companyName: string;
      contactName: string;
      segment: string;
      city: string;
      stateUf: string;
      whatsapp: string;
      email: string;
      notes?: string | undefined;
    }) => {
      const cmp = state.campaigns.find((c) => c.id === input.campaignId && c.scope === "agencia");
      if (!cmp) {
        const error = "Campanha da agência não encontrada.";
        toast.error(error);
        return { ok: false, error };
      }
      const crmRes = addLead({
        companyName: input.companyName.trim(),
        tradeName: input.companyName.trim(),
        legalName: "",
        cnpj: "",
        segment: input.segment.trim() || "Serviços B2B",
        city: input.city.trim() || "São Paulo",
        stateUf: input.stateUf.trim() || "SP",
        address: "",
        phone: input.whatsapp.trim(),
        whatsapp: input.whatsapp.trim(),
        email: input.email.trim(),
        website: "",
        instagram: "",
        googleProfile: "",
        contactName: input.contactName.trim(),
        source: `Marketing Agência · ${cmp.channel} (${cmp.name})`,
        ownerName: actorName,
        digitalPresence: "nao_verificado",
        suggestedServices: ["Agentes IA", "Automação de Atendimento"],
        nextAction: "Realizar contato inicial do lead vindo de campanha",
        followUpDate: new Date().toISOString().slice(0, 10),
        notes: input.notes?.trim() || `Atribuído à campanha ${cmp.name}.`,
        consultedSources: [`Campanha ${cmp.name}`],
      });
      if (!crmRes.ok) {
        return { ok: false, error: "Lead já existe no CRM Comercial (duplicidade evitada)." };
      }
      setState((prev) => registerCampaignLeadAttribution(prev, cmp.id));
      toast.success(`Lead enviado ao CRM Comercial e atribuído à campanha "${cmp.name}"`);
      return { ok: true };
    },
    [state.campaigns, addLead, actorName],
  );

  const saveClientProfile = useCallback((profile: Omit<ClientMarketingProfile, "updatedAt">) => {
    setState((prev) => upsertClientMarketingProfile(prev, profile));
    toast.success(`Briefing e estratégia de ${profile.clientName} salvos`);
  }, []);

  const addContent = useCallback(
    (input: Parameters<typeof createContentItem>[1]) => {
      const res = createContentItem(state, input);
      if (res.error) {
        toast.error(res.error);
        return { ok: false, error: res.error };
      }
      setState(res.state);
      toast.success("Conteúdo adicionado ao fluxo editorial");
      return { ok: true };
    },
    [state],
  );

  const advanceContent = useCallback(
    (contentId: string, comment?: string) => {
      const res = advanceContentStage(state, contentId, actorName, comment);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      setState(res.state);
      toast.success(
        res.nextStatus
          ? `Conteúdo avançado para "${CONTENT_STATUS_LABELS[res.nextStatus]}"`
          : "Etapa atualizada",
      );
    },
    [state, actorName],
  );

  const approveContent = useCallback(
    (contentId: string, comment?: string) => {
      const res = approveContentItem(state, contentId, actorName, comment);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      setState(res.state);
      toast.success("Conteúdo aprovado · próxima etapa (publicação) liberada");
    },
    [state, actorName],
  );

  const requestRevision = useCallback(
    (contentId: string, comment: string) => {
      const res = requestContentRevision(state, contentId, actorName, comment);
      if (res.error) {
        toast.error(res.error);
        return { ok: false, error: res.error };
      }
      setState(res.state);
      toast("Alteração solicitada · conteúdo retornado para Produção (nova versão)");
      return { ok: true };
    },
    [state, actorName],
  );

  const publishContent = useCallback(
    (contentId: string, comment?: string) => {
      const res = publishContentItem(state, contentId, actorName, comment);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      setState(res.state);
      toast.success("Conteúdo marcado como publicado (autorizado)");
    },
    [state, actorName],
  );

  return (
    <AgencyMarketingContext.Provider
      value={{
        state,
        updateAcquisitionGoal,
        addCampaign,
        patchCampaign,
        captureLeadToCrm,
        saveClientProfile,
        addContent,
        advanceContent,
        approveContent,
        requestRevision,
        publishContent,
      }}
    >
      {children}
    </AgencyMarketingContext.Provider>
  );
}

export function useAgencyMarketing() {
  const ctx = useContext(AgencyMarketingContext);
  if (!ctx) {
    throw new Error("useAgencyMarketing deve ser utilizado dentro de AgencyMarketingProvider");
  }
  return ctx;
}
