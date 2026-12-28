import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Percent,
  Award,
  DollarSign,
  Wallet,
  Scale,
  AlertTriangle,
} from "lucide-react";
import { PagaveisTab, RecebiveisTab } from "@/components/app/AgencyFinanceLedgerTabs";
import {
  FluxoCaixaDreTab,
  RentabilidadeComissoesTab,
} from "@/components/app/AgencyFinanceReportsTabs";
import { PageHeader, head } from "@/components/app/AppShell";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAgencyFinance } from "@/lib/agency-os/finance/AgencyFinanceContext";
import { calculateDreReport } from "@/lib/agency-os/finance/store";
import { useAgencyOpsStage } from "@/lib/agency-os/operations/AgencyOpsStageContext";
import { brl } from "@/lib/mock-data";

const VALID_FIN_TABS = ["receber", "pagar", "dre", "rentabilidade", "comissoes"] as const;
type FinTab = (typeof VALID_FIN_TABS)[number];

export const Route = createFileRoute("/financeiro")({
  validateSearch: (search: Record<string, unknown>): { tab?: FinTab | undefined } => {
    const raw = search["tab"];
    if (typeof raw === "string" && (VALID_FIN_TABS as readonly string[]).includes(raw)) {
      return { tab: raw as FinTab };
    }
    return {};
  },
  head: head(
    "Financeiro · Agency OS",
    "Contas a receber, contas a pagar, recorrências, fluxo de caixa, DRE gerencial, rentabilidade por cliente e comissões.",
  ),
  component: FinanceiroAgencyPage,
});

function FinanceiroAgencyPage() {
  const { tab: searchTab } = Route.useSearch();
  const [activeTab, setActiveTab] = useState<FinTab>(searchTab ?? "dre");
  const { state } = useAgencyFinance();
  const { state: ops } = useAgencyOpsStage();

  useEffect(() => {
    if (searchTab) setActiveTab(searchTab);
  }, [searchTab]);

  const kpis = useMemo(() => {
    const comp = "2026-12";
    const directHoursCost = ops.timeEntries
      .filter((te) => te.workDate.startsWith(comp))
      .reduce((sum, te) => {
        const emp = ops.employees.find((e) => e.name === te.employeeName);
        return sum + te.hours * (emp?.hourlyCostBrl ?? 55);
      }, 0);
    const dre = calculateDreReport(state, comp, directHoursCost);
    const receivedCash = state.receivables
      .filter((r) => !r.isMediaPassThrough && r.status !== "cancelado")
      .reduce((s, r) => s + r.paidAmountBrl, 0);
    const paidCash = state.payables
      .filter((p) => p.status !== "cancelado")
      .reduce((s, p) => s + p.paidAmountBrl, 0);
    const currentCash = state.openingCashBalanceBrl + receivedCash - paidCash;
    const overdueItems = state.receivables.filter((r) => r.status === "vencido");
    const overdue = overdueItems.reduce(
      (s, r) => s + Math.max(0, r.amountBrl - r.paidAmountBrl),
      0,
    );
    const overduePct =
      dre.grossOwnRevenueBrl > 0 ? Math.round((overdue / dre.grossOwnRevenueBrl) * 100) : 0;
    return {
      dre,
      receivedCash,
      paidCash,
      currentCash,
      overdue,
      overdueCount: overdueItems.length,
      overduePct,
    };
  }, [state, ops.timeEntries, ops.employees]);

  return (
    <>
      <PageHeader
        title="Financeiro"
        description="Competência × caixa, pagamentos parciais e estornos, repasse de mídia separado, DRE gerencial, rentabilidade por cliente e fechamento mensal."
      />

      {/* 4 KPIs clicáveis no padrão ocean-card */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveTab("receber")}
          className={`ocean-card group rounded-2xl p-4 text-left transition-colors ${
            activeTab === "receber" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
              Receita Própria (Dez/26)
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-chart-1/15 text-chart-1">
              <DollarSign className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
            {brl(kpis.dre.grossOwnRevenueBrl, 2)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            <span className="font-medium text-chart-1">
              Repasse mídia: {brl(kpis.dre.mediaPassThroughBrl)}
            </span>{" "}
            (fora do DRE)
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("dre")}
          className={`ocean-card group rounded-2xl p-4 text-left transition-colors ${
            activeTab === "dre" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
              Caixa Atual
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-success/15 text-success">
              <Wallet className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums text-success">
            {brl(kpis.currentCash, 2)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            +{brl(kpis.receivedCash)} recebido · −{brl(kpis.paidCash)} pago
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("rentabilidade")}
          className={`ocean-card group rounded-2xl p-4 text-left transition-colors ${
            activeTab === "rentabilidade" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
              Resultado Operacional DRE
            </span>
            <span
              className={`flex size-7 items-center justify-center rounded-lg ${
                kpis.dre.operatingResultBrl >= 0
                  ? "bg-success/15 text-success"
                  : "bg-destructive/15 text-destructive"
              }`}
            >
              <Scale className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
            {brl(kpis.dre.operatingResultBrl, 2)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            <span className="font-medium text-success">Margem {kpis.dre.operatingMarginPct}%</span>{" "}
            · Eq. {brl(kpis.dre.breakEvenRevenueBrl)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("receber")}
          className={`ocean-card group rounded-2xl p-4 text-left transition-colors ${
            kpis.overdue > 0 ? "hover:border-destructive/40" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
              Inadimplência
            </span>
            <span
              className={`flex size-7 items-center justify-center rounded-lg ${
                kpis.overdue > 0
                  ? "bg-destructive/15 text-destructive"
                  : "bg-success/15 text-success"
              }`}
            >
              <AlertTriangle className="size-3.5" />
            </span>
          </div>
          <p
            className={`mt-2 text-2xl font-bold tracking-tight tabular-nums ${
              kpis.overdue > 0 ? "text-destructive" : "text-success"
            }`}
          >
            {brl(kpis.overdue, 2)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {kpis.overdueCount > 0
              ? `${kpis.overdueCount} título(s) vencido(s) · ${kpis.overduePct}% da receita`
              : "Carteira em dia · 0 títulos vencidos"}
          </p>
        </button>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as FinTab)}
        className="space-y-5"
      >
        <TabsList>
          <TabsTrigger value="dre" className="gap-1.5">
            <BarChart3 className="size-3.5" />
            Fluxo de Caixa & DRE
          </TabsTrigger>
          <TabsTrigger value="receber" className="gap-1.5">
            <ArrowDownLeft className="size-3.5" />
            Contas a Receber ({state.receivables.length})
          </TabsTrigger>
          <TabsTrigger value="pagar" className="gap-1.5">
            <ArrowUpRight className="size-3.5" />
            Contas a Pagar ({state.payables.length})
          </TabsTrigger>
          <TabsTrigger value="rentabilidade" className="gap-1.5">
            <Percent className="size-3.5" />
            Rentabilidade por Cliente
          </TabsTrigger>
          <TabsTrigger value="comissoes" className="gap-1.5">
            <Award className="size-3.5" />
            Comissões ({state.commissions.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="dre">
          <FluxoCaixaDreTab />
        </TabsContent>
        <TabsContent value="receber">
          <RecebiveisTab />
        </TabsContent>
        <TabsContent value="pagar">
          <PagaveisTab />
        </TabsContent>
        <TabsContent value="rentabilidade">
          <RentabilidadeComissoesTab defaultSection="rentabilidade" />
        </TabsContent>
        <TabsContent value="comissoes">
          <RentabilidadeComissoesTab defaultSection="comissoes" />
        </TabsContent>
      </Tabs>
    </>
  );
}
