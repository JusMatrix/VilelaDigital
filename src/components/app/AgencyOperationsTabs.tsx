import { useMemo, useState } from "react";
import {
  Plus,
  Clock,
  Kanban,
  List,
  CalendarDays,
  UserCheck,
  Users,
  AlertTriangle,
  Search,
  LayoutGrid,
  Table2,
  Download,
  CheckSquare,
  Building2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAgencyOs } from "@/lib/agency-os/AgencyOsContext";
import { useAgencyOpsStage } from "@/lib/agency-os/operations/AgencyOpsStageContext";
import {
  getEmployeeWorkload,
  getProjectMetrics,
  getTaskLoggedHours,
  OP_TASK_STATUS_LABELS,
  OP_TASK_STATUSES,
  PROJECT_STATUS_LABELS,
} from "@/lib/agency-os/operations/store";
import type {
  AgencyOpTask,
  OpPriority,
  OpTaskStatus,
  ProjectStatus,
  TaskComplexity,
} from "@/lib/agency-os/operations/types";
import { formatDateBr } from "@/lib/agency-os/store";
import { exportRowsToCsv } from "@/lib/automation/store";
import { brl } from "@/lib/mock-data";

function personInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "EQ";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

function projectStatusBadgeClass(status: ProjectStatus): string {
  switch (status) {
    case "em_andamento":
      return "bg-chart-1/15 text-chart-1";
    case "concluido":
      return "bg-success/15 text-success";
    case "em_atencao":
      return "bg-warning/15 text-warning";
    case "arquivado":
      return "bg-secondary text-muted-foreground";
    default:
      return "bg-secondary text-foreground";
  }
}

export function ProjetosTab({
  onOpenTasks,
  onOpenClient360,
}: {
  onOpenTasks?: (projectId: string) => void;
  onOpenClient360?: (clientName: string) => void;
}) {
  const { state, addProject, changeProjectStatus } = useAgencyOpsStage();
  const [newOpen, setNewOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"cards" | "tabela">("cards");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"todos" | ProjectStatus>("todos");

  const filteredProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.projects.filter((p) => {
      if (statusFilter !== "todos" && p.status !== statusFilter) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.clientName.toLowerCase().includes(q) &&
        !p.contractNumber.toLowerCase().includes(q) &&
        !p.managerName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.projects, query, statusFilter]);

  const handleExportCsv = () => {
    const csv = exportRowsToCsv(
      [
        "Projeto",
        "Cliente",
        "Contrato",
        "Gestor",
        "Status",
        "Orçamento (BRL)",
        "Horas Apontadas",
        "Horas Previstas",
        "Prazo",
      ],
      filteredProjects.map((p) => {
        const m = getProjectMetrics(p, state.tasks, state.timeEntries);
        return [
          p.name,
          p.clientName,
          p.contractNumber,
          p.managerName,
          PROJECT_STATUS_LABELS[p.status],
          p.budgetBrl.toFixed(2),
          m.loggedHours,
          p.plannedHours,
          formatDateBr(p.dueDate),
        ];
      }),
    );
    if (typeof window !== "undefined") {
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "projetos-operacional.csv";
      a.click();
      window.URL.revokeObjectURL(url);
    }
    toast.success(`${filteredProjects.length} projeto(s) exportado(s) em CSV`);
  };

  return (
    <div className="space-y-4">
      <div className="ocean-card flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-border p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px]">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar projeto, cliente ou gestor…"
              className="h-8 w-full rounded-full border border-border bg-background pr-3 pl-8 text-xs outline-hidden focus:border-ring"
            />
          </div>
          <select
            aria-label="Filtrar status de projetos"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "todos" | ProjectStatus)}
            className="h-8 rounded-full border border-border bg-background px-3 text-xs"
          >
            <option value="todos">Todos os status</option>
            {(Object.keys(PROJECT_STATUS_LABELS) as ProjectStatus[]).map((st) => (
              <option key={st} value={st}>
                {PROJECT_STATUS_LABELS[st]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-full border border-border bg-sidebar p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                viewMode === "cards"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <LayoutGrid className="size-3" />
              Cards
            </button>
            <button
              type="button"
              onClick={() => setViewMode("tabela")}
              className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                viewMode === "tabela"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Table2 className="size-3" />
              Tabela
            </button>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="flex h-8 items-center gap-1.5 rounded-full border border-border bg-background px-3 text-xs font-medium hover:bg-accent"
          >
            <Download className="size-3.5" />
            Exportar
          </button>
          <button
            type="button"
            onClick={() => setNewOpen(true)}
            className="pill-primary flex h-8 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
          >
            <Plus className="size-3.5" />
            Novo projeto
          </button>
        </div>
      </div>

      {viewMode === "cards" && (
        <div className="grid gap-3.5 lg:grid-cols-2">
          {filteredProjects.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border bg-card p-8 text-center text-xs text-muted-foreground lg:col-span-2">
              Nenhum projeto encontrado para os filtros aplicados.
            </p>
          ) : (
            filteredProjects.map((prj) => {
              const metrics = getProjectMetrics(prj, state.tasks, state.timeEntries);
              const projectTasks = state.tasks.filter(
                (t) => t.projectId === prj.id && t.status !== "cancelado",
              );
              const doneTasks = projectTasks.filter(
                (t) => t.status === "concluido" || t.status === "aprovado",
              ).length;
              const hoursPct =
                prj.plannedHours > 0
                  ? Math.min(100, Math.round((metrics.loggedHours / prj.plannedHours) * 100))
                  : 0;
              return (
                <div
                  key={prj.id}
                  className="ocean-card flex flex-col space-y-3.5 rounded-2xl border border-border p-4 text-xs transition-all hover:border-primary/35"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="truncate text-sm font-semibold">{prj.name}</h3>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${projectStatusBadgeClass(prj.status)}`}
                        >
                          {PROJECT_STATUS_LABELS[prj.status]}
                        </span>
                        <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] capitalize text-muted-foreground">
                          {prj.priority}
                        </span>
                      </div>
                      <p className="mt-1 text-muted-foreground">
                        {prj.clientName} · {prj.contractNumber} · Gestor: {prj.managerName}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-bold tabular-nums text-foreground">
                      {brl(prj.budgetBrl)}
                    </span>
                  </div>

                  {/* Duas barras: Progresso de Tarefas + Consumo de Horas */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-muted-foreground">
                          Entregas ({doneTasks}/{projectTasks.length})
                        </span>
                        <span className="font-semibold tabular-nums">{metrics.progressPct}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                        <div
                          className="h-full rounded-full bg-success transition-all"
                          style={{ width: `${metrics.progressPct}%` }}
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-muted-foreground">
                          Horas ({metrics.loggedHours}h / {prj.plannedHours}h)
                        </span>
                        <span className="font-semibold tabular-nums">{hoursPct}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                        <div
                          className={`h-full rounded-full transition-all ${
                            hoursPct > 90 ? "bg-warning" : "bg-chart-1"
                          }`}
                          style={{ width: `${hoursPct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Metadados + Equipe em avatares */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 bg-secondary/30 px-3 py-2 text-[11px]">
                    <div className="flex items-center gap-4">
                      <div>
                        <span className="text-muted-foreground">Prazo: </span>
                        <strong className="tabular-nums text-foreground">
                          {formatDateBr(prj.dueDate)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Atrasos: </span>
                        <strong
                          className={`tabular-nums ${
                            metrics.overdueCount > 0 ? "text-destructive" : "text-success"
                          }`}
                        >
                          {metrics.overdueCount} tarefa(s)
                        </strong>
                      </div>
                    </div>

                    <div className="flex items-center -space-x-1.5">
                      {prj.teamMembers.slice(0, 4).map((member) => (
                        <span
                          key={member}
                          title={member}
                          className="grid size-6 place-items-center rounded-full border border-card bg-secondary text-[9px] font-bold text-foreground"
                        >
                          {personInitials(member)}
                        </span>
                      ))}
                      {prj.teamMembers.length > 4 && (
                        <span className="grid size-6 place-items-center rounded-full border border-card bg-primary/20 text-[9px] font-bold text-primary">
                          +{prj.teamMembers.length - 4}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Rodapé acionável */}
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {onOpenTasks && (
                        <button
                          type="button"
                          onClick={() => onOpenTasks(prj.id)}
                          className="inline-flex h-7 items-center gap-1 rounded-full border border-border bg-background px-2.5 text-[11px] font-medium hover:border-primary/40 hover:bg-accent"
                        >
                          <CheckSquare className="size-3 text-primary" />
                          Ver tarefas ({projectTasks.length})
                        </button>
                      )}
                      {onOpenClient360 && (
                        <button
                          type="button"
                          onClick={() => onOpenClient360(prj.clientName)}
                          className="inline-flex h-7 items-center gap-1 rounded-full border border-border bg-background px-2.5 text-[11px] font-medium hover:bg-accent"
                        >
                          <Building2 className="size-3 text-muted-foreground" />
                          Ficha 360°
                        </button>
                      )}
                    </div>

                    <select
                      aria-label={`Status do projeto ${prj.name}`}
                      value={prj.status}
                      onChange={(e) => changeProjectStatus(prj.id, e.target.value as ProjectStatus)}
                      className="h-7 rounded-full border border-border bg-background px-2.5 text-[11px] font-medium"
                    >
                      {(Object.keys(PROJECT_STATUS_LABELS) as ProjectStatus[]).map((st) => (
                        <option key={st} value={st}>
                          {PROJECT_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {viewMode === "tabela" && (
        <div className="ocean-card overflow-x-auto rounded-2xl border border-border">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-secondary/40 text-[11px] text-muted-foreground">
              <tr>
                <th className="px-3.5 py-2.5 font-semibold">Projeto / Cliente</th>
                <th className="px-3.5 py-2.5 font-semibold">Gestor</th>
                <th className="px-3.5 py-2.5 font-semibold">Status</th>
                <th className="px-3.5 py-2.5 text-right font-semibold">Horas</th>
                <th className="px-3.5 py-2.5 text-right font-semibold">Progresso</th>
                <th className="px-3.5 py-2.5 font-semibold">Prazo</th>
                <th className="px-3.5 py-2.5 text-right font-semibold">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {filteredProjects.map((prj) => {
                const m = getProjectMetrics(prj, state.tasks, state.timeEntries);
                return (
                  <tr key={prj.id} className="hover:bg-accent/25">
                    <td className="px-3.5 py-3">
                      <p className="font-semibold">{prj.name}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {prj.clientName} · {prj.contractNumber}
                      </p>
                    </td>
                    <td className="px-3.5 py-3 text-muted-foreground">{prj.managerName}</td>
                    <td className="px-3.5 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${projectStatusBadgeClass(prj.status)}`}
                      >
                        {PROJECT_STATUS_LABELS[prj.status]}
                      </span>
                    </td>
                    <td className="px-3.5 py-3 text-right tabular-nums">
                      {m.loggedHours}h / {prj.plannedHours}h
                    </td>
                    <td className="px-3.5 py-3 text-right font-semibold tabular-nums">
                      {m.progressPct}%
                    </td>
                    <td className="px-3.5 py-3 tabular-nums text-muted-foreground">
                      {formatDateBr(prj.dueDate)}
                    </td>
                    <td className="px-3.5 py-3 text-right">
                      {onOpenTasks && (
                        <button
                          type="button"
                          onClick={() => onOpenTasks(prj.id)}
                          className="h-7 rounded-full border border-border px-2.5 text-[11px] hover:bg-accent"
                        >
                          Tarefas
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <CreateProjectDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        employees={state.employees.map((e) => e.name)}
        onSubmit={(input) => {
          addProject(input);
          setNewOpen(false);
        }}
      />
    </div>
  );
}

export function TarefasOperacionaisTab({
  projectFilterId,
  onClearProjectFilter,
}: {
  projectFilterId?: string | null;
  onClearProjectFilter?: () => void;
}) {
  const { state: agencyOs, activeRoleConfig } = useAgencyOs();
  const { state, addTask, changeTaskStatus, addTimeEntry } = useAgencyOpsStage();
  const [view, setView] = useState<"kanban" | "lista" | "calendario" | "minhas" | "carga">(
    "kanban",
  );
  const [query, setQuery] = useState("");
  const [assigneeFilter, setAssigneeFilter] = useState("todos");
  const [hideEmptyCols, setHideEmptyCols] = useState(false);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<OpTaskStatus | null>(null);
  const [newTaskOpen, setNewTaskOpen] = useState(false);
  const [loggingTask, setLoggingTask] = useState<AgencyOpTask | null>(null);

  const currentUserName =
    agencyOs.users.find((u) => u.roleCode === activeRoleConfig.code)?.name ??
    state.employees[0]?.name ??
    "Lucas Ferreira";

  const assignees = useMemo(
    () => Array.from(new Set(state.tasks.map((t) => t.assigneeName).filter(Boolean))).sort(),
    [state.tasks],
  );

  const activeProjectName = projectFilterId
    ? state.projects.find((p) => p.id === projectFilterId)?.name
    : undefined;

  const filteredTasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.tasks.filter((t) => {
      if (projectFilterId && t.projectId !== projectFilterId) return false;
      if (view === "minhas" && t.assigneeName !== currentUserName) return false;
      if (assigneeFilter !== "todos" && t.assigneeName !== assigneeFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.clientName.toLowerCase().includes(q) ||
        t.assigneeName.toLowerCase().includes(q)
      );
    });
  }, [state.tasks, projectFilterId, query, view, currentUserName, assigneeFilter]);

  const allKanbanStatuses = OP_TASK_STATUSES.filter((s) => s !== "cancelado");
  const kanbanStatuses = hideEmptyCols
    ? allKanbanStatuses.filter((st) => filteredTasks.some((t) => t.status === st))
    : allKanbanStatuses;

  return (
    <div className="space-y-4">
      <div className="ocean-card flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-border p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap rounded-full border border-border bg-sidebar p-0.5 text-xs">
            {(
              [
                ["kanban", "Kanban", Kanban],
                ["lista", "Lista", List],
                ["calendario", "Calendário", CalendarDays],
                ["minhas", "Minhas", UserCheck],
                ["carga", "Carga", Users],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setView(id)}
                className={`flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium ${
                  view === id
                    ? "pill-primary bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon className="size-3.5" />
                {label}
              </button>
            ))}
          </div>

          {view === "kanban" && (
            <button
              type="button"
              onClick={() => setHideEmptyCols((v) => !v)}
              className={`h-7 rounded-full border px-3 text-[11px] font-medium ${
                hideEmptyCols
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-border bg-background text-muted-foreground hover:text-foreground"
              }`}
            >
              {hideEmptyCols ? "Mostrar todas etapas" : "Ocultar vazias"}
            </button>
          )}

          {activeProjectName && onClearProjectFilter && (
            <button
              type="button"
              onClick={onClearProjectFilter}
              className="inline-flex h-7 items-center gap-1 rounded-full bg-chart-1/15 px-2.5 text-[11px] font-semibold text-chart-1"
            >
              Projeto: {activeProjectName}
              <X className="size-3" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filtrar responsável"
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="h-8 rounded-full border border-border bg-background px-3 text-xs"
          >
            <option value="todos">Todos responsáveis</option>
            {assignees.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <div className="relative min-w-[200px]">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar tarefa ou cliente…"
              className="h-8 w-full rounded-full border border-border bg-background pr-3 pl-8 text-xs outline-hidden focus:border-ring"
            />
          </div>
          <button
            type="button"
            onClick={() => setNewTaskOpen(true)}
            className="pill-primary flex h-8 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
          >
            <Plus className="size-3.5" />
            Nova tarefa
          </button>
        </div>
      </div>

      {view === "kanban" && (
        <div className="overflow-x-auto pb-3">
          <div
            className="grid gap-3"
            style={{
              minWidth: `${Math.max(kanbanStatuses.length * 255, 760)}px`,
              gridTemplateColumns: `repeat(${Math.max(1, kanbanStatuses.length)}, minmax(0, 1fr))`,
            }}
          >
            {kanbanStatuses.map((st) => {
              const items = filteredTasks.filter((t) => t.status === st);
              const isDropTarget = dragOverStatus === st;
              return (
                <div
                  key={st}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverStatus !== st) setDragOverStatus(st);
                  }}
                  onDragLeave={() => {
                    if (dragOverStatus === st) setDragOverStatus(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const id = draggedTaskId || e.dataTransfer.getData("text/plain");
                    setDraggedTaskId(null);
                    setDragOverStatus(null);
                    if (id) changeTaskStatus(id, st);
                  }}
                  className={`rounded-2xl border p-3 transition-colors ${
                    isDropTarget ? "border-primary bg-primary/10" : "border-border bg-sidebar/70"
                  }`}
                >
                  <div className="mb-2.5 flex items-center justify-between border-b border-border/60 px-0.5 pb-2">
                    <h3 className="truncate text-xs font-semibold">{OP_TASK_STATUS_LABELS[st]}</h3>
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold">
                      {items.length}
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    {items.map((t) => {
                      const logged = getTaskLoggedHours(state.timeEntries, t.id);
                      const hoursPct =
                        t.estimatedHours > 0
                          ? Math.min(100, Math.round((logged / t.estimatedHours) * 100))
                          : 0;
                      const isOverdue =
                        t.status !== "concluido" &&
                        t.status !== "aprovado" &&
                        t.dueDate < "2026-12-27";
                      return (
                        <div
                          key={t.id}
                          draggable
                          onDragStart={(e) => {
                            setDraggedTaskId(t.id);
                            e.dataTransfer.setData("text/plain", t.id);
                          }}
                          onDragEnd={() => {
                            setDraggedTaskId(null);
                            setDragOverStatus(null);
                          }}
                          className={`ocean-card cursor-grab space-y-2 rounded-xl border p-3 text-xs transition-all hover:border-primary/40 active:cursor-grabbing ${
                            isOverdue ? "border-destructive/45" : "border-border"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-semibold leading-snug">{t.title}</p>
                            <span
                              className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase ${
                                t.priority === "alta" || t.priority === "urgente"
                                  ? "bg-warning/15 text-warning"
                                  : "bg-secondary text-muted-foreground"
                              }`}
                            >
                              {t.priority}
                            </span>
                          </div>

                          <p className="text-[11px] text-muted-foreground">
                            {t.clientName} · {t.assigneeName}
                          </p>

                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[10px]">
                              <span className="tabular-nums text-muted-foreground">
                                {logged}h / {t.estimatedHours}h · {t.complexity}
                              </span>
                              <span
                                className={`tabular-nums font-medium ${
                                  isOverdue ? "text-destructive" : "text-muted-foreground"
                                }`}
                              >
                                {isOverdue ? "Atrasada · " : "Prazo "}
                                {formatDateBr(t.dueDate)}
                              </span>
                            </div>
                            <div className="h-1 w-full overflow-hidden rounded-full bg-secondary">
                              <div
                                className={`h-full rounded-full ${
                                  hoursPct > 95 ? "bg-warning" : "bg-chart-1"
                                }`}
                                style={{ width: `${hoursPct}%` }}
                              />
                            </div>
                          </div>

                          {t.reworkCount > 0 && (
                            <p className="rounded-lg bg-warning/15 px-2 py-0.5 text-[10px] font-medium text-warning">
                              Retrabalho: {t.reworkCount}x em Ajustes
                            </p>
                          )}

                          <div className="flex items-center gap-1.5 border-t border-border/60 pt-2">
                            <select
                              aria-label={`Mover ${t.title}`}
                              value={t.status}
                              onChange={(e) =>
                                changeTaskStatus(t.id, e.target.value as OpTaskStatus)
                              }
                              className="h-7 flex-1 rounded-full border border-border bg-background px-2 text-[11px]"
                            >
                              {OP_TASK_STATUSES.map((s) => (
                                <option key={s} value={s}>
                                  {OP_TASK_STATUS_LABELS[s]}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              aria-label={`Apontar horas em ${t.title}`}
                              onClick={() => setLoggingTask(t)}
                              className="flex h-7 items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2.5 text-[10px] font-semibold text-primary hover:bg-primary/20"
                            >
                              <Clock className="size-3" />
                              +h
                            </button>
                          </div>
                        </div>
                      );
                    })}
                    {items.length === 0 && (
                      <p className="rounded-xl border border-dashed border-border/70 p-4 text-center text-[11px] text-muted-foreground">
                        Arraste uma tarefa para cá
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {(view === "lista" || view === "minhas") && (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          {filteredTasks.length === 0 ? (
            <p className="p-8 text-center text-xs text-muted-foreground">
              Nenhuma tarefa encontrada nesta visão.
            </p>
          ) : (
            <div className="divide-y divide-border text-xs">
              {filteredTasks.map((t) => {
                const logged = getTaskLoggedHours(state.timeEntries, t.id);
                return (
                  <div
                    key={t.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold">{t.title}</p>
                      <p className="text-muted-foreground">
                        {t.clientName} · {t.assigneeName} · Início {formatDateBr(t.startDate)} ·
                        Prazo {formatDateBr(t.dueDate)} · {logged}h / {t.estimatedHours}h
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={t.status}
                        onChange={(e) => changeTaskStatus(t.id, e.target.value as OpTaskStatus)}
                        className="h-8 rounded-full border border-border bg-background px-2.5 text-xs"
                      >
                        {OP_TASK_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {OP_TASK_STATUS_LABELS[s]}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setLoggingTask(t)}
                        className="flex h-8 items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-3 text-xs font-medium text-primary hover:bg-primary/20"
                      >
                        <Clock className="size-3.5" />
                        Apontar horas
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {view === "calendario" && (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="border-b border-border px-4 py-2.5 text-xs font-semibold">
            Calendário operacional por prazo de entrega
          </div>
          <div className="divide-y divide-border text-xs">
            {[...filteredTasks]
              .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
              .map((t) => (
                <div
                  key={t.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
                >
                  <div>
                    <p className="font-semibold">
                      {formatDateBr(t.dueDate)} · {t.title}
                    </p>
                    <p className="text-muted-foreground">
                      {t.clientName} · {t.assigneeName} · {OP_TASK_STATUS_LABELS[t.status]}
                    </p>
                  </div>
                  <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[11px] tabular-nums">
                    {t.estimatedHours}h est.
                  </span>
                </div>
              ))}
          </div>
        </div>
      )}

      {view === "carga" && (
        <div className="grid gap-3 md:grid-cols-2">
          {state.employees.map((emp) => {
            const w = getEmployeeWorkload(emp, state.tasks, state.timeEntries);
            return (
              <div
                key={emp.id}
                className="space-y-2.5 rounded-xl border border-border bg-card p-4 text-xs"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold">{emp.name}</p>
                    <p className="text-muted-foreground">
                      {emp.roleTitle} · {emp.department}
                    </p>
                  </div>
                  {w.overloaded && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-destructive/15 px-2 py-0.5 text-[10px] font-semibold text-destructive">
                      <AlertTriangle className="size-3" />
                      Sobrecarga ({w.utilizationPct}%)
                    </span>
                  )}
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className={`h-full rounded-full ${w.overloaded ? "bg-destructive" : "bg-primary"}`}
                    style={{ width: `${Math.min(100, w.utilizationPct)}%` }}
                  />
                </div>
                <div className="flex flex-wrap justify-between gap-2 text-[11px] text-muted-foreground">
                  <span>
                    Alocado: <strong>{w.allocatedHours}h</strong> / {emp.weeklyCapacityHours}h sem.
                  </span>
                  <span>
                    Apontado: <strong>{w.loggedHours}h</strong> ({brl(w.directCostLoggedBrl, 2)})
                  </span>
                  <span>Retrabalho: {w.reworkTotal}x</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <CreateOpTaskDialog
        open={newTaskOpen}
        onOpenChange={setNewTaskOpen}
        projects={state.projects}
        employees={state.employees.map((e) => e.name)}
        onSubmit={(input) => {
          addTask(input);
          setNewTaskOpen(false);
        }}
      />

      {loggingTask && (
        <LogTimeDialog
          task={loggingTask}
          employees={state.employees.map((e) => e.name)}
          onClose={() => setLoggingTask(null)}
          onSubmit={(input) => {
            const res = addTimeEntry(input);
            if (res.ok) setLoggingTask(null);
          }}
        />
      )}
    </div>
  );
}

function CreateProjectDialog({
  open,
  onOpenChange,
  employees,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  employees: string[];
  onSubmit: (input: Parameters<ReturnType<typeof useAgencyOpsStage>["addProject"]>[0]) => void;
}) {
  const [name, setName] = useState("");
  const [clientName, setClientName] = useState("");
  const [contractNumber, setContractNumber] = useState("CTR-2026-003");
  const [serviceName, setServiceName] = useState("Implantação Agentes IA");
  const [managerName, setManagerName] = useState(employees[0] ?? "Lucas Ferreira");
  const [budgetBrl, setBudgetBrl] = useState(4000);
  const [plannedHours, setPlannedHours] = useState(30);
  const [dueDate, setDueDate] = useState(
    new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10),
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Novo projeto operacional</DialogTitle>
          <DialogDescription>
            Vincule cliente, contrato, horas previstas e gestor.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit({
              name,
              clientName,
              contractNumber,
              serviceName,
              managerName,
              teamMembers: [managerName],
              startDate: new Date().toISOString().slice(0, 10),
              dueDate,
              budgetBrl,
              plannedHours,
              priority: "media",
            });
            setName("");
            setClientName("");
          }}
          className="grid gap-2.5 py-2 sm:grid-cols-2"
        >
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nome do projeto *"
            className="h-9 rounded-md border border-border bg-card px-3 text-xs sm:col-span-2"
          />
          <input
            required
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
            placeholder="Cliente *"
            className="h-9 rounded-md border border-border bg-card px-3 text-xs"
          />
          <input
            value={contractNumber}
            onChange={(e) => setContractNumber(e.target.value)}
            placeholder="Contrato"
            className="h-9 rounded-md border border-border bg-card px-3 text-xs"
          />
          <input
            value={serviceName}
            onChange={(e) => setServiceName(e.target.value)}
            placeholder="Serviço"
            className="h-9 rounded-md border border-border bg-card px-3 text-xs"
          />
          <select
            value={managerName}
            onChange={(e) => setManagerName(e.target.value)}
            className="h-9 rounded-md border border-border bg-card px-2 text-xs"
          >
            {employees.map((e) => (
              <option key={e} value={e}>
                {e}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={0}
            value={budgetBrl}
            onChange={(e) => setBudgetBrl(Number(e.target.value))}
            placeholder="Orçamento"
            className="h-9 rounded-md border border-border bg-card px-3 text-xs"
          />
          <input
            type="number"
            min={1}
            value={plannedHours}
            onChange={(e) => setPlannedHours(Number(e.target.value))}
            placeholder="Horas previstas"
            className="h-9 rounded-md border border-border bg-card px-3 text-xs"
          />
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="h-9 rounded-md border border-border bg-card px-3 text-xs sm:col-span-2"
          />
          <DialogFooter className="sm:col-span-2">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-9 rounded-lg border border-border px-4 text-xs"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="h-9 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground"
            >
              Criar projeto
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function CreateOpTaskDialog({
  open,
  onOpenChange,
  projects,
  employees,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  projects: { id: string; name: string }[];
  employees: string[];
  onSubmit: (input: Parameters<ReturnType<typeof useAgencyOpsStage>["addTask"]>[0]) => void;
}) {
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assigneeName, setAssigneeName] = useState(employees[0] ?? "Lucas Ferreira");
  const [department, setDepartment] = useState("Operacional");
  const [priority, setPriority] = useState<OpPriority>("media");
  const [complexity, setComplexity] = useState<TaskComplexity>("media");
  const [estimatedHours, setEstimatedHours] = useState(4);
  const [dueDate, setDueDate] = useState(
    new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10),
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nova tarefa operacional</DialogTitle>
          <DialogDescription>
            Entra no fluxo de 8 estágios com controle de horas e retrabalho.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit({
              projectId: projectId || projects[0]?.id || "",
              title,
              description,
              assigneeName,
              department,
              priority,
              complexity,
              startDate: new Date().toISOString().slice(0, 10),
              dueDate,
              estimatedHours,
            });
            setTitle("");
            setDescription("");
          }}
          className="grid gap-2.5 py-2 sm:grid-cols-2"
        >
          <select
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className="h-9 rounded-md border border-border bg-card px-2 text-xs sm:col-span-2"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Título da tarefa *"
            className="h-9 rounded-md border border-border bg-card px-3 text-xs sm:col-span-2"
          />
          <select
            value={assigneeName}
            onChange={(e) => setAssigneeName(e.target.value)}
            className="h-9 rounded-md border border-border bg-card px-2 text-xs"
          >
            {employees.map((e) => (
              <option key={e} value={e}>
                {e}
              </option>
            ))}
          </select>
          <input
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            placeholder="Departamento"
            className="h-9 rounded-md border border-border bg-card px-3 text-xs"
          />
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as OpPriority)}
            className="h-9 rounded-md border border-border bg-card px-2 text-xs"
          >
            <option value="baixa">Prioridade baixa</option>
            <option value="media">Prioridade média</option>
            <option value="alta">Prioridade alta</option>
            <option value="urgente">Prioridade urgente</option>
          </select>
          <select
            value={complexity}
            onChange={(e) => setComplexity(e.target.value as TaskComplexity)}
            className="h-9 rounded-md border border-border bg-card px-2 text-xs"
          >
            <option value="baixa">Complexidade baixa</option>
            <option value="media">Complexidade média</option>
            <option value="alta">Complexidade alta</option>
          </select>
          <input
            type="number"
            min={0.5}
            step={0.5}
            value={estimatedHours}
            onChange={(e) => setEstimatedHours(Number(e.target.value))}
            placeholder="Horas est."
            className="h-9 rounded-md border border-border bg-card px-3 text-xs"
          />
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="h-9 rounded-md border border-border bg-card px-3 text-xs"
          />
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Descrição / briefing"
            className="rounded-md border border-border bg-card p-2.5 text-xs sm:col-span-2"
          />
          <DialogFooter className="sm:col-span-2">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-9 rounded-lg border border-border px-4 text-xs"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="h-9 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground"
            >
              Criar tarefa
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function LogTimeDialog({
  task,
  employees,
  onClose,
  onSubmit,
}: {
  task: AgencyOpTask;
  employees: string[];
  onClose: () => void;
  onSubmit: (input: {
    taskId: string;
    employeeName: string;
    hours: number;
    workDate: string;
    notes: string;
  }) => void;
}) {
  const [employeeName, setEmployeeName] = useState(task.assigneeName || employees[0] || "Equipe");
  const [hours, setHours] = useState(1.5);
  const [workDate, setWorkDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Apontar horas · {task.title}</DialogTitle>
          <DialogDescription>
            As horas apontadas atualizam o projeto, a carga do colaborador e o custo direto do
            cliente.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit({ taskId: task.id, employeeName, hours, workDate, notes });
          }}
          className="space-y-3 py-2 text-xs"
        >
          <select
            value={employeeName}
            onChange={(e) => setEmployeeName(e.target.value)}
            className="h-9 w-full rounded-md border border-border bg-card px-2.5"
          >
            {employees.map((e) => (
              <option key={e} value={e}>
                {e}
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={0.25}
              step={0.25}
              required
              value={hours}
              onChange={(e) => setHours(Number(e.target.value))}
              placeholder="Horas"
              className="h-9 rounded-md border border-border bg-card px-3"
            />
            <input
              type="date"
              required
              value={workDate}
              onChange={(e) => setWorkDate(e.target.value)}
              className="h-9 rounded-md border border-border bg-card px-3"
            />
          </div>
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Descrição da atividade realizada"
            className="h-9 w-full rounded-md border border-border bg-card px-3"
          />
          <DialogFooter>
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg border border-border px-4"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="h-9 rounded-lg bg-primary px-4 font-semibold text-primary-foreground"
            >
              Registrar horas
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
