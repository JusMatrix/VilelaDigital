import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  Plus,
  Zap,
  Play,
  History,
  BellRing,
  RotateCcw,
  Building2,
  Filter,
  GitBranch,
  Bot,
  ShieldCheck,
  AlertTriangle,
  Activity,
  Search,
  Download,
  SlidersHorizontal,
  Mail,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader, head } from "@/components/app/AppShell";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDateBr } from "@/lib/agency-os/store";
import { useAutomation } from "@/lib/automation/AutomationContext";
import { ACTION_OPTIONS, exportRowsToCsv, TRIGGER_OPTIONS } from "@/lib/automation/store";
import type {
  ConditionOperator,
  Workflow,
  WorkflowActionType,
  WorkflowExecutionStatus,
} from "@/lib/automation/types";
import { useTenant } from "@/lib/foundation/TenantContext";

export const Route = createFileRoute("/automacoes")({
  head: head("Automações", "Fluxos automáticos com condições, histórico, idempotência e alertas."),
  component: AutomationsPage,
});

const OPERATOR_LABELS: Record<ConditionOperator, string> = {
  always: "sempre",
  equals: "=",
  contains: "contém",
  gte: "≥",
};

const EXECUTION_STATUS_LABELS: Record<WorkflowExecutionStatus, string> = {
  sucesso: "Sucesso",
  erro: "Erro",
  duplicado_ignorado: "Duplicado ignorado",
  bloqueado_cota: "Bloqueado por cota",
  condicao_nao_atendida: "Condição não atendida",
};

function formatDateTimeBr(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return formatDateBr(iso);
  return `${formatDateBr(iso)} ${d.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

function AutomationsPage() {
  const { activeOrganization, activePlan, can } = useTenant();
  const {
    workflows,
    executions,
    alertRules,
    addWorkflow,
    saveWorkflowVersion,
    rollbackWorkflowVersion,
    setWorkflowActive,
    removeWorkflow,
    triggerWorkflowTest,
    retryExecution,
    editAlertRule,
  } = useAutomation();

  const [activeTab, setActiveTab] = useState("fluxos");
  const [createOpen, setCreateOpen] = useState(false);
  const [testingWorkflow, setTestingWorkflow] = useState<Workflow | null>(null);
  const [canvasWorkflowId, setCanvasWorkflowId] = useState<string>(workflows[0]?.id ?? "");

  const [flowQuery, setFlowQuery] = useState("");
  const [flowStatusFilter, setFlowStatusFilter] = useState<"todos" | "ativos" | "pausados">(
    "todos",
  );

  const [execQuery, setExecQuery] = useState("");
  const [execWorkflowFilter, setExecWorkflowFilter] = useState("todos");
  const [execStatusFilter, setExecStatusFilter] = useState<"todos" | WorkflowExecutionStatus>(
    "todos",
  );

  const canManage = can("automations:manage");
  const canManageAlerts = can("org:manage_settings");

  const filteredWorkflows = useMemo(() => {
    const q = flowQuery.trim().toLowerCase();
    return workflows.filter((w) => {
      if (flowStatusFilter === "ativos" && !w.active) return false;
      if (flowStatusFilter === "pausados" && w.active) return false;
      if (!q) return true;
      return (
        w.name.toLowerCase().includes(q) ||
        w.trigger.toLowerCase().includes(q) ||
        w.actionLabel.toLowerCase().includes(q)
      );
    });
  }, [workflows, flowQuery, flowStatusFilter]);

  const filteredExecutions = useMemo(() => {
    const q = execQuery.trim().toLowerCase();
    return executions.filter((ex) => {
      if (execWorkflowFilter !== "todos" && ex.workflowId !== execWorkflowFilter) return false;
      if (execStatusFilter !== "todos" && ex.status !== execStatusFilter) return false;
      if (!q) return true;
      return (
        ex.workflowName.toLowerCase().includes(q) ||
        ex.resultSummary.toLowerCase().includes(q) ||
        ex.payloadSummary.toLowerCase().includes(q) ||
        ex.idempotencyKey.toLowerCase().includes(q)
      );
    });
  }, [executions, execQuery, execWorkflowFilter, execStatusFilter]);

  if (!activeOrganization) {
    return (
      <div className="ocean-card mx-auto max-w-lg rounded-2xl p-8 text-center">
        <Building2 className="mx-auto size-10 text-muted-foreground" />
        <h1 className="mt-4 text-xl font-semibold">Selecione uma empresa</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          As automações e regras de alerta são isoladas por empresa. Escolha uma organização no
          seletor lateral.
        </p>
      </div>
    );
  }

  const activeCount = workflows.filter((w) => w.active).length;
  const maxAutomations = activePlan?.maxAutomations ?? 5;
  const totalRuns = workflows.reduce((acc, w) => acc + w.runs, 0);
  const failedExecutionsCount = executions.filter((ex) => ex.status === "erro").length;
  const activeAlertsCount = alertRules.filter((r) => r.enabled).length;

  const handleExportExecutionsCsv = () => {
    const csv = exportRowsToCsv(
      ["Data/Hora", "Fluxo", "Status", "Idempotency Key", "Tentativas", "Duração (ms)", "Resumo"],
      filteredExecutions.map((ex) => [
        formatDateTimeBr(ex.createdAt),
        ex.workflowName,
        EXECUTION_STATUS_LABELS[ex.status],
        ex.idempotencyKey,
        String(ex.attempts),
        String(ex.durationMs),
        ex.resultSummary,
      ]),
    );
    if (typeof window !== "undefined") {
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `execucoes-automacoes-${activeOrganization.id}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    }
    toast.success(`Exportadas ${filteredExecutions.length} execução(ões) em CSV`);
  };

  return (
    <>
      <PageHeader
        title="Automações"
        description={`Motor nativo de ${activeOrganization.tradeName} · ${activeCount}/${maxAutomations} fluxos ativos no plano ${activePlan?.name ?? ""} (n8n opcional via webhook).`}
        action={
          canManage ? (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="pill-primary flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-90"
            >
              <Plus className="size-3.5" />
              Nova automação
            </button>
          ) : undefined
        }
      />

      {/* 4 KPIs clicáveis no padrão ocean-card */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            setFlowStatusFilter("ativos");
            setActiveTab("fluxos");
          }}
          className={`ocean-card rounded-2xl p-4 text-left transition-colors ${
            activeTab === "fluxos" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Fluxos Ativos
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <Zap className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
            {activeCount}/{maxAutomations}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {workflows.length} configurado(s) no plano {activePlan?.name ?? ""}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setExecStatusFilter("todos");
            setActiveTab("historico");
          }}
          className={`ocean-card rounded-2xl p-4 text-left transition-colors ${
            activeTab === "historico" && execStatusFilter === "todos"
              ? "border-primary/50"
              : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Execuções Acumuladas
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-success/15 text-success">
              <Activity className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
            {totalRuns.toLocaleString("pt-BR")}
          </p>
          <p className="mt-1 text-xs text-success">Deduplicação idempotente ativa</p>
        </button>

        <button
          type="button"
          onClick={() => {
            setExecStatusFilter("erro");
            setActiveTab("historico");
          }}
          className={`ocean-card rounded-2xl p-4 text-left transition-colors ${
            activeTab === "historico" && execStatusFilter === "erro"
              ? "border-destructive/60"
              : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Falhas p/ Reprocessar
            </span>
            <span
              className={`flex size-7 items-center justify-center rounded-lg ${
                failedExecutionsCount > 0
                  ? "bg-destructive/15 text-destructive"
                  : "bg-success/15 text-success"
              }`}
            >
              <AlertTriangle className="size-3.5" />
            </span>
          </div>
          <p
            className={`mt-2 text-2xl font-bold tracking-tight tabular-nums ${
              failedExecutionsCount > 0 ? "text-destructive" : "text-success"
            }`}
          >
            {failedExecutionsCount}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {failedExecutionsCount > 0 ? "Clique para revisar e reprocessar" : "Sem falhas ativas"}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("alertas")}
          className={`ocean-card rounded-2xl p-4 text-left transition-colors ${
            activeTab === "alertas" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Regras de Alertas
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-warning/15 text-warning">
              <BellRing className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
            {activeAlertsCount}/{alertRules.length}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Monitoramento proativo ligado</p>
        </button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-5">
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="fluxos" className="gap-1.5">
            <Zap className="size-3.5" />
            Fluxos ({workflows.length})
          </TabsTrigger>
          <TabsTrigger value="construtor" className="gap-1.5">
            <GitBranch className="size-3.5" />
            Construtor Visual
          </TabsTrigger>
          <TabsTrigger value="historico" className="gap-1.5">
            <History className="size-3.5" />
            Execuções ({executions.length})
          </TabsTrigger>
          <TabsTrigger value="alertas" className="gap-1.5">
            <BellRing className="size-3.5" />
            Regras de Alertas ({alertRules.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="fluxos" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[210px] sm:w-64">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={flowQuery}
                  onChange={(e) => setFlowQuery(e.target.value)}
                  placeholder="Buscar fluxo, gatilho ou ação…"
                  className="h-8 w-full rounded-full border border-border bg-card pr-3 pl-8 text-xs outline-hidden placeholder:text-muted-foreground focus:border-ring"
                />
              </div>
              <div className="flex items-center gap-1 rounded-full border border-border bg-card/80 p-1">
                {(["todos", "ativos", "pausados"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setFlowStatusFilter(st)}
                    className={`rounded-full px-3 py-0.5 text-xs font-medium capitalize transition-colors ${
                      flowStatusFilter === st
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
            <span className="text-xs text-muted-foreground tabular-nums">
              {filteredWorkflows.length} de {workflows.length} fluxo(s)
            </span>
          </div>

          <div className="ocean-card overflow-hidden rounded-2xl">
            {filteredWorkflows.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground">
                Nenhuma automação encontrada para os filtros selecionados.
              </p>
            ) : (
              filteredWorkflows.map((f) => (
                <div
                  key={f.id}
                  className="flex flex-col gap-3 border-b border-border px-5 py-4 transition-colors last:border-0 hover:bg-accent/15 xl:flex-row xl:items-center xl:justify-between"
                >
                  <div className="min-w-0 xl:w-80">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-sm font-semibold">{f.name}</p>
                      <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                        v{f.currentVersion ?? 1}
                      </span>
                      {f.requiresAi && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">
                          <Bot className="size-2.5" />
                          IA
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                      {f.runs.toLocaleString("pt-BR")} execuções · última {f.lastRunLabel}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="flex items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1">
                      <Zap className="size-3 shrink-0 text-warning" />
                      {f.trigger}
                    </span>
                    {f.condition.operator !== "always" && f.condition.field && (
                      <>
                        <ArrowRight className="size-3.5 text-muted-foreground" />
                        <span className="flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-1 text-muted-foreground">
                          <Filter className="size-3" />
                          {f.condition.field} {OPERATOR_LABELS[f.condition.operator]}{" "}
                          {f.condition.value}
                        </span>
                      </>
                    )}
                    <ArrowRight className="size-3.5 text-muted-foreground" />
                    <span className="rounded-full bg-primary/15 px-2.5 py-1 font-medium text-primary">
                      {f.actionLabel}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCanvasWorkflowId(f.id);
                        setActiveTab("construtor");
                      }}
                      className="flex h-8 items-center gap-1.5 rounded-full border border-border bg-background/60 px-3 text-xs font-medium hover:bg-accent"
                    >
                      <SlidersHorizontal className="size-3.5" />
                      Editar
                    </button>
                    {canManage && (
                      <>
                        <button
                          type="button"
                          onClick={() => setTestingWorkflow(f)}
                          className="flex h-8 items-center gap-1.5 rounded-full border border-border bg-background/60 px-3 text-xs font-medium hover:bg-accent"
                        >
                          <Play className="size-3.5 text-primary" />
                          Simular
                        </button>
                        <button
                          type="button"
                          aria-label={`Remover fluxo ${f.name}`}
                          onClick={() => removeWorkflow(f.id)}
                          className="flex h-8 items-center justify-center rounded-full border border-destructive/30 px-2.5 text-destructive hover:bg-destructive/10"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </>
                    )}
                    <Switch
                      aria-label={`Ativar ${f.name}`}
                      disabled={!canManage}
                      checked={f.active}
                      onCheckedChange={(v) => setWorkflowActive(f.id, v)}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </TabsContent>

        <TabsContent value="construtor">
          {(() => {
            const activeWf =
              workflows.find((w) => w.id === canvasWorkflowId) ?? workflows[0] ?? null;
            if (!activeWf) {
              return (
                <div className="ocean-card rounded-2xl border-dashed p-8 text-center text-sm text-muted-foreground">
                  Crie um fluxo para editá-lo no Construtor Visual.
                </div>
              );
            }
            return (
              <InteractiveVisualBuilder
                key={`${activeWf.id}-v${activeWf.currentVersion ?? 1}`}
                workflow={activeWf}
                workflows={workflows}
                canManage={canManage}
                onSelectWorkflow={setCanvasWorkflowId}
                onTest={() => setTestingWorkflow(activeWf)}
                onSaveVersion={(patch) => saveWorkflowVersion(activeWf.id, patch)}
                onRollback={(v) => rollbackWorkflowVersion(activeWf.id, v)}
              />
            );
          })()}
        </TabsContent>

        <TabsContent value="historico" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative min-w-[210px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                value={execQuery}
                onChange={(e) => setExecQuery(e.target.value)}
                placeholder="Buscar fluxo, payload ou idempotency_key…"
                className="h-8 w-full rounded-full border border-border bg-card pr-3 pl-8 text-xs outline-hidden placeholder:text-muted-foreground focus:border-ring"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filtrar execuções por fluxo"
                value={execWorkflowFilter}
                onChange={(e) => setExecWorkflowFilter(e.target.value)}
                className="h-8 rounded-full border border-border bg-card px-3 text-xs outline-hidden focus:border-ring"
              >
                <option value="todos">Todos os fluxos</option>
                {workflows.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filtrar execuções por status"
                value={execStatusFilter}
                onChange={(e) =>
                  setExecStatusFilter(e.target.value as "todos" | WorkflowExecutionStatus)
                }
                className="h-8 rounded-full border border-border bg-card px-3 text-xs outline-hidden focus:border-ring"
              >
                <option value="todos">Todos os status</option>
                {(Object.keys(EXECUTION_STATUS_LABELS) as WorkflowExecutionStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {EXECUTION_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleExportExecutionsCsv}
                className="flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium hover:bg-accent"
              >
                <Download className="size-3.5" />
                CSV
              </button>
            </div>
          </div>

          <div className="ocean-card overflow-hidden rounded-2xl">
            <div className="border-b border-border px-5 py-3 text-xs text-muted-foreground">
              Todas as execuções registram <code>idempotency_key</code> para impedir disparos
              duplicados em reentregas de webhook.
            </div>
            {filteredExecutions.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground">
                Nenhuma execução encontrada para os filtros selecionados.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {filteredExecutions.map((ex) => (
                  <div
                    key={ex.id}
                    className={`flex flex-col gap-2 px-5 py-4 transition-colors hover:bg-accent/15 sm:flex-row sm:items-center sm:justify-between ${
                      ex.status === "erro" ? "border-l-2 border-l-destructive bg-destructive/5" : ""
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold">{ex.workflowName}</span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                            ex.status === "sucesso"
                              ? "bg-success/15 text-success"
                              : ex.status === "duplicado_ignorado" ||
                                  ex.status === "condicao_nao_atendida"
                                ? "bg-secondary text-muted-foreground"
                                : "bg-destructive/15 text-destructive"
                          }`}
                        >
                          {EXECUTION_STATUS_LABELS[ex.status]}
                        </span>
                        <code className="rounded-full bg-sidebar px-2 py-0.5 text-[10px] text-muted-foreground">
                          key: {ex.idempotencyKey}
                        </code>
                      </div>
                      <p className="text-xs text-foreground/90">{ex.resultSummary}</p>
                      <p className="text-[11px] text-muted-foreground tabular-nums">
                        {formatDateTimeBr(ex.createdAt)} · Payload: {ex.payloadSummary} · Tentativa
                        #{ex.attempts} · {ex.durationMs}ms
                      </p>
                    </div>
                    {ex.status === "erro" && canManage && (
                      <button
                        type="button"
                        onClick={() => retryExecution(ex.id)}
                        className="flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-destructive/40 bg-destructive/10 px-3.5 text-xs font-semibold text-destructive hover:bg-destructive hover:text-primary-foreground"
                      >
                        <RotateCcw className="size-3.5" />
                        Reprocessar
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="alertas">
          <div className="grid gap-4 md:grid-cols-2">
            {alertRules.map((rule) => {
              const isCritical =
                rule.metricKey === "quota_100" || rule.metricKey === "agent_error_rate";
              return (
                <div
                  key={rule.id}
                  className="ocean-card flex flex-col justify-between gap-4 rounded-2xl p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span
                        className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl ${
                          isCritical
                            ? "bg-destructive/15 text-destructive"
                            : "bg-warning/15 text-warning"
                        }`}
                      >
                        {isCritical ? (
                          <AlertTriangle className="size-4" />
                        ) : (
                          <BellRing className="size-4" />
                        )}
                      </span>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold">{rule.label}</h3>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              rule.enabled
                                ? "bg-success/15 text-success"
                                : "bg-secondary text-muted-foreground"
                            }`}
                          >
                            {rule.enabled ? "Ativa" : "Pausada"}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">{rule.description}</p>
                      </div>
                    </div>
                    <Switch
                      aria-label={`Ativar alerta ${rule.label}`}
                      disabled={!canManageAlerts}
                      checked={rule.enabled}
                      onCheckedChange={(enabled) => editAlertRule(rule.id, { enabled })}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/80 pt-3.5 text-xs">
                    <label className="flex items-center gap-2 text-muted-foreground">
                      <span>Limiar:</span>
                      <input
                        type="number"
                        min={1}
                        disabled={!canManageAlerts}
                        defaultValue={rule.threshold}
                        onBlur={(e) => {
                          const val = Number(e.target.value);
                          if (val > 0 && val !== rule.threshold) {
                            editAlertRule(rule.id, { threshold: val });
                          }
                        }}
                        className="h-8 w-16 rounded-lg border border-border bg-background px-2.5 text-xs font-semibold tabular-nums text-foreground outline-hidden focus:border-ring"
                      />
                      <span>{rule.unit}</span>
                    </label>
                    <button
                      type="button"
                      disabled={!canManageAlerts}
                      onClick={() => editAlertRule(rule.id, { notifyEmail: !rule.notifyEmail })}
                      className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors disabled:opacity-50 ${
                        rule.notifyEmail
                          ? "border-primary/40 bg-primary/15 text-primary"
                          : "border-border bg-background/60 text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Mail className="size-3.5" />
                      {rule.notifyEmail ? "E-mail crítico ativo" : "E-mail crítico desativado"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </TabsContent>
      </Tabs>

      <CreateWorkflowDialog open={createOpen} onOpenChange={setCreateOpen} onSubmit={addWorkflow} />

      {testingWorkflow && (
        <TestWorkflowDialog
          workflow={testingWorkflow}
          onClose={() => setTestingWorkflow(null)}
          onTrigger={(idempotencyKey, payload) =>
            triggerWorkflowTest({
              workflowId: testingWorkflow.id,
              idempotencyKey,
              payload,
            })
          }
        />
      )}
    </>
  );
}

function InteractiveVisualBuilder({
  workflow,
  workflows,
  canManage,
  onSelectWorkflow,
  onTest,
  onSaveVersion,
  onRollback,
}: {
  workflow: Workflow;
  workflows: Workflow[];
  canManage: boolean;
  onSelectWorkflow: (id: string) => void;
  onTest: () => void;
  onSaveVersion: (patch: {
    trigger: string;
    condition: Workflow["condition"];
    actionType: WorkflowActionType;
    actionLabel: string;
    actionConfig?: string | undefined;
    requiresAi: boolean;
    changelog?: string | undefined;
  }) => void;
  onRollback: (version: number) => void;
}) {
  const [trigger, setTrigger] = useState(workflow.trigger);
  const [operator, setOperator] = useState<ConditionOperator>(workflow.condition.operator);
  const [field, setField] = useState(workflow.condition.field);
  const [value, setValue] = useState(workflow.condition.value);
  const [actionType, setActionType] = useState<WorkflowActionType>(workflow.actionType);
  const [actionLabel, setActionLabel] = useState(workflow.actionLabel);
  const [actionConfig, setActionConfig] = useState(workflow.actionConfig ?? "");
  const [changelog, setChangelog] = useState("");

  const currentVersion = workflow.currentVersion ?? 1;
  const selectedActionMeta =
    ACTION_OPTIONS.find((a) => a.type === actionType) ?? ACTION_OPTIONS[0]!;

  return (
    <div className="ocean-card space-y-5 rounded-2xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold">
              Construtor Visual Interativo · v{currentVersion}
            </h2>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                workflow.active
                  ? "bg-success/15 text-success"
                  : "bg-secondary text-muted-foreground"
              }`}
            >
              {workflow.active ? "Ativo" : "Pausado"}
            </span>
            <span className="text-[11px] text-muted-foreground tabular-nums">
              {workflow.runs.toLocaleString("pt-BR")} execuções
            </span>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Edite diretamente cada bloco (Gatilho → Condição → Governança → Ação) e publique novas
            versões com histórico e rollback.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Selecionar fluxo no construtor"
            value={workflow.id}
            onChange={(e) => onSelectWorkflow(e.target.value)}
            className="h-8 rounded-full border border-border bg-background px-3 text-xs"
          >
            {workflows.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} (v{w.currentVersion ?? 1})
              </option>
            ))}
          </select>
          {canManage && (
            <button
              type="button"
              onClick={onTest}
              className="flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium hover:bg-accent"
            >
              <Play className="size-3.5 text-primary" />
              Testar
            </button>
          )}
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSaveVersion({
            trigger,
            condition: {
              field: operator === "always" ? "" : field,
              operator,
              value: operator === "always" ? "" : value,
            },
            actionType,
            actionLabel,
            actionConfig: actionConfig.trim() || undefined,
            requiresAi: selectedActionMeta.requiresAi,
            changelog,
          });
          setChangelog("");
        }}
        className="space-y-4"
      >
        <div className="rounded-xl border border-border bg-sidebar p-4">
          <div className="grid items-stretch gap-3 lg:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr]">
            <div className="space-y-2 rounded-xl border border-warning/40 bg-card p-3.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-warning">
                <Zap className="size-3" />
                1. Gatilho
              </span>
              <select
                disabled={!canManage}
                value={trigger}
                onChange={(e) => setTrigger(e.target.value)}
                className="h-8 w-full rounded border border-border bg-background px-2 text-xs"
              >
                {TRIGGER_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <p className="text-[10px] text-muted-foreground">Deduplicação por idempotency_key</p>
            </div>

            <ArrowRight className="mx-auto my-auto size-4 rotate-90 text-muted-foreground lg:rotate-0" />

            <div className="space-y-2 rounded-xl border border-border bg-card p-3.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                <Filter className="size-3" />
                2. Condição
              </span>
              <select
                disabled={!canManage}
                value={operator}
                onChange={(e) => setOperator(e.target.value as ConditionOperator)}
                className="h-8 w-full rounded border border-border bg-background px-2 text-xs"
              >
                <option value="always">Sempre executar</option>
                <option value="equals">Igual a</option>
                <option value="contains">Contém</option>
                <option value="gte">Maior ou igual (≥)</option>
              </select>
              {operator !== "always" && (
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    disabled={!canManage}
                    value={field}
                    onChange={(e) => setField(e.target.value)}
                    placeholder="campo"
                    className="h-7 rounded border border-border bg-background px-2 text-[11px]"
                  />
                  <input
                    disabled={!canManage}
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    placeholder="valor"
                    className="h-7 rounded border border-border bg-background px-2 text-[11px]"
                  />
                </div>
              )}
            </div>

            <ArrowRight className="mx-auto my-auto size-4 rotate-90 text-muted-foreground lg:rotate-0" />

            <div className="space-y-2 rounded-xl border border-primary/40 bg-card p-3.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-primary">
                {selectedActionMeta.requiresAi ? (
                  <Bot className="size-3" />
                ) : (
                  <ShieldCheck className="size-3" />
                )}
                3. Governança
              </span>
              <p className="text-xs font-medium">
                {actionType === "request_approval"
                  ? "Aprovação humana obrigatória"
                  : selectedActionMeta.requiresAi
                    ? "Validação cota IA (80%/100%)"
                    : "Execução auditada direta"}
              </p>
              <p className="text-[10px] text-muted-foreground">
                Log automático + retentativa controlada em caso de erro.
              </p>
            </div>

            <ArrowRight className="mx-auto my-auto size-4 rotate-90 text-muted-foreground lg:rotate-0" />

            <div className="space-y-2 rounded-xl border border-success/40 bg-card p-3.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-success">
                <Play className="size-3" />
                4. Ação
              </span>
              <select
                disabled={!canManage}
                value={actionType}
                onChange={(e) => {
                  const next = e.target.value as WorkflowActionType;
                  setActionType(next);
                  const found = ACTION_OPTIONS.find((a) => a.type === next);
                  if (found) setActionLabel(found.label);
                }}
                className="h-8 w-full rounded border border-border bg-background px-2 text-xs"
              >
                {ACTION_OPTIONS.map((a) => (
                  <option key={a.type} value={a.type}>
                    {a.label}
                  </option>
                ))}
              </select>
              <input
                disabled={!canManage}
                value={actionLabel}
                onChange={(e) => setActionLabel(e.target.value)}
                placeholder="Descrição da ação"
                className="h-7 w-full rounded border border-border bg-background px-2 text-[11px]"
              />
              {(actionType === "call_webhook" ||
                actionType === "generate_document" ||
                actionType === "request_approval") && (
                <input
                  disabled={!canManage}
                  value={actionConfig}
                  onChange={(e) => setActionConfig(e.target.value)}
                  placeholder={
                    actionType === "call_webhook"
                      ? "POST https://n8n.empresa.com/webhook/..."
                      : actionType === "generate_document"
                        ? "Template: proposta-comercial.pdf"
                        : "Aprovador: Gestor Comercial"
                  }
                  className="h-7 w-full rounded border border-border bg-background px-2 font-mono text-[10px]"
                />
              )}
            </div>
          </div>
        </div>

        {canManage && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              value={changelog}
              onChange={(e) => setChangelog(e.target.value)}
              placeholder="Resumo da alteração (ex.: Adicionado filtro por score >= 70)"
              className="h-9 min-w-[260px] flex-1 rounded-full border border-border bg-background px-4 text-xs outline-hidden focus:border-ring"
            />
            <button
              type="submit"
              className="pill-primary h-9 rounded-full bg-primary px-5 text-xs font-semibold text-primary-foreground hover:opacity-90"
            >
              Publicar versão v{currentVersion + 1}
            </button>
          </div>
        )}
      </form>

      {(workflow.versions?.length ?? 0) > 0 && (
        <div className="space-y-2 border-t border-border pt-4">
          <p className="text-xs font-semibold text-muted-foreground">
            Histórico de versões ({workflow.versions?.length})
          </p>
          <div className="space-y-1.5">
            {(workflow.versions ?? []).map((v) => (
              <div
                key={v.version}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-sidebar px-3 py-2 text-xs"
              >
                <div>
                  <span className="font-semibold">v{v.version}</span> · {v.changelog} ·{" "}
                  <span className="text-muted-foreground">
                    {v.trigger} → {v.actionLabel} (por {v.savedBy})
                  </span>
                </div>
                {canManage && v.version !== currentVersion && (
                  <button
                    type="button"
                    onClick={() => onRollback(v.version)}
                    className="flex items-center gap-1 rounded border border-border bg-card px-2 py-0.5 text-[11px] hover:bg-accent"
                  >
                    <RotateCcw className="size-3" />
                    Restaurar
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function CreateWorkflowDialog({
  open,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSubmit: ReturnType<typeof useAutomation>["addWorkflow"];
}) {
  const [name, setName] = useState("");
  const [trigger, setTrigger] = useState<string>(TRIGGER_OPTIONS[0]);
  const [operator, setOperator] = useState<ConditionOperator>("always");
  const [field, setField] = useState("origem");
  const [value, setValue] = useState("WhatsApp");
  const [actionType, setActionType] = useState<WorkflowActionType>("create_task");
  const [actionLabel, setActionLabel] = useState("Criar tarefa de follow-up comercial");
  const [error, setError] = useState<string | null>(null);

  const selectedAction = ACTION_OPTIONS.find((a) => a.type === actionType) ?? ACTION_OPTIONS[0]!;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Nova automação</DialogTitle>
          <DialogDescription>
            Defina gatilho, condição simples e ação interna ou de IA.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            const res = onSubmit({
              name,
              trigger,
              condition: {
                field: operator === "always" ? "" : field,
                operator,
                value: operator === "always" ? "" : value,
              },
              actionType,
              actionLabel: actionLabel.trim() || selectedAction.label,
              requiresAi: selectedAction.requiresAi,
            });
            if (!res.ok) {
              setError(res.error ?? "Erro ao criar automação.");
              return;
            }
            setName("");
            onOpenChange(false);
          }}
          className="space-y-3 py-2"
        >
          <label className="block space-y-1">
            <span className="text-xs font-medium text-muted-foreground">Nome do fluxo *</span>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Lead qualificado → Criar tarefa"
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-muted-foreground">Gatilho</span>
            <select
              value={trigger}
              onChange={(e) => setTrigger(e.target.value)}
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            >
              {TRIGGER_OPTIONS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <div className="grid gap-2 rounded-lg border border-border bg-sidebar p-3 sm:grid-cols-3">
            <label className="block space-y-1">
              <span className="text-[11px] text-muted-foreground">Condição</span>
              <select
                value={operator}
                onChange={(e) => setOperator(e.target.value as ConditionOperator)}
                className="h-8 w-full rounded border border-border bg-card px-2 text-xs"
              >
                <option value="always">Sempre executar</option>
                <option value="equals">Igual a</option>
                <option value="contains">Contém</option>
                <option value="gte">Maior ou igual (≥)</option>
              </select>
            </label>
            {operator !== "always" && (
              <>
                <label className="block space-y-1">
                  <span className="text-[11px] text-muted-foreground">Campo</span>
                  <input
                    value={field}
                    onChange={(e) => setField(e.target.value)}
                    placeholder="origem / score / etapa"
                    className="h-8 w-full rounded border border-border bg-card px-2 text-xs"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-muted-foreground">Valor</span>
                  <input
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    placeholder="WhatsApp / 70"
                    className="h-8 w-full rounded border border-border bg-card px-2 text-xs"
                  />
                </label>
              </>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Tipo de ação</span>
              <select
                value={actionType}
                onChange={(e) => {
                  const next = e.target.value as WorkflowActionType;
                  setActionType(next);
                  const found = ACTION_OPTIONS.find((a) => a.type === next);
                  if (found) setActionLabel(found.label);
                }}
                className="h-9 w-full rounded-md border border-border bg-card px-2.5 text-xs"
              >
                {ACTION_OPTIONS.map((a) => (
                  <option key={a.type} value={a.type}>
                    {a.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Descrição da ação</span>
              <input
                value={actionLabel}
                onChange={(e) => setActionLabel(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-xs"
              />
            </label>
          </div>
          {error && (
            <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-9 rounded-full border border-border px-4 text-sm hover:bg-accent"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="pill-primary h-9 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              Criar automação
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function TestWorkflowDialog({
  workflow,
  onClose,
  onTrigger,
}: {
  workflow: Workflow;
  onClose: () => void;
  onTrigger: (idempotencyKey: string, payload: Record<string, string | number>) => void;
}) {
  const [idempotencyKey, setIdempotencyKey] = useState(`evt-demo-${workflow.id}-001`);
  const [fieldValue, setFieldValue] = useState(workflow.condition.value || "WhatsApp");

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Simular: {workflow.name}</DialogTitle>
          <DialogDescription>
            Dispare 2x com a mesma <code>idempotency_key</code> para testar a deduplicação
            automática.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const payload: Record<string, string | number> = workflow.condition.field
              ? { [workflow.condition.field]: fieldValue }
              : { origem: "WhatsApp" };
            onTrigger(idempotencyKey, payload);
          }}
          className="space-y-3 py-2"
        >
          <label className="block space-y-1">
            <span className="text-xs font-medium text-muted-foreground">Idempotency Key *</span>
            <input
              required
              value={idempotencyKey}
              onChange={(e) => setIdempotencyKey(e.target.value)}
              className="h-9 w-full rounded-md border border-border bg-card px-3 font-mono text-xs"
            />
          </label>
          {workflow.condition.operator !== "always" && workflow.condition.field && (
            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted-foreground">
                Valor de teste para <code>{workflow.condition.field}</code>
              </span>
              <input
                value={fieldValue}
                onChange={(e) => setFieldValue(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
              />
            </label>
          )}
          <DialogFooter>
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-full border border-border px-4 text-sm hover:bg-accent"
            >
              Fechar
            </button>
            <button
              type="submit"
              className="pill-primary h-9 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              Disparar evento
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
