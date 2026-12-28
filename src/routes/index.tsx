import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Download,
  ArrowRight,
  Bot,
  Sparkles,
  Workflow,
  GitCompare,
  SlidersHorizontal,
  Wallet,
  TrendingUp,
  Target,
  HeartHandshake,
  AlertTriangle,
  CheckCircle2,
  FolderKanban,
  Megaphone,
  Users,
  ArrowUpRight,
  DollarSign,
  MessageSquare,
  UserCheck,
  Clock,
  Cpu,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader, head } from "@/components/app/AppShell";
import { useAgencyOs } from "@/lib/agency-os/AgencyOsContext";
import { useAgencyCommercial } from "@/lib/agency-os/commercial/AgencyCommercialContext";
import { useAgencyOpsStage } from "@/lib/agency-os/operations/AgencyOpsStageContext";
import { useAgencyFinance } from "@/lib/agency-os/finance/AgencyFinanceContext";
import { calculateClientProfitability, calculateDreReport } from "@/lib/agency-os/finance/store";
import { useAgencyMarketing } from "@/lib/agency-os/marketing/AgencyMarketingContext";
import { calculateAgencyMarketingMetrics } from "@/lib/agency-os/marketing/store";
import { useAgencyRelationship } from "@/lib/agency-os/relationship/AgencyRelationshipContext";
import { calculateNpsSummary, evaluateClientHealth } from "@/lib/agency-os/relationship/store";
import { useAgencyIntelligence } from "@/lib/agency-os/intelligence/AgencyIntelligenceContext";
import { formatDateBr } from "@/lib/agency-os/store";
import { useAiOps } from "@/lib/ai/AiOpsContext";
import { useAutomation } from "@/lib/automation/AutomationContext";
import { exportRowsToCsv } from "@/lib/automation/store";
import { useCommercial } from "@/lib/commercial/CommercialContext";
import { isTaskOverdue } from "@/lib/commercial/store";
import { useTenant } from "@/lib/foundation/TenantContext";
import { getQuotaStatus } from "@/lib/foundation/rbac";
import { brl, dashboardByPeriod, periods, type DashboardPeriod } from "@/lib/mock-data";

export const Route = createFileRoute("/")({
  head: head("Painel", "Visão consolidada de vendas, atendimento, agentes de IA e operação."),
  component: Dashboard,
});

const tooltipStyle = {
  background: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: 12,
  fontSize: 12,
  boxShadow: "0 12px 30px oklch(0.08 0.03 240 / 45%)",
};

function Dashboard() {
  const { user, scope, state, activeOrganization, activePlan, activeOrgMembers } = useTenant();
  const { state: agencyOs, activeProfile, activeRoleConfig } = useAgencyOs();
  const { state: agencyCom } = useAgencyCommercial();
  const { state: agencyOpStage } = useAgencyOpsStage();
  const { state: agencyFin } = useAgencyFinance();
  const { state: agencyMkt } = useAgencyMarketing();
  const { state: agencyRel } = useAgencyRelationship();
  const { state: agencyIntel, predictive: agencyPredictive } = useAgencyIntelligence();
  const { deals, stages, tasks } = useCommercial();
  const { agents, conversations, pendingApprovalsCount } = useAiOps();
  const { workflows, unreadNotificationsCount } = useAutomation();

  const [agencyCompetence, setAgencyCompetence] = useState<"2026-12" | "2027-01" | "2027-02">(
    "2026-12",
  );
  const [period, setPeriod] = useState<DashboardPeriod>("7 dias");
  const [departmentFilter, setDepartmentFilter] = useState<"todos" | "Comercial" | "Atendimento">(
    "todos",
  );
  const [agentFilter, setAgentFilter] = useState<string>("todos");
  const [userFilter, setUserFilter] = useState<string>("todos");
  const [comparePeriods, setComparePeriods] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  type DashboardBlocks = {
    comercial: boolean;
    atendimento: boolean;
    graficos: boolean;
    agentes: boolean;
  };
  const [visibleBlocks, setVisibleBlocks] = useState<DashboardBlocks>(() => {
    if (typeof window === "undefined") {
      return { comercial: true, atendimento: true, graficos: true, agentes: true };
    }
    try {
      const raw = window.localStorage.getItem("ecossistema_ia.dashboard_blocks.v1");
      if (raw) return JSON.parse(raw) as DashboardBlocks;
    } catch {
      // ignore
    }
    return { comercial: true, atendimento: true, graficos: true, agentes: true };
  });

  const toggleBlock = (key: keyof DashboardBlocks) => {
    setVisibleBlocks((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (typeof window !== "undefined") {
        window.localStorage.setItem("ecossistema_ia.dashboard_blocks.v1", JSON.stringify(next));
      }
      return next;
    });
  };

  const snapshot = dashboardByPeriod[period];
  const firstName = user?.name.split(" ")[0] ?? "Olá";

  if (scope === "agency") {
    const activeAgencyUsers = agencyOs.users.filter((u) => u.status === "ativo").length;
    const activeAgencyDepts = agencyOs.departments.filter((d) => d.active).length;

    const finHoursCost = agencyOpStage.timeEntries
      .filter((te) => te.workDate.startsWith(agencyCompetence))
      .reduce((sum, te) => {
        const emp = agencyOpStage.employees.find((e) => e.name === te.employeeName);
        return sum + te.hours * (emp?.hourlyCostBrl ?? 55);
      }, 0);
    const finDre = calculateDreReport(agencyFin, agencyCompetence, finHoursCost);
    const profRows = calculateClientProfitability(
      agencyFin,
      agencyCompetence,
      agencyOpStage.timeEntries,
      agencyOpStage.employees,
      "proporcional_receita",
    );
    const finReceivedCash = agencyFin.receivables
      .filter((r) => !r.isMediaPassThrough && r.status !== "cancelado")
      .reduce((s, r) => s + r.paidAmountBrl, 0);
    const finPaidCash = agencyFin.payables
      .filter((p) => p.status !== "cancelado")
      .reduce((s, p) => s + p.paidAmountBrl, 0);
    const finCurrentCash = agencyFin.openingCashBalanceBrl + finReceivedCash - finPaidCash;
    const overdueReceivables = agencyFin.receivables.filter((r) => r.status === "vencido");
    const finOverdue = overdueReceivables.reduce(
      (s, r) => s + Math.max(0, r.amountBrl - r.paidAmountBrl),
      0,
    );

    const activeLeads = agencyCom.leads.filter((l) => l.status !== "arquivado");
    const highLeadsCount = activeLeads.filter((l) => l.priority === "alta").length;
    const pipelineRecurringMrr = agencyCom.opportunities.reduce(
      (s, o) => s + o.recurringValueBrl,
      0,
    );
    const openProposalsCount = agencyCom.proposals.filter(
      (p) => p.status === "enviada" || p.status === "em_negociacao",
    ).length;

    const activeProjects = agencyOpStage.projects.filter((p) => p.status === "em_andamento").length;
    const openOpTasks = agencyOpStage.tasks.filter(
      (t) => t.status !== "concluido" && t.status !== "cancelado",
    );
    const overdueOpTasks = openOpTasks.filter((t) => t.dueDate < "2026-12-27");
    const totalLoggedHours = Number(
      agencyOpStage.timeEntries.reduce((s, e) => s + e.hours, 0).toFixed(1),
    );
    const approvedDeliverables = agencyOpStage.deliverables.reduce((s, d) => s + d.approvedQty, 0);
    const contractedDeliverables = agencyOpStage.deliverables.reduce(
      (s, d) => s + d.contractedQty,
      0,
    );

    const mktMetrics = calculateAgencyMarketingMetrics(agencyMkt.campaigns);
    const pendingContents = agencyMkt.contents.filter(
      (c) => c.status === "aprovacao_cliente" || c.status === "revisao_interna",
    );

    const relNps = calculateNpsSummary(agencyRel.surveys);
    const relClientNames = Array.from(
      new Set([
        ...agencyCom.contracts.map((c) => c.clientName),
        ...agencyRel.meetings.map((m) => m.clientName),
        ...agencyRel.renewals.map((r) => r.clientName),
        ...profRows.map((p) => p.clientName),
      ]),
    );
    const relHealth = evaluateClientHealth({
      clientNames: relClientNames,
      referenceDate: "2026-12-27",
      relationship: agencyRel,
      tasks: agencyOpStage.tasks,
      receivables: agencyFin.receivables,
      contracts: agencyCom.contracts,
    });
    const attentionClients = relHealth.filter((h) => h.healthLevel !== "saudavel");
    const unansweredRequests = agencyRel.requests.filter((r) => r.status === "aberta");

    // Prioridades acionáveis do dia (100% reais)
    type PriorityAlert = {
      id: string;
      severity: "alta" | "media";
      category: string;
      title: string;
      detail: string;
      to: "/relacionamento" | "/financeiro" | "/marketing-agencia" | "/operacional" | "/comercial";
      cta: string;
    };
    const priorityAlerts: PriorityAlert[] = [
      ...attentionClients.slice(0, 2).map((c) => ({
        id: `health-${c.clientName}`,
        severity: c.healthLevel === "critico" ? ("alta" as const) : ("media" as const),
        category: "Retenção",
        title: `${c.clientName} · Saúde ${c.healthScore}%`,
        detail: c.signals
          .map((s) => s.label)
          .slice(0, 2)
          .join(" · "),
        to: "/relacionamento" as const,
        cta: "Tratar risco",
      })),
      ...overdueReceivables.slice(0, 2).map((r) => ({
        id: `ovd-${r.id}`,
        severity: "alta" as const,
        category: "Financeiro",
        title: `Fatura vencida · ${r.clientName}`,
        detail: `${brl(r.amountBrl - r.paidAmountBrl, 2)} · Venc. ${formatDateBr(r.dueDate)}`,
        to: "/financeiro" as const,
        cta: "Regularizar",
      })),
      ...pendingContents.slice(0, 1).map((c) => ({
        id: `cnt-${c.id}`,
        severity: "media" as const,
        category: "Marketing",
        title: `Aprovação pendente · ${c.clientName ?? "Agência"}`,
        detail: c.title,
        to: "/marketing-agencia" as const,
        cta: "Revisar peça",
      })),
      ...overdueOpTasks.slice(0, 1).map((t) => ({
        id: `tsk-${t.id}`,
        severity: "alta" as const,
        category: "Operacional",
        title: `Tarefa atrasada · ${t.clientName}`,
        detail: `${t.title} (prazo ${formatDateBr(t.dueDate)})`,
        to: "/operacional" as const,
        cta: "Ver tarefa",
      })),
      ...unansweredRequests.slice(0, 1).map((req) => ({
        id: `req-${req.id}`,
        severity: "media" as const,
        category: "Portal",
        title: `Solicitação sem resposta · ${req.clientName}`,
        detail: req.title,
        to: "/relacionamento" as const,
        cta: "Responder",
      })),
    ].slice(0, 5);

    // Funil comercial consolidado
    const funnelRows = agencyCom.stages
      .filter((st) => st.enabled && st.kind === "open")
      .map((st) => {
        const items = agencyCom.opportunities.filter((o) => o.stageId === st.id);
        return {
          id: st.id,
          name: st.name,
          count: items.length,
          mrr: items.reduce((s, o) => s + o.recurringValueBrl, 0),
        };
      })
      .filter((r) => r.count > 0 || r.name === "Novo lead" || r.name === "Proposta enviada")
      .slice(0, 6);
    const maxFunnelCount = Math.max(1, ...funnelRows.map((r) => r.count));

    // Tabela executiva unificada: Rentabilidade × Saúde do Cliente
    const clientSummaryRows = relClientNames.map((clientName) => {
      const prof = profRows.find((p) => p.clientName === clientName);
      const health = relHealth.find((h) => h.clientName === clientName);
      return {
        clientName,
        ownRevenueBrl: prof?.ownRevenueBrl ?? 0,
        marginPct: prof?.marginPct ?? 0,
        belowTarget: prof?.belowTarget ?? false,
        latestNps: health?.latestNps,
        healthScore: health?.healthScore ?? 100,
        healthLevel: health?.healthLevel ?? "saudavel",
      };
    });

    const marginProgressPct = Math.min(
      100,
      Math.max(
        0,
        agencyFin.targetMarginPct > 0
          ? Math.round((finDre.operatingMarginPct / agencyFin.targetMarginPct) * 100)
          : 0,
      ),
    );

    const profileSubtitle: Record<typeof activeProfile, string> = {
      proprietario: "Visão consolidada de receita, caixa, pipeline, operação e retenção.",
      administrador: "Governança estrutural da agência, equipe, permissões e auditoria.",
      gestor_comercial: "Acompanhamento de prospecção, funil comercial, propostas e contratos.",
      vendedor: "Foco em oportunidades em negociação e metas de fechamento.",
      gestor_marketing: "Aquisição da agência, ROI por canal e calendário dos clientes.",
      gestor_operacional: "Projetos ativos, entregas recorrentes, horas e capacidade da equipe.",
      colaborador: "Demandas em produção, prazos e entregas sob responsabilidade.",
      financeiro: "Receita própria, fluxo de caixa, DRE, inadimplência e rentabilidade.",
      cliente: "Visão resumida de acompanhamento do ambiente contratado.",
    };

    const handleExportAgencyCsv = () => {
      const csv = exportRowsToCsv(
        ["Área", "Indicador", "Valor", "Competência"],
        [
          ["Financeiro", "Receita Própria", finDre.grossOwnRevenueBrl.toFixed(2), agencyCompetence],
          [
            "Financeiro",
            "Resultado Operacional DRE",
            finDre.operatingResultBrl.toFixed(2),
            agencyCompetence,
          ],
          [
            "Financeiro",
            "Margem Operacional (%)",
            `${finDre.operatingMarginPct}%`,
            agencyCompetence,
          ],
          ["Financeiro", "Caixa Atual", finCurrentCash.toFixed(2), agencyCompetence],
          ["Financeiro", "Inadimplência", finOverdue.toFixed(2), agencyCompetence],
          ["Comercial", "Oportunidades Abertas", agencyCom.opportunities.length, agencyCompetence],
          ["Comercial", "MRR em Pipeline", pipelineRecurringMrr.toFixed(2), agencyCompetence],
          [
            "Marketing",
            "Leads Agência / CPL",
            `${mktMetrics.totalLeads} / ${mktMetrics.cplBrl.toFixed(2)}`,
            agencyCompetence,
          ],
          ["Marketing", "ROI Agência (%)", `${mktMetrics.roiPct}%`, agencyCompetence],
          ["Relacionamento", "Índice NPS", relNps.npsIndex, agencyCompetence],
          ["Relacionamento", "Clientes em Atenção", attentionClients.length, agencyCompetence],
          [
            "Preditiva",
            "MRR em Risco de Churn",
            agencyPredictive.mrrAtChurnRiskBrl.toFixed(2),
            agencyCompetence,
          ],
        ],
      );
      if (typeof window !== "undefined") {
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `resumo-executivo-${agencyCompetence}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
      }
      toast.success(`Resumo executivo (${agencyCompetence}) exportado em CSV`);
    };

    return (
      <>
        <PageHeader
          title={`Olá, ${firstName}`}
          description={`${agencyOs.agency.name} · ${activeRoleConfig.label} — ${profileSubtitle[activeProfile]}`}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Competência do Dashboard"
                value={agencyCompetence}
                onChange={(e) =>
                  setAgencyCompetence(e.target.value as "2026-12" | "2027-01" | "2027-02")
                }
                className="h-9 rounded-full border border-border bg-card px-3.5 text-xs font-medium outline-hidden focus:border-ring"
              >
                <option value="2026-12">Competência Dez/2026</option>
                <option value="2027-01">Competência Jan/2027</option>
                <option value="2027-02">Competência Fev/2027</option>
              </select>
              <button
                type="button"
                onClick={handleExportAgencyCsv}
                className="flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-xs font-medium transition-colors hover:bg-accent"
              >
                <Download className="size-3.5 text-primary" />
                Exportar CSV
              </button>
              <Link
                to="/inteligencia-agencia"
                search={{ tab: "assistentes" }}
                className="pill-primary flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-95"
              >
                <Sparkles className="size-3.5" />
                Assistente Executivo IA
              </Link>
            </div>
          }
        />

        <section className="space-y-5">
          {/* 4 KPIs Executivos Principais */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Link
              to="/financeiro"
              search={{ tab: "dre" }}
              className="ocean-card group flex flex-col justify-between rounded-2xl border border-border p-4 transition-all hover:border-primary/40"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Receita Própria ({agencyCompetence})
                </span>
                <div className="grid size-8 place-items-center rounded-lg bg-primary/15 text-primary">
                  <TrendingUp className="size-4" />
                </div>
              </div>
              <div className="mt-2">
                <p className="text-2xl font-bold tracking-tight tabular-nums">
                  {brl(finDre.grossOwnRevenueBrl, 2)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Resultado DRE:{" "}
                  <strong
                    className={finDre.operatingResultBrl >= 0 ? "text-success" : "text-destructive"}
                  >
                    {brl(finDre.operatingResultBrl, 2)} ({finDre.operatingMarginPct}%)
                  </strong>
                </p>
              </div>
              <div className="mt-3">
                <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                  <span>Margem vs meta ({agencyFin.targetMarginPct}%)</span>
                  <span className="tabular-nums font-medium">{finDre.operatingMarginPct}%</span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${marginProgressPct}%` }}
                  />
                </div>
              </div>
            </Link>

            <Link
              to="/financeiro"
              search={{ tab: "receber" }}
              className="ocean-card group flex flex-col justify-between rounded-2xl border border-border p-4 transition-all hover:border-primary/40"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Caixa Atual
                </span>
                <div className="grid size-8 place-items-center rounded-lg bg-success/15 text-success">
                  <Wallet className="size-4" />
                </div>
              </div>
              <div className="mt-2">
                <p className="text-2xl font-bold tracking-tight tabular-nums">
                  {brl(finCurrentCash, 2)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Recebido: <strong className="text-foreground">{brl(finReceivedCash)}</strong> ·
                  Ponto eq. {brl(finDre.breakEvenRevenueBrl)}
                </p>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-2 text-[11px]">
                <span className="text-muted-foreground">Inadimplência</span>
                <span
                  className={`font-semibold tabular-nums ${
                    finOverdue > 0 ? "text-destructive" : "text-success"
                  }`}
                >
                  {finOverdue > 0 ? brl(finOverdue, 2) : "Zerada"}
                </span>
              </div>
            </Link>

            <Link
              to="/comercial"
              search={{ tab: "crm" }}
              className="ocean-card group flex flex-col justify-between rounded-2xl border border-border p-4 transition-all hover:border-primary/40"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Pipeline Comercial
                </span>
                <div className="grid size-8 place-items-center rounded-lg bg-chart-1/15 text-chart-1">
                  <Target className="size-4" />
                </div>
              </div>
              <div className="mt-2">
                <p className="text-2xl font-bold tracking-tight tabular-nums">
                  {brl(pipelineRecurringMrr)}
                  <span className="text-xs font-medium text-muted-foreground">/mês</span>
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  <strong>{agencyCom.opportunities.length}</strong> oportunidade(s) ·{" "}
                  <strong>{openProposalsCount}</strong> proposta(s) aberta(s)
                </p>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-2 text-[11px]">
                <span className="text-muted-foreground">Leads em prospecção</span>
                <span className="font-semibold text-primary">
                  {activeLeads.length} ({highLeadsCount} quentes)
                </span>
              </div>
            </Link>

            <Link
              to="/relacionamento"
              search={{ tab: "retencao" }}
              className="ocean-card group flex flex-col justify-between rounded-2xl border border-border p-4 transition-all hover:border-primary/40"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Retenção & NPS
                </span>
                <div className="grid size-8 place-items-center rounded-lg bg-warning/15 text-warning">
                  <HeartHandshake className="size-4" />
                </div>
              </div>
              <div className="mt-2">
                <p className="text-2xl font-bold tracking-tight tabular-nums">
                  NPS {relNps.npsIndex}
                  <span className="ml-2 text-xs font-medium text-muted-foreground">
                    ({relNps.avgScore}/10)
                  </span>
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  <strong className={attentionClients.length > 0 ? "text-warning" : "text-success"}>
                    {attentionClients.length} cliente(s) em atenção
                  </strong>{" "}
                  de {relHealth.length} monitorados
                </p>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-border/60 pt-2 text-[11px]">
                <span className="text-muted-foreground">MRR em risco</span>
                <span
                  className={`font-semibold tabular-nums ${
                    agencyPredictive.mrrAtChurnRiskBrl > 0 ? "text-destructive" : "text-success"
                  }`}
                >
                  {brl(agencyPredictive.mrrAtChurnRiskBrl, 2)}
                </span>
              </div>
            </Link>
          </div>

          {/* Linha 1: Projeção Financeira 90 dias (7 cols) + Prioridades de Hoje (5 cols) */}
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="ocean-card rounded-2xl border border-border p-4 lg:col-span-7">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold">Projeção de Receita & Caixa (90 dias)</h3>
                  <p className="text-[11px] text-muted-foreground">
                    MRR contratado ({brl(agencyPredictive.currentMrrBrl)}) + pipeline ponderado (+
                    {brl(agencyPredictive.weightedPipelineMrrBrl)}/mês) − risco de churn.
                  </p>
                </div>
                <Link
                  to="/inteligencia-agencia"
                  search={{ tab: "preditiva" }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  Ver análise completa
                  <ArrowUpRight className="size-3.5" />
                </Link>
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={agencyPredictive.forecastMonths}
                    margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="monthLabel" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip contentStyle={tooltipStyle} cursor={false} />
                    <Bar
                      dataKey="conservativeRevenueBrl"
                      name="Conservador (R$)"
                      fill="var(--destructive)"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="baseRevenueBrl"
                      name="Receita Base (R$)"
                      fill="var(--chart-1)"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="projectedCashBrl"
                      name="Caixa Projetado (R$)"
                      fill="var(--chart-2)"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-[11px] text-muted-foreground">
                <span>
                  Repasse de mídia (excluído da receita própria):{" "}
                  <strong className="text-foreground">{brl(finDre.mediaPassThroughBrl)}</strong>
                </span>
                <span>
                  Custos diretos + horas equipe:{" "}
                  <strong className="text-foreground">{brl(finDre.directCostsBrl, 2)}</strong>
                </span>
              </div>
            </div>

            <div className="ocean-card flex flex-col rounded-2xl border border-border p-4 lg:col-span-5">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold">Requer sua atenção hoje</h3>
                  <p className="text-[11px] text-muted-foreground">
                    Alertas prioritários consolidados de todos os departamentos.
                  </p>
                </div>
                <span className="rounded-full bg-warning/15 px-2.5 py-0.5 text-[11px] font-semibold text-warning tabular-nums">
                  {priorityAlerts.length} item(ns)
                </span>
              </div>

              {priorityAlerts.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border p-6 text-center">
                  <CheckCircle2 className="size-7 text-success" />
                  <p className="mt-2 text-xs font-semibold">Operação sem pendências críticas</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    Nenhuma fatura vencida, tarefa atrasada ou cliente crítico no momento.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border/70 text-xs">
                  {priorityAlerts.map((alert) => (
                    <div key={alert.id} className="flex items-start justify-between gap-3 py-2.5">
                      <div className="flex min-w-0 items-start gap-2">
                        <AlertTriangle
                          className={`mt-0.5 size-3.5 shrink-0 ${
                            alert.severity === "alta" ? "text-destructive" : "text-warning"
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                              {alert.category}
                            </span>
                            <p className="truncate font-semibold">{alert.title}</p>
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                            {alert.detail}
                          </p>
                        </div>
                      </div>
                      <Link
                        to={alert.to}
                        className="shrink-0 rounded-full border border-border bg-background px-2.5 py-1 text-[11px] font-medium transition-colors hover:border-primary/40 hover:bg-accent"
                      >
                        {alert.cta}
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Linha 2: Funil Comercial & Aquisição (5 cols) + Rentabilidade & Saúde por Cliente (7 cols) */}
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="ocean-card rounded-2xl border border-border p-4 lg:col-span-5">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold">Funil Comercial & Aquisição</h3>
                  <p className="text-[11px] text-muted-foreground">
                    Distribuição das oportunidades ativas por etapa do CRM.
                  </p>
                </div>
                <Link
                  to="/comercial"
                  search={{ tab: "crm" }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  Abrir CRM
                  <ArrowUpRight className="size-3.5" />
                </Link>
              </div>

              <div className="space-y-2.5 text-xs">
                {funnelRows.map((row) => {
                  const pct = Math.max(8, Math.round((row.count / maxFunnelCount) * 100));
                  return (
                    <div key={row.id} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-medium">{row.name}</span>
                        <span className="tabular-nums text-muted-foreground">
                          <strong className="text-foreground">{row.count}</strong> · {brl(row.mrr)}
                          /mês
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                        <div
                          className="h-full rounded-full bg-primary transition-all"
                          style={{ width: `${row.count > 0 ? pct : 0}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-border/70 bg-secondary/35 p-2.5 text-center text-xs">
                <div>
                  <p className="font-bold tabular-nums">{mktMetrics.totalLeads}</p>
                  <p className="text-[10px] text-muted-foreground">
                    Leads (CPL {brl(mktMetrics.cplBrl, 2)})
                  </p>
                </div>
                <div>
                  <p className="font-bold tabular-nums">{brl(mktMetrics.cacBrl)}</p>
                  <p className="text-[10px] text-muted-foreground">CAC Agência</p>
                </div>
                <div>
                  <p className="font-bold tabular-nums text-success">{mktMetrics.roiPct}%</p>
                  <p className="text-[10px] text-muted-foreground">ROI Aquisição</p>
                </div>
              </div>
            </div>

            <div className="ocean-card overflow-hidden rounded-2xl border border-border p-4 lg:col-span-7">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold">Rentabilidade & Saúde por Cliente</h3>
                  <p className="text-[11px] text-muted-foreground">
                    Receita própria, margem líquida (com horas apontadas), NPS e nível de retenção.
                  </p>
                </div>
                <Link
                  to="/operacional"
                  search={{ tab: "ficha360" }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  Ficha 360°
                  <ArrowUpRight className="size-3.5" />
                </Link>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border text-[11px] text-muted-foreground">
                    <tr>
                      <th className="py-2 font-semibold">Cliente</th>
                      <th className="py-2 text-right font-semibold">Receita Própria</th>
                      <th className="py-2 text-right font-semibold">Margem</th>
                      <th className="py-2 text-right font-semibold">NPS</th>
                      <th className="py-2 text-right font-semibold">Saúde</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {clientSummaryRows.map((row) => (
                      <tr key={row.clientName} className="hover:bg-accent/25">
                        <td className="py-2.5 font-semibold">{row.clientName}</td>
                        <td className="py-2.5 text-right tabular-nums">
                          {brl(row.ownRevenueBrl, 2)}
                        </td>
                        <td className="py-2.5 text-right">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                              row.belowTarget
                                ? "bg-destructive/15 text-destructive"
                                : "bg-success/15 text-success"
                            }`}
                          >
                            {row.marginPct}%
                          </span>
                        </td>
                        <td className="py-2.5 text-right tabular-nums text-muted-foreground">
                          {row.latestNps !== undefined ? `${row.latestNps}/10` : "—"}
                        </td>
                        <td className="py-2.5 text-right">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                              row.healthLevel === "critico"
                                ? "bg-destructive/15 text-destructive"
                                : row.healthLevel === "atencao"
                                  ? "bg-warning/15 text-warning"
                                  : "bg-success/15 text-success"
                            }`}
                          >
                            {row.healthScore}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Linha 3: Pulso dos Departamentos (compacto, 4 cartões limpos) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Link
              to="/operacional"
              className="flex items-center justify-between rounded-xl border border-border bg-card/80 p-3.5 text-xs transition-colors hover:border-primary/40"
            >
              <div className="flex items-center gap-3">
                <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-secondary text-primary">
                  <FolderKanban className="size-4" />
                </div>
                <div>
                  <p className="font-semibold">Operacional</p>
                  <p className="text-[11px] text-muted-foreground">
                    {activeProjects} projeto(s) · {totalLoggedHours}h · {approvedDeliverables}/
                    {contractedDeliverables} entregas
                  </p>
                </div>
              </div>
              <ArrowRight className="size-3.5 text-muted-foreground" />
            </Link>

            <Link
              to="/marketing-agencia"
              className="flex items-center justify-between rounded-xl border border-border bg-card/80 p-3.5 text-xs transition-colors hover:border-primary/40"
            >
              <div className="flex items-center gap-3">
                <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-secondary text-primary">
                  <Megaphone className="size-4" />
                </div>
                <div>
                  <p className="font-semibold">Marketing</p>
                  <p className="text-[11px] text-muted-foreground">
                    {agencyMkt.campaigns.length} campanhas · {pendingContents.length} p/ aprovação
                  </p>
                </div>
              </div>
              <ArrowRight className="size-3.5 text-muted-foreground" />
            </Link>

            <Link
              to="/inteligencia-agencia"
              className="flex items-center justify-between rounded-xl border border-border bg-card/80 p-3.5 text-xs transition-colors hover:border-primary/40"
            >
              <div className="flex items-center gap-3">
                <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-secondary text-primary">
                  <Bot className="size-4" />
                </div>
                <div>
                  <p className="font-semibold">Inteligência & IA</p>
                  <p className="text-[11px] text-muted-foreground">
                    7 assistentes · {agencyIntel.automationRules.filter((r) => r.enabled).length}{" "}
                    automações ativas
                  </p>
                </div>
              </div>
              <ArrowRight className="size-3.5 text-muted-foreground" />
            </Link>

            <Link
              to="/administracao"
              className="flex items-center justify-between rounded-xl border border-border bg-card/80 p-3.5 text-xs transition-colors hover:border-primary/40"
            >
              <div className="flex items-center gap-3">
                <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-secondary text-primary">
                  <Users className="size-4" />
                </div>
                <div>
                  <p className="font-semibold">Equipe & Governança</p>
                  <p className="text-[11px] text-muted-foreground">
                    {activeAgencyUsers} usuários · {activeAgencyDepts} deptos ·{" "}
                    {state.organizations.length} empresas
                  </p>
                </div>
              </div>
              <ArrowRight className="size-3.5 text-muted-foreground" />
            </Link>
          </div>
        </section>
      </>
    );
  }

  // Real computed metrics from live organization stores (filtered by user when selected)
  const scopedDeals =
    userFilter === "todos" ? deals : deals.filter((d) => d.ownerName === userFilter);
  const scopedTasks =
    userFilter === "todos" ? tasks : tasks.filter((t) => t.assigneeName === userFilter);
  const scopedConversations =
    userFilter === "todos"
      ? conversations
      : conversations.filter((c) => c.assigneeName === userFilter);

  const wonStageIds = new Set(stages.filter((s) => s.kind === "won").map((s) => s.id));
  const lostStageIds = new Set(stages.filter((s) => s.kind === "lost").map((s) => s.id));
  const wonCount = scopedDeals.filter((d) => wonStageIds.has(d.id ? d.stageId : "")).length;
  const lostCount = scopedDeals.filter((d) => lostStageIds.has(d.stageId)).length;
  const openDeals = scopedDeals.filter(
    (d) => !wonStageIds.has(d.stageId) && !lostStageIds.has(d.stageId),
  );
  const openValue = openDeals.reduce((sum, d) => sum + d.value, 0);
  const conversionRate =
    scopedDeals.length > 0 ? `${Math.round((wonCount / scopedDeals.length) * 100)}%` : "0%";

  const openConvs = scopedConversations.filter(
    (c) => c.status !== "Resolvida" && c.status !== "Encerrada",
  );
  const handoffConvs = scopedConversations.filter(
    (c) => c.status === "Aguardando humano" || c.status === "Em atendimento humano",
  );
  const handoffPct =
    scopedConversations.length > 0
      ? `${Math.round((handoffConvs.length / scopedConversations.length) * 100)}%`
      : "0%";

  const pendingTasks = scopedTasks.filter(
    (t) => t.status !== "concluida" && t.status !== "cancelada",
  ).length;
  const overdueTasks = scopedTasks.filter((t) => isTaskOverdue(t)).length;
  const totalWorkflowRuns = workflows.reduce((s, w) => s + w.runs, 0);

  const visibleAgents = agents.filter((a) => {
    if (departmentFilter !== "todos" && a.department !== departmentFilter) return false;
    if (agentFilter !== "todos" && a.id !== agentFilter) return false;
    return true;
  });
  const totalAgentCost = visibleAgents.reduce((s, a) => s + a.costBrl, 0);
  const totalAgentRuns = visibleAgents.reduce((s, a) => s + a.runs, 0);
  const hasChartData = totalAgentRuns > 0 || scopedDeals.length > 0;
  const liveScaleExec = Math.max(0.15, totalAgentRuns / 5000);
  const liveScaleLeads = Math.max(0.2, scopedDeals.length / 8);
  const dynamicSeries = snapshot.series.map((pt) => ({
    ...pt,
    execucoes: Math.max(1, Math.round(pt.execucoes * liveScaleExec)),
    execucoesAnterior: Math.max(1, Math.round(pt.execucoes * liveScaleExec * 0.84)),
    leads: Math.max(0, Math.round(pt.leads * liveScaleLeads)),
  }));
  const userFilterOptions = Array.from(
    new Set([
      ...activeOrgMembers.filter((m) => m.status !== "revoked").map((m) => m.name),
      ...deals.map((d) => d.ownerName),
      ...tasks.map((t) => t.assigneeName),
    ]),
  );
  const quota =
    activeOrganization && activePlan
      ? getQuotaStatus(
          activeOrganization.usedAiExecutions,
          activePlan.monthlyAiExecutions + activeOrganization.extraAiExecutions,
        )
      : null;

  const handleExportCsv = () => {
    const csv = exportRowsToCsv(
      ["Bloco", "Indicador", "Valor", "Período"],
      [
        ["Comercial", "Oportunidades totais", deals.length, period],
        ["Comercial", "Oportunidades em aberto", openDeals.length, period],
        ["Comercial", "Valor em funil (BRL)", openValue, period],
        ["Comercial", "Ganhos / Perdidos", `${wonCount} / ${lostCount}`, period],
        ["Atendimento", "Conversas totais", conversations.length, period],
        ["Atendimento", "Conversas abertas", openConvs.length, period],
        ["Atendimento", "Transferidas humano", handoffPct, period],
        ["Operacional", "Tarefas pendentes", pendingTasks, period],
        ["Operacional", "Tarefas atrasadas", overdueTasks, period],
        ["Operacional", "Aprovações pendentes", pendingApprovalsCount, period],
        ["Operacional", "Automações executadas", totalWorkflowRuns, period],
        ["IA", "Custo estimado agentes (BRL)", totalAgentCost.toFixed(2), period],
      ],
    );
    if (typeof window !== "undefined") {
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `painel-${activeOrganization?.id ?? "empresa"}-${period.replace(/\s+/g, "-")}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    }
    toast.success(`Indicadores (${period}) exportados em CSV`);
  };

  return (
    <>
      <PageHeader
        title={`Bom dia, ${firstName}`}
        description={
          activeOrganization
            ? `Indicadores ao vivo de ${activeOrganization.tradeName} · clique em um cartão para detalhar.`
            : "Veja como sua operação está performando hoje."
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-full border border-border bg-sidebar/80 p-0.5">
              {periods.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-all ${
                    p === period
                      ? "pill-primary bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
            <Link
              to="/relatorios"
              className="flex h-8 items-center gap-1.5 rounded-full border border-border bg-card/80 px-3 text-xs font-medium transition-colors hover:bg-accent"
            >
              Relatórios
            </Link>
            <button
              type="button"
              onClick={handleExportCsv}
              className="flex h-8 items-center gap-1.5 rounded-full border border-border bg-card/80 px-3 text-xs font-medium transition-colors hover:bg-accent"
            >
              <Download className="size-3.5 text-primary" />
              <span className="hidden sm:inline">CSV</span>
            </button>
          </div>
        }
      />

      <section className="space-y-5">
        {/* Barra de filtros dedicada + controles de visualização */}
        <div className="ocean-card flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filtrar departamento"
              value={departmentFilter}
              onChange={(e) =>
                setDepartmentFilter(e.target.value as "todos" | "Comercial" | "Atendimento")
              }
              className="h-8 rounded-full border border-border bg-background/70 px-3 text-xs outline-hidden focus:border-ring"
            >
              <option value="todos">Todos departamentos</option>
              <option value="Comercial">Comercial</option>
              <option value="Atendimento">Atendimento</option>
            </select>
            <select
              aria-label="Filtrar usuário"
              value={userFilter}
              onChange={(e) => setUserFilter(e.target.value)}
              className="h-8 rounded-full border border-border bg-background/70 px-3 text-xs outline-hidden focus:border-ring"
            >
              <option value="todos">Todos usuários</option>
              {userFilterOptions.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
            <select
              aria-label="Filtrar agente"
              value={agentFilter}
              onChange={(e) => setAgentFilter(e.target.value)}
              className="h-8 rounded-full border border-border bg-background/70 px-3 text-xs outline-hidden focus:border-ring"
            >
              <option value="todos">Todos agentes</option>
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setComparePeriods((v) => !v)}
              className={`flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors ${
                comparePeriods
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-border bg-background/70 text-muted-foreground hover:bg-accent hover:text-foreground"
              }`}
            >
              <GitCompare className="size-3.5" />
              Comparar
            </button>
            <button
              type="button"
              onClick={() => setCustomizeOpen((v) => !v)}
              className={`flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors ${
                customizeOpen
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-border bg-background/70 text-muted-foreground hover:bg-accent hover:text-foreground"
              }`}
            >
              <SlidersHorizontal className="size-3.5" />
              <span>Personalizar</span>
            </button>
          </div>
        </div>

        {customizeOpen && (
          <div className="ocean-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs">
            <span className="font-semibold text-foreground">Blocos visíveis no Painel:</span>
            <div className="flex flex-wrap items-center gap-3">
              {(
                [
                  ["comercial", "Comercial"],
                  ["atendimento", "Atendimento & IA"],
                  ["graficos", "Gráficos"],
                  ["agentes", "Agentes & Operacional"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={visibleBlocks[key]}
                    onChange={() => toggleBlock(key)}
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        {/* Faixa compacta de Pulso Operacional (substitui o hero gigante) */}
        <div className="ocean-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border-chart-1/25 bg-chart-1/8 px-4 py-3 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary-foreground pill-primary">
              <Sparkles className="size-2.5" /> Ao vivo
            </span>
            <p className="text-muted-foreground">
              <strong className="text-foreground">{agents.length} agente(s)</strong> ativo(s) ·{" "}
              <strong className="text-foreground">{openDeals.length} oportunidade(s)</strong> (
              <span className="font-semibold text-success">{brl(openValue)}</span>) ·{" "}
              <strong className="text-foreground">{openConvs.length} conversa(s)</strong> aberta(s)
              ·{" "}
              <span className="inline-flex items-center gap-1 text-chart-1">
                <Workflow className="size-3" />
                {totalWorkflowRuns.toLocaleString("pt-BR")} fluxos
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/agentes"
              className="pill-primary inline-flex h-7 items-center gap-1 rounded-full bg-primary px-3 text-[11px] font-semibold text-primary-foreground transition-opacity hover:opacity-95"
            >
              Explorar agentes
              <ArrowRight className="size-3" />
            </Link>
            <Link
              to="/crm"
              className="inline-flex h-7 items-center rounded-full border border-border bg-background/70 px-3 text-[11px] font-medium hover:bg-accent"
            >
              Funil CRM
            </Link>
            <Link
              to="/atendimento"
              className="inline-flex h-7 items-center rounded-full border border-border bg-background/70 px-3 text-[11px] font-medium hover:bg-accent"
            >
              Atendimento
            </Link>
          </div>
        </div>

        {visibleBlocks.comercial &&
          (departmentFilter === "todos" || departmentFilter === "Comercial") && (
            <Group title="Comercial">
              <Link
                to="/crm"
                className="ocean-card group rounded-2xl p-4 transition-colors hover:border-primary/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    Oportunidades Totais
                  </span>
                  <span className="flex size-7 items-center justify-center rounded-lg bg-primary/15 text-primary">
                    <Target className="size-3.5" />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
                  {scopedDeals.length}
                </p>
                <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                  <span className="font-medium text-success">{wonCount} ganho(s)</span> ·{" "}
                  {comparePeriods ? "+16% vs período ant." : `${lostCount} perdido(s)`}
                </p>
              </Link>

              <Link
                to="/crm"
                className="ocean-card group rounded-2xl p-4 transition-colors hover:border-primary/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    Em Aberto no Funil
                  </span>
                  <span className="flex size-7 items-center justify-center rounded-lg bg-success/15 text-success">
                    <DollarSign className="size-3.5" />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
                  {openDeals.length}
                </p>
                <p className="mt-1 text-xs font-medium text-success tabular-nums">
                  {comparePeriods ? `${brl(openValue)} (+12% vs ant.)` : brl(openValue)}
                </p>
              </Link>

              <Link
                to="/crm"
                className="ocean-card group rounded-2xl p-4 transition-colors hover:border-primary/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    Taxa de Conversão
                  </span>
                  <span className="flex size-7 items-center justify-center rounded-lg bg-chart-1/15 text-chart-1">
                    <TrendingUp className="size-3.5" />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
                  {conversionRate}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {comparePeriods ? `+4 p.p. vs ${period} ant.` : `Período ${period}`}
                </p>
              </Link>

              <Link
                to="/tarefas"
                className="ocean-card group rounded-2xl p-4 transition-colors hover:border-primary/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    Tarefas Atrasadas
                  </span>
                  <span
                    className={`flex size-7 items-center justify-center rounded-lg ${
                      overdueTasks > 0
                        ? "bg-destructive/15 text-destructive"
                        : "bg-success/15 text-success"
                    }`}
                  >
                    <AlertTriangle className="size-3.5" />
                  </span>
                </div>
                <p
                  className={`mt-2 text-2xl font-bold tracking-tight tabular-nums ${
                    overdueTasks > 0 ? "text-destructive" : "text-success"
                  }`}
                >
                  {overdueTasks}
                </p>
                <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                  {pendingTasks} pendente(s) no total
                </p>
              </Link>
            </Group>
          )}

        {visibleBlocks.atendimento &&
          (departmentFilter === "todos" || departmentFilter === "Atendimento") && (
            <Group title="Atendimento & IA">
              <Link
                to="/atendimento"
                className="ocean-card group rounded-2xl p-4 transition-colors hover:border-primary/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    Conversas na Caixa
                  </span>
                  <span className="flex size-7 items-center justify-center rounded-lg bg-chart-1/15 text-chart-1">
                    <MessageSquare className="size-3.5" />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
                  {scopedConversations.length}
                </p>
                <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                  {comparePeriods
                    ? `${openConvs.length} aberta(s) · +19% vs ant.`
                    : `${openConvs.length} em aberto`}
                </p>
              </Link>

              <Link
                to="/atendimento"
                className="ocean-card group rounded-2xl p-4 transition-colors hover:border-primary/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    Transbordo Humano
                  </span>
                  <span className="flex size-7 items-center justify-center rounded-lg bg-primary/15 text-primary">
                    <UserCheck className="size-3.5" />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{handoffPct}</p>
                <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                  {handoffConvs.length} conversa(s) transferida(s)
                </p>
              </Link>

              <Link
                to="/agentes"
                className="ocean-card group rounded-2xl p-4 transition-colors hover:border-primary/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    Aprovações Pendentes
                  </span>
                  <span
                    className={`flex size-7 items-center justify-center rounded-lg ${
                      pendingApprovalsCount > 0
                        ? "bg-warning/15 text-warning"
                        : "bg-success/15 text-success"
                    }`}
                  >
                    <Clock className="size-3.5" />
                  </span>
                </div>
                <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
                  {pendingApprovalsCount}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">Fila de revisão humana</p>
              </Link>

              <Link
                to="/configuracoes"
                className="ocean-card group rounded-2xl p-4 transition-colors hover:border-primary/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    Cota Mensal de IA
                  </span>
                  <span
                    className={`flex size-7 items-center justify-center rounded-lg ${
                      quota?.level === "blocked_100"
                        ? "bg-destructive/15 text-destructive"
                        : quota?.level === "warning_80"
                          ? "bg-warning/15 text-warning"
                          : "bg-success/15 text-success"
                    }`}
                  >
                    <Cpu className="size-3.5" />
                  </span>
                </div>
                <p
                  className={`mt-2 text-2xl font-bold tracking-tight tabular-nums ${
                    quota?.level === "blocked_100"
                      ? "text-destructive"
                      : quota?.level === "warning_80"
                        ? "text-warning"
                        : "text-foreground"
                  }`}
                >
                  {quota ? `${quota.percent}%` : "—"}
                </p>
                {quota && (
                  <div className="mt-1.5 space-y-1">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                      <div
                        className={`h-full rounded-full transition-all ${
                          quota.level === "blocked_100"
                            ? "bg-destructive"
                            : quota.level === "warning_80"
                              ? "bg-warning"
                              : "bg-chart-1"
                        }`}
                        style={{ width: `${Math.min(100, quota.percent)}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-muted-foreground tabular-nums">
                      {quota.used.toLocaleString("pt-BR")} / {quota.limit.toLocaleString("pt-BR")}
                    </p>
                  </div>
                )}
              </Link>
            </Group>
          )}

        {visibleBlocks.graficos && (
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="ocean-card rounded-2xl p-4 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold">Execuções de agentes</h3>
                  <p className="text-[11px] text-muted-foreground">
                    Últimos {period}
                    {comparePeriods ? " (comparado ao período anterior)" : ""}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-chart-1" />
                    Atual
                  </span>
                  {comparePeriods && (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-2 rounded-full bg-muted-foreground" />
                      Anterior
                    </span>
                  )}
                </div>
              </div>
              <div className="mt-4 h-52">
                {!hasChartData ? (
                  <div className="grid h-full place-items-center rounded-lg border border-dashed border-border text-xs text-muted-foreground">
                    Sem execuções registradas para os filtros selecionados.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={dynamicSeries} margin={{ left: -20, right: 4 }}>
                      <defs>
                        <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.35} />
                          <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="var(--border)" vertical={false} />
                      <XAxis
                        dataKey="label"
                        stroke="var(--muted-foreground)"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        stroke="var(--muted-foreground)"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip contentStyle={tooltipStyle} cursor={false} />
                      {comparePeriods && (
                        <Area
                          type="monotone"
                          dataKey="execucoesAnterior"
                          name="Período anterior"
                          stroke="var(--muted-foreground)"
                          strokeDasharray="4 4"
                          strokeWidth={1.5}
                          fill="none"
                        />
                      )}
                      <Area
                        type="monotone"
                        dataKey="execucoes"
                        name="Execuções"
                        stroke="var(--chart-1)"
                        strokeWidth={2.5}
                        fill="url(#g1)"
                        dot={{
                          r: 4,
                          fill: "var(--chart-1)",
                          stroke: "var(--background)",
                          strokeWidth: 2,
                        }}
                        activeDot={{
                          r: 6,
                          fill: "var(--primary)",
                          stroke: "var(--foreground)",
                          strokeWidth: 2,
                        }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
            <div className="ocean-card rounded-2xl p-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold">Novos leads</h3>
                  <p className="text-[11px] text-muted-foreground">Últimos {period}</p>
                </div>
                <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium tabular-nums text-muted-foreground">
                  {scopedDeals.length} no funil
                </span>
              </div>
              <div className="mt-4 h-52">
                {!hasChartData ? (
                  <div className="grid h-full place-items-center rounded-lg border border-dashed border-border text-xs text-muted-foreground">
                    Sem leads registrados.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dynamicSeries} margin={{ left: -20 }}>
                      <CartesianGrid stroke="var(--border)" vertical={false} />
                      <XAxis
                        dataKey="label"
                        stroke="var(--muted-foreground)"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        stroke="var(--muted-foreground)"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip contentStyle={tooltipStyle} cursor={false} />
                      <Bar
                        dataKey="leads"
                        name="Leads"
                        fill="var(--chart-2)"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>
        )}

        {visibleBlocks.agentes && (
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="ocean-card rounded-2xl p-4 lg:col-span-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Desempenho dos agentes</h3>
                <Link to="/agentes" className="text-xs font-medium text-primary hover:underline">
                  Gerenciar agentes
                </Link>
              </div>
              <div className="mt-4 divide-y divide-border">
                {visibleAgents.length === 0 ? (
                  <p className="py-6 text-center text-xs text-muted-foreground">
                    Nenhum agente corresponde aos filtros selecionados.
                  </p>
                ) : (
                  visibleAgents.map((a) => (
                    <div
                      key={a.id}
                      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-3 sm:grid-cols-[minmax(0,1fr)_100px_100px_100px]"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{a.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {a.department} · {a.autonomy} · v{a.currentVersion}
                        </p>
                      </div>
                      <p className="hidden text-sm tabular-nums sm:block">
                        {a.runs.toLocaleString("pt-BR")} exec.
                      </p>
                      <p className="hidden text-sm font-semibold tabular-nums text-success sm:block">
                        {a.successRate.toLocaleString("pt-BR")}%
                      </p>
                      <p className="text-right text-sm tabular-nums text-muted-foreground">
                        {brl(a.costBrl, 2)}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
            <div className="ocean-card rounded-2xl p-4">
              <h3 className="text-sm font-semibold">Operacional</h3>
              <dl className="mt-4 space-y-3.5 text-sm">
                {(
                  [
                    ["Tarefas pendentes", String(pendingTasks), "/tarefas"],
                    ["Tarefas atrasadas", String(overdueTasks), "/tarefas"],
                    ["Aprovações pendentes", String(pendingApprovalsCount), "/agentes"],
                    [
                      "Automações executadas",
                      totalWorkflowRuns.toLocaleString("pt-BR"),
                      "/automacoes",
                    ],
                    ["Notificações não lidas", String(unreadNotificationsCount), "/automacoes"],
                    ["Custo estimado de IA", brl(totalAgentCost, 2), "/relatorios"],
                  ] as const
                ).map(([k, v, to]) => (
                  <Link
                    key={k}
                    to={to}
                    className="flex items-center justify-between transition-colors hover:text-primary"
                  >
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd className="font-semibold tabular-nums">{v}</dd>
                  </Link>
                ))}
              </dl>
            </div>
          </div>
        )}
      </section>
    </>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
        {title}
      </h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{children}</div>
    </div>
  );
}
