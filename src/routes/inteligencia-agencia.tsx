import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Bot, Workflow, Plug, TrendingUp } from "lucide-react";
import { AnalisesPreditivasTab, AssistentesIaTab } from "@/components/app/AgencyIntelligenceAiTabs";
import {
  AutomacoesAgenciaTab,
  IntegracoesAgenciaTab,
} from "@/components/app/AgencyIntelligenceOpsTabs";
import { PageHeader, head } from "@/components/app/AppShell";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAgencyIntelligence } from "@/lib/agency-os/intelligence/AgencyIntelligenceContext";
import { brl } from "@/lib/mock-data";

const VALID_INT_TABS = ["assistentes", "automacoes", "integracoes", "preditiva"] as const;
type IntTab = (typeof VALID_INT_TABS)[number];

export const Route = createFileRoute("/inteligencia-agencia")({
  validateSearch: (search: Record<string, unknown>): { tab?: IntTab | undefined } => {
    const raw = search["tab"];
    if (typeof raw === "string" && (VALID_INT_TABS as readonly string[]).includes(raw)) {
      return { tab: raw as IntTab };
    }
    return {};
  },
  head: head(
    "Inteligência & Automações · Agency OS",
    "7 assistentes de IA por departamento, 14 automações oficiais, integrações externas e análises preditivas.",
  ),
  component: InteligenciaAgencyPage,
});

function InteligenciaAgencyPage() {
  const { tab: searchTab } = Route.useSearch();
  const [activeTab, setActiveTab] = useState<IntTab>(searchTab ?? "assistentes");
  const { state, predictive } = useAgencyIntelligence();

  useEffect(() => {
    if (searchTab) setActiveTab(searchTab);
  }, [searchTab]);

  const activeRules = state.automationRules.filter((r) => r.enabled).length;
  const connectedIntegrations = state.integrations.filter((i) => i.status === "conectada").length;
  const pendingAiApprovals = state.aiRuns.filter(
    (r) => r.approvalStatus === "aguardando_aprovacao",
  ).length;

  return (
    <>
      <PageHeader
        title="Inteligência & Automações"
        description="Central de assistentes especializados com aprovação humana, automações com prevenção de duplicidade, integrações e projeções preditivas."
      />

      {/* 4 KPIs clicáveis no padrão ocean-card */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveTab("assistentes")}
          className={`ocean-card group rounded-2xl p-4 text-left transition-colors ${
            activeTab === "assistentes" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
              Análises IA Auditadas
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <Bot className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
            {state.aiRuns.length}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {pendingAiApprovals > 0 ? (
              <span className="font-medium text-warning">
                {pendingAiApprovals} ação(ões) aguardando aprovação
              </span>
            ) : (
              "7 assistentes prontos para consulta"
            )}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("automacoes")}
          className={`ocean-card group rounded-2xl p-4 text-left transition-colors ${
            activeTab === "automacoes" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
              Automações Ativas
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-success/15 text-success">
              <Workflow className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
            {activeRules}/{state.automationRules.length}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            <span className="font-medium text-success">
              {state.automationRuns.length} execução(ões)
            </span>{" "}
            registradas no log
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("integracoes")}
          className={`ocean-card group rounded-2xl p-4 text-left transition-colors ${
            activeTab === "integracoes" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
              Integrações Conectadas
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-chart-1/15 text-chart-1">
              <Plug className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
            {connectedIntegrations}/{state.integrations.length}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Somente conexões reais e verificadas</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("preditiva")}
          className={`ocean-card group rounded-2xl p-4 text-left transition-colors ${
            activeTab === "preditiva" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
              MRR em Risco (Preditiva)
            </span>
            <span
              className={`flex size-7 items-center justify-center rounded-lg ${
                predictive.mrrAtChurnRiskBrl > 0
                  ? "bg-destructive/15 text-destructive"
                  : "bg-success/15 text-success"
              }`}
            >
              <TrendingUp className="size-3.5" />
            </span>
          </div>
          <p
            className={`mt-2 text-2xl font-bold tracking-tight tabular-nums ${
              predictive.mrrAtChurnRiskBrl > 0 ? "text-destructive" : "text-success"
            }`}
          >
            {brl(predictive.mrrAtChurnRiskBrl, 2)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            <span className="font-medium text-chart-1">
              Pipeline pond. +{brl(predictive.weightedPipelineMrrBrl)}/mês
            </span>
          </p>
        </button>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as IntTab)}
        className="space-y-5"
      >
        <TabsList>
          <TabsTrigger value="assistentes" className="gap-1.5">
            <Bot className="size-3.5" />
            Central de IA (7 Assistentes)
          </TabsTrigger>
          <TabsTrigger value="automacoes" className="gap-1.5">
            <Workflow className="size-3.5" />
            Automações ({state.automationRules.length})
          </TabsTrigger>
          <TabsTrigger value="integracoes" className="gap-1.5">
            <Plug className="size-3.5" />
            Integrações ({connectedIntegrations}/{state.integrations.length})
          </TabsTrigger>
          <TabsTrigger value="preditiva" className="gap-1.5">
            <TrendingUp className="size-3.5" />
            Análises Preditivas
          </TabsTrigger>
        </TabsList>

        <TabsContent value="assistentes">
          <AssistentesIaTab />
        </TabsContent>
        <TabsContent value="automacoes">
          <AutomacoesAgenciaTab />
        </TabsContent>
        <TabsContent value="integracoes">
          <IntegracoesAgenciaTab />
        </TabsContent>
        <TabsContent value="preditiva">
          <AnalisesPreditivasTab />
        </TabsContent>
      </Tabs>
    </>
  );
}
