import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Plus,
  Search,
  AlertTriangle,
  Building2,
  MessageSquare,
  Send,
  Link2,
  Paperclip,
  History,
  ClipboardList,
  Clock,
  CheckCircle2,
  Check,
  List,
  Kanban,
  Download,
  Pencil,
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
import { formatDateBr } from "@/lib/agency-os/store";
import { useAiOps } from "@/lib/ai/AiOpsContext";
import { useAutomation } from "@/lib/automation/AutomationContext";
import { exportRowsToCsv } from "@/lib/automation/store";
import { useCommercial } from "@/lib/commercial/CommercialContext";
import {
  isTaskOverdue,
  TASK_ORIGIN_LABELS,
  TASK_PRIORITY_LABELS,
  TASK_PRIORITY_STYLES,
  TASK_STATUS_LABELS,
} from "@/lib/commercial/store";
import type { Task, TaskOrigin, TaskPriority, TaskStatus } from "@/lib/commercial/types";
import { useTenant } from "@/lib/foundation/TenantContext";

export const Route = createFileRoute("/tarefas")({
  head: head("Tarefas", "Atividades da equipe, automações e agentes em um só lugar."),
  component: TarefasPage,
});

const STATUS_LIST: TaskStatus[] = [
  "a_fazer",
  "em_andamento",
  "aguardando",
  "concluida",
  "cancelada",
];

const PRIORITY_LIST: TaskPriority[] = ["baixa", "media", "alta", "urgente"];

const KANBAN_STATUSES: readonly {
  status: TaskStatus;
  accentClass: string;
}[] = [
  { status: "a_fazer", accentClass: "border-t-2 border-t-primary/50" },
  { status: "em_andamento", accentClass: "border-t-2 border-t-chart-1/70" },
  { status: "aguardando", accentClass: "border-t-2 border-t-warning/70" },
  { status: "concluida", accentClass: "border-t-2 border-t-success/70" },
];

function personInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return "EQ";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

function TarefasPage() {
  const { activeOrganization, activeOrgMembers, user, can } = useTenant();
  const {
    tasks,
    deals,
    addTask,
    editTask,
    removeTask,
    changeTaskStatus,
    attachFileToTask,
    commentOnTask,
  } = useCommercial();
  const { conversations } = useAiOps();
  const { workflows } = useAutomation();

  const [viewMode, setViewMode] = useState<"lista" | "kanban">("lista");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"todos" | TaskStatus>("todos");
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [priorityFilter, setPriorityFilter] = useState<"todos" | TaskPriority>("todos");
  const [originFilter, setOriginFilter] = useState<"todos" | TaskOrigin>("todos");
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  const canWrite = can("tasks:write");

  const assignees = useMemo(() => {
    const set = new Set<string>();
    if (user?.name) set.add(user.name);
    for (const m of activeOrgMembers) {
      if (m.status !== "revoked") set.add(m.name);
    }
    for (const t of tasks) set.add(t.assigneeName);
    return Array.from(set);
  }, [activeOrgMembers, tasks, user]);

  const filteredTasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tasks.filter((t) => {
      if (onlyOverdue && !isTaskOverdue(t)) return false;
      if (statusFilter !== "todos" && t.status !== statusFilter) return false;
      if (priorityFilter !== "todos" && t.priority !== priorityFilter) return false;
      if (originFilter !== "todos" && t.origin !== originFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.assigneeName.toLowerCase().includes(q) ||
        t.department.toLowerCase().includes(q)
      );
    });
  }, [tasks, query, onlyOverdue, statusFilter, priorityFilter, originFilter]);

  if (!activeOrganization) {
    return (
      <div className="ocean-card mx-auto max-w-lg rounded-2xl p-8 text-center">
        <Building2 className="mx-auto size-10 text-muted-foreground" />
        <h1 className="mt-4 text-xl font-semibold">Selecione uma empresa</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Escolha uma organização no seletor lateral para acompanhar as tarefas da equipe.
        </p>
      </div>
    );
  }

  const openCount = tasks.filter(
    (t) => t.status !== "concluida" && t.status !== "cancelada",
  ).length;
  const inProgressCount = tasks.filter((t) => t.status === "em_andamento").length;
  const overdueCount = tasks.filter((t) => isTaskOverdue(t)).length;
  const doneCount = tasks.filter((t) => t.status === "concluida").length;
  const completionPct = tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : 0;

  const selectedTask = selectedTaskId ? (tasks.find((t) => t.id === selectedTaskId) ?? null) : null;

  const handleExportCsv = () => {
    const csv = exportRowsToCsv(
      ["Título", "Responsável", "Departamento", "Prioridade", "Origem", "Prazo", "Status"],
      filteredTasks.map((t) => [
        t.title,
        t.assigneeName,
        t.department,
        TASK_PRIORITY_LABELS[t.priority],
        TASK_ORIGIN_LABELS[t.origin],
        formatDateBr(t.dueDate),
        TASK_STATUS_LABELS[t.status],
      ]),
    );
    if (typeof window !== "undefined") {
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tarefas-${activeOrganization.id}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    }
    toast.success(`Exportadas ${filteredTasks.length} tarefa(s) em CSV`);
  };

  return (
    <>
      <PageHeader
        title="Tarefas"
        description={`Atividades humanas, automações e agentes em ${activeOrganization.tradeName}.`}
        action={
          canWrite ? (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="pill-primary flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-90"
            >
              <Plus className="size-3.5" />
              Nova tarefa
            </button>
          ) : undefined
        }
      />

      {/* 4 KPIs clicáveis no padrão ocean-card */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            setOnlyOverdue(false);
            setStatusFilter("todos");
          }}
          className={`ocean-card group rounded-2xl p-4 text-left transition-colors ${
            !onlyOverdue && statusFilter === "todos"
              ? "border-primary/50"
              : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Em Aberto
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <ClipboardList className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{openCount}</p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            de {tasks.length} tarefa(s) no total
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setOnlyOverdue(false);
            setStatusFilter("em_andamento");
          }}
          className={`ocean-card group rounded-2xl p-4 text-left transition-colors ${
            !onlyOverdue && statusFilter === "em_andamento"
              ? "border-primary/50"
              : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Em Andamento
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-chart-1/15 text-chart-1">
              <Clock className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{inProgressCount}</p>
          <p className="mt-1 text-xs text-muted-foreground">Em execução pela equipe</p>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter("todos");
            setOnlyOverdue((v) => !v);
          }}
          className={`ocean-card group rounded-2xl p-4 text-left transition-colors ${
            onlyOverdue ? "border-destructive/60" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Atrasadas
            </span>
            <span
              className={`flex size-7 items-center justify-center rounded-lg ${
                overdueCount > 0
                  ? "bg-destructive/15 text-destructive"
                  : "bg-success/15 text-success"
              }`}
            >
              <AlertTriangle className="size-3.5" />
            </span>
          </div>
          <p
            className={`mt-2 text-2xl font-bold tracking-tight tabular-nums ${
              overdueCount > 0 ? "text-destructive" : "text-success"
            }`}
          >
            {overdueCount}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {overdueCount > 0 ? "Clique para filtrar vencidas" : "Tudo em dia"}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setOnlyOverdue(false);
            setStatusFilter("concluida");
          }}
          className={`ocean-card group rounded-2xl p-4 text-left transition-colors ${
            !onlyOverdue && statusFilter === "concluida"
              ? "border-primary/50"
              : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Concluídas
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-success/15 text-success">
              <CheckCircle2 className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums text-success">
            {doneCount}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {completionPct}% de taxa de conclusão
          </p>
        </button>
      </div>

      {/* Barra de visualização + busca + filtros */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-full border border-border bg-card/80 p-1">
            <button
              type="button"
              onClick={() => setViewMode("lista")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                viewMode === "lista"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <List className="size-3.5" />
              Lista
            </button>
            <button
              type="button"
              onClick={() => setViewMode("kanban")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                viewMode === "kanban"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Kanban className="size-3.5" />
              Kanban
            </button>
          </div>

          <div className="relative min-w-[210px] flex-1 sm:w-64 sm:flex-none">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar tarefa, responsável ou departamento…"
              className="h-8 w-full rounded-full border border-border bg-card pr-3 pl-8 text-xs outline-hidden placeholder:text-muted-foreground focus:border-ring"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filtrar por status"
            value={statusFilter}
            onChange={(e) => {
              setOnlyOverdue(false);
              setStatusFilter(e.target.value as "todos" | TaskStatus);
            }}
            className="h-8 rounded-full border border-border bg-card px-3 text-xs outline-hidden focus:border-ring"
          >
            <option value="todos">Todos os status</option>
            {STATUS_LIST.map((st) => (
              <option key={st} value={st}>
                {TASK_STATUS_LABELS[st]}
              </option>
            ))}
          </select>
          <select
            aria-label="Filtrar por prioridade"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as "todos" | TaskPriority)}
            className="h-8 rounded-full border border-border bg-card px-3 text-xs outline-hidden focus:border-ring"
          >
            <option value="todos">Todas prioridades</option>
            {PRIORITY_LIST.map((p) => (
              <option key={p} value={p}>
                {TASK_PRIORITY_LABELS[p]}
              </option>
            ))}
          </select>
          <select
            aria-label="Filtrar por origem"
            value={originFilter}
            onChange={(e) => setOriginFilter(e.target.value as "todos" | TaskOrigin)}
            className="h-8 rounded-full border border-border bg-card px-3 text-xs outline-hidden focus:border-ring"
          >
            <option value="todos">Todas origens</option>
            {(["manual", "automacao", "agente_ia"] as TaskOrigin[]).map((o) => (
              <option key={o} value={o}>
                {TASK_ORIGIN_LABELS[o]}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleExportCsv}
            className="flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium hover:bg-accent"
          >
            <Download className="size-3.5" />
            CSV
          </button>
        </div>
      </div>

      {viewMode === "lista" ? (
        <div className="ocean-card overflow-hidden rounded-2xl">
          {filteredTasks.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">
              Nenhuma tarefa encontrada para os filtros selecionados.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {filteredTasks.map((t) => {
                const overdue = isTaskOverdue(t);
                const isDone = t.status === "concluida";
                const linkedDeal = t.dealId ? deals.find((d) => d.id === t.dealId) : null;
                return (
                  <div
                    key={t.id}
                    className={`flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-accent/20 sm:flex-row sm:items-center sm:justify-between ${
                      overdue ? "border-l-2 border-l-destructive bg-destructive/5" : ""
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      {/* Checkbox circular de conclusão rápida */}
                      <button
                        type="button"
                        disabled={!canWrite}
                        aria-label={
                          isDone ? `Reabrir tarefa ${t.title}` : `Concluir tarefa ${t.title}`
                        }
                        onClick={() => changeTaskStatus(t.id, isDone ? "a_fazer" : "concluida")}
                        className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border transition-colors disabled:opacity-50 ${
                          isDone
                            ? "border-success bg-success text-primary-foreground"
                            : "border-border bg-background hover:border-primary"
                        }`}
                      >
                        {isDone && <Check className="size-3" />}
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedTaskId(t.id)}
                            className={`truncate text-left text-sm font-semibold hover:text-primary ${
                              isDone ? "text-muted-foreground line-through" : ""
                            }`}
                          >
                            {t.title}
                          </button>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${TASK_PRIORITY_STYLES[t.priority]}`}
                          >
                            {TASK_PRIORITY_LABELS[t.priority]}
                          </span>
                          <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground">
                            {TASK_ORIGIN_LABELS[t.origin]}
                          </span>
                          {overdue && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-destructive/15 px-2 py-0.5 text-[10px] font-semibold text-destructive">
                              <AlertTriangle className="size-3" />
                              Atrasada
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          <span className="inline-flex items-center gap-1.5">
                            <span className="inline-flex size-5 items-center justify-center rounded-full bg-secondary text-[9px] font-bold text-foreground">
                              {personInitials(t.assigneeName)}
                            </span>
                            {t.assigneeName} · {t.department}
                          </span>
                          {t.startDate && (
                            <span className="tabular-nums">
                              Início: {formatDateBr(t.startDate)}
                            </span>
                          )}
                          <span
                            className={`tabular-nums ${
                              overdue ? "font-semibold text-destructive" : ""
                            }`}
                          >
                            Prazo: {formatDateBr(t.dueDate)}
                          </span>
                          {linkedDeal && (
                            <Link
                              to="/crm"
                              className="inline-flex items-center gap-1 text-chart-1 hover:underline"
                            >
                              <Link2 className="size-3" />
                              {linkedDeal.title}
                            </Link>
                          )}
                          {t.conversationId && (
                            <Link
                              to="/atendimento"
                              className="inline-flex items-center gap-1 text-chart-1 hover:underline"
                            >
                              <Link2 className="size-3" />
                              Conversa vinculada
                            </Link>
                          )}
                          {t.workflowId && (
                            <Link
                              to="/automacoes"
                              className="inline-flex items-center gap-1 text-warning hover:underline"
                            >
                              <Link2 className="size-3" />
                              Automação vinculada
                            </Link>
                          )}
                          {(t.attachments?.length ?? 0) > 0 && (
                            <span className="inline-flex items-center gap-1">
                              <Paperclip className="size-3" />
                              {t.attachments?.length}
                            </span>
                          )}
                          {t.comments.length > 0 && (
                            <span className="inline-flex items-center gap-1">
                              <MessageSquare className="size-3" />
                              {t.comments.length}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <select
                        aria-label={`Status de ${t.title}`}
                        disabled={!canWrite}
                        value={t.status}
                        onChange={(e) => changeTaskStatus(t.id, e.target.value as TaskStatus)}
                        className="h-8 rounded-full border border-border bg-background px-3 text-xs outline-hidden focus:border-ring disabled:opacity-60"
                      >
                        {STATUS_LIST.map((st) => (
                          <option key={st} value={st}>
                            {TASK_STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {KANBAN_STATUSES.map(({ status, accentClass }) => {
            const colTasks = filteredTasks.filter((t) => t.status === status);
            return (
              <div key={status} className={`ocean-card rounded-2xl p-3 ${accentClass}`}>
                <div className="mb-3 flex items-center justify-between px-1">
                  <h3 className="text-sm font-semibold">{TASK_STATUS_LABELS[status]}</h3>
                  <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold tabular-nums text-muted-foreground">
                    {colTasks.length}
                  </span>
                </div>
                <div className="space-y-2.5">
                  {colTasks.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                      Sem tarefas
                    </p>
                  ) : (
                    colTasks.map((t) => {
                      const overdue = isTaskOverdue(t);
                      return (
                        <div
                          key={t.id}
                          className="rounded-xl border border-border/80 bg-card/85 p-3.5 text-xs transition-colors hover:border-primary/40"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${TASK_PRIORITY_STYLES[t.priority]}`}
                            >
                              {TASK_PRIORITY_LABELS[t.priority]}
                            </span>
                            <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground">
                              {TASK_ORIGIN_LABELS[t.origin]}
                            </span>
                            {overdue && (
                              <span className="rounded-full bg-destructive/15 px-1.5 py-0.5 text-[10px] font-semibold text-destructive">
                                Atrasada
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedTaskId(t.id)}
                            className="mt-2 block w-full text-left text-sm font-semibold leading-snug hover:text-primary"
                          >
                            {t.title}
                          </button>
                          <p className="mt-1 text-[11px] text-muted-foreground">
                            {t.assigneeName} · {t.department}
                          </p>
                          <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/70 pt-2.5">
                            <span
                              className={`text-[11px] tabular-nums ${
                                overdue ? "font-semibold text-destructive" : "text-muted-foreground"
                              }`}
                            >
                              {formatDateBr(t.dueDate)}
                            </span>
                            <select
                              aria-label={`Mover status de ${t.title}`}
                              disabled={!canWrite}
                              value={t.status}
                              onChange={(e) => changeTaskStatus(t.id, e.target.value as TaskStatus)}
                              className="h-7 rounded-full border border-border bg-background px-2 text-[11px]"
                            >
                              {STATUS_LIST.map((st) => (
                                <option key={st} value={st}>
                                  {TASK_STATUS_LABELS[st]}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <CreateTaskDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        assignees={assignees}
        deals={deals}
        conversations={conversations}
        workflows={workflows}
        onSubmit={(input) => {
          addTask(input);
          setCreateOpen(false);
        }}
      />

      {selectedTask && (
        <TaskDetailDialog
          task={selectedTask}
          assignees={assignees}
          linkedDealTitle={
            selectedTask.dealId
              ? (deals.find((d) => d.id === selectedTask.dealId)?.title ?? null)
              : null
          }
          linkedConvName={
            selectedTask.conversationId
              ? (conversations.find((c) => c.id === selectedTask.conversationId)?.contactName ??
                null)
              : null
          }
          linkedWorkflowName={
            selectedTask.workflowId
              ? (workflows.find((w) => w.id === selectedTask.workflowId)?.name ?? null)
              : null
          }
          canWrite={canWrite}
          onClose={() => setSelectedTaskId(null)}
          onChangeStatus={(status) => changeTaskStatus(selectedTask.id, status)}
          onUpdate={(patch) => editTask(selectedTask.id, patch)}
          onDelete={() => {
            removeTask(selectedTask.id);
            setSelectedTaskId(null);
          }}
          onAttachFile={(fileName) => attachFileToTask(selectedTask.id, fileName)}
          onAddComment={(body) => commentOnTask(selectedTask.id, body)}
        />
      )}
    </>
  );
}

function CreateTaskDialog({
  open,
  onOpenChange,
  assignees,
  deals,
  conversations,
  workflows,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  assignees: string[];
  deals: ReturnType<typeof useCommercial>["deals"];
  conversations: { id: string; contactName: string }[];
  workflows: { id: string; name: string }[];
  onSubmit: (input: Parameters<ReturnType<typeof useCommercial>["addTask"]>[0]) => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assigneeName, setAssigneeName] = useState(assignees[0] ?? "Equipe");
  const [department, setDepartment] = useState("Comercial");
  const [priority, setPriority] = useState<TaskPriority>("media");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [dealId, setDealId] = useState("");
  const [conversationId, setConversationId] = useState("");
  const [workflowId, setWorkflowId] = useState("");
  const [attachments, setAttachments] = useState<string[]>([]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const linked = deals.find((d) => d.id === dealId);
    onSubmit({
      title,
      description,
      assigneeName,
      department,
      priority,
      origin: "manual",
      startDate,
      dueDate,
      dealId: linked?.id,
      contactId: linked?.contactId,
      conversationId: conversationId || undefined,
      workflowId: workflowId || undefined,
      attachments: attachments.length > 0 ? attachments : undefined,
    });
    setTitle("");
    setDescription("");
    setDealId("");
    setConversationId("");
    setWorkflowId("");
    setAttachments([]);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Nova tarefa</DialogTitle>
          <DialogDescription>
            Crie uma atividade com data de início, anexos e vínculo a CRM, conversa ou automação.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-3 py-2 sm:grid-cols-2">
          <Field label="Título *" className="sm:col-span-2">
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Enviar proposta atualizada"
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            />
          </Field>
          <Field label="Responsável">
            <select
              value={assigneeName}
              onChange={(e) => setAssigneeName(e.target.value)}
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            >
              {assignees.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Departamento">
            <input
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            />
          </Field>
          <Field label="Data de início">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            />
          </Field>
          <Field label="Prazo">
            <input
              type="date"
              required
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            />
          </Field>
          <Field label="Prioridade">
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            >
              {PRIORITY_LIST.map((p) => (
                <option key={p} value={p}>
                  {TASK_PRIORITY_LABELS[p]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Vincular oportunidade CRM">
            <select
              value={dealId}
              onChange={(e) => setDealId(e.target.value)}
              className="h-9 w-full rounded-md border border-border bg-card px-2 text-xs"
            >
              <option value="">Sem vínculo</option>
              {deals.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Vincular conversa">
            <select
              value={conversationId}
              onChange={(e) => setConversationId(e.target.value)}
              className="h-9 w-full rounded-md border border-border bg-card px-2 text-xs"
            >
              <option value="">Sem vínculo</option>
              {conversations.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.contactName}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Vincular automação">
            <select
              value={workflowId}
              onChange={(e) => setWorkflowId(e.target.value)}
              className="h-9 w-full rounded-md border border-border bg-card px-2 text-xs"
            >
              <option value="">Sem vínculo</option>
              {workflows.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Anexar documentos" className="sm:col-span-2">
            <input
              type="file"
              multiple
              onChange={(e) => {
                const names = Array.from(e.target.files ?? []).map((f) => f.name);
                if (names.length > 0) setAttachments((prev) => [...prev, ...names]);
              }}
              className="block w-full text-xs text-muted-foreground file:mr-2 file:rounded-md file:border file:border-border file:bg-secondary file:px-2.5 file:py-1 file:text-xs file:text-foreground"
            />
          </Field>
          <Field label="Descrição" className="sm:col-span-2">
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-md border border-border bg-card p-3 text-sm"
            />
          </Field>
          <DialogFooter className="sm:col-span-2">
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
              Criar tarefa
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function TaskDetailDialog({
  task,
  assignees,
  linkedDealTitle,
  linkedConvName,
  linkedWorkflowName,
  canWrite,
  onClose,
  onChangeStatus,
  onUpdate,
  onDelete,
  onAttachFile,
  onAddComment,
}: {
  task: Task;
  assignees: string[];
  linkedDealTitle: string | null;
  linkedConvName: string | null;
  linkedWorkflowName: string | null;
  canWrite: boolean;
  onClose: () => void;
  onChangeStatus: (status: TaskStatus) => void;
  onUpdate: (patch: {
    title: string;
    description: string;
    assigneeName: string;
    department: string;
    priority: TaskPriority;
    dueDate: string;
  }) => void;
  onDelete: () => void;
  onAttachFile: (fileName: string) => void;
  onAddComment: (body: string) => void;
}) {
  const [comment, setComment] = useState("");
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description);
  const [assigneeName, setAssigneeName] = useState(task.assigneeName);
  const [department, setDepartment] = useState(task.department);
  const [priority, setPriority] = useState<TaskPriority>(task.priority);
  const [dueDate, setDueDate] = useState(task.dueDate);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <div className="flex items-start justify-between gap-2 pr-6">
            <div>
              <DialogTitle>{task.title}</DialogTitle>
              <DialogDescription>
                {task.assigneeName} · {task.department}
                {task.startDate ? ` · Início ${formatDateBr(task.startDate)}` : ""} · Prazo{" "}
                {formatDateBr(task.dueDate)}
              </DialogDescription>
            </div>
            {canWrite && (
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setEditing((v) => !v)}
                  className="inline-flex h-7 items-center gap-1 rounded-full border border-border px-2.5 text-[11px] font-medium hover:bg-accent"
                >
                  <Pencil className="size-3" />
                  {editing ? "Fechar" : "Editar"}
                </button>
                <button
                  type="button"
                  aria-label={`Excluir tarefa ${task.title}`}
                  onClick={onDelete}
                  className="inline-flex h-7 items-center gap-1 rounded-full border border-destructive/30 px-2.5 text-[11px] font-medium text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="size-3" />
                  Excluir
                </button>
              </div>
            )}
          </div>
        </DialogHeader>
        <div className="space-y-4 py-2">
          {editing ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!title.trim()) return;
                onUpdate({ title, description, assigneeName, department, priority, dueDate });
                setEditing(false);
              }}
              className="grid gap-2.5 rounded-xl border border-border bg-sidebar p-3.5 sm:grid-cols-2"
            >
              <Field label="Título *" className="sm:col-span-2">
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="h-8 w-full rounded-lg border border-border bg-card px-2.5 text-xs"
                />
              </Field>
              <Field label="Responsável">
                <select
                  value={assigneeName}
                  onChange={(e) => setAssigneeName(e.target.value)}
                  className="h-8 w-full rounded-lg border border-border bg-card px-2 text-xs"
                >
                  {assignees.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Departamento">
                <input
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="h-8 w-full rounded-lg border border-border bg-card px-2.5 text-xs"
                />
              </Field>
              <Field label="Prioridade">
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  className="h-8 w-full rounded-lg border border-border bg-card px-2 text-xs"
                >
                  {PRIORITY_LIST.map((p) => (
                    <option key={p} value={p}>
                      {TASK_PRIORITY_LABELS[p]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Prazo">
                <input
                  type="date"
                  required
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="h-8 w-full rounded-lg border border-border bg-card px-2.5 text-xs"
                />
              </Field>
              <Field label="Descrição" className="sm:col-span-2">
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-lg border border-border bg-card p-2 text-xs"
                />
              </Field>
              <div className="flex justify-end gap-2 sm:col-span-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="h-8 rounded-full border border-border px-3 text-xs hover:bg-accent"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="pill-primary h-8 rounded-full bg-primary px-3.5 text-xs font-semibold text-primary-foreground"
                >
                  Salvar tarefa
                </button>
              </div>
            </form>
          ) : (
            task.description && <p className="text-sm text-muted-foreground">{task.description}</p>
          )}
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-sidebar p-3 text-xs">
            <span
              className={`rounded-full px-2 py-0.5 font-medium ${TASK_PRIORITY_STYLES[task.priority]}`}
            >
              {TASK_PRIORITY_LABELS[task.priority]}
            </span>
            <span className="rounded-full bg-secondary px-2 py-0.5 text-muted-foreground">
              Origem: {TASK_ORIGIN_LABELS[task.origin]}
            </span>
            {linkedDealTitle && <span className="text-primary">CRM: {linkedDealTitle}</span>}
            {linkedConvName && <span className="text-chart-1">Conversa: {linkedConvName}</span>}
            {linkedWorkflowName && (
              <span className="text-warning">Automação: {linkedWorkflowName}</span>
            )}
            <select
              disabled={!canWrite}
              value={task.status}
              onChange={(e) => onChangeStatus(e.target.value as TaskStatus)}
              className="ml-auto h-7 rounded border border-border bg-card px-2 text-xs"
            >
              {STATUS_LIST.map((st) => (
                <option key={st} value={st}>
                  {TASK_STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2 rounded-lg border border-border bg-sidebar p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-medium text-muted-foreground">
                <Paperclip className="size-3.5" />
                Anexos ({task.attachments?.length ?? 0})
              </span>
              {canWrite && (
                <label className="cursor-pointer rounded border border-border bg-card px-2 py-0.5 hover:bg-accent">
                  + Anexar
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) onAttachFile(f.name);
                    }}
                  />
                </label>
              )}
            </div>
            {(task.attachments ?? []).length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {(task.attachments ?? []).map((att) => (
                  <span key={att} className="rounded-full bg-card px-2.5 py-0.5 text-[11px]">
                    📎 {att}
                  </span>
                ))}
              </div>
            )}
          </div>

          {(task.history?.length ?? 0) > 0 && (
            <div className="space-y-1.5">
              <p className="flex items-center gap-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                <History className="size-3.5" />
                Histórico de alterações ({task.history?.length})
              </p>
              <div className="space-y-1">
                {(task.history ?? []).map((h) => (
                  <div
                    key={h.id}
                    className="rounded border border-border bg-sidebar px-3 py-1.5 text-xs"
                  >
                    <span>{h.summary}</span>
                    <span className="ml-2 text-[10px] text-muted-foreground">· {h.actorName}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Comentários ({task.comments.length})
            </p>
            {task.comments.length === 0 ? (
              <p className="text-xs text-muted-foreground">Nenhum comentário ainda.</p>
            ) : (
              task.comments.map((c) => (
                <div key={c.id} className="rounded-lg border border-border bg-card p-3 text-sm">
                  <p>{c.body}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">{c.authorName}</p>
                </div>
              ))
            )}
            {canWrite && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!comment.trim()) return;
                  onAddComment(comment);
                  setComment("");
                }}
                className="flex gap-2 pt-2"
              >
                <input
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Adicionar comentário…"
                  className="h-9 flex-1 rounded-lg border border-border bg-card px-3 text-sm outline-hidden focus:border-ring"
                />
                <button
                  type="submit"
                  aria-label="Enviar comentário"
                  className="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground hover:opacity-90"
                >
                  <Send className="size-4" />
                </button>
              </form>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  label,
  children,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`block space-y-1 ${className}`}>
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
