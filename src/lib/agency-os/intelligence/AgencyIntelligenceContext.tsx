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
import { CLOUD_HYDRATED_EVENT } from "@/lib/supabase/cloudBridge";
import { useAgencyOs } from "@/lib/agency-os/AgencyOsContext";
import { useAgencyCommercial } from "@/lib/agency-os/commercial/AgencyCommercialContext";
import { useAgencyFinance } from "@/lib/agency-os/finance/AgencyFinanceContext";
import { useAgencyMarketing } from "@/lib/agency-os/marketing/AgencyMarketingContext";
import { useAgencyOpsStage } from "@/lib/agency-os/operations/AgencyOpsStageContext";
import { useAgencyRelationship } from "@/lib/agency-os/relationship/AgencyRelationshipContext";
import {
  computePredictiveSnapshot,
  configureExternalIntegration,
  createDemoAgencyIntelligenceState,
  disconnectExternalIntegration,
  executeAutomationRule,
  loadAgencyIntelligenceState,
  reviewAssistantRunAction,
  runDepartmentAssistant,
  saveAgencyIntelligenceState,
  toggleAutomationRule,
  type AgencyLiveDataBundle,
} from "./store";
import type { AgencyIntelligenceState, AssistantRole, PredictiveSnapshot } from "./types";

interface AgencyIntelligenceContextValue {
  state: AgencyIntelligenceState;
  predictive: PredictiveSnapshot;
  askAssistant: (role: AssistantRole, prompt: string) => void;
  reviewAiAction: (runId: string, decision: "aprovada" | "rejeitada") => void;
  toggleRule: (ruleCode: string) => void;
  runRuleNow: (ruleCode: string) => void;
  configureIntegration: (
    integrationId: string,
    input: { endpointOrAccount: string; credentialsProvided: boolean },
  ) => { ok: boolean; error?: string };
  disconnectIntegration: (integrationId: string) => void;
}

const AgencyIntelligenceContext = createContext<AgencyIntelligenceContextValue | null>(null);

export function AgencyIntelligenceProvider({ children }: { children: ReactNode }) {
  const { state: agencyOs, activeRoleConfig } = useAgencyOs();
  const { state: commercial } = useAgencyCommercial();
  const { state: operations } = useAgencyOpsStage();
  const { state: finance } = useAgencyFinance();
  const { state: marketing } = useAgencyMarketing();
  const { state: relationship } = useAgencyRelationship();

  const [state, setState] = useState<AgencyIntelligenceState>(() =>
    createDemoAgencyIntelligenceState(),
  );
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setState(loadAgencyIntelligenceState());
    setHydrated(true);
    if (typeof window === "undefined") return;
    const onCloudHydrated = () => setState(loadAgencyIntelligenceState());
    window.addEventListener(CLOUD_HYDRATED_EVENT, onCloudHydrated);
    return () => window.removeEventListener(CLOUD_HYDRATED_EVENT, onCloudHydrated);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveAgencyIntelligenceState(state);
  }, [state, hydrated]);

  const actorName =
    agencyOs.users.find((u) => u.roleCode === activeRoleConfig.code)?.name ??
    agencyOs.users[0]?.name ??
    "Diretoria";

  const liveBundle: AgencyLiveDataBundle = useMemo(
    () => ({
      competence: "2026-12",
      referenceDate: "2026-12-27",
      commercial,
      operations,
      finance,
      marketing,
      relationship,
    }),
    [commercial, operations, finance, marketing, relationship],
  );

  const predictive = useMemo(() => computePredictiveSnapshot(liveBundle), [liveBundle]);

  const askAssistant = useCallback(
    (role: AssistantRole, prompt: string) => {
      const res = runDepartmentAssistant(state, {
        role,
        prompt,
        requestedBy: actorName,
        bundle: liveBundle,
      });
      setState(res.state);
      toast.success(`Análise gerada por ${res.run.assistantLabel}`);
    },
    [state, actorName, liveBundle],
  );

  const reviewAiAction = useCallback(
    (runId: string, decision: "aprovada" | "rejeitada") => {
      setState((prev) => reviewAssistantRunAction(prev, runId, decision, actorName));
      toast.success(
        decision === "aprovada"
          ? "Ação sugerida pela IA aprovada pelo gestor"
          : "Ação sugerida pela IA rejeitada",
      );
    },
    [actorName],
  );

  const toggleRule = useCallback((ruleCode: string) => {
    setState((prev) => toggleAutomationRule(prev, ruleCode));
    toast.success("Status da regra de automação atualizado");
  }, []);

  const runRuleNow = useCallback(
    (ruleCode: string) => {
      const res = executeAutomationRule(state, ruleCode, actorName, liveBundle);
      setState(res.state);
      if (res.run.status === "duplicidade_evitada") {
        toast("Execução já realizada neste ciclo (duplicidade evitada)");
      } else {
        toast.success(res.run.summary);
      }
    },
    [state, actorName, liveBundle],
  );

  const configureIntegration = useCallback(
    (integrationId: string, input: { endpointOrAccount: string; credentialsProvided: boolean }) => {
      const res = configureExternalIntegration(state, integrationId, input);
      if (res.error) {
        toast.error(res.error);
        return { ok: false, error: res.error };
      }
      setState(res.state);
      toast.success(
        input.credentialsProvided
          ? "Integração configurada e conectada"
          : "Configuração salva (aguardando credencial para conectar)",
      );
      return { ok: true };
    },
    [state],
  );

  const disconnectIntegration = useCallback((integrationId: string) => {
    setState((prev) => disconnectExternalIntegration(prev, integrationId));
    toast("Integração desconectada");
  }, []);

  return (
    <AgencyIntelligenceContext.Provider
      value={{
        state,
        predictive,
        askAssistant,
        reviewAiAction,
        toggleRule,
        runRuleNow,
        configureIntegration,
        disconnectIntegration,
      }}
    >
      {children}
    </AgencyIntelligenceContext.Provider>
  );
}

export function useAgencyIntelligence() {
  const ctx = useContext(AgencyIntelligenceContext);
  if (!ctx) {
    throw new Error(
      "useAgencyIntelligence deve ser utilizado dentro de AgencyIntelligenceProvider",
    );
  }
  return ctx;
}
