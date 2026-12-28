import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { CLOUD_HYDRATED_EVENT } from "@/lib/supabase/cloudBridge";
import { useAgencyOs } from "@/lib/agency-os/AgencyOsContext";
import { useTenant } from "@/lib/foundation/TenantContext";
import {
  activateAgencyContract,
  addDiagnosticToLead,
  convertLeadToOpportunity,
  createAgencyProposal,
  createDemoAgencyCommercialState,
  createProspectLead,
  createServiceItem,
  createServicePackage,
  duplicateOrVersionProposal,
  importProspectsCsv,
  loadAgencyCommercialState,
  moveAgencyOpportunityStage,
  saveAgencyCommercialState,
  setProposalStatus,
} from "./store";
import type {
  AgencyCommercialState,
  ContractStatus,
  LeadDiagnostic,
  ProposalLineItem,
  ProposalStatus,
  ProspectLead,
  ServiceCatalogItem,
  ServicePackageItem,
} from "./types";

interface AgencyCommercialContextValue {
  state: AgencyCommercialState;
  addLead: (input: Parameters<typeof createProspectLead>[1]) => {
    ok: boolean;
    duplicate?: ProspectLead;
  };
  addDiagnostic: (leadId: string, diag: Omit<LeadDiagnostic, "id">) => void;
  importLeadsCsv: (csvText: string) => { imported: number; skippedDuplicates: number };
  archiveLead: (leadId: string) => void;
  convertLead: (leadId: string) => void;
  moveOpportunity: (
    opportunityId: string,
    targetStageId: string,
    lossReason?: string,
  ) => { ok: boolean; error?: string };
  addOpportunityNote: (opportunityId: string, content: string, nextAction?: string) => void;
  addService: (input: Omit<ServiceCatalogItem, "id" | "active" | "createdAt">) => void;
  toggleServiceActive: (serviceId: string) => void;
  addPackage: (input: {
    name: string;
    description: string;
    items: ServicePackageItem[];
    commercialTerms: string;
  }) => void;
  addProposal: (input: {
    opportunityId: string;
    title: string;
    items: ProposalLineItem[];
    discountPct: number;
    paymentTerms: string;
    validUntil: string;
    executionDeadline: string;
  }) => void;
  cloneProposal: (proposalId: string, mode: "duplicate" | "new_version") => void;
  changeProposalStatus: (proposalId: string, status: ProposalStatus) => void;
  activateContract: (contractId: string) => void;
  changeContractStatus: (contractId: string, status: ContractStatus) => void;
}

const AgencyCommercialContext = createContext<AgencyCommercialContextValue | null>(null);

export function AgencyCommercialProvider({ children }: { children: ReactNode }) {
  const { activeRoleConfig, state: agencyOs } = useAgencyOs();
  const { createOrg, state: foundationState } = useTenant();
  const [state, setState] = useState<AgencyCommercialState>(() =>
    createDemoAgencyCommercialState(),
  );
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setState(loadAgencyCommercialState());
    setHydrated(true);
    if (typeof window === "undefined") return;
    const onCloudHydrated = () => setState(loadAgencyCommercialState());
    window.addEventListener(CLOUD_HYDRATED_EVENT, onCloudHydrated);
    return () => window.removeEventListener(CLOUD_HYDRATED_EVENT, onCloudHydrated);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveAgencyCommercialState(state);
  }, [state, hydrated]);

  const actorName =
    agencyOs.users.find((u) => u.roleCode === activeRoleConfig.code)?.name ??
    agencyOs.users[0]?.name ??
    "Equipe Comercial";

  const addLead = useCallback(
    (input: Parameters<typeof createProspectLead>[1]) => {
      const res = createProspectLead(state, input);
      if (res.duplicate) {
        toast.error(`Possível duplicidade detectada: ${res.duplicate.tradeName}`);
        return { ok: false, duplicate: res.duplicate };
      }
      setState(res.state);
      toast.success(`Lead "${input.companyName}" cadastrado (score ${res.lead?.score ?? 0})`);
      return { ok: true };
    },
    [state],
  );

  const addDiagnostic = useCallback((leadId: string, diag: Omit<LeadDiagnostic, "id">) => {
    setState((prev) => addDiagnosticToLead(prev, leadId, diag));
    toast.success("Diagnóstico comercial registrado e pontuação recalculada");
  }, []);

  const importLeadsCsv = useCallback(
    (csvText: string) => {
      const res = importProspectsCsv(state, csvText, actorName);
      setState(res.state);
      toast.success(
        `Importados ${res.imported} lead(s) (${res.skippedDuplicates} duplicidade(s) ignorada(s))`,
      );
      return { imported: res.imported, skippedDuplicates: res.skippedDuplicates };
    },
    [state, actorName],
  );

  const archiveLead = useCallback((leadId: string) => {
    setState((prev) => ({
      ...prev,
      leads: prev.leads.map((l) => (l.id === leadId ? { ...l, status: "arquivado" } : l)),
    }));
    toast.success("Lead arquivado");
  }, []);

  const convertLead = useCallback(
    (leadId: string) => {
      const res = convertLeadToOpportunity(state, leadId, actorName);
      setState(res.state);
      if (res.alreadyConverted) {
        toast("Este lead já foi convertido em oportunidade no CRM");
      } else {
        toast.success(`Oportunidade criada no CRM para ${res.opportunity?.companyName}`);
      }
    },
    [state, actorName],
  );

  const moveOpportunity = useCallback(
    (opportunityId: string, targetStageId: string, lossReason?: string) => {
      const res = moveAgencyOpportunityStage(
        state,
        opportunityId,
        targetStageId,
        actorName,
        lossReason,
      );
      if (res.error) {
        toast.error(res.error);
        return { ok: false, error: res.error };
      }
      setState(res.state);
      toast.success("Etapa da oportunidade atualizada");
      return { ok: true };
    },
    [state, actorName],
  );

  const addOpportunityNote = useCallback(
    (opportunityId: string, content: string, nextAction?: string) => {
      const now = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        opportunities:
          nextAction !== undefined
            ? prev.opportunities.map((o) =>
                o.id === opportunityId ? { ...o, nextAction, updatedAt: now } : o,
              )
            : prev.opportunities,
        activities: [
          {
            id: `cact-${Date.now()}`,
            opportunityId,
            actorName,
            type: "contato",
            content: content.trim(),
            createdAt: now,
          },
          ...prev.activities,
        ],
      }));
      toast.success("Interação registrada na timeline comercial");
    },
    [actorName],
  );

  const addService = useCallback(
    (input: Omit<ServiceCatalogItem, "id" | "active" | "createdAt">) => {
      setState((prev) => createServiceItem(prev, input));
      toast.success(`Serviço "${input.name}" adicionado ao catálogo`);
    },
    [],
  );

  const toggleServiceActive = useCallback((serviceId: string) => {
    setState((prev) => ({
      ...prev,
      services: prev.services.map((s) => (s.id === serviceId ? { ...s, active: !s.active } : s)),
    }));
  }, []);

  const addPackage = useCallback(
    (input: {
      name: string;
      description: string;
      items: ServicePackageItem[];
      commercialTerms: string;
    }) => {
      setState((prev) => createServicePackage(prev, input));
      toast.success(`Pacote "${input.name}" criado`);
    },
    [],
  );

  const addProposal = useCallback(
    (input: {
      opportunityId: string;
      title: string;
      items: ProposalLineItem[];
      discountPct: number;
      paymentTerms: string;
      validUntil: string;
      executionDeadline: string;
    }) => {
      const res = createAgencyProposal(state, { ...input, createdBy: actorName });
      setState(res.state);
      toast.success(`Proposta ${res.proposal?.code ?? ""} salva em rascunho`);
    },
    [state, actorName],
  );

  const cloneProposal = useCallback(
    (proposalId: string, mode: "duplicate" | "new_version") => {
      setState((prev) => duplicateOrVersionProposal(prev, proposalId, mode, actorName));
      toast.success(
        mode === "new_version" ? "Nova versão da proposta criada" : "Proposta duplicada",
      );
    },
    [actorName],
  );

  const changeProposalStatus = useCallback(
    (proposalId: string, status: ProposalStatus) => {
      const res = setProposalStatus(state, proposalId, status, actorName);
      setState(res.state);
      if (res.generatedContract) {
        toast.success(
          `Proposta aceita! Contrato ${res.generatedContract.contractNumber} gerado em rascunho.`,
        );
      } else {
        toast.success(`Status da proposta atualizado`);
      }
    },
    [state, actorName],
  );

  const activateContract = useCallback(
    (contractId: string) => {
      const ctr = state.contracts.find((c) => c.id === contractId);
      const res = activateAgencyContract(state, contractId, actorName);
      setState(res.state);
      if (res.alreadyActivated) {
        toast(
          "Contrato reativado (automações iniciais já executadas anteriormente — sem duplicidade)",
        );
        return;
      }
      // Integração real entre módulos (Princípio 4): sincroniza empresa cliente na carteira se ainda não existir
      if (
        ctr &&
        !foundationState.organizations.some(
          (o) => o.tradeName.toLowerCase() === ctr.clientName.toLowerCase(),
        )
      ) {
        createOrg({
          legalName: ctr.clientName,
          tradeName: ctr.clientName,
          cnpj: "",
          segment: "Cliente Contrato Agency OS",
          phone: "",
          email: `contato@${ctr.clientName.toLowerCase().replace(/[^a-z0-9]+/g, "")}.com.br`,
          ownerName: ctr.ownerName,
          planCode: ctr.monthlyValueBrl >= 4000 ? "gestao" : "profissional",
          status: "implantacao",
          notes: `Sincronizado automaticamente na ativação do contrato ${ctr.contractNumber}.`,
        });
      }
      toast.success(
        `Contrato ${ctr?.contractNumber ?? ""} ativado! Cliente, onboarding, projetos e recebíveis programados.`,
      );
    },
    [state, actorName, foundationState.organizations, createOrg],
  );

  const changeContractStatus = useCallback((contractId: string, status: ContractStatus) => {
    setState((prev) => ({
      ...prev,
      contracts: prev.contracts.map((c) =>
        c.id === contractId ? { ...c, status, updatedAt: new Date().toISOString() } : c,
      ),
    }));
    toast.success(`Status do contrato alterado para ${status}`);
  }, []);

  return (
    <AgencyCommercialContext.Provider
      value={{
        state,
        addLead,
        addDiagnostic,
        importLeadsCsv,
        archiveLead,
        convertLead,
        moveOpportunity,
        addOpportunityNote,
        addService,
        toggleServiceActive,
        addPackage,
        addProposal,
        cloneProposal,
        changeProposalStatus,
        activateContract,
        changeContractStatus,
      }}
    >
      {children}
    </AgencyCommercialContext.Provider>
  );
}

export function useAgencyCommercial() {
  const ctx = useContext(AgencyCommercialContext);
  if (!ctx) {
    throw new Error("useAgencyCommercial deve ser utilizado dentro de AgencyCommercialProvider");
  }
  return ctx;
}
