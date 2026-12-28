import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Bot,
  Plus,
  FlaskConical,
  CheckCircle2,
  XCircle,
  History,
  Settings2,
  Send,
  BookOpen,
  RotateCcw,
  Building2,
  Pencil,
  Store,
  Network,
  Zap,
  ShieldAlert,
  Coins,
  Search,
  Download,
  Trash2,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { AgentMarketplaceTab, DirectorAgentTab } from "@/components/app/ExpansionAgentTabs";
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
import { useAiOps } from "@/lib/ai/AiOpsContext";
import { AVAILABLE_MODELS, AVAILABLE_TOOLS } from "@/lib/ai/store";
import type {
  AgentExecution,
  AiAgent,
  ApprovalStatus,
  AutonomyLevel,
  ExecutionStatus,
} from "@/lib/ai/types";
import { exportRowsToCsv } from "@/lib/automation/store";
import { useTenant } from "@/lib/foundation/TenantContext";
import { brl } from "@/lib/mock-data";

export const Route = createFileRoute("/agentes")({
  head: head("Agentes IA", "Crie, versione, teste em Sandbox e supervisione agentes de IA."),
  component: AgentsPage,
});

const AUTONOMY_LEVELS: AutonomyLevel[] = ["Assistido", "Supervisionado", "Autônomo limitado"];

const AUTONOMY_STYLES: Record<AutonomyLevel, string> = {
  Assistido: "bg-chart-1/15 text-chart-1",
  Supervisionado: "bg-warning/15 text-warning",
  "Autônomo limitado": "bg-success/15 text-success",
};

const EXECUTION_STATUS_LABELS: Record<ExecutionStatus, string> = {
  sucesso: "Sucesso",
  aguardando_aprovacao: "Aguardando aprovação",
  erro: "Erro",
  bloqueado_cota: "Bloqueado por cota",
};

const APPROVAL_STATUS_LABELS: Record<ApprovalStatus, string> = {
  pendente: "Pendente",
  aprovada: "Aprovada",
  editada_e_aprovada: "Editada e aprovada",
  rejeitada: "Rejeitada",
  expirada: "Expirada",
};

const SANDBOX_PROMPTS = [
  "Vocês atendem aos sábados?",
  "Qual o preço do plano Profissional?",
  "Quero falar com um atendente humano",
  "Como funciona a implantação?",
] as const;

function formatDateTimeBr(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return formatDateBr(iso);
  return `${formatDateBr(iso)} ${d.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

function AgentsPage() {
  const { activeOrganization, activePlan, can } = useTenant();
  const {
    agents,
    executions,
    approvals,
    pendingApprovalsCount,
    runAgent,
    handleApproval,
    addAgent,
    removeAgent,
    publishVersion,
    restoreVersion,
    setAgentActive,
  } = useAiOps();

  const [activeTab, setActiveTab] = useState("agentes");
  const [createOpen, setCreateOpen] = useState(false);
  const [editingAgentId, setEditingAgentId] = useState<string | null>(null);
  const [sandboxAgentId, setSandboxAgentId] = useState<string>(agents[0]?.id ?? "");
  const [sandboxPrompt, setSandboxPrompt] = useState("");
  const [sandboxLog, setSandboxLog] = useState<AgentExecution[]>([]);
  const [editingApprovalId, setEditingApprovalId] = useState<string | null>(null);
  const [editedText, setEditedText] = useState("");
  const [approvalFilter, setApprovalFilter] = useState<"pendentes" | "todas">("pendentes");
  const [execQuery, setExecQuery] = useState("");
  const [execAgentFilter, setExecAgentFilter] = useState("todos");
  const [execStatusFilter, setExecStatusFilter] = useState<"todos" | ExecutionStatus>("todos");

  const canManage = can("agents:manage");

  const filteredApprovals = useMemo(() => {
    if (approvalFilter === "todas") return approvals;
    return approvals.filter((a) => a.status === "pendente");
  }, [approvals, approvalFilter]);

  const filteredExecutions = useMemo(() => {
    const q = execQuery.trim().toLowerCase();
    return executions.filter((ex) => {
      if (execAgentFilter !== "todos" && ex.agentId !== execAgentFilter) return false;
      if (execStatusFilter !== "todos" && ex.status !== execStatusFilter) return false;
      if (!q) return true;
      return (
        ex.agentName.toLowerCase().includes(q) ||
        ex.inputText.toLowerCase().includes(q) ||
        ex.outputText.toLowerCase().includes(q) ||
        ex.trigger.toLowerCase().includes(q)
      );
    });
  }, [executions, execQuery, execAgentFilter, execStatusFilter]);

  if (!activeOrganization) {
    return (
      <div className="ocean-card mx-auto max-w-lg rounded-2xl p-8 text-center">
        <Building2 className="mx-auto size-10 text-muted-foreground" />
        <h1 className="mt-4 text-xl font-semibold">Selecione uma empresa</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Os agentes de IA são isolados por empresa. Escolha uma organização no seletor lateral.
        </p>
      </div>
    );
  }

  const editingAgent = editingAgentId
    ? (agents.find((a) => a.id === editingAgentId) ?? null)
    : null;
  const activeSandboxAgent = agents.find((a) => a.id === sandboxAgentId) ?? agents[0] ?? null;

  const activeAgentsCount = agents.filter((a) => a.active).length;
  const maxAgents = activePlan?.maxAgents ?? 1;
  const totalRuns = agents.reduce((acc, a) => acc + a.runs, 0);
  const totalCostBrl = agents.reduce((acc, a) => acc + a.costBrl, 0);
  const agentsWithRuns = agents.filter((a) => a.runs > 0);
  const avgSuccessRate =
    agentsWithRuns.length > 0
      ? agentsWithRuns.reduce((acc, a) => acc + a.successRate, 0) / agentsWithRuns.length
      : 0;

  const runSandboxPrompt = (promptText: string) => {
    if (!activeSandboxAgent || !promptText.trim()) return;
    const exec = runAgent({
      agentId: activeSandboxAgent.id,
      prompt: promptText.trim(),
      trigger: "sandbox",
    });
    setSandboxLog((prev) => [exec, ...prev]);
    setSandboxPrompt("");
  };

  const handleSandboxSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runSandboxPrompt(sandboxPrompt);
  };

  const handleExportExecutionsCsv = () => {
    const csv = exportRowsToCsv(
      [
        "Data/Hora",
        "Agente",
        "Versão",
        "Gatilho",
        "Status",
        "Duração (ms)",
        "Tokens",
        "Custo (BRL)",
        "Entrada",
      ],
      filteredExecutions.map((ex) => [
        formatDateTimeBr(ex.createdAt),
        ex.agentName,
        `v${ex.agentVersion}`,
        ex.trigger,
        EXECUTION_STATUS_LABELS[ex.status],
        String(ex.durationMs),
        String(ex.tokensUsed),
        ex.costBrl.toFixed(4),
        ex.inputText,
      ]),
    );
    if (typeof window !== "undefined") {
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `execucoes-ia-${activeOrganization.id}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    }
    toast.success(`Exportadas ${filteredExecutions.length} execução(ões) em CSV`);
  };

  return (
    <>
      <PageHeader
        title="Agentes IA"
        description={`Agentes de ${activeOrganization.tradeName} · ${activeAgentsCount}/${maxAgents} ativos no plano ${activePlan?.name ?? ""}.`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/inteligencia"
              className="flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-xs font-medium hover:bg-accent"
            >
              <BookOpen className="size-3.5" />
              Base de Conhecimento
            </Link>
            {canManage && (
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="pill-primary flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-90"
              >
                <Plus className="size-3.5" />
                Novo agente
              </button>
            )}
          </div>
        }
      />

      {/* 4 KPIs clicáveis no padrão ocean-card */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveTab("agentes")}
          className={`ocean-card rounded-2xl p-4 text-left transition-colors ${
            activeTab === "agentes" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Agentes Ativos
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <Bot className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
            {activeAgentsCount}/{maxAgents}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {agents.length} configurado(s) no plano {activePlan?.name ?? ""}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("execucoes")}
          className={`ocean-card rounded-2xl p-4 text-left transition-colors ${
            activeTab === "execucoes" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Execuções Totais
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-success/15 text-success">
              <Zap className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
            {totalRuns.toLocaleString("pt-BR")}
          </p>
          <p className="mt-1 text-xs text-success tabular-nums">
            {avgSuccessRate > 0
              ? `${avgSuccessRate.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% de sucesso médio`
              : "Sem execuções ainda"}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("aprovacoes")}
          className={`ocean-card rounded-2xl p-4 text-left transition-colors ${
            activeTab === "aprovacoes" ? "border-warning/60" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Aprovações HITL
            </span>
            <span
              className={`flex size-7 items-center justify-center rounded-lg ${
                pendingApprovalsCount > 0
                  ? "bg-warning/15 text-warning"
                  : "bg-success/15 text-success"
              }`}
            >
              <ShieldAlert className="size-3.5" />
            </span>
          </div>
          <p
            className={`mt-2 text-2xl font-bold tracking-tight tabular-nums ${
              pendingApprovalsCount > 0 ? "text-warning" : "text-success"
            }`}
          >
            {pendingApprovalsCount}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {pendingApprovalsCount > 0 ? "Aguardando revisão humana" : "Fila de revisão zerada"}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("execucoes")}
          className="ocean-card rounded-2xl p-4 text-left transition-colors hover:border-primary/35"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Custo Estimado IA
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-chart-1/15 text-chart-1">
              <Coins className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
            {brl(totalCostBrl, 2)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Acumulado pelos agentes ativos</p>
        </button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-5">
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="agentes" className="gap-1.5">
            <Bot className="size-3.5" />
            Agentes ({agents.length})
          </TabsTrigger>
          <TabsTrigger value="sandbox" className="gap-1.5">
            <FlaskConical className="size-3.5" />
            Sandbox
          </TabsTrigger>
          <TabsTrigger value="aprovacoes" className="gap-1.5">
            <CheckCircle2 className="size-3.5" />
            Aprovações ({pendingApprovalsCount})
          </TabsTrigger>
          <TabsTrigger value="execucoes" className="gap-1.5">
            <History className="size-3.5" />
            Execuções ({executions.length})
          </TabsTrigger>
          <TabsTrigger value="marketplace" className="gap-1.5">
            <Store className="size-3.5" />
            Marketplace
          </TabsTrigger>
          <TabsTrigger value="diretor" className="gap-1.5">
            <Network className="size-3.5" />
            Agente Diretor
          </TabsTrigger>
        </TabsList>

        <TabsContent value="agentes">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {agents.map((a) => (
              <div
                key={a.id}
                className="ocean-card flex flex-col rounded-2xl p-5 transition-colors hover:border-primary/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div
                      className={`grid size-10 shrink-0 place-items-center rounded-xl ${
                        a.active
                          ? "bg-primary/15 text-primary"
                          : "bg-secondary text-muted-foreground"
                      }`}
                    >
                      <Bot className="size-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold">{a.name}</h3>
                      <p className="text-[11px] text-muted-foreground">{a.department}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                      v{a.currentVersion}
                    </span>
                    <Switch
                      aria-label={`Ativar ${a.name}`}
                      disabled={!canManage}
                      checked={a.active}
                      onCheckedChange={(v) => setAgentActive(a.id, v)}
                    />
                  </div>
                </div>

                <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${AUTONOMY_STYLES[a.autonomy]}`}
                  >
                    {a.autonomy}
                  </span>
                  <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[10px] text-muted-foreground">
                    {a.model}
                  </span>
                </div>

                <p className="mt-2 text-[11px] text-muted-foreground">
                  Limite: {a.executionLimitPerDay ?? 500}/dia · Gatilhos:{" "}
                  {(a.triggers ?? ["Nova conversa"]).join(", ")}
                </p>

                <p className="mt-3 flex-1 text-xs leading-relaxed text-muted-foreground">
                  {a.description}
                </p>

                <div className="mt-4 grid grid-cols-3 gap-2 border-t border-border/80 pt-3.5 text-center">
                  <Metric label="Execuções" value={a.runs.toLocaleString("pt-BR")} />
                  <Metric
                    label="Sucesso"
                    value={a.runs ? `${a.successRate.toLocaleString("pt-BR")}%` : "—"}
                    accent="text-success"
                  />
                  <Metric label="Custo" value={brl(a.costBrl, 2)} />
                </div>

                <div className="mt-3.5 flex gap-2 border-t border-border/80 pt-3.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSandboxAgentId(a.id);
                      setActiveTab("sandbox");
                    }}
                    className="flex h-8 items-center justify-center gap-1.5 rounded-full border border-border bg-background/60 px-3 text-xs font-medium hover:bg-accent"
                  >
                    <FlaskConical className="size-3.5" />
                    Testar
                  </button>
                  {canManage && (
                    <>
                      <button
                        type="button"
                        onClick={() => setEditingAgentId(a.id)}
                        className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-full border border-border bg-background/60 px-3 text-xs font-medium hover:bg-accent"
                      >
                        <Settings2 className="size-3.5" />
                        Configurar & versões
                      </button>
                      <button
                        type="button"
                        aria-label={`Remover agente ${a.name}`}
                        onClick={() => removeAgent(a.id)}
                        className="flex h-8 items-center justify-center rounded-full border border-destructive/30 px-2.5 text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="sandbox" className="space-y-4">
          <div className="ocean-card rounded-2xl p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold">Ambiente de testes (Sandbox)</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Simule perguntas reais antes de publicar, inspecionando fontes RAG, ferramentas,
                  tokens e custo estimado (não dispara mensagens para clientes).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Selecionar agente para teste"
                  value={activeSandboxAgent?.id ?? ""}
                  onChange={(e) => setSandboxAgentId(e.target.value)}
                  className="h-9 rounded-full border border-border bg-background px-3.5 text-xs outline-hidden focus:border-ring"
                >
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} (v{a.currentVersion} · {a.autonomy})
                    </option>
                  ))}
                </select>
                {sandboxLog.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSandboxLog([])}
                    className="flex h-9 items-center gap-1.5 rounded-full border border-border px-3 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
                  >
                    <Trash2 className="size-3.5" />
                    Limpar
                  </button>
                )}
              </div>
            </div>

            <form onSubmit={handleSandboxSubmit} className="mt-4 flex flex-col gap-2 sm:flex-row">
              <input
                value={sandboxPrompt}
                onChange={(e) => setSandboxPrompt(e.target.value)}
                placeholder="Ex.: Vocês atendem aos sábados? Ou: Qual o preço do plano Profissional?"
                className="h-10 flex-1 rounded-full border border-border bg-background px-4 text-sm outline-hidden placeholder:text-muted-foreground focus:border-ring"
              />
              <button
                type="submit"
                disabled={!activeSandboxAgent || !sandboxPrompt.trim()}
                className="pill-primary flex h-10 items-center justify-center gap-2 rounded-full bg-primary px-5 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                <Send className="size-3.5" />
                Testar
              </button>
            </form>

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <Sparkles className="size-3 text-primary" />
                Cenários rápidos:
              </span>
              {SANDBOX_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  disabled={!activeSandboxAgent}
                  onClick={() => runSandboxPrompt(prompt)}
                  className="rounded-full border border-border bg-background/60 px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>

            <div className="mt-5 space-y-3">
              {sandboxLog.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                  Envie uma mensagem ou clique em um cenário rápido acima para validar o
                  comportamento e as fontes da base de conhecimento do agente selecionado.
                </p>
              ) : (
                sandboxLog.map((item) => (
                  <div
                    key={item.id}
                    className="space-y-2.5 rounded-xl border border-border bg-sidebar p-4 text-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span>
                        <strong className="text-foreground">{item.agentName}</strong> · Entrada:{" "}
                        {item.inputText}
                      </span>
                      <span className="tabular-nums">
                        {item.durationMs}ms · {item.tokensUsed} tokens · {brl(item.costBrl, 4)}
                      </span>
                    </div>
                    <p className="rounded-xl bg-card p-3.5 text-sm leading-relaxed">
                      {item.outputText}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-0.5">
                        <BookOpen className="size-3" />
                        Fontes:{" "}
                        {item.citedSources.length > 0
                          ? item.citedSources.join(", ")
                          : "Nenhuma (guardrail acionado)"}
                      </span>
                      <span className="rounded-full bg-secondary px-2.5 py-0.5">
                        Ferramentas: {item.toolsUsed.join(", ")}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="aprovacoes" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-full border border-border bg-card/80 p-1">
              <button
                type="button"
                onClick={() => setApprovalFilter("pendentes")}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  approvalFilter === "pendentes"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Pendentes ({pendingApprovalsCount})
              </button>
              <button
                type="button"
                onClick={() => setApprovalFilter("todas")}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  approvalFilter === "todas"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Todas ({approvals.length})
              </button>
            </div>
            <span className="text-xs text-muted-foreground">
              Ações sensíveis aguardando validação humana (HITL)
            </span>
          </div>

          {filteredApprovals.length === 0 ? (
            <div className="ocean-card rounded-2xl p-8 text-center text-sm text-muted-foreground">
              {approvalFilter === "pendentes"
                ? "Nenhuma aprovação pendente no momento."
                : "Nenhuma solicitação de aprovação registrada para esta empresa."}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredApprovals.map((apr) => {
                const isPending = apr.status === "pendente";
                const isEditing = editingApprovalId === apr.id;
                return (
                  <div
                    key={apr.id}
                    className={`ocean-card space-y-3 rounded-2xl p-5 ${
                      isPending ? "border-l-2 border-l-warning" : ""
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold">{apr.actionLabel}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {apr.agentName} · Expira em{" "}
                          {new Date(apr.expiresAt).toLocaleTimeString("pt-BR", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          isPending
                            ? "bg-warning/15 text-warning"
                            : apr.status === "rejeitada"
                              ? "bg-destructive/15 text-destructive"
                              : "bg-success/15 text-success"
                        }`}
                      >
                        {APPROVAL_STATUS_LABELS[apr.status]}
                      </span>
                    </div>

                    {isEditing ? (
                      <textarea
                        rows={3}
                        value={editedText}
                        onChange={(e) => setEditedText(e.target.value)}
                        className="w-full rounded-xl border border-ring bg-background p-3 text-sm outline-hidden"
                      />
                    ) : (
                      <p className="rounded-xl border border-border/60 bg-sidebar p-3.5 text-sm leading-relaxed">
                        {apr.finalContent ?? apr.proposedContent}
                      </p>
                    )}

                    {isPending && canManage && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {isEditing ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                handleApproval(apr.id, "editada_e_aprovada", editedText);
                                setEditingApprovalId(null);
                              }}
                              className="pill-primary flex h-8 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
                            >
                              <CheckCircle2 className="size-3.5" />
                              Salvar e aprovar
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingApprovalId(null)}
                              className="h-8 rounded-full border border-border px-3.5 text-xs hover:bg-accent"
                            >
                              Cancelar
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handleApproval(apr.id, "aprovada")}
                              className="pill-primary flex h-8 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
                            >
                              <CheckCircle2 className="size-3.5" />
                              Aprovar e enviar
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingApprovalId(apr.id);
                                setEditedText(apr.proposedContent);
                              }}
                              className="flex h-8 items-center gap-1.5 rounded-full border border-border px-3.5 text-xs font-medium hover:bg-accent"
                            >
                              <Pencil className="size-3.5" />
                              Editar e aprovar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleApproval(apr.id, "rejeitada")}
                              className="ml-auto flex h-8 items-center gap-1.5 rounded-full border border-destructive/40 px-3.5 text-xs font-medium text-destructive hover:bg-destructive/10"
                            >
                              <XCircle className="size-3.5" />
                              Rejeitar
                            </button>
                          </>
                        )}
                      </div>
                    )}

                    {apr.reviewedBy && (
                      <p className="text-[11px] text-muted-foreground">
                        Revisado por {apr.reviewedBy}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="execucoes" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative min-w-[210px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                value={execQuery}
                onChange={(e) => setExecQuery(e.target.value)}
                placeholder="Buscar agente, entrada ou resposta…"
                className="h-8 w-full rounded-full border border-border bg-card pr-3 pl-8 text-xs outline-hidden placeholder:text-muted-foreground focus:border-ring"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filtrar execuções por agente"
                value={execAgentFilter}
                onChange={(e) => setExecAgentFilter(e.target.value)}
                className="h-8 rounded-full border border-border bg-card px-3 text-xs outline-hidden focus:border-ring"
              >
                <option value="todos">Todos os agentes</option>
                {agents.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filtrar execuções por status"
                value={execStatusFilter}
                onChange={(e) => setExecStatusFilter(e.target.value as "todos" | ExecutionStatus)}
                className="h-8 rounded-full border border-border bg-card px-3 text-xs outline-hidden focus:border-ring"
              >
                <option value="todos">Todos os status</option>
                {(Object.keys(EXECUTION_STATUS_LABELS) as ExecutionStatus[]).map((st) => (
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
            {filteredExecutions.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground">
                Nenhuma execução encontrada para os filtros selecionados.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {filteredExecutions.map((ex) => (
                  <div
                    key={ex.id}
                    className="space-y-1.5 px-5 py-4 text-sm transition-colors hover:bg-accent/15"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">
                          {ex.agentName} (v{ex.agentVersion})
                        </span>
                        <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium uppercase text-muted-foreground">
                          {ex.trigger}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                            ex.status === "sucesso"
                              ? "bg-success/15 text-success"
                              : ex.status === "aguardando_aprovacao"
                                ? "bg-warning/15 text-warning"
                                : "bg-destructive/15 text-destructive"
                          }`}
                        >
                          {EXECUTION_STATUS_LABELS[ex.status]}
                        </span>
                      </div>
                      <span className="text-xs tabular-nums text-muted-foreground">
                        {formatDateTimeBr(ex.createdAt)} · {ex.durationMs}ms · {ex.tokensUsed} tok ·{" "}
                        {brl(ex.costBrl, 4)}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      <strong className="text-foreground/80">Entrada:</strong> {ex.inputText}
                    </p>
                    <p className="text-xs leading-relaxed">{ex.outputText}</p>
                    {ex.citedSources.length > 0 && (
                      <p className="text-[11px] font-medium text-primary">
                        Fontes RAG: {ex.citedSources.join(", ")}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </TabsContent>
        <TabsContent value="marketplace">
          <AgentMarketplaceTab />
        </TabsContent>

        <TabsContent value="diretor">
          <DirectorAgentTab />
        </TabsContent>
      </Tabs>

      <CreateAgentDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSubmit={(input) => {
          addAgent(input);
          setCreateOpen(false);
        }}
      />

      {editingAgent && (
        <ConfigureAgentDialog
          agent={editingAgent}
          onClose={() => setEditingAgentId(null)}
          onPublish={(input) => {
            publishVersion(editingAgent.id, input);
            setEditingAgentId(null);
          }}
          onRestore={(version) => restoreVersion(editingAgent.id, version)}
        />
      )}
    </>
  );
}

function CreateAgentDialog({
  open,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSubmit: (input: {
    name: string;
    department: string;
    description: string;
    autonomy: AutonomyLevel;
    model: string;
    temperature: number;
    systemPrompt: string;
    tools: string[];
    executionLimitPerDay?: number | undefined;
    triggers?: string[] | undefined;
  }) => void;
}) {
  const [name, setName] = useState("");
  const [department, setDepartment] = useState("Comercial");
  const [description, setDescription] = useState("");
  const [autonomy, setAutonomy] = useState<AutonomyLevel>("Supervisionado");
  const [model, setModel] = useState<string>(AVAILABLE_MODELS[0]);
  const [executionLimitPerDay, setExecutionLimitPerDay] = useState(500);
  const [triggersText, setTriggersText] = useState("Novo lead, Nova conversa");
  const [systemPrompt, setSystemPrompt] = useState(
    "Responda com objetividade usando apenas documentos autorizados da Base de Conhecimento.",
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Novo agente de IA</DialogTitle>
          <DialogDescription>
            Configure departamento, autonomia, limite diário, gatilhos e instruções iniciais (v1).
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            onSubmit({
              name,
              department,
              description: description.trim() || "Agente especializado da empresa.",
              autonomy,
              model,
              temperature: 0.3,
              systemPrompt,
              tools: ["consultar_base_conhecimento", "transferir_humano"],
              executionLimitPerDay,
              triggers: triggersText
                .split(",")
                .map((t) => t.trim())
                .filter(Boolean),
            });
            setName("");
            setDescription("");
          }}
          className="space-y-3 py-2"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Nome do agente *">
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: Agente de Pós-venda"
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
              />
            </Field>
            <Field label="Departamento">
              <input
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
              />
            </Field>
            <Field label="Nível de autonomia">
              <select
                value={autonomy}
                onChange={(e) => setAutonomy(e.target.value as AutonomyLevel)}
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
              >
                {AUTONOMY_LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Modelo (Lovable AI Gateway)">
              <select
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
              >
                {AVAILABLE_MODELS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Limite execuções / dia">
              <input
                type="number"
                min={10}
                value={executionLimitPerDay}
                onChange={(e) => setExecutionLimitPerDay(Number(e.target.value))}
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
              />
            </Field>
            <Field label="Gatilhos (separados por vírgula)">
              <input
                value={triggersText}
                onChange={(e) => setTriggersText(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
              />
            </Field>
          </div>
          <Field label="Descrição">
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Resumo do objetivo deste agente"
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            />
          </Field>
          <Field label="Instruções (System Prompt)">
            <textarea
              rows={3}
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              className="w-full rounded-md border border-border bg-card p-3 text-sm"
            />
          </Field>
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
              Criar agente
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ConfigureAgentDialog({
  agent,
  onClose,
  onPublish,
  onRestore,
}: {
  agent: AiAgent;
  onClose: () => void;
  onPublish: (input: {
    autonomy: AutonomyLevel;
    model: string;
    temperature: number;
    systemPrompt: string;
    tools: string[];
    executionLimitPerDay?: number | undefined;
    triggers?: string[] | undefined;
    changelog: string;
  }) => void;
  onRestore: (version: number) => void;
}) {
  const [autonomy, setAutonomy] = useState<AutonomyLevel>(agent.autonomy);
  const [model, setModel] = useState(agent.model);
  const [temperature, setTemperature] = useState(agent.temperature);
  const [executionLimitPerDay, setExecutionLimitPerDay] = useState(
    agent.executionLimitPerDay ?? 500,
  );
  const [triggersText, setTriggersText] = useState(
    (agent.triggers ?? ["Nova conversa", "Novo lead"]).join(", "),
  );
  const [systemPrompt, setSystemPrompt] = useState(agent.systemPrompt);
  const [tools, setTools] = useState<string[]>(agent.tools);
  const [changelog, setChangelog] = useState("");

  const toggleTool = (tool: string) => {
    setTools((prev) => (prev.includes(tool) ? prev.filter((t) => t !== tool) : [...prev, tool]));
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {agent.name} · Versão atual v{agent.currentVersion}
          </DialogTitle>
          <DialogDescription>
            Toda publicação cria uma nova versão imutável com possibilidade de rollback.
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="config">
          <TabsList>
            <TabsTrigger value="config">Configuração</TabsTrigger>
            <TabsTrigger value="versoes">Versões ({agent.versions.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="config">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onPublish({
                  autonomy,
                  model,
                  temperature,
                  systemPrompt,
                  tools,
                  executionLimitPerDay,
                  triggers: triggersText
                    .split(",")
                    .map((t) => t.trim())
                    .filter(Boolean),
                  changelog,
                });
              }}
              className="space-y-3 py-2"
            >
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Autonomia">
                  <select
                    value={autonomy}
                    onChange={(e) => setAutonomy(e.target.value as AutonomyLevel)}
                    className="h-9 w-full rounded-md border border-border bg-card px-2.5 text-xs"
                  >
                    {AUTONOMY_LEVELS.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Modelo">
                  <select
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-card px-2.5 text-xs"
                  >
                    {AVAILABLE_MODELS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={`Temperatura (${temperature})`}>
                  <input
                    type="number"
                    min={0}
                    max={1}
                    step={0.1}
                    value={temperature}
                    onChange={(e) => setTemperature(Number(e.target.value))}
                    className="h-9 w-full rounded-md border border-border bg-card px-2.5 text-xs"
                  />
                </Field>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Limite diário de execuções">
                  <input
                    type="number"
                    min={10}
                    value={executionLimitPerDay}
                    onChange={(e) => setExecutionLimitPerDay(Number(e.target.value))}
                    className="h-9 w-full rounded-md border border-border bg-card px-2.5 text-xs"
                  />
                </Field>
                <Field label="Gatilhos autorizados">
                  <input
                    value={triggersText}
                    onChange={(e) => setTriggersText(e.target.value)}
                    className="h-9 w-full rounded-md border border-border bg-card px-2.5 text-xs"
                  />
                </Field>
              </div>

              <Field label="Instruções (System Prompt)">
                <textarea
                  rows={4}
                  value={systemPrompt}
                  onChange={(e) => setSystemPrompt(e.target.value)}
                  className="w-full rounded-md border border-border bg-card p-3 text-sm"
                />
              </Field>

              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground">Ferramentas autorizadas</p>
                <div className="flex flex-wrap gap-1.5">
                  {AVAILABLE_TOOLS.map((tool) => {
                    const active = tools.includes(tool);
                    return (
                      <button
                        key={tool}
                        type="button"
                        onClick={() => toggleTool(tool)}
                        className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
                          active
                            ? "border-primary/50 bg-primary/15 text-primary"
                            : "border-border bg-card text-muted-foreground hover:bg-accent"
                        }`}
                      >
                        {tool}
                      </button>
                    );
                  })}
                </div>
              </div>

              <Field label="Resumo da alteração (changelog)">
                <input
                  value={changelog}
                  onChange={(e) => setChangelog(e.target.value)}
                  placeholder="Ex.: Ajuste de tom e inclusão da ferramenta consultar_crm"
                  className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
                />
              </Field>

              <DialogFooter className="pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-9 rounded-full border border-border px-4 text-sm hover:bg-accent"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="pill-primary h-9 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
                >
                  Publicar v{agent.currentVersion + 1}
                </button>
              </DialogFooter>
            </form>
          </TabsContent>

          <TabsContent value="versoes" className="space-y-2 py-2">
            {agent.versions.map((v) => (
              <div
                key={v.version}
                className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium">
                    v{v.version} · {v.model}
                    {v.version === agent.currentVersion && (
                      <span className="ml-2 rounded-full bg-success/15 px-2 py-0.5 text-[10px] text-success">
                        Ativa
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {v.changelog} · por {v.publishedBy}
                  </p>
                </div>
                {v.version !== agent.currentVersion && (
                  <button
                    type="button"
                    onClick={() => onRestore(v.version)}
                    className="flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-border px-3 text-xs hover:bg-accent"
                  >
                    <RotateCcw className="size-3.5" />
                    Restaurar
                  </button>
                )}
              </div>
            ))}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

function Metric({ label, value, accent = "" }: { label: string; value: string; accent?: string }) {
  return (
    <div>
      <p className={`text-sm font-semibold tabular-nums ${accent}`}>{value}</p>
      <p className="text-[11px] text-muted-foreground">{label}</p>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
