import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  Download,
  BarChart3,
  Bot,
  Zap,
  Building2,
  Printer,
  LifeBuoy,
  TrendingUp,
  Coins,
  Receipt,
  MessageSquare,
  CheckCircle2,
  FileSpreadsheet,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader, head } from "@/components/app/AppShell";
import { useAgencyOps } from "@/lib/agency/AgencyOpsContext";
import { TICKET_STATUS_LABELS } from "@/lib/agency/store";
import { useAiOps } from "@/lib/ai/AiOpsContext";
import { useAutomation } from "@/lib/automation/AutomationContext";
import { exportRowsToCsv } from "@/lib/automation/store";
import { useCommercial } from "@/lib/commercial/CommercialContext";
import { isTaskOverdue } from "@/lib/commercial/store";
import { useTenant } from "@/lib/foundation/TenantContext";
import { brl } from "@/lib/mock-data";

export const Route = createFileRoute("/relatorios")({
  head: head("Relatórios", "Relatórios comerciais, de atendimento, agentes de IA e automações."),
  component: RelatoriosPage,
});

type ReportPeriod = "7d" | "30d" | "90d";

const PERIOD_LABELS: Record<ReportPeriod, string> = {
  "7d": "Últimos 7 dias",
  "30d": "Últimos 30 dias",
  "90d": "Últimos 90 dias",
};

function downloadCsv(filename: string, csv: string) {
  if (typeof window !== "undefined") {
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    window.URL.revokeObjectURL(url);
  }
}

function RelatoriosPage() {
  const { activeOrganization } = useTenant();
  const { stages, deals, tasks } = useCommercial();
  const { agents, executions, conversations } = useAiOps();
  const { workflows, executions: wfExecs } = useAutomation();
  const { visibleTickets, activeOrgInvoices } = useAgencyOps();

  const [period, setPeriod] = useState<ReportPeriod>("30d");

  if (!activeOrganization) {
    return (
      <div className="ocean-card mx-auto max-w-lg rounded-2xl p-8 text-center">
        <Building2 className="mx-auto size-10 text-muted-foreground" />
        <h1 className="mt-4 text-xl font-semibold">Selecione uma empresa</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Os relatórios operacionais são isolados por empresa. Selecione uma organização no seletor
          lateral.
        </p>
      </div>
    );
  }

  // Comercial
  const wonStageIds = new Set(stages.filter((s) => s.kind === "won").map((s) => s.id));
  const lostStageIds = new Set(stages.filter((s) => s.kind === "lost").map((s) => s.id));

  const stageSummary = stages
    .filter((s) => s.enabled)
    .map((stage) => {
      const items = deals.filter((d) => d.stageId === stage.id);
      return {
        id: stage.id,
        name: stage.name,
        kind: stage.kind,
        count: items.length,
        value: items.reduce((sum, d) => sum + d.value, 0),
      };
    });

  const maxStageValue = Math.max(1, ...stageSummary.map((s) => s.value));
  const totalPipelineValue = stageSummary.reduce((sum, s) => sum + s.value, 0);
  const openPipelineValue = deals
    .filter((d) => !wonStageIds.has(d.stageId) && !lostStageIds.has(d.stageId))
    .reduce((sum, d) => sum + d.value, 0);
  const wonDealsCount = deals.filter((d) => wonStageIds.has(d.stageId)).length;
  const conversionRate = deals.length > 0 ? Math.round((wonDealsCount / deals.length) * 100) : 0;

  // Agentes IA
  const totalAgentRuns = agents.reduce((sum, a) => sum + a.runs, 0);
  const totalAgentCost = agents.reduce((sum, a) => sum + a.costBrl, 0);
  const maxAgentCost = Math.max(1, ...agents.map((a) => a.costBrl));

  // Atendimento & Tarefas
  const aiConversations = conversations.filter((c) => c.status === "Em atendimento IA").length;
  const handoffConversations = conversations.filter(
    (c) => c.status === "Aguardando humano" || c.status === "Em atendimento humano",
  ).length;
  const resolvedConversations = conversations.filter(
    (c) => c.status === "Resolvida" || c.status === "Encerrada",
  ).length;
  const doneTasks = tasks.filter((t) => t.status === "concluida").length;
  const overdueTasks = tasks.filter((t) => isTaskOverdue(t)).length;
  const tasksCompletionPct = tasks.length > 0 ? Math.round((doneTasks / tasks.length) * 100) : 0;

  // Automações
  const totalWorkflowRuns = workflows.reduce((s, w) => s + w.runs, 0);
  const maxWorkflowRuns = Math.max(1, ...workflows.map((w) => w.runs));
  const deduplicatedRuns = wfExecs.filter((e) => e.status === "duplicado_ignorado").length;
  const failedWorkflowRuns = wfExecs.filter(
    (e) => e.status === "erro" || e.status === "bloqueado_cota",
  ).length;

  // Suporte & Faturamento
  const paidInvoicesTotal = activeOrgInvoices
    .filter((i) => i.status === "paga")
    .reduce((s, i) => s + i.amountBrl, 0);
  const pendingInvoicesTotal = activeOrgInvoices
    .filter((i) => i.status === "aberta" || i.status === "atrasada")
    .reduce((s, i) => s + i.amountBrl, 0);

  const handleExportConsolidated = () => {
    const csv = exportRowsToCsv(
      ["Módulo", "Indicador", "Valor", "Detalhe"],
      [
        [
          "Comercial",
          "Pipeline em aberto",
          brl(openPipelineValue),
          `${deals.length} oportunidades`,
        ],
        ["Comercial", "Negócios ganhos", String(wonDealsCount), `Conversão ${conversionRate}%`],
        [
          "Atendimento",
          "Conversas totais",
          String(conversations.length),
          `${aiConversations} em IA · ${handoffConversations} humano`,
        ],
        [
          "Tarefas",
          "Taxa de conclusão",
          `${tasksCompletionPct}%`,
          `${doneTasks}/${tasks.length} · ${overdueTasks} atrasadas`,
        ],
        [
          "Agentes IA",
          "Execuções acumuladas",
          String(totalAgentRuns),
          `Custo ${brl(totalAgentCost, 2)}`,
        ],
        [
          "Automações",
          "Execuções totais",
          String(totalWorkflowRuns),
          `${deduplicatedRuns} duplicados evitados · ${failedWorkflowRuns} falhas`,
        ],
        [
          "Financeiro",
          "Faturas pagas",
          brl(paidInvoicesTotal),
          `Em aberto/atraso: ${brl(pendingInvoicesTotal)}`,
        ],
        ["Suporte", "Chamados registrados", String(visibleTickets.length), PERIOD_LABELS[period]],
      ],
    );
    downloadCsv(`relatorio-consolidado-${activeOrganization.id}-${period}.csv`, csv);
    toast.success(`Relatório consolidado (${PERIOD_LABELS[period]}) exportado em CSV`);
  };

  return (
    <>
      <PageHeader
        title="Relatórios"
        description={`Relatórios consolidados de ${activeOrganization.tradeName} (${PERIOD_LABELS[period]}) prontos para exportação em CSV ou PDF.`}
        action={
          <div className="print-hidden flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-full border border-border bg-card/80 p-1">
              {(["7d", "30d", "90d"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors ${
                    period === p
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {p === "7d" ? "7 dias" : p === "30d" ? "30 dias" : "90 dias"}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleExportConsolidated}
              className="flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-xs font-medium hover:bg-accent"
            >
              <FileSpreadsheet className="size-3.5" />
              Exportar tudo
            </button>
            <button
              type="button"
              onClick={() => {
                if (typeof window !== "undefined") window.print();
              }}
              className="pill-primary flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-90"
            >
              <Printer className="size-3.5" />
              Imprimir / PDF
            </button>
          </div>
        }
      />

      {/* 4 KPIs executivos no topo */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="ocean-card rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Pipeline em Aberto
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <TrendingUp className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
            {brl(openPipelineValue)}
          </p>
          <p className="mt-1 text-xs text-success tabular-nums">
            {wonDealsCount} ganho(s) · {conversionRate}% conversão
          </p>
        </div>

        <div className="ocean-card rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Custo Total de IA
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-chart-1/15 text-chart-1">
              <Coins className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
            {brl(totalAgentCost, 2)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {totalAgentRuns.toLocaleString("pt-BR")} execuções de agentes
          </p>
        </div>

        <div className="ocean-card rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Automações
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-warning/15 text-warning">
              <Zap className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
            {totalWorkflowRuns.toLocaleString("pt-BR")}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {deduplicatedRuns} duplicado(s) evitado(s)
          </p>
        </div>

        <div className="ocean-card rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Faturamento Pago
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-success/15 text-success">
              <Receipt className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums text-success">
            {brl(paidInvoicesTotal)}
          </p>
          <p
            className={`mt-1 text-xs tabular-nums ${
              pendingInvoicesTotal > 0 ? "text-warning" : "text-muted-foreground"
            }`}
          >
            {pendingInvoicesTotal > 0
              ? `${brl(pendingInvoicesTotal)} em aberto/atraso`
              : "Nenhuma pendência financeira"}
          </p>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Funil comercial com barras proporcionais */}
        <div className="ocean-card flex flex-col rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-xl bg-primary/15 text-primary">
                <BarChart3 className="size-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold">Funil comercial por etapa</h2>
                <p className="text-[11px] text-muted-foreground">
                  Distribuição de valor e oportunidades ativas
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                downloadCsv(
                  `relatorio-funil-${activeOrganization.id}.csv`,
                  exportRowsToCsv(
                    ["Etapa", "Oportunidades", "Valor Total (BRL)"],
                    stageSummary.map((s) => [s.name, s.count, s.value]),
                  ),
                );
                toast.success("Relatório de funil exportado em CSV");
              }}
              className="print-hidden flex h-8 items-center gap-1.5 rounded-full border border-border bg-background/60 px-3 text-xs font-medium hover:bg-accent"
            >
              <Download className="size-3.5" />
              CSV
            </button>
          </div>

          <div className="mt-4 flex-1 space-y-3 text-sm">
            {stageSummary.map((row) => {
              const barPct =
                row.value > 0 ? Math.max(6, Math.round((row.value / maxStageValue) * 100)) : 0;
              const barColor =
                row.kind === "won"
                  ? "bg-success"
                  : row.kind === "lost"
                    ? "bg-destructive"
                    : "bg-primary";
              return (
                <div key={row.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span
                      className={`font-medium ${
                        row.kind === "won"
                          ? "text-success"
                          : row.kind === "lost"
                            ? "text-destructive"
                            : ""
                      }`}
                    >
                      {row.name}
                    </span>
                    <span className="tabular-nums text-muted-foreground">
                      {row.count} op. ·{" "}
                      <strong className="text-foreground">{brl(row.value)}</strong>
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                    <div
                      className={`h-full rounded-full transition-all ${barColor}`}
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-border/80 pt-3 text-xs">
            <span className="text-muted-foreground">
              Total geral ({deals.length} oportunidades · {conversionRate}% conversão)
            </span>
            <strong className="tabular-nums text-foreground">{brl(totalPipelineValue)}</strong>
          </div>
        </div>

        {/* Agentes, execuções e custo com barras e taxa de sucesso */}
        <div className="ocean-card flex flex-col rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-xl bg-chart-1/15 text-chart-1">
                <Bot className="size-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold">Agentes, execuções e custo</h2>
                <p className="text-[11px] text-muted-foreground">
                  Volume, confiabilidade e participação no custo de IA
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                downloadCsv(
                  `relatorio-agentes-${activeOrganization.id}.csv`,
                  exportRowsToCsv(
                    [
                      "Agente",
                      "Departamento",
                      "Autonomia",
                      "Execuções",
                      "Sucesso (%)",
                      "Custo (BRL)",
                    ],
                    agents.map((a) => [
                      a.name,
                      a.department,
                      a.autonomy,
                      a.runs,
                      a.successRate,
                      a.costBrl,
                    ]),
                  ),
                );
                toast.success("Relatório de agentes exportado em CSV");
              }}
              className="print-hidden flex h-8 items-center gap-1.5 rounded-full border border-border bg-background/60 px-3 text-xs font-medium hover:bg-accent"
            >
              <Download className="size-3.5" />
              CSV
            </button>
          </div>

          <div className="mt-4 flex-1 space-y-3.5">
            {agents.map((a) => {
              const barPct =
                a.costBrl > 0 ? Math.max(6, Math.round((a.costBrl / maxAgentCost) * 100)) : 0;
              return (
                <div key={a.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{a.name}</p>
                      <p className="text-[11px] text-muted-foreground tabular-nums">
                        {a.autonomy} · {a.runs.toLocaleString("pt-BR")} exec.
                        {a.runs > 0 && (
                          <span className="ml-1.5 text-success">
                            · {a.successRate.toLocaleString("pt-BR")}% sucesso
                          </span>
                        )}
                      </p>
                    </div>
                    <span className="shrink-0 font-semibold tabular-nums">{brl(a.costBrl, 2)}</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full bg-chart-1 transition-all"
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-border/80 pt-3 text-xs">
            <span className="text-muted-foreground">
              Total ({totalAgentRuns.toLocaleString("pt-BR")} exec. · {executions.length} auditadas
              na sessão)
            </span>
            <strong className="tabular-nums text-foreground">{brl(totalAgentCost, 2)}</strong>
          </div>
        </div>

        {/* Novo: Atendimento & Produtividade de Tarefas */}
        <div className="ocean-card rounded-2xl p-5 lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-xl bg-success/15 text-success">
                <MessageSquare className="size-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold">Atendimento & Produtividade</h2>
                <p className="text-[11px] text-muted-foreground">
                  Distribuição de conversas (IA vs. humano) e cumprimento de tarefas
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                downloadCsv(
                  `relatorio-atendimento-tarefas-${activeOrganization.id}.csv`,
                  exportRowsToCsv(
                    ["Categoria", "Métrica", "Quantidade"],
                    [
                      ["Atendimento", "Conversas totais", conversations.length],
                      ["Atendimento", "Em atendimento IA", aiConversations],
                      ["Atendimento", "Transferidas para humano", handoffConversations],
                      ["Atendimento", "Resolvidas/Encerradas", resolvedConversations],
                      ["Tarefas", "Total de tarefas", tasks.length],
                      ["Tarefas", "Concluídas", doneTasks],
                      ["Tarefas", "Atrasadas", overdueTasks],
                    ],
                  ),
                );
                toast.success("Relatório de atendimento e tarefas exportado em CSV");
              }}
              className="print-hidden flex h-8 items-center gap-1.5 rounded-full border border-border bg-background/60 px-3 text-xs font-medium hover:bg-accent"
            >
              <Download className="size-3.5" />
              CSV
            </button>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-border/60 bg-sidebar p-4">
              <p className="text-xs text-muted-foreground">Conversas na caixa</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{conversations.length}</p>
              <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
                {aiConversations} em IA · {resolvedConversations} resolvida(s)
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-sidebar p-4">
              <p className="text-xs text-muted-foreground">Transbordo para humano</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-warning">
                {handoffConversations}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Aguardando ou em atendimento humano
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-sidebar p-4">
              <p className="text-xs text-muted-foreground">Tarefas concluídas</p>
              <p className="mt-1 flex items-center gap-1.5 text-2xl font-bold tabular-nums text-success">
                <CheckCircle2 className="size-5" />
                {doneTasks}/{tasks.length}
              </p>
              <p className="mt-1 text-[11px] text-success tabular-nums">
                {tasksCompletionPct}% de conclusão
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-sidebar p-4">
              <p className="text-xs text-muted-foreground">Tarefas atrasadas</p>
              <p
                className={`mt-1 text-2xl font-bold tabular-nums ${
                  overdueTasks > 0 ? "text-destructive" : "text-success"
                }`}
              >
                {overdueTasks}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {overdueTasks > 0 ? "Requer atenção no prazo" : "Todos os prazos em dia"}
              </p>
            </div>
          </div>
        </div>

        {/* Eficiência das automações com mini-ranking */}
        <div className="ocean-card rounded-2xl p-5 lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-xl bg-warning/15 text-warning">
                <Zap className="size-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold">Eficiência das automações</h2>
                <p className="text-[11px] text-muted-foreground">
                  Volume processado, idempotência e ranking de fluxos
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                downloadCsv(
                  `relatorio-automacoes-${activeOrganization.id}.csv`,
                  exportRowsToCsv(
                    ["Fluxo", "Gatilho", "Ação", "Ativo", "Execuções"],
                    workflows.map((w) => [
                      w.name,
                      w.trigger,
                      w.actionLabel,
                      w.active ? "Sim" : "Não",
                      w.runs,
                    ]),
                  ),
                );
                toast.success("Relatório de automações exportado em CSV");
              }}
              className="print-hidden flex h-8 items-center gap-1.5 rounded-full border border-border bg-background/60 px-3 text-xs font-medium hover:bg-accent"
            >
              <Download className="size-3.5" />
              CSV
            </button>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-border/60 bg-sidebar p-4">
              <p className="text-xs text-muted-foreground">Execuções totais</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">
                {totalWorkflowRuns.toLocaleString("pt-BR")}
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-sidebar p-4">
              <p className="text-xs text-muted-foreground">Duplicados evitados (idempotência)</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-success">
                {deduplicatedRuns}
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-sidebar p-4">
              <p className="text-xs text-muted-foreground">Falhas / Bloqueios de cota</p>
              <p
                className={`mt-1 text-2xl font-bold tabular-nums ${
                  failedWorkflowRuns > 0 ? "text-destructive" : "text-success"
                }`}
              >
                {failedWorkflowRuns}
              </p>
            </div>
          </div>

          {workflows.length > 0 && (
            <div className="mt-4 space-y-2.5 border-t border-border/80 pt-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Volume por fluxo
              </p>
              <div className="grid gap-3 md:grid-cols-2">
                {workflows.map((w) => {
                  const pct =
                    w.runs > 0 ? Math.max(6, Math.round((w.runs / maxWorkflowRuns) * 100)) : 0;
                  return (
                    <div key={w.id} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-medium">{w.name}</span>
                        <span className="shrink-0 tabular-nums text-muted-foreground">
                          {w.runs.toLocaleString("pt-BR")} exec.
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                        <div
                          className={`h-full rounded-full ${
                            w.active ? "bg-warning" : "bg-muted-foreground/40"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Suporte e Faturamento */}
        <div className="ocean-card rounded-2xl p-5 lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-xl bg-primary/15 text-primary">
                <LifeBuoy className="size-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold">Suporte e Faturamento</h2>
                <p className="text-[11px] text-muted-foreground">
                  Chamados abertos e posição financeira da assinatura
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                downloadCsv(
                  `relatorio-suporte-${activeOrganization.id}.csv`,
                  exportRowsToCsv(
                    ["Chamado", "Categoria", "Prioridade", "SLA (h)", "Status"],
                    visibleTickets.map((t) => [
                      t.subject,
                      t.category,
                      t.priority,
                      t.slaHours,
                      TICKET_STATUS_LABELS[t.status],
                    ]),
                  ),
                );
                toast.success("Relatório de suporte exportado em CSV");
              }}
              className="print-hidden flex h-8 items-center gap-1.5 rounded-full border border-border bg-background/60 px-3 text-xs font-medium hover:bg-accent"
            >
              <Download className="size-3.5" />
              CSV
            </button>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-border/60 bg-sidebar p-4">
              <p className="text-xs text-muted-foreground">Chamados registrados</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{visibleTickets.length}</p>
            </div>
            <div className="rounded-xl border border-border/60 bg-sidebar p-4">
              <p className="text-xs text-muted-foreground">Faturas pagas</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-success">
                {brl(paidInvoicesTotal)}
              </p>
            </div>
            <div className="rounded-xl border border-border/60 bg-sidebar p-4">
              <p className="text-xs text-muted-foreground">Em aberto / atraso</p>
              <p
                className={`mt-1 text-2xl font-bold tabular-nums ${
                  pendingInvoicesTotal > 0 ? "text-warning" : "text-foreground"
                }`}
              >
                {brl(pendingInvoicesTotal)}
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
