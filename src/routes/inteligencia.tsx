import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  BookOpen,
  Plus,
  Trash2,
  Search,
  Building2,
  FileText,
  Pencil,
  Upload,
  Sparkles,
  CheckCircle2,
  Lightbulb,
  Target,
  FolderKanban,
  HardDrive,
  Bot,
  Copy,
  RefreshCw,
  X,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDateBr } from "@/lib/agency-os/store";
import { useAiOps } from "@/lib/ai/AiOpsContext";
import {
  generateExecutiveAnalysis,
  retrieveKnowledgeSources,
  type ExecutiveAnalysisReport,
} from "@/lib/ai/store";
import type { DocFormat, KnowledgeDocument } from "@/lib/ai/types";
import { useAutomation } from "@/lib/automation/AutomationContext";
import { useCommercial } from "@/lib/commercial/CommercialContext";
import { isTaskOverdue } from "@/lib/commercial/store";
import { getQuotaStatus } from "@/lib/foundation/rbac";
import { useTenant } from "@/lib/foundation/TenantContext";

export const Route = createFileRoute("/inteligencia")({
  head: head(
    "Inteligência",
    "Agente Analista de Gestão, Base de Conhecimento (RAG) e consulta semântica.",
  ),
  component: InteligenciaPage,
});

const FORMATS: DocFormat[] = ["FAQ", "PDF", "DOCX", "TXT", "MD"];

const DOC_STATUS_LABELS: Record<KnowledgeDocument["status"], string> = {
  indexado: "Indexado",
  processando: "Processando",
  erro: "Erro",
};

const RAG_SUGGESTIONS = ["horário de sábado", "plano Profissional", "desconto", "LGPD"] as const;

function formatKb(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function InteligenciaPage() {
  const { activeOrganization, activePlan, can } = useTenant();
  const {
    documents,
    agents,
    conversations,
    executions,
    uploadDocument,
    editDocument,
    deleteDocument,
  } = useAiOps();
  const { deals, stages, tasks } = useCommercial();
  const { workflows } = useAutomation();

  const [activeTab, setActiveTab] = useState("base");
  const [addOpen, setAddOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<KnowledgeDocument | null>(null);
  const [ragQuery, setRagQuery] = useState("");
  const [ragAgentId, setRagAgentId] = useState<string>(agents[0]?.id ?? "");
  const [categoryFilter, setCategoryFilter] = useState<string>("Todas");
  const [scopeFilter, setScopeFilter] = useState<string>("todos");

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Atendimento");
  const [format, setFormat] = useState<DocFormat>("FAQ");
  const [scopeAgentId, setScopeAgentId] = useState<string>("all");
  const [content, setContent] = useState("");
  const [uploadedSize, setUploadedSize] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [analysisPeriod, setAnalysisPeriod] = useState<"Últimos 7 dias" | "Últimos 30 dias">(
    "Últimos 30 dias",
  );
  const [analysisRefreshTick, setAnalysisRefreshTick] = useState(0);

  const canManage = can("agents:manage");

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const d of documents) set.add(d.category);
    return ["Todas", ...Array.from(set)];
  }, [documents]);

  const filteredDocuments = useMemo(() => {
    return documents.filter((doc) => {
      if (categoryFilter !== "Todas" && doc.category !== categoryFilter) return false;
      if (scopeFilter === "shared" && doc.scopeAgentId !== null) return false;
      if (scopeFilter !== "todos" && scopeFilter !== "shared" && doc.scopeAgentId !== scopeFilter) {
        return false;
      }
      return true;
    });
  }, [documents, categoryFilter, scopeFilter]);

  const activeReport: ExecutiveAnalysisReport | null = useMemo(() => {
    if (!activeOrganization) return null;
    void analysisRefreshTick;
    const wonStageIds = new Set(stages.filter((s) => s.kind === "won").map((s) => s.id));
    const lostStageIds = new Set(stages.filter((s) => s.kind === "lost").map((s) => s.id));
    const wonDealsCount = deals.filter((d) => wonStageIds.has(d.stageId)).length;
    const openDealsValue = deals
      .filter((d) => !wonStageIds.has(d.stageId) && !lostStageIds.has(d.stageId))
      .reduce((s, d) => s + d.value, 0);
    const openConversationsCount = conversations.filter(
      (c) => c.status !== "Resolvida" && c.status !== "Encerrada",
    ).length;
    const handoffConversationsCount = conversations.filter(
      (c) => c.status === "Aguardando humano" || c.status === "Em atendimento humano",
    ).length;
    const quota = activePlan
      ? getQuotaStatus(
          activeOrganization.usedAiExecutions,
          activePlan.monthlyAiExecutions + activeOrganization.extraAiExecutions,
        )
      : { percent: 0 };

    return generateExecutiveAnalysis({
      organizationName: activeOrganization.tradeName,
      periodLabel: analysisPeriod,
      dealsCount: deals.length,
      openDealsValue,
      wonDealsCount,
      overdueTasksCount: tasks.filter((t) => isTaskOverdue(t)).length,
      openConversationsCount,
      handoffConversationsCount,
      activeAgentsCount: agents.filter((a) => a.active).length,
      agentErrorExecutionsCount: executions.filter(
        (ex) => ex.status === "erro" || ex.status === "bloqueado_cota",
      ).length,
      quotaPercent: quota.percent,
      workflowRunsCount: workflows.reduce((s, w) => s + w.runs, 0),
    });
  }, [
    activeOrganization,
    activePlan,
    agents,
    analysisPeriod,
    analysisRefreshTick,
    conversations,
    deals,
    executions,
    stages,
    tasks,
    workflows,
  ]);

  if (!activeOrganization) {
    return (
      <div className="ocean-card mx-auto max-w-lg rounded-2xl p-8 text-center">
        <Building2 className="mx-auto size-10 text-muted-foreground" />
        <h1 className="mt-4 text-xl font-semibold">Selecione uma empresa</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          A Base de Conhecimento e o Agente Analista de Gestão são isolados por empresa.
        </p>
      </div>
    );
  }

  const maxDocs = activePlan?.maxKbDocs ?? 20;
  const totalBytes = documents.reduce((acc, d) => acc + d.sizeBytes, 0);
  const activeAgentsCount = agents.filter((a) => a.active).length;
  const activeRagAgent = agents.find((a) => a.id === ragAgentId) ?? agents[0] ?? null;

  const matchedDocs = ragQuery.trim()
    ? retrieveKnowledgeSources(documents, activeOrganization.id, activeRagAgent?.id ?? "", ragQuery)
    : [];

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedSize(file.size);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, ""));
    }
    const ext = file.name.split(".").pop()?.toUpperCase();
    if (ext === "PDF" || ext === "DOCX" || ext === "TXT" || ext === "MD") {
      setFormat(ext);
    }
    if (file.type.startsWith("text/") || ext === "TXT" || ext === "MD") {
      const text = await file.text();
      setContent(text.slice(0, 8000));
    } else if (!content.trim()) {
      setContent(
        `[Arquivo ${file.name} (${formatKb(file.size)}) preparado para extração de texto e embeddings pgvector no servidor.]`,
      );
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = uploadDocument({
      title,
      category,
      format,
      sizeBytes: uploadedSize ?? (new Blob([content]).size || 1024),
      scopeAgentId: scopeAgentId === "all" ? null : scopeAgentId,
      content,
    });
    if (!res.ok) {
      setError(res.error ?? "Não foi possível adicionar o documento.");
      return;
    }
    setTitle("");
    setContent("");
    setUploadedSize(null);
    setScopeAgentId("all");
    setAddOpen(false);
  };

  const handleCopySummary = () => {
    if (!activeReport) return;
    const text = [
      `Resumo Executivo — ${activeReport.organizationName} (${activeReport.periodLabel})`,
      "",
      "1. FATOS REGISTRADOS",
      ...activeReport.facts.map((f) => `- ${f.label}: ${f.value} (Origem: ${f.source})`),
      "",
      "2. INFERÊNCIAS E GARGALOS",
      ...activeReport.inferences.map((inf) => `- ${inf}`),
      "",
      "3. RECOMENDAÇÕES DE AÇÃO",
      ...activeReport.recommendations.map(
        (rec) => `- [${rec.priority.toUpperCase()}] ${rec.title}: ${rec.action}`,
      ),
    ].join("\n");
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(text);
    }
    toast.success("Resumo executivo copiado para a área de transferência");
  };

  return (
    <>
      <PageHeader
        title="Inteligência & Gestão"
        description={`Agente Analista de Gestão e Base de Conhecimento (RAG) de ${activeOrganization.tradeName}.`}
        action={
          canManage ? (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setAddOpen(true);
              }}
              className="pill-primary flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-90"
            >
              <Plus className="size-3.5" />
              Adicionar documento / FAQ
            </button>
          ) : undefined
        }
      />

      {/* 4 KPIs clicáveis no padrão ocean-card */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveTab("base")}
          className={`ocean-card rounded-2xl p-4 text-left transition-colors ${
            activeTab === "base" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Documentos Indexados
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <BookOpen className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
            {documents.length}/{maxDocs}
          </p>
          <p className="mt-1 text-xs text-success">Base pronta para citações RAG</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("base")}
          className="ocean-card rounded-2xl p-4 text-left transition-colors hover:border-primary/35"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Categorias Ativas
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-chart-1/15 text-chart-1">
              <FolderKanban className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
            {Math.max(0, categories.length - 1)}
          </p>
          <p className="mt-1 truncate text-xs text-muted-foreground">
            {categories.slice(1).join(" · ") || "Sem categorias"}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("base")}
          className="ocean-card rounded-2xl p-4 text-left transition-colors hover:border-primary/35"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Volume da Base
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-success/15 text-success">
              <HardDrive className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
            {formatKb(totalBytes)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Conteúdo indexado com embeddings</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("analista")}
          className={`ocean-card rounded-2xl p-4 text-left transition-colors ${
            activeTab === "analista" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Agentes Conectados
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-warning/15 text-warning">
              <Bot className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{activeAgentsCount}</p>
          <p className="mt-1 text-xs text-muted-foreground">Consultando a base autorizada</p>
        </button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-5">
        <TabsList>
          <TabsTrigger value="base" className="gap-1.5">
            <BookOpen className="size-3.5" />
            Base de Conhecimento ({documents.length}/{maxDocs})
          </TabsTrigger>
          <TabsTrigger value="analista" className="gap-1.5">
            <Sparkles className="size-3.5" />
            Agente Analista de Gestão
          </TabsTrigger>
        </TabsList>

        <TabsContent value="base" className="space-y-5">
          <div className="ocean-card rounded-2xl p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-base font-semibold">Testar recuperação RAG</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Simule uma pergunta sob a perspectiva de um agente para verificar quais documentos
                  autorizados são citados como fonte.
                </p>
              </div>
              {agents.length > 0 && (
                <select
                  aria-label="Agente para simulação RAG"
                  value={activeRagAgent?.id ?? ""}
                  onChange={(e) => setRagAgentId(e.target.value)}
                  className="h-9 rounded-full border border-border bg-background px-3.5 text-xs outline-hidden focus:border-ring"
                >
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      Simular como: {a.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="relative mt-4 max-w-2xl">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={ragQuery}
                onChange={(e) => setRagQuery(e.target.value)}
                placeholder="Ex.: horário de sábado, plano Profissional, desconto…"
                className="h-10 w-full rounded-full border border-border bg-background pr-9 pl-10 text-sm outline-hidden placeholder:text-muted-foreground focus:border-ring"
              />
              {ragQuery && (
                <button
                  type="button"
                  aria-label="Limpar busca RAG"
                  onClick={() => setRagQuery("")}
                  className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                <Sparkles className="size-3 text-primary" />
                Consultas rápidas:
              </span>
              {RAG_SUGGESTIONS.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => setRagQuery(term)}
                  className="rounded-full border border-border bg-background/60 px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                >
                  {term}
                </button>
              ))}
            </div>

            {ragQuery.trim() && (
              <div className="mt-4 space-y-2">
                {matchedDocs.length === 0 ? (
                  <p className="rounded-xl border border-warning/30 bg-warning/10 p-3 text-xs text-warning">
                    Nenhuma fonte autorizada encontrada para <strong>{activeRagAgent?.name}</strong>{" "}
                    — o agente acionará o guardrail e transferirá para humano.
                  </p>
                ) : (
                  matchedDocs.map((doc) => (
                    <div
                      key={doc.id}
                      className="rounded-xl border border-success/30 bg-success/10 p-3.5 text-xs"
                    >
                      <p className="font-semibold text-success">
                        Fonte citada ({doc.format}): {doc.title}
                      </p>
                      <p className="mt-1 leading-relaxed text-foreground">{doc.content}</p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Barra de filtros de documentos */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1 rounded-full border border-border bg-card/80 p-1">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`rounded-full px-3 py-0.5 text-xs font-medium transition-colors ${
                    categoryFilter === cat
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label="Filtrar documentos por escopo"
                value={scopeFilter}
                onChange={(e) => setScopeFilter(e.target.value)}
                className="h-8 rounded-full border border-border bg-card px-3 text-xs outline-hidden focus:border-ring"
              >
                <option value="todos">Todos os escopos</option>
                <option value="shared">Compartilhada (todos os agentes)</option>
                {agents.map((a) => (
                  <option key={a.id} value={a.id}>
                    Exclusivo: {a.name}
                  </option>
                ))}
              </select>
              <span className="text-xs text-muted-foreground tabular-nums">
                {filteredDocuments.length} doc(s)
              </span>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {filteredDocuments.length === 0 ? (
              <div className="ocean-card rounded-2xl border-dashed p-8 text-center text-sm text-muted-foreground md:col-span-2">
                Nenhum documento encontrado para os filtros selecionados.
              </div>
            ) : (
              filteredDocuments.map((doc) => {
                const scopedAgent = doc.scopeAgentId
                  ? agents.find((a) => a.id === doc.scopeAgentId)?.name
                  : null;
                return (
                  <div
                    key={doc.id}
                    className="ocean-card flex flex-col rounded-2xl p-5 transition-colors hover:border-primary/40"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
                          {doc.format === "FAQ" ? (
                            <BookOpen className="size-4" />
                          ) : (
                            <FileText className="size-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold">{doc.title}</h3>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                            <span>{doc.category}</span>
                            <span>·</span>
                            <span className="rounded-full bg-secondary px-2 py-0.2 font-semibold text-foreground/80">
                              {doc.format}
                            </span>
                            <span>·</span>
                            <span className="tabular-nums">{formatKb(doc.sizeBytes)}</span>
                            <span>·</span>
                            <span className="tabular-nums">
                              Atualizado {formatDateBr(doc.updatedAt)}
                            </span>
                          </div>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          doc.status === "indexado"
                            ? "bg-success/15 text-success"
                            : doc.status === "processando"
                              ? "bg-warning/15 text-warning"
                              : "bg-destructive/15 text-destructive"
                        }`}
                      >
                        {DOC_STATUS_LABELS[doc.status]}
                      </span>
                    </div>
                    <p className="mt-3 flex-1 text-xs leading-relaxed text-muted-foreground">
                      {doc.content}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/80 pt-3 text-xs text-muted-foreground">
                      <span>
                        Escopo:{" "}
                        <strong className="text-foreground">
                          {scopedAgent ?? "Compartilhada (todos os agentes)"}
                        </strong>
                      </span>
                      {canManage && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingDoc(doc)}
                            className="inline-flex h-7 items-center gap-1 rounded-full border border-border px-2.5 text-[11px] font-medium text-foreground hover:border-primary/40 hover:text-primary"
                          >
                            <Pencil className="size-3" />
                            Editar
                          </button>
                          <button
                            type="button"
                            aria-label={`Remover ${doc.title}`}
                            onClick={() => deleteDocument(doc.id)}
                            className="inline-flex h-7 items-center gap-1 rounded-full border border-destructive/30 px-2.5 text-[11px] font-medium text-destructive hover:bg-destructive/10"
                          >
                            <Trash2 className="size-3" />
                            Remover
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </TabsContent>

        <TabsContent value="analista" className="space-y-5">
          <div className="ocean-card rounded-2xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold">Agente Analista de Gestão</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Consolida indicadores autorizados de CRM, Atendimento, Agentes IA, Tarefas e
                  Automações, distinguindo{" "}
                  <strong className="text-foreground">fatos registrados</strong>,{" "}
                  <strong className="text-foreground">inferências</strong> e{" "}
                  <strong className="text-foreground">recomendações</strong>.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Período da análise"
                  value={analysisPeriod}
                  onChange={(e) =>
                    setAnalysisPeriod(e.target.value as "Últimos 7 dias" | "Últimos 30 dias")
                  }
                  className="h-9 rounded-full border border-border bg-background px-3.5 text-xs outline-hidden focus:border-ring"
                >
                  <option value="Últimos 7 dias">Últimos 7 dias</option>
                  <option value="Últimos 30 dias">Últimos 30 dias</option>
                </select>
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-xs font-medium hover:bg-accent"
                >
                  <Copy className="size-3.5" />
                  Copiar resumo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAnalysisRefreshTick((t) => t + 1);
                    toast.success(`Resumo executivo atualizado (${analysisPeriod})`);
                  }}
                  className="pill-primary flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-90"
                >
                  <RefreshCw className="size-3.5" />
                  Atualizar análise
                </button>
              </div>
            </div>

            {activeReport && (
              <div className="mt-5 grid gap-4 lg:grid-cols-3">
                <div className="space-y-2.5 rounded-2xl border border-border/80 bg-sidebar p-4">
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-success">
                    <CheckCircle2 className="size-3.5" />
                    1. Fatos Registrados ({activeReport.periodLabel})
                  </h3>
                  {activeReport.facts.map((f) => (
                    <div
                      key={f.label}
                      className="rounded-xl border border-border/80 bg-card/90 p-3.5"
                    >
                      <p className="text-xs font-semibold">{f.label}</p>
                      <p className="mt-1 text-xs leading-relaxed text-foreground">{f.value}</p>
                      <p className="mt-1.5 text-[10px] font-medium text-primary">
                        Origem: {f.source}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="space-y-2.5 rounded-2xl border border-border/80 bg-sidebar p-4">
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-warning">
                    <Lightbulb className="size-3.5" />
                    2. Inferências e Gargalos
                  </h3>
                  {activeReport.inferences.map((inf) => (
                    <div
                      key={inf}
                      className="rounded-xl border border-border/80 bg-card/90 p-3.5 text-xs leading-relaxed"
                    >
                      {inf}
                    </div>
                  ))}
                </div>

                <div className="space-y-2.5 rounded-2xl border border-border/80 bg-sidebar p-4">
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
                    <Target className="size-3.5" />
                    3. Recomendações de Ação
                  </h3>
                  {activeReport.recommendations.map((rec) => (
                    <div
                      key={rec.title}
                      className="rounded-xl border border-border/80 bg-card/90 p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold">{rec.title}</p>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${
                            rec.priority === "alta"
                              ? "bg-destructive/15 text-destructive"
                              : "bg-primary/15 text-primary"
                          }`}
                        >
                          {rec.priority}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        {rec.action}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Adicionar documento ou FAQ</DialogTitle>
            <DialogDescription>
              Envie um arquivo (PDF, DOCX, TXT, MD — máx. 10 MB) ou cadastre uma FAQ diretamente.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3 py-2">
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-sidebar px-3 py-2.5 text-xs text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground">
              <Upload className="size-4 text-primary" />
              <span>
                {uploadedSize
                  ? `Arquivo carregado (${formatKb(uploadedSize)}) — clique para trocar`
                  : "Enviar arquivo PDF, DOCX, TXT ou MD (opcional)"}
              </span>
              <input
                type="file"
                accept=".pdf,.docx,.txt,.md"
                onChange={(e) => void handleFileChange(e)}
                className="hidden"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Título *</span>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Política de Cancelamento e Reagendamento"
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
              />
            </label>
            <div className="grid grid-cols-3 gap-2">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-muted-foreground">Formato</span>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as DocFormat)}
                  className="h-9 w-full rounded-md border border-border bg-card px-2 text-xs"
                >
                  {FORMATS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-muted-foreground">Categoria</span>
                <input
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="h-9 w-full rounded-md border border-border bg-card px-2.5 text-xs"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-muted-foreground">Escopo</span>
                <select
                  value={scopeAgentId}
                  onChange={(e) => setScopeAgentId(e.target.value)}
                  className="h-9 w-full rounded-md border border-border bg-card px-2 text-xs"
                >
                  <option value="all">Compartilhada</option>
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted-foreground">
                Conteúdo autorizado *
              </span>
              <textarea
                required
                rows={4}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Cole o texto da FAQ, tabela de preços oficial ou política da empresa…"
                className="w-full rounded-md border border-border bg-card p-3 text-sm"
              />
            </label>
            {error && (
              <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {error}
              </p>
            )}
            <DialogFooter>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="h-9 rounded-full border border-border px-4 text-sm hover:bg-accent"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="pill-primary h-9 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
              >
                Indexar documento
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {editingDoc && (
        <EditDocumentDialog
          doc={editingDoc}
          agents={agents}
          onClose={() => setEditingDoc(null)}
          onSave={(patch) => {
            editDocument(editingDoc.id, patch);
            setEditingDoc(null);
          }}
        />
      )}
    </>
  );
}

function EditDocumentDialog({
  doc,
  agents,
  onClose,
  onSave,
}: {
  doc: KnowledgeDocument;
  agents: { id: string; name: string }[];
  onClose: () => void;
  onSave: (patch: {
    title: string;
    category: string;
    format: DocFormat;
    scopeAgentId: string | null;
    content: string;
  }) => void;
}) {
  const [title, setTitle] = useState(doc.title);
  const [category, setCategory] = useState(doc.category);
  const [format, setFormat] = useState<DocFormat>(doc.format);
  const [scopeAgentId, setScopeAgentId] = useState<string>(doc.scopeAgentId ?? "all");
  const [content, setContent] = useState(doc.content);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Editar documento</DialogTitle>
          <DialogDescription>
            Atualize o conteúdo ou escopo de agentes; a base RAG é reindexada automaticamente.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSave({
              title,
              category,
              format,
              scopeAgentId: scopeAgentId === "all" ? null : scopeAgentId,
              content,
            });
          }}
          className="space-y-3 py-2"
        >
          <label className="block space-y-1">
            <span className="text-xs font-medium text-muted-foreground">Título *</span>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            />
          </label>
          <div className="grid grid-cols-3 gap-2">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Formato</span>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as DocFormat)}
                className="h-9 w-full rounded-md border border-border bg-card px-2 text-xs"
              >
                {FORMATS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Categoria</span>
              <input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-card px-2.5 text-xs"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Escopo</span>
              <select
                value={scopeAgentId}
                onChange={(e) => setScopeAgentId(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-card px-2 text-xs"
              >
                <option value="all">Compartilhada</option>
                {agents.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-muted-foreground">Conteúdo *</span>
            <textarea
              required
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full rounded-md border border-border bg-card p-3 text-sm"
            />
          </label>
          <DialogFooter>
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
              Salvar atualização
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
