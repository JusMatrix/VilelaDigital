import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Plus,
  ChevronRight,
  Search,
  SlidersHorizontal,
  Download,
  XCircle,
  Kanban,
  List,
  Users,
  CheckCircle2,
  Clock,
  MessageSquarePlus,
  ShieldCheck,
  Building2,
  Upload,
  Globe,
  Tag,
  FileText,
  DollarSign,
  TrendingUp,
  Target,
  EyeOff,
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
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCommercial } from "@/lib/commercial/CommercialContext";
import {
  exportDealsCsv,
  LOSS_REASONS,
  TASK_PRIORITY_LABELS,
  TASK_STATUS_LABELS,
} from "@/lib/commercial/store";
import type {
  Contact,
  CrmRulesConfig,
  Deal,
  DealProposal,
  PipelineStage,
  TaskPriority,
} from "@/lib/commercial/types";
import { useTenant } from "@/lib/foundation/TenantContext";
import { brl } from "@/lib/mock-data";

export const Route = createFileRoute("/crm")({
  head: head("CRM", "Contatos, oportunidades, funil configurável e qualificação por IA."),
  component: CrmPage,
});

const SOURCES = ["WhatsApp", "Site", "Instagram", "Google", "Indicação", "Manual"] as const;

function contactInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return "CT";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

function stageBadgeClass(stage?: PipelineStage): string {
  if (!stage) return "bg-secondary text-muted-foreground";
  if (stage.kind === "won") return "bg-success/15 text-success";
  if (stage.kind === "lost") return "bg-destructive/15 text-destructive";
  const name = stage.name.toLowerCase();
  if (name.includes("negocia")) return "bg-warning/15 text-warning";
  if (name.includes("proposta") || name.includes("qualific")) return "bg-chart-1/15 text-chart-1";
  return "bg-secondary text-foreground";
}

function stageTopAccent(stage: PipelineStage): string {
  if (stage.kind === "won") return "border-t-2 border-t-success/70";
  if (stage.kind === "lost") return "border-t-2 border-t-destructive/70";
  const name = stage.name.toLowerCase();
  if (name.includes("negocia")) return "border-t-2 border-t-warning/70";
  if (name.includes("proposta") || name.includes("qualific")) {
    return "border-t-2 border-t-chart-1/70";
  }
  return "border-t-2 border-t-primary/50";
}

function formatShortDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function CrmPage() {
  const { activeOrganization, activeOrgMembers, user, can } = useTenant();
  const {
    stages,
    contacts,
    deals,
    activities,
    tasks,
    crmRules,
    addContact,
    addDeal,
    moveDeal,
    addNoteToDeal,
    addProposalToDeal,
    changeProposalStatus,
    editContactTags,
    importCsvContacts,
    saveCrmRules,
    editDeal,
    removeDeal,
    editContact,
    removeContact,
    editStage,
    addTask,
    changeTaskStatus,
  } = useCommercial();

  const [activeTab, setActiveTab] = useState<"kanban" | "lista" | "contatos">("kanban");
  const [hideEmptyStages, setHideEmptyStages] = useState(false);
  const [query, setQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState("todos");
  const [ownerFilter, setOwnerFilter] = useState("todos");
  const [tagFilter, setTagFilter] = useState("todas");

  const [newDealOpen, setNewDealOpen] = useState(false);
  const [newContactOpen, setNewContactOpen] = useState(false);
  const [importCsvOpen, setImportCsvOpen] = useState(false);
  const [webformOpen, setWebformOpen] = useState(false);
  const [configStagesOpen, setConfigStagesOpen] = useState(false);
  const [selectedDealId, setSelectedDealId] = useState<string | null>(null);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [losingDeal, setLosingDeal] = useState<Deal | null>(null);

  const canWrite = can("crm:write");
  const canConfigFunnel = can("org:manage_settings");

  const enabledStages = useMemo(() => stages.filter((s) => s.enabled), [stages]);
  const lostStage = useMemo(() => stages.find((s) => s.kind === "lost") ?? null, [stages]);

  const owners = useMemo(() => {
    const set = new Set<string>(["Agente SDR"]);
    for (const m of activeOrgMembers) {
      if (m.status !== "revoked") set.add(m.name);
    }
    for (const d of deals) set.add(d.ownerName);
    return Array.from(set);
  }, [activeOrgMembers, deals]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const c of contacts) for (const t of c.tags) set.add(t);
    for (const d of deals) for (const t of d.tags) set.add(t);
    return Array.from(set);
  }, [contacts, deals]);

  const filteredDeals = useMemo(() => {
    const q = query.trim().toLowerCase();
    return deals.filter((d) => {
      if (sourceFilter !== "todos" && d.source !== sourceFilter) return false;
      if (ownerFilter !== "todos" && d.ownerName !== ownerFilter) return false;
      const contact = contacts.find((c) => c.id === d.contactId);
      if (
        tagFilter !== "todas" &&
        !d.tags.includes(tagFilter) &&
        !(contact?.tags.includes(tagFilter) ?? false)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.companyName.toLowerCase().includes(q) ||
        d.ownerName.toLowerCase().includes(q) ||
        (contact?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [deals, contacts, query, sourceFilter, ownerFilter, tagFilter]);

  const filteredContacts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return contacts.filter((c) => {
      if (tagFilter !== "todas" && !c.tags.includes(tagFilter)) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phoneE164.includes(q) ||
        c.companyName.toLowerCase().includes(q)
      );
    });
  }, [contacts, query, tagFilter]);

  if (!activeOrganization) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-border bg-card p-8 text-center">
        <Building2 className="mx-auto size-10 text-muted-foreground" />
        <h1 className="mt-4 text-xl font-semibold">Selecione uma empresa</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          O CRM é isolado por empresa. Escolha uma organização no seletor lateral para operar o
          funil comercial.
        </p>
      </div>
    );
  }

  const openDealsList = deals.filter((d) => {
    const stage = stages.find((s) => s.id === d.stageId);
    return stage?.kind !== "won" && stage?.kind !== "lost";
  });
  const openDealsTotal = openDealsList.reduce((sum, d) => sum + d.value, 0);
  const wonDealsList = deals.filter((d) => {
    const stage = stages.find((s) => s.id === d.stageId);
    return stage?.kind === "won";
  });
  const wonDealsTotal = wonDealsList.reduce((sum, d) => sum + d.value, 0);
  const conversionPct =
    deals.length > 0 ? Math.round((wonDealsList.length / deals.length) * 100) : 0;
  const avgTicket =
    deals.length > 0 ? Math.round(deals.reduce((s, d) => s + d.value, 0) / deals.length) : 0;
  const avgScore =
    deals.length > 0 ? Math.round(deals.reduce((s, d) => s + d.score, 0) / deals.length) : 0;
  const lgpdOptInPct =
    contacts.length > 0
      ? Math.round((contacts.filter((c) => c.lgpdOptIn).length / contacts.length) * 100)
      : 0;

  const visibleKanbanStages = hideEmptyStages
    ? enabledStages.filter((st) => filteredDeals.some((d) => d.stageId === st.id))
    : enabledStages;

  const selectedDeal = selectedDealId ? (deals.find((d) => d.id === selectedDealId) ?? null) : null;

  const advanceDeal = (deal: Deal) => {
    const progressionStages = enabledStages.filter((s) => s.kind !== "lost");
    const idx = progressionStages.findIndex((s) => s.id === deal.stageId);
    const next = idx >= 0 ? progressionStages[idx + 1] : undefined;
    if (!next) return;
    moveDeal(deal.id, next.id);
  };

  const handleExportCsv = () => {
    const csv = exportDealsCsv(filteredDeals, contacts, stages);
    if (typeof window !== "undefined") {
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `crm-${activeOrganization.id}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    }
    toast.success(`Exportadas ${filteredDeals.length} oportunidades em CSV`);
  };

  return (
    <>
      <PageHeader
        title="CRM"
        description={`Gestão de oportunidades, contatos e qualificação comercial de ${activeOrganization.tradeName}.`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {canWrite && (
              <>
                <button
                  type="button"
                  onClick={() => setImportCsvOpen(true)}
                  className="flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium hover:bg-accent"
                >
                  <Upload className="size-3.5" />
                  <span className="hidden sm:inline">Importar CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWebformOpen(true)}
                  className="flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium hover:bg-accent"
                >
                  <Globe className="size-3.5" />
                  <span className="hidden sm:inline">Formulário Web</span>
                </button>
              </>
            )}
            {canConfigFunnel && (
              <button
                type="button"
                onClick={() => setConfigStagesOpen(true)}
                className="flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium hover:bg-accent"
              >
                <SlidersHorizontal className="size-3.5" />
                <span className="hidden sm:inline">Funil & Regras</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCsv}
              className="flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium hover:bg-accent"
            >
              <Download className="size-3.5" />
              <span className="hidden sm:inline">CSV</span>
            </button>
            {canWrite && (
              <button
                type="button"
                onClick={() => setNewDealOpen(true)}
                className="pill-primary flex h-8 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-90"
              >
                <Plus className="size-3.5" />
                Novo lead
              </button>
            )}
          </div>
        }
      />

      {/* 4 KPIs clicáveis no padrão ocean-card */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveTab("kanban")}
          className={`ocean-card group rounded-2xl p-4 text-left transition-colors ${
            activeTab === "kanban" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Em Aberto no Funil
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <DollarSign className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
            {brl(openDealsTotal)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {openDealsList.length} oportunidade(s) ativa(s)
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("lista")}
          className={`ocean-card group rounded-2xl p-4 text-left transition-colors ${
            activeTab === "lista" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Negócios Ganhos
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-success/15 text-success">
              <TrendingUp className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums text-success">
            {brl(wonDealsTotal)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {wonDealsList.length} ganho(s) · {conversionPct}% conversão
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("lista")}
          className="ocean-card group rounded-2xl p-4 text-left transition-colors hover:border-primary/35"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Ticket Médio & Score
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-chart-1/15 text-chart-1">
              <Target className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{brl(avgTicket)}</p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            Score médio <strong className="text-chart-1">{avgScore}/100</strong>
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("contatos")}
          className={`ocean-card group rounded-2xl p-4 text-left transition-colors ${
            activeTab === "contatos" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Contatos & LGPD
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-success/15 text-success">
              <Users className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{contacts.length}</p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            <span className="font-medium text-success">{lgpdOptInPct}% opt-in</span> verificado
          </p>
        </button>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as "kanban" | "lista" | "contatos")}
        className="space-y-4"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <TabsList>
              <TabsTrigger value="kanban" className="gap-1.5">
                <Kanban className="size-3.5" />
                Funil
              </TabsTrigger>
              <TabsTrigger value="lista" className="gap-1.5">
                <List className="size-3.5" />
                Oportunidades ({filteredDeals.length})
              </TabsTrigger>
              <TabsTrigger value="contatos" className="gap-1.5">
                <Users className="size-3.5" />
                Contatos ({filteredContacts.length})
              </TabsTrigger>
            </TabsList>

            {activeTab === "kanban" && (
              <button
                type="button"
                onClick={() => setHideEmptyStages((v) => !v)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors ${
                  hideEmptyStages
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-border bg-card text-muted-foreground hover:text-foreground"
                }`}
              >
                <EyeOff className="size-3.5" />
                Ocultar vazias
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1 sm:w-56 sm:flex-none">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar oportunidade ou contato…"
                className="h-8 w-full rounded-full border border-border bg-card pr-3 pl-8 text-xs outline-hidden placeholder:text-muted-foreground focus:border-ring"
              />
            </div>
            <select
              aria-label="Filtrar por origem"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="h-8 rounded-full border border-border bg-card px-3 text-xs outline-hidden focus:border-ring"
            >
              <option value="todos">Todas as origens</option>
              {SOURCES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              aria-label="Filtrar por responsável"
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
              className="h-8 rounded-full border border-border bg-card px-3 text-xs outline-hidden focus:border-ring"
            >
              <option value="todos">Todos responsáveis</option>
              {owners.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
            <select
              aria-label="Filtrar por tag"
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              className="h-8 rounded-full border border-border bg-card px-3 text-xs outline-hidden focus:border-ring"
            >
              <option value="todas">Todas as tags</option>
              {allTags.map((t) => (
                <option key={t} value={t}>
                  #{t}
                </option>
              ))}
            </select>
          </div>
        </div>

        <TabsContent value="kanban">
          <div className="-mx-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6">
            <div
              className="grid gap-3"
              style={{
                minWidth: `${Math.max(visibleKanbanStages.length * 245, 760)}px`,
                gridTemplateColumns: `repeat(${Math.max(visibleKanbanStages.length, 1)}, minmax(0, 1fr))`,
              }}
            >
              {visibleKanbanStages.map((stage) => {
                const items = filteredDeals.filter((d) => d.stageId === stage.id);
                const stageTotal = items.reduce((s, d) => s + d.value, 0);
                return (
                  <div
                    key={stage.id}
                    className={`ocean-card rounded-2xl p-3 ${stageTopAccent(stage)}`}
                  >
                    <div className="mb-3 flex items-center justify-between gap-2 px-1">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <h3 className="truncate text-sm font-semibold">{stage.name}</h3>
                        <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-muted-foreground">
                          {items.length}
                        </span>
                      </div>
                      <span className="shrink-0 text-xs font-medium tabular-nums text-muted-foreground">
                        {brl(stageTotal)}
                      </span>
                    </div>
                    <div className="space-y-2.5">
                      {items.map((d) => {
                        const contact = contacts.find((c) => c.id === d.contactId);
                        const pendingTasks = tasks.filter(
                          (t) =>
                            t.dealId === d.id &&
                            t.status !== "concluida" &&
                            t.status !== "cancelada",
                        ).length;
                        return (
                          <div
                            key={d.id}
                            className="rounded-xl border border-border/80 bg-card/85 p-3.5 transition-colors hover:border-primary/40"
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedDealId(d.id)}
                              className="w-full text-left"
                            >
                              <p className="line-clamp-2 text-sm font-semibold leading-snug hover:text-primary">
                                {d.title}
                              </p>
                              <p className="mt-1 truncate text-xs text-muted-foreground">
                                {d.companyName} · {contact?.name ?? "Sem contato"}
                              </p>
                            </button>
                            <div className="mt-3 flex items-center justify-between gap-2">
                              <span className="text-sm font-bold tabular-nums">{brl(d.value)}</span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                                  d.score >= 80
                                    ? "bg-success/15 text-success"
                                    : "bg-secondary text-muted-foreground"
                                }`}
                              >
                                Score {d.score}
                              </span>
                            </div>
                            {d.lossReason && (
                              <p className="mt-2 truncate rounded-lg bg-destructive/10 px-2 py-1 text-[11px] text-destructive">
                                Motivo: {d.lossReason}
                              </p>
                            )}
                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/80 pt-2.5">
                              <div className="flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground">
                                <span className="truncate font-medium">{d.ownerName}</span>
                                {pendingTasks > 0 && (
                                  <span className="shrink-0 rounded-full bg-secondary px-1.5 py-0.5 text-[10px] tabular-nums">
                                    {pendingTasks} tar.
                                  </span>
                                )}
                              </div>
                              {canWrite && stage.kind !== "won" && stage.kind !== "lost" && (
                                <div className="flex shrink-0 items-center gap-2">
                                  {lostStage && (
                                    <button
                                      type="button"
                                      aria-label={`Marcar ${d.title} como perdido`}
                                      onClick={() => setLosingDeal(d)}
                                      className="text-muted-foreground hover:text-destructive"
                                    >
                                      <XCircle className="size-3.5" />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => advanceDeal(d)}
                                    className="inline-flex items-center gap-0.5 rounded-full bg-primary/12 px-2 py-0.5 text-[11px] font-semibold text-primary hover:bg-primary/20"
                                  >
                                    Avançar
                                    <ChevronRight className="size-3" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                      {items.length === 0 && (
                        <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                          Nenhuma oportunidade
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="lista">
          <div className="ocean-card overflow-hidden rounded-2xl">
            <div className="hidden grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_135px_110px_88px_105px] items-center gap-4 border-b border-border bg-secondary/40 px-5 py-2.5 text-[11px] font-semibold text-muted-foreground md:grid">
              <span>Oportunidade / Empresa</span>
              <span>Responsável & Origem</span>
              <span className="text-center">Etapa</span>
              <span className="text-right">Valor</span>
              <span className="text-center">Score</span>
              <span className="text-right">Ação</span>
            </div>
            {filteredDeals.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground">
                Nenhuma oportunidade encontrada para os filtros aplicados.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {filteredDeals.map((d) => {
                  const stage = stages.find((s) => s.id === d.stageId);
                  const contact = contacts.find((c) => c.id === d.contactId);
                  const canAdvance =
                    canWrite && stage && stage.kind !== "won" && stage.kind !== "lost";
                  return (
                    <div
                      key={d.id}
                      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-5 py-3.5 transition-colors hover:bg-accent/25 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_135px_110px_88px_105px]"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedDealId(d.id)}
                        className="min-w-0 text-left"
                      >
                        <p className="truncate text-sm font-semibold hover:text-primary">
                          {d.title}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {d.companyName} · {contact?.name ?? "—"}
                        </p>
                      </button>
                      <p className="hidden truncate text-xs text-muted-foreground md:block">
                        {d.ownerName} · {d.source}
                      </p>
                      <span
                        className={`hidden rounded-full px-2.5 py-0.5 text-center text-[11px] font-semibold md:inline-block ${stageBadgeClass(stage)}`}
                      >
                        {stage?.name ?? "—"}
                      </span>
                      <span className="text-right text-sm font-bold tabular-nums">
                        {brl(d.value)}
                      </span>
                      <span
                        className={`hidden rounded-full px-2 py-0.5 text-center text-[11px] font-semibold tabular-nums md:inline-block ${
                          d.score >= 80
                            ? "bg-success/15 text-success"
                            : "bg-secondary text-muted-foreground"
                        }`}
                      >
                        Score {d.score}
                      </span>
                      <div className="hidden justify-end md:flex">
                        {canAdvance ? (
                          <button
                            type="button"
                            onClick={() => advanceDeal(d)}
                            className="inline-flex h-7 items-center gap-0.5 rounded-full border border-primary/40 bg-primary/10 px-2.5 text-[11px] font-semibold text-primary hover:bg-primary/20"
                          >
                            Avançar
                            <ChevronRight className="size-3" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setSelectedDealId(d.id)}
                            className="h-7 rounded-full border border-border px-2.5 text-[11px] font-medium hover:bg-accent"
                          >
                            Detalhes
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="contatos">
          <div className="ocean-card overflow-hidden rounded-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3">
              <div>
                <h3 className="text-sm font-semibold">
                  Base de Contatos ({filteredContacts.length})
                </h3>
                <p className="text-[11px] text-muted-foreground">
                  Contatos vinculados a oportunidades com controle de consentimento LGPD e tags.
                </p>
              </div>
              {canWrite && (
                <button
                  type="button"
                  onClick={() => setNewContactOpen(true)}
                  className="pill-primary flex h-8 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
                >
                  <Plus className="size-3.5" />
                  Novo contato
                </button>
              )}
            </div>
            {filteredContacts.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground">
                Nenhum contato encontrado.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {filteredContacts.map((c) => {
                  const dealCount = deals.filter((d) => d.contactId === c.id).length;
                  return (
                    <div
                      key={c.id}
                      className="flex flex-col gap-3 px-5 py-3.5 hover:bg-accent/20 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-secondary/70 text-xs font-bold">
                          {contactInitials(c.name)}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-sm font-semibold">{c.name}</p>
                            {c.lgpdOptIn && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-semibold text-success">
                                <ShieldCheck className="size-3" />
                                Opt-in LGPD
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-xs text-muted-foreground">
                            {c.companyName || "Pessoa física"}
                            {c.jobTitle ? ` · ${c.jobTitle}` : ""} · {c.email || "Sem e-mail"} ·{" "}
                            {c.phoneE164 || "Sem telefone"}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        {c.tags.map((tg) => (
                          <span
                            key={tg}
                            className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary"
                          >
                            #{tg}
                          </span>
                        ))}
                        {canWrite && (
                          <button
                            type="button"
                            onClick={() => {
                              const nextTag = window.prompt("Adicionar tag ao contato:");
                              if (nextTag?.trim()) {
                                editContactTags(
                                  c.id,
                                  Array.from(new Set([...c.tags, nextTag.trim()])),
                                );
                              }
                            }}
                            className="rounded-full border border-border px-2 py-0.5 text-[10px] font-medium hover:bg-accent"
                          >
                            + Tag
                          </button>
                        )}
                        <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[11px]">
                          {c.source}
                        </span>
                        <span className="tabular-nums text-[11px]">
                          {dealCount} {dealCount === 1 ? "oportunidade" : "oportunidades"}
                        </span>
                        {canWrite && (
                          <>
                            <button
                              type="button"
                              aria-label={`Editar contato ${c.name}`}
                              onClick={() => setEditingContact(c)}
                              className="inline-flex h-7 items-center gap-1 rounded-full border border-border px-2 text-[10px] font-medium text-foreground hover:border-primary/40 hover:text-primary"
                            >
                              <Pencil className="size-3" />
                              Editar
                            </button>
                            <button
                              type="button"
                              aria-label={`Remover contato ${c.name}`}
                              onClick={() => removeContact(c.id)}
                              className="inline-flex h-7 items-center justify-center rounded-full border border-destructive/30 px-2 text-destructive hover:bg-destructive/10"
                            >
                              <Trash2 className="size-3" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>

      <CreateDealDialog
        open={newDealOpen}
        onOpenChange={setNewDealOpen}
        contacts={contacts}
        owners={owners}
        defaultOwner={user?.name ?? "Agente SDR"}
        onCreateContact={addContact}
        onCreateDeal={addDeal}
      />

      <CreateContactDialog
        open={newContactOpen}
        onOpenChange={setNewContactOpen}
        defaultOwner={user?.name ?? "Agente SDR"}
        onSubmit={addContact}
      />

      <ConfigureFunnelDialog
        open={configStagesOpen}
        onOpenChange={setConfigStagesOpen}
        stages={stages}
        crmRules={crmRules}
        onEditStage={editStage}
        onSaveRules={saveCrmRules}
      />

      <ImportCsvDialog
        open={importCsvOpen}
        onOpenChange={setImportCsvOpen}
        onImport={(csv) => {
          importCsvContacts(csv);
          setImportCsvOpen(false);
        }}
      />

      <WebformLeadDialog
        open={webformOpen}
        onOpenChange={setWebformOpen}
        organizationId={activeOrganization.id}
        defaultOwner={
          crmRules.autoAssignMode === "sdr_ia"
            ? "Agente SDR"
            : (owners[1] ?? user?.name ?? "Agente SDR")
        }
        baseScore={crmRules.minScoreQualified}
        onCreateContact={addContact}
        onCreateDeal={addDeal}
      />

      {selectedDeal && (
        <DealDetailDialog
          deal={selectedDeal}
          contact={contacts.find((c) => c.id === selectedDeal.contactId) ?? null}
          stages={enabledStages}
          activities={activities.filter((a) => a.dealId === selectedDeal.id)}
          tasks={tasks.filter((t) => t.dealId === selectedDeal.id)}
          owners={owners}
          canWrite={canWrite}
          onClose={() => setSelectedDealId(null)}
          onMoveStage={(stageId) => {
            const target = stages.find((s) => s.id === stageId);
            if (target?.kind === "lost") {
              setLosingDeal(selectedDeal);
              return;
            }
            moveDeal(selectedDeal.id, stageId);
          }}
          onAddNote={(content) => addNoteToDeal(selectedDeal.id, content)}
          onAddProposal={(input) => addProposalToDeal(selectedDeal.id, input)}
          onChangeProposalStatus={(proposalId, status) =>
            changeProposalStatus(selectedDeal.id, proposalId, status)
          }
          onEditDeal={editDeal}
          onDeleteDeal={() => {
            removeDeal(selectedDeal.id);
            setSelectedDealId(null);
          }}
          onAddTask={(input) => addTask(input)}
          onToggleTask={(taskId, done) => changeTaskStatus(taskId, done ? "concluida" : "a_fazer")}
        />
      )}

      {editingContact && (
        <EditContactDialog
          contact={editingContact}
          onClose={() => setEditingContact(null)}
          onSave={(patch) => {
            editContact(editingContact.id, patch);
            setEditingContact(null);
          }}
        />
      )}

      {losingDeal && lostStage && (
        <LossReasonDialog
          deal={losingDeal}
          onClose={() => setLosingDeal(null)}
          onConfirm={(reason) => {
            const res = moveDeal(losingDeal.id, lostStage.id, reason);
            if (res.ok) setLosingDeal(null);
          }}
        />
      )}
    </>
  );
}

function CreateDealDialog({
  open,
  onOpenChange,
  contacts,
  owners,
  defaultOwner,
  onCreateContact,
  onCreateDeal,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  contacts: Contact[];
  owners: string[];
  defaultOwner: string;
  onCreateContact: ReturnType<typeof useCommercial>["addContact"];
  onCreateDeal: ReturnType<typeof useCommercial>["addDeal"];
}) {
  const [contactMode, setContactMode] = useState<"new" | "existing">("new");
  const [existingContactId, setExistingContactId] = useState(contacts[0]?.id ?? "");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [lgpdOptIn, setLgpdOptIn] = useState(true);
  const [title, setTitle] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [value, setValue] = useState("15000");
  const [source, setSource] = useState<string>("WhatsApp");
  const [ownerName, setOwnerName] = useState(defaultOwner);
  const [interest, setInterest] = useState("");
  const [dupWarning, setDupWarning] = useState<Contact | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setDupWarning(null);
    let contactId = existingContactId;

    if (contactMode === "new") {
      const res = onCreateContact({
        name: contactName,
        email: contactEmail,
        phone: contactPhone,
        companyName,
        source,
        ownerName,
        lgpdOptIn,
      });
      if (res.duplicate) {
        setDupWarning(res.duplicate);
        return;
      }
      if (!res.ok || !res.contact) return;
      contactId = res.contact.id;
    }

    if (!contactId) return;
    onCreateDeal({
      contactId,
      title: title.trim() || `Oportunidade · ${companyName || contactName}`,
      companyName:
        companyName.trim() || contacts.find((c) => c.id === contactId)?.companyName || "Cliente",
      value: Number(value) || 0,
      score: 65,
      source,
      interest,
      ownerName,
    });

    setTitle("");
    setCompanyName("");
    setContactName("");
    setContactEmail("");
    setContactPhone("");
    setInterest("");
    setDupWarning(null);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Novo lead / oportunidade</DialogTitle>
          <DialogDescription>
            Todo lead entra na etapa inicial do funil vinculado a um contato (com checagem de
            duplicidade).
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setContactMode("new");
                setDupWarning(null);
              }}
              className={`h-8 rounded-md px-3 text-xs font-medium ${
                contactMode === "new"
                  ? "bg-secondary text-foreground"
                  : "text-muted-foreground hover:bg-accent"
              }`}
            >
              Novo contato
            </button>
            <button
              type="button"
              disabled={contacts.length === 0}
              onClick={() => {
                setContactMode("existing");
                setDupWarning(null);
                if (!existingContactId && contacts[0]) setExistingContactId(contacts[0].id);
              }}
              className={`h-8 rounded-md px-3 text-xs font-medium disabled:opacity-50 ${
                contactMode === "existing"
                  ? "bg-secondary text-foreground"
                  : "text-muted-foreground hover:bg-accent"
              }`}
            >
              Contato existente ({contacts.length})
            </button>
          </div>

          {contactMode === "new" ? (
            <div className="grid gap-3 rounded-lg border border-border bg-sidebar p-3.5 sm:grid-cols-2">
              <Field label="Nome do contato *">
                <input
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Ex.: Mariana Silva"
                  className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
                />
              </Field>
              <Field label="Telefone / WhatsApp">
                <input
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="(11) 99999-9999"
                  className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
                />
              </Field>
              <Field label="E-mail" className="sm:col-span-2">
                <input
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="mariana@empresa.com.br"
                  className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
                />
              </Field>
              <label className="flex items-center gap-2 text-xs text-muted-foreground sm:col-span-2">
                <input
                  type="checkbox"
                  checked={lgpdOptIn}
                  onChange={(e) => setLgpdOptIn(e.target.checked)}
                />
                Contato autorizou comunicações comerciais (opt-in LGPD)
              </label>
            </div>
          ) : (
            <Field label="Selecionar contato">
              <select
                value={existingContactId}
                onChange={(e) => setExistingContactId(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
              >
                {contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} — {c.companyName || c.email}
                  </option>
                ))}
              </select>
            </Field>
          )}

          {dupWarning && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs text-warning">
              <span>
                Possível duplicidade: <strong>{dupWarning.name}</strong> (
                {dupWarning.phoneE164 || dupWarning.email}) já existe.
              </span>
              <button
                type="button"
                onClick={() => {
                  setContactMode("existing");
                  setExistingContactId(dupWarning.id);
                  setDupWarning(null);
                }}
                className="rounded border border-warning/40 px-2 py-1 font-medium hover:bg-warning/15"
              >
                Usar contato existente
              </button>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Título da oportunidade *" className="sm:col-span-2">
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Automação WhatsApp + Agente SDR"
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
              />
            </Field>
            <Field label="Empresa *">
              <input
                required
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Ex.: Clínica Odonto Mais"
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
              />
            </Field>
            <Field label="Valor estimado (BRL)">
              <input
                type="number"
                min={0}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
              />
            </Field>
            <Field label="Origem">
              <select
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
              >
                {SOURCES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Responsável">
              <select
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
              >
                {owners.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Interesse / Produto" className="sm:col-span-2">
              <input
                value={interest}
                onChange={(e) => setInterest(e.target.value)}
                placeholder="Ex.: Plano Profissional, atendimento aos sábados"
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
              />
            </Field>
          </div>

          <DialogFooter>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-9 rounded-lg border border-border px-4 text-sm hover:bg-accent"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="h-9 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              Criar oportunidade
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function CreateContactDialog({
  open,
  onOpenChange,
  defaultOwner,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  defaultOwner: string;
  onSubmit: ReturnType<typeof useCommercial>["addContact"];
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [source, setSource] = useState("WhatsApp");
  const [lgpdOptIn, setLgpdOptIn] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = onSubmit({
      name,
      email,
      phone,
      companyName,
      jobTitle,
      source,
      ownerName: defaultOwner,
      lgpdOptIn,
    });
    if (res.duplicate) {
      setError(
        `Contato duplicado encontrado: ${res.duplicate.name} (${res.duplicate.email || res.duplicate.phoneE164}).`,
      );
      return;
    }
    if (res.ok) {
      setName("");
      setEmail("");
      setPhone("");
      setCompanyName("");
      setJobTitle("");
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Novo contato</DialogTitle>
          <DialogDescription>
            Telefones são normalizados em E.164 para pareamento automático com WhatsApp.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3 py-2">
          <Field label="Nome *">
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            />
          </Field>
          <Field label="Telefone / WhatsApp">
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="(11) 98888-7777"
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            />
          </Field>
          <Field label="E-mail">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Empresa">
              <input
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
              />
            </Field>
            <Field label="Cargo">
              <input
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
              />
            </Field>
          </div>
          <Field label="Origem">
            <select
              value={source}
              onChange={(e) => setSource(e.target.value)}
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            >
              {SOURCES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Field>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={lgpdOptIn}
              onChange={(e) => setLgpdOptIn(e.target.checked)}
            />
            Possui consentimento LGPD (opt-in)
          </label>
          {error && (
            <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-9 rounded-lg border border-border px-4 text-sm hover:bg-accent"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="h-9 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              Salvar contato
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ConfigureFunnelDialog({
  open,
  onOpenChange,
  stages,
  crmRules,
  onEditStage,
  onSaveRules,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  stages: PipelineStage[];
  crmRules: CrmRulesConfig;
  onEditStage: (stageId: string, patch: Partial<Pick<PipelineStage, "name" | "enabled">>) => void;
  onSaveRules: (patch: Partial<CrmRulesConfig>) => void;
}) {
  const [autoAssignMode, setAutoAssignMode] = useState(crmRules.autoAssignMode);
  const [minScoreQualified, setMinScoreQualified] = useState(crmRules.minScoreQualified);
  const [whatsappBonusScore, setWhatsappBonusScore] = useState(crmRules.whatsappBonusScore);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Funil, Distribuição e Score automático</DialogTitle>
          <DialogDescription>
            Configure etapas do funil, distribuição automática de leads sem responsável e critérios
            de qualificação (PRD §8.6 e §8.8).
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2 py-2">
          {stages.map((stage) => {
            const isLocked = stage.kind !== "open";
            return (
              <div
                key={stage.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <input
                    defaultValue={stage.name}
                    onBlur={(e) => {
                      if (e.target.value.trim() && e.target.value.trim() !== stage.name) {
                        onEditStage(stage.id, { name: e.target.value.trim() });
                      }
                    }}
                    className="h-8 w-full rounded border border-transparent bg-transparent px-1.5 text-sm font-medium outline-hidden focus:border-ring focus:bg-background"
                  />
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {isLocked && (
                    <span className="text-[11px] text-muted-foreground">Obrigatória</span>
                  )}
                  <Switch
                    aria-label={`Ativar etapa ${stage.name}`}
                    disabled={isLocked}
                    checked={stage.enabled}
                    onCheckedChange={(enabled) => onEditStage(stage.id, { enabled })}
                  />
                </div>
              </div>
            );
          })}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSaveRules({ autoAssignMode, minScoreQualified, whatsappBonusScore });
          }}
          className="space-y-3 rounded-lg border border-border bg-sidebar p-3.5"
        >
          <p className="text-xs font-semibold">Regras automáticas de distribuição e score</p>
          <div className="grid gap-2.5 sm:grid-cols-3">
            <Field label="Distribuição">
              <select
                value={autoAssignMode}
                onChange={(e) =>
                  setAutoAssignMode(e.target.value as CrmRulesConfig["autoAssignMode"])
                }
                className="h-8 w-full rounded border border-border bg-card px-2 text-xs"
              >
                <option value="sdr_ia">Agente SDR IA</option>
                <option value="round_robin">Rodízio equipe</option>
                <option value="manual">Manual</option>
              </select>
            </Field>
            <Field label="Score qualificado">
              <input
                type="number"
                min={10}
                max={100}
                value={minScoreQualified}
                onChange={(e) => setMinScoreQualified(Number(e.target.value))}
                className="h-8 w-full rounded border border-border bg-card px-2 text-xs"
              />
            </Field>
            <Field label="Bônus WhatsApp">
              <input
                type="number"
                min={0}
                max={50}
                value={whatsappBonusScore}
                onChange={(e) => setWhatsappBonusScore(Number(e.target.value))}
                className="h-8 w-full rounded border border-border bg-card px-2 text-xs"
              />
            </Field>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="h-8 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:opacity-90"
            >
              Salvar regras
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ImportCsvDialog({
  open,
  onOpenChange,
  onImport,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onImport: (csvText: string) => void;
}) {
  const [csvText, setCsvText] = useState(
    "nome,email,telefone,empresa,origem,tags\nLucas Ferreira,lucas@clinicavida.com.br,11991234567,Clínica Vida,Google,VIP|WhatsApp",
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Importar contatos via CSV</DialogTitle>
          <DialogDescription>
            Formato: <code>nome,email,telefone,empresa,origem,tags</code> (separado por vírgula ou
            ponto e vírgula, com deduplicação automática).
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <input
            type="file"
            accept=".csv,.txt"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setCsvText(await file.text());
            }}
            className="block w-full text-xs text-muted-foreground file:mr-2 file:rounded-md file:border file:border-border file:bg-secondary file:px-2.5 file:py-1 file:text-xs file:text-foreground"
          />
          <textarea
            rows={5}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full rounded-md border border-border bg-card p-3 font-mono text-xs"
          />
          <DialogFooter>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-9 rounded-lg border border-border px-4 text-sm hover:bg-accent"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => onImport(csvText)}
              className="h-9 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              Importar agora
            </button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function WebformLeadDialog({
  open,
  onOpenChange,
  organizationId,
  defaultOwner,
  baseScore,
  onCreateContact,
  onCreateDeal,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  organizationId: string;
  defaultOwner: string;
  baseScore: number;
  onCreateContact: ReturnType<typeof useCommercial>["addContact"];
  onCreateDeal: ReturnType<typeof useCommercial>["addDeal"];
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [company, setCompany] = useState("");
  const [interest, setInterest] = useState("");

  const embedCode = `<iframe src="https://app.ecossistemaia.com.br/forms/${organizationId}" width="100%" height="420"></iframe>`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Formulário público de captação (Webform)</DialogTitle>
          <DialogDescription>
            Incorpore no site da empresa ou simule um envio abaixo para criar o lead automaticamente
            no funil.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="rounded-lg border border-border bg-sidebar p-3">
            <p className="text-[11px] font-medium text-muted-foreground">Código de incorporação</p>
            <code className="mt-1 block break-all text-[11px] text-primary">{embedCode}</code>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const res = onCreateContact({
                name,
                email,
                phone,
                companyName: company,
                source: "Site",
                ownerName: defaultOwner,
                tags: ["Webform"],
                lgpdOptIn: true,
              });
              const cid = res.contact?.id ?? res.duplicate?.id;
              if (!cid) return;
              onCreateDeal({
                contactId: cid,
                title: `Lead Webform · ${company || name}`,
                companyName: company || name,
                value: 12000,
                score: baseScore,
                source: "Site",
                interest,
                ownerName: defaultOwner,
                tags: ["Webform"],
              });
              setName("");
              setEmail("");
              setPhone("");
              setCompany("");
              setInterest("");
              onOpenChange(false);
            }}
            className="grid gap-2.5 sm:grid-cols-2"
          >
            <Field label="Nome *">
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-8 w-full rounded border border-border bg-card px-2.5 text-xs"
              />
            </Field>
            <Field label="Empresa *">
              <input
                required
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                className="h-8 w-full rounded border border-border bg-card px-2.5 text-xs"
              />
            </Field>
            <Field label="E-mail">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-8 w-full rounded border border-border bg-card px-2.5 text-xs"
              />
            </Field>
            <Field label="WhatsApp">
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-8 w-full rounded border border-border bg-card px-2.5 text-xs"
              />
            </Field>
            <Field label="Interesse" className="sm:col-span-2">
              <input
                value={interest}
                onChange={(e) => setInterest(e.target.value)}
                placeholder="Ex.: Automação de atendimento e SDR IA"
                className="h-8 w-full rounded border border-border bg-card px-2.5 text-xs"
              />
            </Field>
            <DialogFooter className="sm:col-span-2">
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                className="h-9 rounded-lg border border-border px-4 text-sm hover:bg-accent"
              >
                Fechar
              </button>
              <button
                type="submit"
                className="h-9 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90"
              >
                Simular envio do formulário
              </button>
            </DialogFooter>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function DealDetailDialog({
  deal,
  contact,
  stages,
  activities,
  tasks,
  owners,
  canWrite,
  onClose,
  onMoveStage,
  onAddNote,
  onAddProposal,
  onChangeProposalStatus,
  onEditDeal,
  onDeleteDeal,
  onAddTask,
  onToggleTask,
}: {
  deal: Deal;
  contact: Contact | null;
  stages: PipelineStage[];
  activities: ReturnType<typeof useCommercial>["activities"];
  tasks: ReturnType<typeof useCommercial>["tasks"];
  owners: string[];
  canWrite: boolean;
  onClose: () => void;
  onMoveStage: (stageId: string) => void;
  onAddNote: (content: string) => void;
  onAddProposal: (input: {
    title: string;
    value: number;
    validUntil: string;
    attachmentName?: string | undefined;
  }) => void;
  onChangeProposalStatus: (proposalId: string, status: DealProposal["status"]) => void;
  onEditDeal: ReturnType<typeof useCommercial>["editDeal"];
  onDeleteDeal: () => void;
  onAddTask: ReturnType<typeof useCommercial>["addTask"];
  onToggleTask: (taskId: string, done: boolean) => void;
}) {
  const [note, setNote] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDue, setTaskDue] = useState(new Date().toISOString().slice(0, 10));
  const [taskPriority, setTaskPriority] = useState<TaskPriority>("media");
  const [propTitle, setPropTitle] = useState("");
  const [propValue, setPropValue] = useState(String(deal.value));
  const [propValidUntil, setPropValidUntil] = useState("2027-01-30");
  const [propFile, setPropFile] = useState<string | undefined>(undefined);
  const [newTag, setNewTag] = useState("");

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <div className="flex items-start justify-between gap-2 pr-6">
            <div>
              <DialogTitle>{deal.title}</DialogTitle>
              <DialogDescription>
                {deal.companyName} · Contato: {contact?.name ?? "—"} (
                {contact?.phoneE164 || contact?.email || "sem contato"})
              </DialogDescription>
            </div>
            {canWrite && (
              <button
                type="button"
                aria-label={`Remover oportunidade ${deal.title}`}
                onClick={onDeleteDeal}
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-destructive/30 px-3 text-xs font-medium text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="size-3.5" />
                Excluir
              </button>
            )}
          </div>
        </DialogHeader>

        <div className="grid gap-3 rounded-lg border border-border bg-sidebar p-4 text-xs sm:grid-cols-3">
          <Field label="Etapa atual">
            <select
              disabled={!canWrite}
              value={deal.stageId}
              onChange={(e) => onMoveStage(e.target.value)}
              className="h-8 w-full rounded border border-border bg-card px-2 text-xs"
            >
              {stages.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Responsável">
            <select
              disabled={!canWrite}
              value={deal.ownerName}
              onChange={(e) => onEditDeal(deal.id, { ownerName: e.target.value })}
              className="h-8 w-full rounded border border-border bg-card px-2 text-xs"
            >
              {owners.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Valor (BRL) / Score">
            <p className="mt-1.5 text-sm font-semibold tabular-nums">
              {brl(deal.value)} · Score {deal.score}
            </p>
          </Field>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <Tag className="size-3.5 text-muted-foreground" />
          {deal.tags.map((tg) => (
            <span
              key={tg}
              className="rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-medium text-primary"
            >
              #{tg}
            </span>
          ))}
          {canWrite && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newTag.trim()) return;
                onEditDeal(deal.id, {
                  tags: Array.from(new Set([...deal.tags, newTag.trim()])),
                });
                setNewTag("");
              }}
              className="flex items-center gap-1"
            >
              <input
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                placeholder="+ tag"
                className="h-6 w-24 rounded-full border border-border bg-card px-2 text-[11px]"
              />
            </form>
          )}
        </div>

        <Tabs defaultValue="timeline" className="mt-2">
          <TabsList>
            <TabsTrigger value="timeline">Timeline ({activities.length})</TabsTrigger>
            <TabsTrigger value="propostas">Propostas ({deal.proposals?.length ?? 0})</TabsTrigger>
            <TabsTrigger value="tarefas">Tarefas vinculadas ({tasks.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="propostas" className="space-y-3 pt-2">
            {canWrite && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!propTitle.trim()) return;
                  onAddProposal({
                    title: propTitle,
                    value: Number(propValue) || deal.value,
                    validUntil: propValidUntil,
                    attachmentName: propFile,
                  });
                  setPropTitle("");
                  setPropFile(undefined);
                }}
                className="grid gap-2 rounded-lg border border-border bg-sidebar p-3 sm:grid-cols-4"
              >
                <input
                  required
                  value={propTitle}
                  onChange={(e) => setPropTitle(e.target.value)}
                  placeholder="Título da proposta *"
                  className="h-8 rounded border border-border bg-card px-2.5 text-xs sm:col-span-2"
                />
                <input
                  type="number"
                  min={0}
                  value={propValue}
                  onChange={(e) => setPropValue(e.target.value)}
                  placeholder="Valor"
                  className="h-8 rounded border border-border bg-card px-2.5 text-xs"
                />
                <input
                  type="date"
                  value={propValidUntil}
                  onChange={(e) => setPropValidUntil(e.target.value)}
                  className="h-8 rounded border border-border bg-card px-2 text-xs"
                />
                <div className="flex items-center justify-between gap-2 sm:col-span-4">
                  <label className="cursor-pointer text-[11px] text-muted-foreground hover:text-foreground">
                    📎 {propFile ?? "Anexar PDF da proposta (opcional)"}
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => setPropFile(e.target.files?.[0]?.name)}
                    />
                  </label>
                  <button
                    type="submit"
                    className="flex h-8 items-center gap-1 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:opacity-90"
                  >
                    <FileText className="size-3.5" />
                    Registrar proposta
                  </button>
                </div>
              </form>
            )}
            {(deal.proposals ?? []).length === 0 ? (
              <p className="py-4 text-center text-xs text-muted-foreground">
                Nenhuma proposta comercial registrada para esta oportunidade.
              </p>
            ) : (
              <div className="space-y-2">
                {(deal.proposals ?? []).map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-3 text-xs"
                  >
                    <div>
                      <p className="font-medium">{p.title}</p>
                      <p className="text-muted-foreground">
                        {brl(p.value)} · Válida até {p.validUntil}
                        {p.attachmentName ? ` · 📎 ${p.attachmentName}` : ""}
                      </p>
                    </div>
                    <select
                      disabled={!canWrite}
                      value={p.status}
                      onChange={(e) =>
                        onChangeProposalStatus(p.id, e.target.value as DealProposal["status"])
                      }
                      className="h-7 rounded border border-border bg-background px-2 text-xs"
                    >
                      <option value="rascunho">Rascunho</option>
                      <option value="enviada">Enviada</option>
                      <option value="aceita">Aceita</option>
                      <option value="recusada">Recusada</option>
                    </select>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="timeline" className="space-y-3 pt-2">
            {canWrite && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!note.trim()) return;
                  onAddNote(note);
                  setNote("");
                }}
                className="flex gap-2"
              >
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Registrar nota ou resumo de interação…"
                  className="h-9 flex-1 rounded-lg border border-border bg-card px-3 text-sm outline-hidden focus:border-ring"
                />
                <button
                  type="submit"
                  className="flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground hover:opacity-90"
                >
                  <MessageSquarePlus className="size-3.5" />
                  Salvar
                </button>
              </form>
            )}
            <div className="space-y-2">
              {activities.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted-foreground">
                  Nenhuma atividade registrada ainda.
                </p>
              ) : (
                activities.map((a) => (
                  <div
                    key={a.id}
                    className="rounded-lg border border-border bg-card px-3.5 py-2.5 text-sm"
                  >
                    <p>{a.content}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {a.actorName} · {formatShortDate(a.createdAt)}
                    </p>
                  </div>
                ))
              )}
            </div>
          </TabsContent>

          <TabsContent value="tarefas" className="space-y-3 pt-2">
            {canWrite && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!taskTitle.trim()) return;
                  onAddTask({
                    title: taskTitle,
                    description: `Tarefa vinculada à oportunidade ${deal.title}.`,
                    assigneeName:
                      deal.ownerName === "Agente SDR" ? (owners[1] ?? "Equipe") : deal.ownerName,
                    department: "Comercial",
                    priority: taskPriority,
                    origin: "manual",
                    dueDate: taskDue,
                    dealId: deal.id,
                    contactId: deal.contactId,
                  });
                  setTaskTitle("");
                }}
                className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_130px_100px_auto]"
              >
                <input
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="Nova tarefa de follow-up…"
                  className="h-9 rounded-lg border border-border bg-card px-3 text-sm outline-hidden focus:border-ring"
                />
                <input
                  type="date"
                  value={taskDue}
                  onChange={(e) => setTaskDue(e.target.value)}
                  className="h-9 rounded-lg border border-border bg-card px-2 text-xs"
                />
                <select
                  value={taskPriority}
                  onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
                  className="h-9 rounded-lg border border-border bg-card px-2 text-xs"
                >
                  {(["baixa", "media", "alta", "urgente"] as TaskPriority[]).map((p) => (
                    <option key={p} value={p}>
                      {TASK_PRIORITY_LABELS[p]}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground hover:opacity-90"
                >
                  Criar
                </button>
              </form>
            )}
            <div className="space-y-2">
              {tasks.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted-foreground">
                  Nenhuma tarefa vinculada a esta oportunidade.
                </p>
              ) : (
                tasks.map((t) => {
                  const isDone = t.status === "concluida";
                  return (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3.5 py-2.5"
                    >
                      <button
                        type="button"
                        disabled={!canWrite}
                        onClick={() => onToggleTask(t.id, !isDone)}
                        className="flex min-w-0 items-center gap-2.5 text-left"
                      >
                        {isDone ? (
                          <CheckCircle2 className="size-4 shrink-0 text-success" />
                        ) : (
                          <Clock className="size-4 shrink-0 text-muted-foreground" />
                        )}
                        <div className="min-w-0">
                          <p
                            className={`truncate text-sm ${
                              isDone ? "text-muted-foreground line-through" : "font-medium"
                            }`}
                          >
                            {t.title}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {t.assigneeName} · Prazo {t.dueDate} · {TASK_STATUS_LABELS[t.status]}
                          </p>
                        </div>
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

function LossReasonDialog({
  deal,
  onClose,
  onConfirm,
}: {
  deal: Deal;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState<string>(LOSS_REASONS[0]);
  const [custom, setCustom] = useState("");

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Registrar motivo de perda</DialogTitle>
          <DialogDescription>
            Informe por que <strong>{deal.title}</strong> foi marcada como perdida (obrigatório).
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const finalReason = reason === "Outro" ? custom.trim() : reason;
            if (!finalReason) return;
            onConfirm(finalReason);
          }}
          className="space-y-3 py-2"
        >
          <Field label="Motivo principal">
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            >
              {LOSS_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </Field>
          {reason === "Outro" && (
            <Field label="Descreva o motivo *">
              <input
                required
                value={custom}
                onChange={(e) => setCustom(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
              />
            </Field>
          )}
          <DialogFooter>
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg border border-border px-4 text-sm hover:bg-accent"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="h-9 rounded-lg bg-destructive px-4 text-sm font-medium text-destructive-foreground hover:opacity-90"
            >
              Confirmar perda
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditContactDialog({
  contact,
  onClose,
  onSave,
}: {
  contact: Contact;
  onClose: () => void;
  onSave: (patch: {
    name: string;
    email: string;
    phoneE164: string;
    companyName: string;
    jobTitle: string;
    source: string;
  }) => void;
}) {
  const [name, setName] = useState(contact.name);
  const [email, setEmail] = useState(contact.email);
  const [phoneE164, setPhoneE164] = useState(contact.phoneE164);
  const [companyName, setCompanyName] = useState(contact.companyName);
  const [jobTitle, setJobTitle] = useState(contact.jobTitle);
  const [source, setSource] = useState(contact.source);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Editar contato</DialogTitle>
          <DialogDescription>Atualize os dados cadastrais do contato no CRM.</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            onSave({ name, email, phoneE164, companyName, jobTitle, source });
          }}
          className="space-y-3 py-2"
        >
          <Field label="Nome *">
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            />
          </Field>
          <Field label="Telefone / WhatsApp">
            <input
              value={phoneE164}
              onChange={(e) => setPhoneE164(e.target.value)}
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            />
          </Field>
          <Field label="E-mail">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Empresa">
              <input
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
              />
            </Field>
            <Field label="Cargo">
              <input
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
              />
            </Field>
          </div>
          <Field label="Origem">
            <select
              value={source}
              onChange={(e) => setSource(e.target.value)}
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            >
              {SOURCES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Field>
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
              Salvar contato
            </button>
          </DialogFooter>
        </form>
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
