import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Target, Kanban, Package, FileText, FileSignature } from "lucide-react";
import {
  CatalogoServicosTab,
  ContratosTab,
  PropostasTab,
} from "@/components/app/AgencyCatalogProposalTabs";
import { CrmComercialTab, ProspeccaoTab } from "@/components/app/AgencyCommercialTabs";
import { PageHeader, head } from "@/components/app/AppShell";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAgencyCommercial } from "@/lib/agency-os/commercial/AgencyCommercialContext";
import { brl } from "@/lib/mock-data";

const VALID_COM_TABS = ["prospeccao", "crm", "catalogo", "propostas", "contratos"] as const;
type ComTab = (typeof VALID_COM_TABS)[number];

export const Route = createFileRoute("/comercial")({
  validateSearch: (search: Record<string, unknown>): { tab?: ComTab | undefined } => {
    const raw = search["tab"];
    if (typeof raw === "string" && (VALID_COM_TABS as readonly string[]).includes(raw)) {
      return { tab: raw as ComTab };
    }
    return {};
  },
  head: head(
    "Comercial",
    "Prospecção, CRM comercial, catálogo de serviços, propostas e contratos.",
  ),
  component: ComercialAgencyPage,
});

function ComercialAgencyPage() {
  const { tab: searchTab } = Route.useSearch();
  const [activeTab, setActiveTab] = useState<ComTab>(searchTab ?? "prospeccao");
  const { state } = useAgencyCommercial();

  useEffect(() => {
    if (searchTab) setActiveTab(searchTab);
  }, [searchTab]);

  const activeLeads = state.leads.filter((l) => l.status !== "arquivado");
  const highPriorityLeads = activeLeads.filter((l) => l.priority === "alta").length;
  const convertedLeads = activeLeads.filter((l) => l.status === "convertido").length;
  const openOpps = state.opportunities.filter((o) => {
    const st = state.stages.find((s) => s.id === o.stageId);
    return st?.kind === "open";
  });
  const openMrrPipeline = openOpps.reduce((s, o) => s + o.recurringValueBrl, 0);
  const sentProposals = state.proposals.filter(
    (p) => p.status === "enviada" || p.status === "em_negociacao" || p.status === "aceita",
  ).length;
  const acceptedProposals = state.proposals.filter((p) => p.status === "aceita").length;
  const activeContracts = state.contracts.filter((c) => c.status === "ativo");
  const activeContractsMrr = activeContracts.reduce((s, c) => s + c.monthlyValueBrl, 0);
  const avgTicketMrr =
    activeContracts.length > 0 ? Math.round(activeContractsMrr / activeContracts.length) : 0;

  return (
    <>
      <PageHeader
        title="Comercial"
        description="Da prospecção e diagnóstico comercial até propostas versionadas e ativação de contratos."
      />

      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveTab("prospeccao")}
          className={`ocean-card flex flex-col justify-between rounded-2xl border p-4 text-left transition-all hover:border-primary/40 ${
            activeTab === "prospeccao" ? "border-primary/50" : "border-border"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Leads em Prospecção
            </span>
            <div className="grid size-8 place-items-center rounded-lg bg-primary/15 text-primary">
              <Target className="size-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
            {activeLeads.length}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            <strong className="text-success">{highPriorityLeads} alta aderência</strong> ·{" "}
            {convertedLeads} no CRM
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("crm")}
          className={`ocean-card flex flex-col justify-between rounded-2xl border p-4 text-left transition-all hover:border-primary/40 ${
            activeTab === "crm" ? "border-primary/50" : "border-border"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Oportunidades Abertas
            </span>
            <div className="grid size-8 place-items-center rounded-lg bg-chart-1/15 text-chart-1">
              <Kanban className="size-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{openOpps.length}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            <strong className="text-foreground">{brl(openMrrPipeline)}/mês</strong> em negociação
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("propostas")}
          className={`ocean-card flex flex-col justify-between rounded-2xl border p-4 text-left transition-all hover:border-primary/40 ${
            activeTab === "propostas" ? "border-primary/50" : "border-border"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Propostas Comerciais
            </span>
            <div className="grid size-8 place-items-center rounded-lg bg-warning/15 text-warning">
              <FileText className="size-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{sentProposals}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {acceptedProposals} aceita(s) · {state.proposals.length} cadastrada(s)
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("contratos")}
          className={`ocean-card flex flex-col justify-between rounded-2xl border p-4 text-left transition-all hover:border-primary/40 ${
            activeTab === "contratos" ? "border-primary/50" : "border-border"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Contratos Ativos (MRR)
            </span>
            <div className="grid size-8 place-items-center rounded-lg bg-success/15 text-success">
              <FileSignature className="size-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
            {brl(activeContractsMrr)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            <strong className="text-success">{activeContracts.length} ativo(s)</strong> · Ticket{" "}
            {brl(avgTicketMrr)}
          </p>
        </button>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as ComTab)}
        className="space-y-5"
      >
        <TabsList>
          <TabsTrigger value="prospeccao" className="gap-1.5">
            <Target className="size-3.5" />
            Prospecção ({activeLeads.length})
          </TabsTrigger>
          <TabsTrigger value="crm" className="gap-1.5">
            <Kanban className="size-3.5" />
            CRM Comercial ({state.opportunities.length})
          </TabsTrigger>
          <TabsTrigger value="catalogo" className="gap-1.5">
            <Package className="size-3.5" />
            Catálogo & Pacotes ({state.services.length})
          </TabsTrigger>
          <TabsTrigger value="propostas" className="gap-1.5">
            <FileText className="size-3.5" />
            Propostas ({state.proposals.length})
          </TabsTrigger>
          <TabsTrigger value="contratos" className="gap-1.5">
            <FileSignature className="size-3.5" />
            Contratos ({state.contracts.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="prospeccao">
          <ProspeccaoTab onOpenCrm={() => setActiveTab("crm")} />
        </TabsContent>
        <TabsContent value="crm">
          <CrmComercialTab />
        </TabsContent>
        <TabsContent value="catalogo">
          <CatalogoServicosTab onOpenProposals={() => setActiveTab("propostas")} />
        </TabsContent>
        <TabsContent value="propostas">
          <PropostasTab />
        </TabsContent>
        <TabsContent value="contratos">
          <ContratosTab />
        </TabsContent>
      </Tabs>
    </>
  );
}
