import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  Megaphone,
  Building2,
  FileText,
  CalendarDays,
  CheckCircle2,
  Users,
  TrendingUp,
} from "lucide-react";
import {
  CalendarioEditorialTab,
  ConteudosAprovacoesTab,
} from "@/components/app/AgencyMarketingContentTabs";
import {
  MarketingAgenciaTab,
  MarketingClientesTab,
} from "@/components/app/AgencyMarketingGrowthTabs";
import { PageHeader, head } from "@/components/app/AppShell";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAgencyMarketing } from "@/lib/agency-os/marketing/AgencyMarketingContext";
import { calculateAgencyMarketingMetrics } from "@/lib/agency-os/marketing/store";
import { brl } from "@/lib/mock-data";

const VALID_MKT_TABS = ["agencia", "clientes", "conteudos", "calendario", "aprovacoes"] as const;
type MktTab = (typeof VALID_MKT_TABS)[number];

export const Route = createFileRoute("/marketing-agencia")({
  validateSearch: (search: Record<string, unknown>): { tab?: MktTab | undefined } => {
    const raw = search["tab"];
    if (typeof raw === "string" && (VALID_MKT_TABS as readonly string[]).includes(raw)) {
      return { tab: raw as MktTab };
    }
    return {};
  },
  head: head(
    "Marketing · Agency OS",
    "Marketing da agência (ROI, CAC, CPL e CRM), marketing individual dos clientes, conteúdos, calendário editorial e aprovações.",
  ),
  component: MarketingAgencyPage,
});

function MarketingAgencyPage() {
  const { tab: searchTab } = Route.useSearch();
  const [activeTab, setActiveTab] = useState<MktTab>(searchTab ?? "agencia");
  const [contentClientFilter, setContentClientFilter] = useState<string>("");
  const { state } = useAgencyMarketing();

  useEffect(() => {
    if (searchTab) setActiveTab(searchTab);
  }, [searchTab]);

  const agencyMetrics = useMemo(
    () => calculateAgencyMarketingMetrics(state.campaigns),
    [state.campaigns],
  );
  const clientCampaignsCount = state.campaigns.filter((c) => c.scope === "cliente").length;
  const pendingApprovalCount = state.contents.filter(
    (c) => c.status === "aprovacao_cliente" || c.status === "revisao_interna",
  ).length;

  const handleOpenClientContents = (clientName: string) => {
    setContentClientFilter(clientName);
    setActiveTab("conteudos");
  };

  return (
    <>
      <PageHeader
        title="Marketing"
        description="Crescimento da própria agência integrado ao CRM, briefings e campanhas dos clientes, fluxo editorial e calendário unificado."
      />

      {/* 4 KPIs clicáveis no padrão ocean-card */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveTab("agencia")}
          className={`ocean-card group rounded-2xl p-4 text-left transition-colors ${
            activeTab === "agencia" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
              Leads da Agência
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <Users className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
            {agencyMetrics.totalLeads}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            <span className="font-medium text-success">CPL {brl(agencyMetrics.cplBrl, 2)}</span> ·
            Investido {brl(agencyMetrics.totalInvestmentBrl)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("agencia")}
          className={`ocean-card group rounded-2xl p-4 text-left transition-colors ${
            activeTab === "agencia" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
              ROI da Agência
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-success/15 text-success">
              <TrendingUp className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums text-success">
            {agencyMetrics.roiPct}%
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            CAC {brl(agencyMetrics.cacBrl)} · {agencyMetrics.totalContracts} contrato(s) fechado(s)
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("clientes")}
          className={`ocean-card group rounded-2xl p-4 text-left transition-colors ${
            activeTab === "clientes" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
              Campanhas de Clientes
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-chart-1/15 text-chart-1">
              <Building2 className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
            {clientCampaignsCount}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            <span className="font-medium text-chart-1">
              {state.clientProfiles.length} perfis de marca
            </span>{" "}
            configurados
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("aprovacoes")}
          className={`ocean-card group rounded-2xl p-4 text-left transition-colors ${
            activeTab === "aprovacoes" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
              Fila de Aprovações
            </span>
            <span
              className={`flex size-7 items-center justify-center rounded-lg ${
                pendingApprovalCount > 0
                  ? "bg-warning/15 text-warning"
                  : "bg-success/15 text-success"
              }`}
            >
              <CheckCircle2 className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
            {pendingApprovalCount}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {state.contents.length} peça(s) no calendário editorial
          </p>
        </button>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as MktTab)}
        className="space-y-5"
      >
        <TabsList>
          <TabsTrigger value="agencia" className="gap-1.5">
            <Megaphone className="size-3.5" />
            Marketing da Agência
          </TabsTrigger>
          <TabsTrigger value="clientes" className="gap-1.5">
            <Building2 className="size-3.5" />
            Marketing dos Clientes
          </TabsTrigger>
          <TabsTrigger value="conteudos" className="gap-1.5">
            <FileText className="size-3.5" />
            Conteúdos ({state.contents.length})
          </TabsTrigger>
          <TabsTrigger value="calendario" className="gap-1.5">
            <CalendarDays className="size-3.5" />
            Calendário Editorial
          </TabsTrigger>
          <TabsTrigger value="aprovacoes" className="gap-1.5">
            <CheckCircle2 className="size-3.5" />
            Aprovações ({pendingApprovalCount})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="agencia">
          <MarketingAgenciaTab />
        </TabsContent>
        <TabsContent value="clientes">
          <MarketingClientesTab onOpenClientContents={handleOpenClientContents} />
        </TabsContent>
        <TabsContent value="conteudos">
          <ConteudosAprovacoesTab initialSearch={contentClientFilter} />
        </TabsContent>
        <TabsContent value="calendario">
          <CalendarioEditorialTab />
        </TabsContent>
        <TabsContent value="aprovacoes">
          <ConteudosAprovacoesTab onlyPendingApprovals />
        </TabsContent>
      </Tabs>
    </>
  );
}
