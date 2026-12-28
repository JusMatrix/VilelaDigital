import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  Lock,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  Scale,
  Wallet,
  ArrowUpRight,
  Target,
  Download,
  Award,
  Clock,
} from "lucide-react";
import { toast } from "sonner";
import { useAgencyFinance } from "@/lib/agency-os/finance/AgencyFinanceContext";
import {
  calculateClientProfitability,
  calculateDreReport,
  isCompetenceClosed,
} from "@/lib/agency-os/finance/store";
import type { IndirectAllocationMode } from "@/lib/agency-os/finance/types";
import { useAgencyOpsStage } from "@/lib/agency-os/operations/AgencyOpsStageContext";
import { formatDateBr } from "@/lib/agency-os/store";
import { exportRowsToCsv } from "@/lib/automation/store";
import { brl } from "@/lib/mock-data";

const COMPETENCES = ["2026-12", "2027-01", "2027-02"] as const;

const COMPETENCE_SHORT_MONTHS = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];

function formatCompetenceLabel(comp: string): string {
  const [year, monthStr] = comp.split("-");
  const monthIdx = Number(monthStr) - 1;
  const label = COMPETENCE_SHORT_MONTHS[monthIdx];
  if (!year || !label) return comp;
  return `${label}/${year.slice(-2)}`;
}

function formatAxisBrl(value: number): string {
  if (value >= 1000) {
    const k = value / 1000;
    return `R$ ${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return `R$ ${value}`;
}

const tooltipStyle = {
  background: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: 12,
  fontSize: 12,
};

export function FluxoCaixaDreTab() {
  const { state, closeMonth } = useAgencyFinance();
  const { state: ops } = useAgencyOpsStage();
  const [competence, setCompetence] = useState<string>("2026-12");

  const directHoursCostBrl = useMemo(() => {
    return Number(
      ops.timeEntries
        .filter((te) => te.workDate.startsWith(competence))
        .reduce((sum, te) => {
          const emp = ops.employees.find((e) => e.name === te.employeeName);
          return sum + te.hours * (emp?.hourlyCostBrl ?? 55);
        }, 0)
        .toFixed(2),
    );
  }, [ops.timeEntries, ops.employees, competence]);

  const dre = useMemo(
    () => calculateDreReport(state, competence, directHoursCostBrl),
    [state, competence, directHoursCostBrl],
  );

  // Regime de caixa: soma apenas o efetivamente liquidado (recebido x pago)
  const cashMetrics = useMemo(() => {
    const receivedOwn = state.receivables
      .filter((r) => !r.isMediaPassThrough && r.status !== "cancelado")
      .reduce((s, r) => s + r.paidAmountBrl, 0);
    const paidOut = state.payables
      .filter((p) => p.status !== "cancelado")
      .reduce((s, p) => s + p.paidAmountBrl, 0);
    const netCashFlow = Number((receivedOwn - paidOut).toFixed(2));
    const currentCash = Number((state.openingCashBalanceBrl + netCashFlow).toFixed(2));

    const openReceivables = state.receivables
      .filter((r) => !r.isMediaPassThrough && r.status !== "cancelado")
      .reduce((s, r) => s + Math.max(0, r.amountBrl - r.paidAmountBrl), 0);
    const openPayables = state.payables
      .filter((p) => p.status !== "cancelado")
      .reduce((s, p) => s + Math.max(0, p.amountBrl - p.paidAmountBrl), 0);
    const projectedCash = Number((currentCash + openReceivables - openPayables).toFixed(2));

    return {
      receivedOwn,
      paidOut,
      netCashFlow,
      currentCash,
      openReceivables,
      openPayables,
      projectedCash,
    };
  }, [state]);

  const chartData = useMemo(() => {
    return COMPETENCES.map((comp) => {
      const compRec = state.receivables
        .filter((r) => r.competence === comp && !r.isMediaPassThrough && r.status !== "cancelado")
        .reduce((s, r) => s + r.amountBrl, 0);
      const compRecCaixa = state.receivables
        .filter((r) => r.competence === comp && !r.isMediaPassThrough && r.status !== "cancelado")
        .reduce((s, r) => s + r.paidAmountBrl, 0);
      const compPay = state.payables
        .filter((p) => p.competence === comp && p.status !== "cancelado")
        .reduce((s, p) => s + p.amountBrl, 0);
      return {
        competencia: formatCompetenceLabel(comp),
        ReceitaCompetencia: compRec,
        ReceitaCaixa: compRecCaixa,
        Despesas: compPay,
      };
    });
  }, [state.receivables, state.payables]);

  const closed = isCompetenceClosed(state, competence);
  const compLabel = formatCompetenceLabel(competence);

  const avPct = (val: number): string => {
    if (dre.grossOwnRevenueBrl <= 0) return "0%";
    return `${Math.round((Math.abs(val) / dre.grossOwnRevenueBrl) * 100)}%`;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-medium text-muted-foreground">Competência DRE:</span>
          <select
            aria-label="Selecionar competência DRE"
            value={competence}
            onChange={(e) => setCompetence(e.target.value)}
            className="h-8 rounded-full border border-border bg-card px-3 text-xs outline-hidden focus:border-ring"
          >
            {COMPETENCES.map((c) => (
              <option key={c} value={c}>
                {formatCompetenceLabel(c)} ({c}){" "}
                {isCompetenceClosed(state, c) ? "· Fechada" : "· Aberta"}
              </option>
            ))}
          </select>
          <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[11px] text-muted-foreground">
            {state.closures.length} competência(s) fechada(s)
          </span>
        </div>

        <button
          type="button"
          disabled={closed}
          onClick={() => closeMonth(competence)}
          className="pill-primary flex h-8 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
        >
          <Lock className="size-3.5" />
          {closed ? `Competência ${compLabel} fechada` : `Realizar fechamento (${compLabel})`}
        </button>
      </div>

      {/* Regime de Caixa */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="ocean-card rounded-2xl p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-medium text-muted-foreground">Saldo inicial caixa</p>
            <Wallet className="size-3.5 text-muted-foreground" />
          </div>
          <p className="mt-1.5 text-lg font-bold tabular-nums">
            {brl(state.openingCashBalanceBrl, 2)}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">Base de abertura do período</p>
        </div>

        <div className="ocean-card rounded-2xl p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-medium text-muted-foreground">Geração de caixa</p>
            <ArrowUpRight className="size-3.5 text-success" />
          </div>
          <p
            className={`mt-1.5 text-lg font-bold tabular-nums ${
              cashMetrics.netCashFlow >= 0 ? "text-success" : "text-destructive"
            }`}
          >
            {cashMetrics.netCashFlow >= 0 ? "+" : ""}
            {brl(cashMetrics.netCashFlow, 2)}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
            +{brl(cashMetrics.receivedOwn)} · −{brl(cashMetrics.paidOut)}
          </p>
        </div>

        <div className="ocean-card rounded-2xl p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-medium text-muted-foreground">Projeção de caixa</p>
            <TrendingUp className="size-3.5 text-chart-1" />
          </div>
          <p className="mt-1.5 text-lg font-bold tabular-nums text-chart-1">
            {brl(cashMetrics.projectedCash, 2)}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
            A receber {brl(cashMetrics.openReceivables)} · A pagar {brl(cashMetrics.openPayables)}
          </p>
        </div>

        <div className="ocean-card rounded-2xl p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-medium text-muted-foreground">Ponto de equilíbrio</p>
            <Target className="size-3.5 text-primary" />
          </div>
          <p className="mt-1.5 text-lg font-bold tabular-nums">{brl(dre.breakEvenRevenueBrl, 2)}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
            Margem de contribuição: {dre.contributionMarginPct}%
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* DRE Gerencial */}
        <div className="ocean-card rounded-2xl p-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold">DRE Gerencial · {compLabel}</h3>
              <p className="text-[11px] text-muted-foreground">
                Regime de competência · análise vertical (% sobre receita bruta própria).
              </p>
            </div>
            <Scale className="size-4 text-primary" />
          </div>

          <div className="mb-1 flex items-center justify-between border-b border-border pb-1.5 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
            <span>Rubrica</span>
            <div className="flex items-center gap-4">
              <span className="w-12 text-right">AV %</span>
              <span className="w-24 text-right">Valor (R$)</span>
            </div>
          </div>

          <div className="divide-y divide-border text-xs">
            <DreRow
              label="(+) Receita Bruta Própria"
              value={dre.grossOwnRevenueBrl}
              av="100%"
              bold
            />
            <DreRow
              label="↳ Nota: Repasse de Mídia de Clientes (fora do DRE)"
              value={dre.mediaPassThroughBrl}
              av="—"
              muted
            />
            <DreRow
              label="(-) Impostos sobre faturamento"
              value={-dre.taxesBrl}
              av={avPct(dre.taxesBrl)}
            />
            <DreRow
              label="(=) Receita Líquida"
              value={dre.netRevenueBrl}
              av={avPct(dre.netRevenueBrl)}
              bold
            />
            <DreRow
              label={`(-) Custos Diretos (terceiros + ${brl(directHoursCostBrl, 2)} horas equipe)`}
              value={-dre.directCostsBrl}
              av={avPct(dre.directCostsBrl)}
            />
            <DreRow
              label="(=) Margem de Contribuição"
              value={dre.contributionMarginBrl}
              av={`${dre.contributionMarginPct}%`}
              bold
            />
            <DreRow
              label="(-) Despesas Indiretas & Administrativas"
              value={-dre.indirectExpensesBrl}
              av={avPct(dre.indirectExpensesBrl)}
            />
            <div className="flex items-center justify-between py-2.5 text-sm font-bold">
              <span>(=) Resultado Operacional</span>
              <div className="flex items-center gap-4 tabular-nums">
                <span
                  className={`w-12 text-right text-xs ${
                    dre.operatingResultBrl >= 0 ? "text-success" : "text-destructive"
                  }`}
                >
                  {dre.operatingMarginPct}%
                </span>
                <span
                  className={`w-24 text-right ${
                    dre.operatingResultBrl >= 0 ? "text-success" : "text-destructive"
                  }`}
                >
                  {brl(dre.operatingResultBrl, 2)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Gráfico Competência vs Caixa vs Despesas */}
        <div className="ocean-card rounded-2xl p-4">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold">Competência × Caixa × Despesas</h3>
              <p className="text-[11px] text-muted-foreground">
                Comparativo mensal (receita própria vs liquidado vs saídas).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <span className="size-2 rounded-full bg-chart-1" />
                Competência
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="size-2 rounded-full bg-chart-2" />
                Caixa
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="size-2 rounded-full bg-destructive" />
                Despesas
              </span>
              <TrendingUp className="size-4 text-primary" />
            </div>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="competencia" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={formatAxisBrl} width={58} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  cursor={false}
                  formatter={(value: unknown, name: unknown) => [
                    brl(Number(value) || 0, 2),
                    String(name ?? ""),
                  ]}
                />
                <Bar
                  dataKey="ReceitaCompetencia"
                  name="Receita (Competência)"
                  fill="var(--chart-1)"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="ReceitaCaixa"
                  name="Recebido (Caixa)"
                  fill="var(--chart-2)"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="Despesas"
                  name="Despesas"
                  fill="var(--destructive)"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Histórico de Fechamentos Mensais */}
      <div className="ocean-card rounded-2xl p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Fechamentos mensais registrados</h3>
          <span className="text-[11px] text-muted-foreground">
            {state.closures.length} registro(s)
          </span>
        </div>
        {state.closures.length === 0 ? (
          <p className="mt-2 text-xs text-muted-foreground">
            Nenhuma competência fechada ainda. Ao fechar uma competência, o sistema bloqueia
            alterações e lançamentos retroativos naquele mês.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-border text-xs">
            {state.closures.map((cl) => (
              <div
                key={cl.competence}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5"
              >
                <div>
                  <span className="font-semibold">
                    Competência {formatCompetenceLabel(cl.competence)}
                  </span>
                  <span className="ml-2 text-muted-foreground">
                    Fechado por {cl.closedBy} em {formatDateBr(cl.closedAt)}
                  </span>
                </div>
                <div className="flex items-center gap-4 tabular-nums">
                  <span>Receita: {brl(cl.ownRevenueBrl, 2)}</span>
                  <span>Despesas: {brl(cl.totalExpensesBrl, 2)}</span>
                  <span
                    className={`font-semibold ${
                      cl.operatingResultBrl >= 0 ? "text-success" : "text-destructive"
                    }`}
                  >
                    Resultado: {brl(cl.operatingResultBrl, 2)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function DreRow({
  label,
  value,
  av,
  bold = false,
  muted = false,
}: {
  label: string;
  value: number;
  av: string;
  bold?: boolean;
  muted?: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between gap-2 py-2 ${
        bold ? "font-semibold" : ""
      } ${muted ? "text-[11px] text-muted-foreground" : ""}`}
    >
      <span className="min-w-0 truncate">{label}</span>
      <div className="flex shrink-0 items-center gap-4 tabular-nums">
        <span className="w-12 text-right text-[11px] text-muted-foreground">{av}</span>
        <span className="w-24 text-right">{brl(value, 2)}</span>
      </div>
    </div>
  );
}

export function RentabilidadeComissoesTab({
  defaultSection = "rentabilidade",
}: {
  defaultSection?: "rentabilidade" | "comissoes";
}) {
  const { state, markCommissionPaid } = useAgencyFinance();
  const { state: ops } = useAgencyOpsStage();
  const [competence, setCompetence] = useState<string>("2026-12");
  const [allocationMode, setAllocationMode] =
    useState<IndirectAllocationMode>("proporcional_receita");
  const [commissionFilter, setCommissionFilter] = useState<"todas" | "pendente" | "pago">("todas");

  const rows = useMemo(
    () =>
      calculateClientProfitability(
        state,
        competence,
        ops.timeEntries,
        ops.employees,
        allocationMode,
      ),
    [state, competence, ops.timeEntries, ops.employees, allocationMode],
  );

  const profitabilityTotals = useMemo(() => {
    const ownRevenue = rows.reduce((s, r) => s + r.ownRevenueBrl, 0);
    const hoursCost = rows.reduce((s, r) => s + r.directHoursCostBrl, 0);
    const thirdParty = rows.reduce((s, r) => s + r.directThirdPartyCostBrl, 0);
    const indirect = rows.reduce((s, r) => s + r.allocatedIndirectCostBrl, 0);
    const netResult = rows.reduce((s, r) => s + r.netResultBrl, 0);
    const marginPct = ownRevenue > 0 ? Math.round((netResult / ownRevenue) * 100) : 0;
    return { ownRevenue, hoursCost, thirdParty, indirect, netResult, marginPct };
  }, [rows]);

  const belowTargetCount = rows.filter((r) => r.belowTarget).length;

  const commissionMetrics = useMemo(() => {
    const total = state.commissions.reduce((s, c) => s + c.commissionBrl, 0);
    const paid = state.commissions
      .filter((c) => c.status === "pago")
      .reduce((s, c) => s + c.commissionBrl, 0);
    const pending = state.commissions
      .filter((c) => c.status === "pendente")
      .reduce((s, c) => s + c.commissionBrl, 0);
    const avgRate =
      state.commissions.length > 0
        ? (state.commissions.reduce((s, c) => s + c.ratePct, 0) / state.commissions.length).toFixed(
            1,
          )
        : "0";
    return { total, paid, pending, avgRate };
  }, [state.commissions]);

  const filteredCommissions = useMemo(
    () =>
      commissionFilter === "todas"
        ? state.commissions
        : state.commissions.filter((c) => c.status === commissionFilter),
    [state.commissions, commissionFilter],
  );

  const handleExportCommissions = () => {
    const csv = exportRowsToCsv(
      [
        "Vendedor",
        "Cliente",
        "Contrato",
        "Competência",
        "Base (BRL)",
        "Taxa (%)",
        "Comissão (BRL)",
        "Status",
      ],
      filteredCommissions.map((c) => [
        c.sellerName,
        c.clientName,
        c.contractNumber,
        c.competence,
        c.baseAmountBrl.toFixed(2),
        `${c.ratePct}%`,
        c.commissionBrl.toFixed(2),
        c.status === "pago" ? "Pago" : "Pendente",
      ]),
    );
    if (typeof window !== "undefined") {
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "comissoes-comerciais.csv";
      a.click();
      window.URL.revokeObjectURL(url);
    }
    toast.success("Comissões exportadas em CSV");
  };

  return (
    <div className="space-y-6">
      {defaultSection === "rentabilidade" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold">
                Rentabilidade por cliente · Meta {state.targetMarginPct}%
              </h3>
              <p className="text-xs text-muted-foreground">
                Cruza receita própria com horas apontadas da equipe (custo/hora real), terceiros
                diretos e rateio configurável de custos indiretos.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Competência rentabilidade"
                value={competence}
                onChange={(e) => setCompetence(e.target.value)}
                className="h-8 rounded-full border border-border bg-card px-3 text-xs outline-hidden focus:border-ring"
              >
                {COMPETENCES.map((c) => (
                  <option key={c} value={c}>
                    {formatCompetenceLabel(c)} ({c})
                  </option>
                ))}
              </select>
              <select
                aria-label="Critério de rateio indireto"
                value={allocationMode}
                onChange={(e) => setAllocationMode(e.target.value as IndirectAllocationMode)}
                className="h-8 rounded-full border border-border bg-card px-3 text-xs outline-hidden focus:border-ring"
              >
                <option value="proporcional_receita">Rateio proporcional à receita</option>
                <option value="igualitario">Rateio igualitário por cliente</option>
                <option value="sem_rateio">Sem rateio (apenas margem direta)</option>
              </select>
            </div>
          </div>

          {belowTargetCount > 0 && (
            <div className="flex items-center gap-2 rounded-xl border border-warning/40 bg-warning/10 px-3.5 py-2.5 text-xs text-warning">
              <AlertTriangle className="size-4 shrink-0" />
              <span>
                Alerta de margem: <strong>{belowTargetCount} cliente(s)</strong> abaixo da meta de{" "}
                {state.targetMarginPct}% na competência {formatCompetenceLabel(competence)}.
              </span>
            </div>
          )}

          <div className="ocean-card overflow-x-auto rounded-2xl">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-secondary/40 text-[11px] text-muted-foreground">
                <tr>
                  <th className="px-3.5 py-2.5 font-semibold">Cliente</th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">Receita Própria</th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">Custo Horas Equipe</th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">Terceiros Diretos</th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">Rateio Indireto</th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">Resultado Líquido</th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">Margem vs. Meta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                      Sem receitas ou horas apontadas na competência{" "}
                      {formatCompetenceLabel(competence)}.
                    </td>
                  </tr>
                ) : (
                  rows.map((r) => (
                    <tr key={r.clientName} className="hover:bg-accent/30">
                      <td className="px-3.5 py-3">
                        <p className="font-semibold">{r.clientName}</p>
                        {r.mediaPassThroughBrl > 0 && (
                          <p className="text-[10px] text-chart-1">
                            + {brl(r.mediaPassThroughBrl, 2)} repasse mídia (excluído)
                          </p>
                        )}
                      </td>
                      <td className="px-3.5 py-3 text-right font-medium tabular-nums">
                        {brl(r.ownRevenueBrl, 2)}
                      </td>
                      <td className="px-3.5 py-3 text-right tabular-nums">
                        {brl(r.directHoursCostBrl, 2)}
                      </td>
                      <td className="px-3.5 py-3 text-right tabular-nums">
                        {brl(r.directThirdPartyCostBrl, 2)}
                      </td>
                      <td className="px-3.5 py-3 text-right tabular-nums">
                        {brl(r.allocatedIndirectCostBrl, 2)}
                      </td>
                      <td
                        className={`px-3.5 py-3 text-right font-semibold tabular-nums ${
                          r.netResultBrl >= 0 ? "text-success" : "text-destructive"
                        }`}
                      >
                        {brl(r.netResultBrl, 2)}
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <div className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-secondary sm:block">
                            <div
                              className={`h-full rounded-full ${
                                r.belowTarget ? "bg-destructive" : "bg-success"
                              }`}
                              style={{ width: `${Math.max(4, Math.min(100, r.marginPct))}%` }}
                            />
                          </div>
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                              r.belowTarget
                                ? "bg-destructive/15 text-destructive"
                                : "bg-success/15 text-success"
                            }`}
                          >
                            {r.marginPct}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {rows.length > 0 && (
                <tfoot className="border-t-2 border-border bg-secondary/35 font-semibold">
                  <tr>
                    <td className="px-3.5 py-3">Total Consolidado ({rows.length} clientes)</td>
                    <td className="px-3.5 py-3 text-right tabular-nums">
                      {brl(profitabilityTotals.ownRevenue, 2)}
                    </td>
                    <td className="px-3.5 py-3 text-right tabular-nums">
                      {brl(profitabilityTotals.hoursCost, 2)}
                    </td>
                    <td className="px-3.5 py-3 text-right tabular-nums">
                      {brl(profitabilityTotals.thirdParty, 2)}
                    </td>
                    <td className="px-3.5 py-3 text-right tabular-nums">
                      {brl(profitabilityTotals.indirect, 2)}
                    </td>
                    <td
                      className={`px-3.5 py-3 text-right tabular-nums ${
                        profitabilityTotals.netResult >= 0 ? "text-success" : "text-destructive"
                      }`}
                    >
                      {brl(profitabilityTotals.netResult, 2)}
                    </td>
                    <td className="px-3.5 py-3 text-right">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                          profitabilityTotals.marginPct < state.targetMarginPct
                            ? "bg-warning/15 text-warning"
                            : "bg-success/15 text-success"
                        }`}
                      >
                        {profitabilityTotals.marginPct}%
                      </span>
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      )}

      {defaultSection === "comissoes" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="ocean-card rounded-2xl p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-medium text-muted-foreground">Total apurado</p>
                <Award className="size-3.5 text-primary" />
              </div>
              <p className="mt-1.5 text-lg font-bold tabular-nums">
                {brl(commissionMetrics.total, 2)}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                {state.commissions.length} lançamento(s) · taxa média {commissionMetrics.avgRate}%
              </p>
            </div>
            <div className="ocean-card rounded-2xl p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-medium text-muted-foreground">Já pago ao time</p>
                <CheckCircle2 className="size-3.5 text-success" />
              </div>
              <p className="mt-1.5 text-lg font-bold tabular-nums text-success">
                {brl(commissionMetrics.paid, 2)}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">Repasses liquidados</p>
            </div>
            <div className="ocean-card rounded-2xl p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-medium text-muted-foreground">Pendente de repasse</p>
                <Clock className="size-3.5 text-warning" />
              </div>
              <p className="mt-1.5 text-lg font-bold tabular-nums text-warning">
                {brl(commissionMetrics.pending, 2)}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Aguardando baixa financeira
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold">Comissões comerciais</h3>
              <p className="text-xs text-muted-foreground">
                Apuração de comissões por contrato fechado e status de repasse ao time comercial.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-full border border-border bg-card/80 p-1">
                {(
                  [
                    { id: "todas", label: "Todas" },
                    { id: "pendente", label: "Pendentes" },
                    { id: "pago", label: "Pagas" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setCommissionFilter(opt.id)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      commissionFilter === opt.id
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleExportCommissions}
                className="flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium hover:bg-accent"
              >
                <Download className="size-3.5" />
                CSV
              </button>
            </div>
          </div>

          <div className="ocean-card overflow-x-auto rounded-2xl">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-secondary/40 text-[11px] text-muted-foreground">
                <tr>
                  <th className="px-3.5 py-2.5 font-semibold">Vendedor</th>
                  <th className="px-3.5 py-2.5 font-semibold">Cliente / Contrato</th>
                  <th className="px-3.5 py-2.5 font-semibold">Competência</th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">Base</th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">Taxa</th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">Comissão</th>
                  <th className="px-3.5 py-2.5 font-semibold">Status</th>
                  <th className="px-3.5 py-2.5 text-right font-semibold">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredCommissions.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                      Nenhuma comissão encontrada para o filtro selecionado.
                    </td>
                  </tr>
                ) : (
                  filteredCommissions.map((c) => (
                    <tr key={c.id} className="hover:bg-accent/30">
                      <td className="px-3.5 py-3 font-semibold">{c.sellerName}</td>
                      <td className="px-3.5 py-3">
                        <p className="font-medium">{c.clientName}</p>
                        <p className="text-[11px] text-muted-foreground">{c.contractNumber}</p>
                      </td>
                      <td className="px-3.5 py-3 tabular-nums">
                        {formatCompetenceLabel(c.competence)}
                      </td>
                      <td className="px-3.5 py-3 text-right tabular-nums">
                        {brl(c.baseAmountBrl, 2)}
                      </td>
                      <td className="px-3.5 py-3 text-right tabular-nums">{c.ratePct}%</td>
                      <td className="px-3.5 py-3 text-right font-semibold tabular-nums">
                        {brl(c.commissionBrl, 2)}
                      </td>
                      <td className="px-3.5 py-3">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            c.status === "pago"
                              ? "bg-success/15 text-success"
                              : "bg-warning/15 text-warning"
                          }`}
                        >
                          {c.status === "pago" ? "Pago" : "Pendente"}
                        </span>
                      </td>
                      <td className="px-3.5 py-3 text-right">
                        {c.status === "pendente" ? (
                          <button
                            type="button"
                            onClick={() => markCommissionPaid(c.id)}
                            className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-full border border-border bg-card px-2.5 text-[11px] font-medium hover:bg-accent"
                          >
                            <CheckCircle2 className="size-3 text-success" />
                            Marcar como paga
                          </button>
                        ) : (
                          <span className="text-[11px] text-muted-foreground">Liquidada</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
