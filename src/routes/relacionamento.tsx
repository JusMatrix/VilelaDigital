import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  HeartHandshake,
  Smile,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  MessageSquare,
} from "lucide-react";
import { PortalClienteTab } from "@/components/app/AgencyClientPortalTab";
import {
  RenovacoesExpansaoTab,
  RetencaoAtencaoTab,
  SatisfacaoSolicitacoesTab,
} from "@/components/app/AgencyRelationshipTabs";
import { PageHeader, head } from "@/components/app/AppShell";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAgencyCommercial } from "@/lib/agency-os/commercial/AgencyCommercialContext";
import { useAgencyFinance } from "@/lib/agency-os/finance/AgencyFinanceContext";
import { useAgencyOpsStage } from "@/lib/agency-os/operations/AgencyOpsStageContext";
import { useAgencyRelationship } from "@/lib/agency-os/relationship/AgencyRelationshipContext";
import { calculateNpsSummary, evaluateClientHealth } from "@/lib/agency-os/relationship/store";
import { brl } from "@/lib/mock-data";

const VALID_REL_TABS = ["retencao", "satisfacao", "renovacoes", "portal"] as const;
type RelTab = (typeof VALID_REL_TABS)[number];

export const Route = createFileRoute("/relacionamento")({
  validateSearch: (search: Record<string, unknown>): { tab?: RelTab | undefined } => {
    const raw = search["tab"];
    if (typeof raw === "string" && (VALID_REL_TABS as readonly string[]).includes(raw)) {
      return { tab: raw as RelTab };
    }
    return {};
  },
  head: head(
    "Relacionamento & Portal",
    "Retenção, indicadores de atenção, NPS, solicitações, renovações, expansão e Portal Exclusivo do Cliente.",
  ),
  component: RelacionamentoAgencyPage,
});

function RelacionamentoAgencyPage() {
  const { tab: searchTab } = Route.useSearch();
  const [activeTab, setActiveTab] = useState<RelTab>(searchTab ?? "retencao");
  const [portalClient, setPortalClient] = useState<string | undefined>(undefined);
  const { state } = useAgencyRelationship();
  const { state: commercial } = useAgencyCommercial();
  const { state: ops } = useAgencyOpsStage();
  const { state: finance } = useAgencyFinance();

  useEffect(() => {
    if (searchTab) setActiveTab(searchTab);
  }, [searchTab]);

  const nps = useMemo(() => calculateNpsSummary(state.surveys), [state.surveys]);
  const health = useMemo(() => {
    const names = Array.from(
      new Set([
        ...commercial.contracts.map((c) => c.clientName),
        ...state.meetings.map((m) => m.clientName),
        ...state.renewals.map((r) => r.clientName),
      ]),
    );
    return evaluateClientHealth({
      clientNames: names,
      referenceDate: "2026-12-27",
      relationship: state,
      tasks: ops.tasks,
      receivables: finance.receivables,
      contracts: commercial.contracts,
    });
  }, [commercial.contracts, state, ops.tasks, finance.receivables]);

  const attentionClients = health.filter((h) => h.healthLevel !== "saudavel").length;
  const openRequests = state.requests.filter((r) => r.status !== "resolvida").length;
  const openComplaints = state.requests.filter(
    (r) => r.kind === "reclamacao" && r.status !== "resolvida",
  ).length;
  const expansionMrr = state.expansions
    .filter((e) => e.stage !== "recusada")
    .reduce((s, e) => s + e.estimatedMrrBrl, 0);

  return (
    <>
      <PageHeader
        title="Relacionamento & Portal do Cliente"
        description="Pós-venda, indicadores de atenção ao vivo, NPS, solicitações, renovações, expansão e ambiente exclusivo por cliente."
      />

      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveTab("satisfacao")}
          className={`ocean-card flex flex-col justify-between rounded-2xl border p-4 text-left transition-all hover:border-primary/40 ${
            activeTab === "satisfacao" ? "border-primary/50" : "border-border"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Índice NPS
            </span>
            <div className="grid size-8 place-items-center rounded-lg bg-chart-1/15 text-chart-1">
              <Smile className="size-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
            {nps.npsIndex}
            <span className="ml-2 text-xs font-medium text-muted-foreground">
              (Média {nps.avgScore}/10)
            </span>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {state.surveys.length} avaliação(ões) ·{" "}
            <strong className="text-success">{nps.promoters} promotor(es)</strong>
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("retencao")}
          className={`ocean-card flex flex-col justify-between rounded-2xl border p-4 text-left transition-all hover:border-primary/40 ${
            activeTab === "retencao" ? "border-primary/50" : "border-border"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Clientes em Atenção
            </span>
            <div className="grid size-8 place-items-center rounded-lg bg-warning/15 text-warning">
              <AlertTriangle className="size-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{attentionClients}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            de {health.length} monitorados ·{" "}
            <strong className={attentionClients === 0 ? "text-success" : "text-warning"}>
              {health.length - attentionClients} saudável(is)
            </strong>
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("satisfacao")}
          className="ocean-card flex flex-col justify-between rounded-2xl border border-border p-4 text-left transition-all hover:border-primary/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Solicitações Abertas
            </span>
            <div className="grid size-8 place-items-center rounded-lg bg-primary/15 text-primary">
              <MessageSquare className="size-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{openRequests}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            <strong className={openComplaints > 0 ? "text-destructive" : "text-success"}>
              {openComplaints} reclamação(ões)
            </strong>{" "}
            · {state.requests.length} total
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("renovacoes")}
          className={`ocean-card flex flex-col justify-between rounded-2xl border p-4 text-left transition-all hover:border-primary/40 ${
            activeTab === "renovacoes" ? "border-primary/50" : "border-border"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Expansão & Renovações
            </span>
            <div className="grid size-8 place-items-center rounded-lg bg-success/15 text-success">
              <RefreshCw className="size-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums text-success">
            +{brl(expansionMrr)}
            <span className="text-xs font-medium text-muted-foreground">/mês</span>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {state.renewals.length} renovações ·{" "}
            {state.files.filter((f) => f.releasedToClient).length} arquivos no Portal
          </p>
        </button>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as RelTab)}
        className="space-y-5"
      >
        <TabsList>
          <TabsTrigger value="retencao" className="gap-1.5">
            <HeartHandshake className="size-3.5" />
            Retenção & Atenção
          </TabsTrigger>
          <TabsTrigger value="satisfacao" className="gap-1.5">
            <Smile className="size-3.5" />
            Satisfação & Solicitações ({openRequests})
          </TabsTrigger>
          <TabsTrigger value="renovacoes" className="gap-1.5">
            <RefreshCw className="size-3.5" />
            Renovações & Arquivos
          </TabsTrigger>
          <TabsTrigger value="portal" className="gap-1.5">
            <ShieldCheck className="size-3.5" />
            Portal do Cliente
          </TabsTrigger>
        </TabsList>

        <TabsContent value="retencao">
          <RetencaoAtencaoTab
            onOpenPortal={(clientName) => {
              setPortalClient(clientName);
              setActiveTab("portal");
            }}
          />
        </TabsContent>
        <TabsContent value="satisfacao">
          <SatisfacaoSolicitacoesTab />
        </TabsContent>
        <TabsContent value="renovacoes">
          <RenovacoesExpansaoTab />
        </TabsContent>
        <TabsContent value="portal">
          <PortalClienteTab initialClientName={portalClient} />
        </TabsContent>
      </Tabs>
    </>
  );
}
