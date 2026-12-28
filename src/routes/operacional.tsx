import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  FolderKanban,
  CheckSquare,
  Rocket,
  RefreshCw,
  Users,
  Building2,
  Clock,
} from "lucide-react";
import { ProjetosTab, TarefasOperacionaisTab } from "@/components/app/AgencyOperationsTabs";
import {
  EntregasRecorrentesTab,
  Ficha360ClienteTab,
  OnboardingTab,
  PessoasTab,
} from "@/components/app/AgencyPeopleOnboardingTabs";
import { PageHeader, head } from "@/components/app/AppShell";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAgencyOpsStage } from "@/lib/agency-os/operations/AgencyOpsStageContext";

const VALID_OP_TABS = [
  "projetos",
  "tarefas",
  "onboarding",
  "entregas",
  "pessoas",
  "ficha360",
] as const;
type OpTab = (typeof VALID_OP_TABS)[number];

export const Route = createFileRoute("/operacional")({
  validateSearch: (search: Record<string, unknown>): { tab?: OpTab | undefined } => {
    const raw = search["tab"];
    if (typeof raw === "string" && (VALID_OP_TABS as readonly string[]).includes(raw)) {
      return { tab: raw as OpTab };
    }
    return {};
  },
  head: head(
    "Operacional & Pessoas",
    "Projetos, tarefas em 8 estágios, apontamento de horas, onboarding, entregas recorrentes e equipe.",
  ),
  component: OperacionalAgencyPage,
});

function OperacionalAgencyPage() {
  const { tab: searchTab } = Route.useSearch();
  const [activeTab, setActiveTab] = useState<OpTab>(searchTab ?? "projetos");
  const [taskProjectFilterId, setTaskProjectFilterId] = useState<string | null>(null);
  const [selectedClient360, setSelectedClient360] = useState<string | undefined>(undefined);
  const { state } = useAgencyOpsStage();

  useEffect(() => {
    if (searchTab) setActiveTab(searchTab);
  }, [searchTab]);

  const activeProjects = state.projects.filter((p) => p.status === "em_andamento").length;
  const openTasks = state.tasks.filter((t) => t.status !== "concluido" && t.status !== "cancelado");
  const overdueTasksCount = openTasks.filter((t) => t.dueDate < "2026-12-27").length;
  const totalLoggedHours = Number(state.timeEntries.reduce((s, e) => s + e.hours, 0).toFixed(1));
  const totalPlannedHours = state.projects.reduce((s, p) => s + p.plannedHours, 0);
  const hoursPct =
    totalPlannedHours > 0
      ? Math.min(100, Math.round((totalLoggedHours / totalPlannedHours) * 100))
      : 0;
  const activeEmployees = state.employees.filter((e) => e.status === "ativo").length;
  const approvedDeliv = state.deliverables.reduce((s, d) => s + d.approvedQty, 0);
  const contractedDeliv = state.deliverables.reduce((s, d) => s + d.contractedQty, 0);

  return (
    <>
      <PageHeader
        title="Operacional & Pessoas"
        description="Projetos, tarefas em 8 estágios, apontamento de horas, onboarding, entregas recorrentes e Ficha 360°."
      />

      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveTab("projetos")}
          className={`ocean-card flex flex-col justify-between rounded-2xl border p-4 text-left transition-all hover:border-primary/40 ${
            activeTab === "projetos" ? "border-primary/50" : "border-border"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Projetos Ativos
            </span>
            <div className="grid size-8 place-items-center rounded-lg bg-chart-1/15 text-chart-1">
              <FolderKanban className="size-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{activeProjects}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {state.projects.length} projeto(s) · {approvedDeliv}/{contractedDeliv} entregas aprov.
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setTaskProjectFilterId(null);
            setActiveTab("tarefas");
          }}
          className={`ocean-card flex flex-col justify-between rounded-2xl border p-4 text-left transition-all hover:border-primary/40 ${
            activeTab === "tarefas" ? "border-primary/50" : "border-border"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Tarefas em Curso
            </span>
            <div className="grid size-8 place-items-center rounded-lg bg-primary/15 text-primary">
              <CheckSquare className="size-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{openTasks.length}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            <strong className={overdueTasksCount > 0 ? "text-destructive" : "text-success"}>
              {overdueTasksCount} atrasada(s)
            </strong>{" "}
            · {state.tasks.length} no total
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("tarefas")}
          className="ocean-card flex flex-col justify-between rounded-2xl border border-border p-4 text-left transition-all hover:border-primary/40"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Horas Apontadas
            </span>
            <div className="grid size-8 place-items-center rounded-lg bg-warning/15 text-warning">
              <Clock className="size-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
            {totalLoggedHours}h
            <span className="ml-1.5 text-xs font-medium text-muted-foreground">
              / {totalPlannedHours}h ({hoursPct}%)
            </span>
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {state.timeEntries.length} apontamento(s) registrado(s)
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("pessoas")}
          className={`ocean-card flex flex-col justify-between rounded-2xl border p-4 text-left transition-all hover:border-primary/40 ${
            activeTab === "pessoas" ? "border-primary/50" : "border-border"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Equipe Ativa
            </span>
            <div className="grid size-8 place-items-center rounded-lg bg-success/15 text-success">
              <Users className="size-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{activeEmployees}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {state.onboardings.length} onboarding(s) ativo(s)
          </p>
        </button>
      </div>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as OpTab)} className="space-y-5">
        <TabsList>
          <TabsTrigger value="projetos" className="gap-1.5">
            <FolderKanban className="size-3.5" />
            Projetos ({state.projects.length})
          </TabsTrigger>
          <TabsTrigger value="tarefas" className="gap-1.5">
            <CheckSquare className="size-3.5" />
            Tarefas & Horas ({state.tasks.length})
          </TabsTrigger>
          <TabsTrigger value="onboarding" className="gap-1.5">
            <Rocket className="size-3.5" />
            Onboarding ({state.onboardings.length})
          </TabsTrigger>
          <TabsTrigger value="entregas" className="gap-1.5">
            <RefreshCw className="size-3.5" />
            Entregas ({state.deliverables.length})
          </TabsTrigger>
          <TabsTrigger value="pessoas" className="gap-1.5">
            <Users className="size-3.5" />
            Pessoas ({state.employees.length})
          </TabsTrigger>
          <TabsTrigger value="ficha360" className="gap-1.5">
            <Building2 className="size-3.5" />
            Ficha 360°
          </TabsTrigger>
        </TabsList>

        <TabsContent value="projetos">
          <ProjetosTab
            onOpenTasks={(projectId) => {
              setTaskProjectFilterId(projectId);
              setActiveTab("tarefas");
            }}
            onOpenClient360={(clientName) => {
              setSelectedClient360(clientName);
              setActiveTab("ficha360");
            }}
          />
        </TabsContent>
        <TabsContent value="tarefas">
          <TarefasOperacionaisTab
            projectFilterId={taskProjectFilterId}
            onClearProjectFilter={() => setTaskProjectFilterId(null)}
          />
        </TabsContent>
        <TabsContent value="onboarding">
          <OnboardingTab />
        </TabsContent>
        <TabsContent value="entregas">
          <EntregasRecorrentesTab />
        </TabsContent>
        <TabsContent value="pessoas">
          <PessoasTab />
        </TabsContent>
        <TabsContent value="ficha360">
          <Ficha360ClienteTab initialClientName={selectedClient360} />
        </TabsContent>
      </Tabs>
    </>
  );
}
