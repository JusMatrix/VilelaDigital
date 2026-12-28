import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  Building2,
  Plus,
  Search,
  ExternalLink,
  Ban,
  CheckCircle2,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  History,
  Wallet,
  LifeBuoy,
  Settings,
  Cpu,
  AlertTriangle,
  Download,
  ArrowRight,
} from "lucide-react";
import { toast } from "sonner";
import { AgencyFinanceTab, AgencySupportTab } from "@/components/app/AgencyPhase5Tabs";
import { PageHeader, head } from "@/components/app/AppShell";
import { OrganizationDetailModal } from "@/components/app/OrganizationDetailModal";
import { exportRowsToCsv } from "@/lib/automation/store";
import { isValidCnpj } from "@/lib/foundation/store";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTenant } from "@/lib/foundation/TenantContext";
import { getQuotaStatus, ROLE_LABELS, STATUS_LABELS, STATUS_STYLES } from "@/lib/foundation/rbac";
import type { Organization, OrganizationStatus, Plan, PlanCode } from "@/lib/foundation/types";
import { brl } from "@/lib/mock-data";

const VALID_TABS = ["carteira", "planos", "financeiro", "suporte", "auditoria", "config"] as const;
type EmpresasTab = (typeof VALID_TABS)[number];

export const Route = createFileRoute("/empresas")({
  validateSearch: (search: Record<string, unknown>): { tab?: EmpresasTab | undefined } => {
    const raw = search["tab"];
    if (typeof raw === "string" && (VALID_TABS as readonly string[]).includes(raw)) {
      return { tab: raw as EmpresasTab };
    }
    return {};
  },
  head: head("Empresas", "Carteira de clientes, planos, implantações e consumo por empresa."),
  component: EmpresasPage,
});

const statusFilters: readonly ("todos" | OrganizationStatus)[] = [
  "todos",
  "ativo",
  "implantacao",
  "prospect",
  "em_negociacao",
  "suspenso",
  "cancelado",
];

function formatDateTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function auditActionLabel(action: string): { label: string; category: string; className: string } {
  if (action.startsWith("impersonation.")) {
    return {
      label:
        action === "impersonation.started"
          ? "Acesso assistido iniciado"
          : "Acesso assistido encerrado",
      category: "acesso",
      className: "bg-chart-1/15 text-chart-1",
    };
  }
  if (action.startsWith("org.") || action.startsWith("organization.")) {
    return {
      label: "Gestão de empresa",
      category: "empresa",
      className: "bg-primary/15 text-primary",
    };
  }
  if (action.startsWith("plan.")) {
    return {
      label: "Planos & limites",
      category: "plano",
      className: "bg-warning/15 text-warning",
    };
  }
  if (action.startsWith("member.") || action.startsWith("role.")) {
    return {
      label: "Permissões",
      category: "permissao",
      className: "bg-success/15 text-success",
    };
  }
  return {
    label: action.replace(/\./g, " · "),
    category: "outros",
    className: "bg-secondary text-muted-foreground",
  };
}

function EmpresasPage() {
  const navigate = useNavigate();
  const { tab: searchTab } = Route.useSearch();
  const [activeTab, setActiveTab] = useState<EmpresasTab>(searchTab ?? "carteira");

  useEffect(() => {
    if (searchTab) setActiveTab(searchTab);
  }, [searchTab]);
  const {
    state,
    can,
    selectOrganization,
    createOrg,
    changeOrgStatus,
    addPlan,
    savePlanLimits,
    agencySettings,
    saveAgencySettings,
  } = useTenant();

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"todos" | OrganizationStatus>("todos");
  const [onlyQuotaAlerts, setOnlyQuotaAlerts] = useState(false);
  const [auditQuery, setAuditQuery] = useState("");
  const [auditOrgFilter, setAuditOrgFilter] = useState("todas");
  const [auditCategoryFilter, setAuditCategoryFilter] = useState("todas");
  const [createOpen, setCreateOpen] = useState(false);
  const [createPlanOpen, setCreatePlanOpen] = useState(false);
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null);

  const [agPlatformName, setAgPlatformName] = useState(agencySettings.platformName);
  const [agSupportEmail, setAgSupportEmail] = useState(agencySettings.supportEmail);
  const [agDefaultSla, setAgDefaultSla] = useState(agencySettings.defaultSlaHours);
  const [agRetentionDays, setAgRetentionDays] = useState(agencySettings.lgpdRetentionDays);
  const [agDpoName, setAgDpoName] = useState(agencySettings.lgpdDpoName);
  const [agGateway, setAgGateway] = useState(agencySettings.defaultPaymentGateway);

  const filteredAuditLogs = useMemo(() => {
    const q = auditQuery.trim().toLowerCase();
    return state.auditLogs.filter((log) => {
      if (auditOrgFilter !== "todas") {
        if (auditOrgFilter === "global" && log.organizationId) return false;
        if (auditOrgFilter !== "global" && log.organizationId !== auditOrgFilter) return false;
      }
      if (auditCategoryFilter !== "todas") {
        const meta = auditActionLabel(log.action);
        if (meta.category !== auditCategoryFilter) return false;
      }
      if (
        q &&
        !log.summary.toLowerCase().includes(q) &&
        !log.actorName.toLowerCase().includes(q) &&
        !log.action.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.auditLogs, auditOrgFilter, auditCategoryFilter, auditQuery]);

  if (!can("agency:manage_orgs")) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-border bg-card p-8 text-center">
        <ShieldAlert className="mx-auto size-10 text-warning" />
        <h1 className="mt-4 text-xl font-semibold">Acesso restrito à Agência</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          O módulo de carteira de empresas e planos é exclusivo para o papel{" "}
          <strong>Superadministrador</strong>.
        </p>
      </div>
    );
  }

  const orgs = state.organizations;
  const activeCount = orgs.filter((o) => o.status === "ativo").length;
  const implCount = orgs.filter((o) => o.status === "implantacao").length;
  const mrr = orgs
    .filter((o) => o.status === "ativo" || o.status === "implantacao")
    .reduce((sum, o) => {
      const plan = state.plans.find((p) => p.code === o.planCode);
      return sum + (plan?.monthlyPriceBrl ?? 0);
    }, 0);
  const totalAiExecutions = orgs.reduce((s, o) => s + o.usedAiExecutions, 0);
  const totalActiveAgents = orgs.reduce((s, o) => s + o.activeAgentsCount, 0);
  const quotaAlerts = orgs.filter((o) => {
    const plan = state.plans.find((p) => p.code === o.planCode);
    if (!plan) return false;
    return (
      getQuotaStatus(o.usedAiExecutions, plan.monthlyAiExecutions + o.extraAiExecutions).level !==
      "ok"
    );
  }).length;

  const filteredOrgs = orgs.filter((org) => {
    if (statusFilter !== "todos" && org.status !== statusFilter) return false;
    if (onlyQuotaAlerts) {
      const plan = state.plans.find((p) => p.code === org.planCode);
      const level = plan
        ? getQuotaStatus(org.usedAiExecutions, plan.monthlyAiExecutions + org.extraAiExecutions)
            .level
        : "ok";
      if (level === "ok") return false;
    }
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      org.tradeName.toLowerCase().includes(q) ||
      org.legalName.toLowerCase().includes(q) ||
      org.cnpj.toLowerCase().includes(q) ||
      org.segment.toLowerCase().includes(q) ||
      org.ownerName.toLowerCase().includes(q)
    );
  });

  const handleExportAuditCsv = () => {
    const csv = exportRowsToCsv(
      ["Data/Hora", "Ator", "Papel", "Empresa", "Ação", "Resumo"],
      filteredAuditLogs.map((log) => {
        const orgName = log.organizationId
          ? (orgs.find((o) => o.id === log.organizationId)?.tradeName ?? "Global")
          : "Global";
        return [
          formatDateTime(log.createdAt),
          log.actorName,
          ROLE_LABELS[log.actorRole],
          orgName,
          auditActionLabel(log.action).label,
          log.summary,
        ];
      }),
    );
    if (typeof window !== "undefined") {
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "auditoria-ecossistema.csv";
      a.click();
      window.URL.revokeObjectURL(url);
    }
    toast.success("Trilha de auditoria exportada em CSV");
  };

  const selectedOrg = selectedOrgId ? (orgs.find((o) => o.id === selectedOrgId) ?? null) : null;

  return (
    <>
      <PageHeader
        title="Empresas"
        description="Carteira multiempresa, onboarding assistido, planos, limites de IA e trilha de auditoria."
        action={
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="pill-primary flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-90"
          >
            <Plus className="size-4" />
            Nova empresa
          </button>
        }
      />

      {/* 4 KPIs clicáveis no padrão ocean-card */}
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            setOnlyQuotaAlerts(false);
            setActiveTab("carteira");
          }}
          className={`ocean-card group rounded-2xl p-4 text-left transition-colors ${
            activeTab === "carteira" && !onlyQuotaAlerts
              ? "border-primary/50"
              : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
              Empresas na Carteira
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <Building2 className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{orgs.length}</p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            <span className="font-medium text-success">{activeCount} ativa(s)</span> · {implCount}{" "}
            em implantação
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("financeiro")}
          className={`ocean-card group rounded-2xl p-4 text-left transition-colors ${
            activeTab === "financeiro" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
              MRR Contratado
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-success/15 text-success">
              <Wallet className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums text-success">
            {brl(mrr)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Planos ativos e implantação</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("planos")}
          className={`ocean-card group rounded-2xl p-4 text-left transition-colors ${
            activeTab === "planos" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
              Execuções de IA (Mês)
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-chart-1/15 text-chart-1">
              <Cpu className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
            {totalAiExecutions.toLocaleString("pt-BR")}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            <span className="font-medium text-chart-1">{totalActiveAgents} agentes ativos</span> na
            carteira
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setOnlyQuotaAlerts(true);
            setStatusFilter("todos");
            setActiveTab("carteira");
          }}
          className={`ocean-card group rounded-2xl p-4 text-left transition-colors ${
            activeTab === "carteira" && onlyQuotaAlerts
              ? "border-destructive/60"
              : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
              Alertas de Cota (≥80%)
            </span>
            <span
              className={`flex size-7 items-center justify-center rounded-lg ${
                quotaAlerts > 0
                  ? "bg-destructive/15 text-destructive"
                  : "bg-success/15 text-success"
              }`}
            >
              <AlertTriangle className="size-3.5" />
            </span>
          </div>
          <p
            className={`mt-2 text-2xl font-bold tracking-tight tabular-nums ${
              quotaAlerts > 0 ? "text-destructive" : "text-success"
            }`}
          >
            {quotaAlerts}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {quotaAlerts > 0 ? "Clique para filtrar empresas em alerta" : "Todas dentro da cota"}
          </p>
        </button>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as EmpresasTab)}
        className="space-y-5"
      >
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="carteira" className="gap-1.5">
            <Building2 className="size-3.5" />
            Carteira ({orgs.length})
          </TabsTrigger>
          <TabsTrigger value="planos" className="gap-1.5">
            <SlidersHorizontal className="size-3.5" />
            Planos e Limites
          </TabsTrigger>
          <TabsTrigger value="financeiro" className="gap-1.5">
            <Wallet className="size-3.5" />
            Financeiro & Margem
          </TabsTrigger>
          <TabsTrigger value="suporte" className="gap-1.5">
            <LifeBuoy className="size-3.5" />
            Suporte
          </TabsTrigger>
          <TabsTrigger value="auditoria" className="gap-1.5">
            <History className="size-3.5" />
            Auditoria ({state.auditLogs.length})
          </TabsTrigger>
          <TabsTrigger value="config" className="gap-1.5">
            <Settings className="size-3.5" />
            Configurações Agência
          </TabsTrigger>
        </TabsList>

        <TabsContent value="carteira" className="space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative max-w-sm flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar por nome, CNPJ, segmento ou responsável…"
                className="h-9 w-full rounded-full border border-border bg-card pr-3 pl-9 text-xs outline-hidden placeholder:text-muted-foreground focus:border-ring"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {statusFilters.map((st) => {
                const count =
                  st === "todos" ? orgs.length : orgs.filter((o) => o.status === st).length;
                if (st !== "todos" && count === 0 && statusFilter !== st) return null;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setStatusFilter(st);
                      setOnlyQuotaAlerts(false);
                    }}
                    className={`rounded-full border px-3 py-1 text-[11px] font-medium transition-colors ${
                      statusFilter === st && !onlyQuotaAlerts
                        ? "border-primary/60 bg-primary/15 text-primary"
                        : "border-border bg-card/70 text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {st === "todos" ? "Todos" : STATUS_LABELS[st]} ({count})
                  </button>
                );
              })}
              {quotaAlerts > 0 && (
                <button
                  type="button"
                  onClick={() => setOnlyQuotaAlerts((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
                    onlyQuotaAlerts
                      ? "border-destructive/60 bg-destructive/15 text-destructive"
                      : "border-warning/40 bg-warning/10 text-warning hover:bg-warning/15"
                  }`}
                >
                  <AlertTriangle className="size-3" />
                  Alertas de cota ({quotaAlerts})
                </button>
              )}
            </div>
          </div>

          {filteredOrgs.length === 0 ? (
            <div className="ocean-card rounded-2xl border-dashed p-10 text-center">
              <p className="text-sm font-medium">Nenhuma empresa encontrada</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Ajuste os filtros ou cadastre uma nova empresa via onboarding assistido.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {filteredOrgs.map((org) => {
                const plan = state.plans.find((p) => p.code === org.planCode);
                const totalLimit = (plan?.monthlyAiExecutions ?? 0) + org.extraAiExecutions;
                const quota = getQuotaStatus(org.usedAiExecutions, totalLimit);
                const doneSteps = org.implementationSteps.filter((s) => s.done).length;
                const membersCount = state.memberships.filter(
                  (m) => m.organizationId === org.id && m.status !== "revoked",
                ).length;

                return (
                  <div
                    key={org.id}
                    className="ocean-card flex flex-col rounded-2xl p-5 transition-colors hover:border-primary/35"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="grid size-10 shrink-0 place-items-center rounded-xl border border-border/80 bg-secondary/70 text-xs font-bold">
                          {org.initials}
                        </div>
                        <div className="min-w-0">
                          <h3 className="truncate font-semibold">{org.tradeName}</h3>
                          <p className="truncate text-xs text-muted-foreground">
                            {org.segment} · {org.cnpj || "CNPJ não informado"}
                          </p>
                          <p className="truncate text-[11px] text-muted-foreground">
                            Resp.: {org.ownerName}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_STYLES[org.status]}`}
                      >
                        {STATUS_LABELS[org.status]}
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-4 gap-2 rounded-xl bg-sidebar/80 p-3 text-xs">
                      <div>
                        <p className="text-[10px] text-muted-foreground">Plano</p>
                        <p className="mt-0.5 truncate font-semibold">
                          {plan?.name ?? org.planCode}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-muted-foreground">MRR</p>
                        <p className="mt-0.5 font-semibold tabular-nums text-success">
                          {plan ? brl(plan.monthlyPriceBrl) : "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-muted-foreground">Usuários</p>
                        <p className="mt-0.5 font-semibold tabular-nums">
                          {membersCount}/{plan?.maxUsers ?? "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-muted-foreground">Implantação</p>
                        <p className="mt-0.5 font-semibold tabular-nums">
                          {doneSteps}/{org.implementationSteps.length}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Consumo de IA</span>
                        <span
                          className={`font-semibold tabular-nums ${
                            quota.level === "blocked_100"
                              ? "text-destructive"
                              : quota.level === "warning_80"
                                ? "text-warning"
                                : "text-foreground"
                          }`}
                        >
                          {quota.used.toLocaleString("pt-BR")} /{" "}
                          {quota.limit.toLocaleString("pt-BR")} ({quota.percent}%)
                        </span>
                      </div>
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
                    </div>

                    <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-border pt-4">
                      <button
                        type="button"
                        onClick={() => {
                          selectOrganization(org.id);
                          void navigate({ to: "/" });
                        }}
                        className="pill-primary flex h-8 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
                      >
                        <ExternalLink className="size-3.5" />
                        Acessar (auditado)
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedOrgId(org.id)}
                        className="h-8 rounded-full border border-border px-3.5 text-xs font-medium hover:bg-accent"
                      >
                        Detalhes e implantação
                      </button>
                      {org.status === "suspenso" ? (
                        <button
                          type="button"
                          onClick={() => changeOrgStatus(org.id, "ativo")}
                          className="ml-auto flex h-8 items-center gap-1 rounded-full border border-success/40 px-3 text-xs font-medium text-success hover:bg-success/10"
                        >
                          <CheckCircle2 className="size-3.5" />
                          Reativar
                        </button>
                      ) : (
                        org.status !== "cancelado" && (
                          <button
                            type="button"
                            onClick={() => changeOrgStatus(org.id, "suspenso")}
                            className="ml-auto flex h-8 items-center gap-1 rounded-full border border-destructive/40 px-3 text-xs font-medium text-destructive hover:bg-destructive/10"
                          >
                            <Ban className="size-3.5" />
                            Suspender
                          </button>
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="planos" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              Crie e ajuste planos comerciais, cotas de IA, mensagens, armazenamento e integrações.
            </p>
            <button
              type="button"
              onClick={() => setCreatePlanOpen(true)}
              className="pill-primary flex h-8 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-90"
            >
              <Plus className="size-3.5" />
              Criar novo plano
            </button>
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            {state.plans.map((plan) => {
              const planOrgs = orgs.filter((o) => o.planCode === plan.code);
              const orgCount = planOrgs.length;
              const planMrr = planOrgs
                .filter((o) => o.status === "ativo" || o.status === "implantacao")
                .reduce((sum) => sum + plan.monthlyPriceBrl, 0);
              const isHighlighted = plan.code === "profissional";
              return (
                <div
                  key={plan.code}
                  className={`ocean-card flex flex-col rounded-2xl p-5 ${
                    isHighlighted ? "border-primary/50" : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-semibold">{plan.name}</h3>
                        {isHighlighted && (
                          <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">
                            Principal
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">{plan.description}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-secondary px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                      {orgCount} {orgCount === 1 ? "empresa" : "empresas"}
                    </span>
                  </div>

                  <div className="mt-4 flex items-baseline justify-between gap-2">
                    <p className="text-2xl font-bold tracking-tight tabular-nums">
                      {brl(plan.monthlyPriceBrl)}
                      <span className="text-xs font-normal text-muted-foreground">/mês</span>
                    </p>
                    {planMrr > 0 && (
                      <span className="text-[11px] font-semibold tabular-nums text-success">
                        MRR {brl(planMrr)}
                      </span>
                    )}
                  </div>

                  <dl className="mt-4 flex-1 space-y-2 border-t border-border pt-3 text-xs">
                    {[
                      ["Usuários inclusos", String(plan.maxUsers)],
                      ["Agentes ativos", String(plan.maxAgents)],
                      ["Documentos na base (RAG)", String(plan.maxKbDocs)],
                      ["Automações", String(plan.maxAutomations)],
                      ["Execuções de IA/mês", plan.monthlyAiExecutions.toLocaleString("pt-BR")],
                      [
                        "Mensagens/mês",
                        (plan.maxMessagesPerMonth ?? 10000).toLocaleString("pt-BR"),
                      ],
                      ["Armazenamento", `${plan.maxStorageMb ?? 1024} MB`],
                      ["Integrações", String(plan.maxIntegrations ?? 5)],
                    ].map(([k, v]) => (
                      <div key={k} className="flex items-center justify-between">
                        <dt className="text-muted-foreground">{k}</dt>
                        <dd className="font-medium tabular-nums">{v}</dd>
                      </div>
                    ))}
                  </dl>

                  <button
                    type="button"
                    onClick={() => setEditingPlan(plan)}
                    className="mt-5 h-9 w-full rounded-full border border-border text-xs font-semibold hover:bg-accent"
                  >
                    Editar limites
                  </button>
                </div>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="financeiro">
          <AgencyFinanceTab />
        </TabsContent>

        <TabsContent value="suporte">
          <AgencySupportTab />
        </TabsContent>

        <TabsContent value="auditoria" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="search"
                  value={auditQuery}
                  onChange={(e) => setAuditQuery(e.target.value)}
                  placeholder="Buscar ação, usuário ou detalhe..."
                  className="h-8 w-56 rounded-full border border-border bg-card pr-3 pl-8 text-xs outline-hidden focus:border-ring"
                />
              </div>
              <select
                aria-label="Filtrar empresa na auditoria"
                value={auditOrgFilter}
                onChange={(e) => setAuditOrgFilter(e.target.value)}
                className="h-8 rounded-full border border-border bg-card px-3 text-xs outline-hidden focus:border-ring"
              >
                <option value="todas">Todas empresas</option>
                <option value="global">Global (Agência)</option>
                {orgs.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.tradeName}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filtrar categoria de auditoria"
                value={auditCategoryFilter}
                onChange={(e) => setAuditCategoryFilter(e.target.value)}
                className="h-8 rounded-full border border-border bg-card px-3 text-xs outline-hidden focus:border-ring"
              >
                <option value="todas">Todas as ações</option>
                <option value="acesso">Acesso assistido</option>
                <option value="empresa">Gestão de empresa</option>
                <option value="plano">Planos & limites</option>
                <option value="permissao">Permissões</option>
              </select>
            </div>
            <button
              type="button"
              onClick={handleExportAuditCsv}
              className="flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium hover:bg-accent"
            >
              <Download className="size-3.5" />
              Exportar CSV ({filteredAuditLogs.length})
            </button>
          </div>

          <div className="ocean-card overflow-hidden rounded-2xl">
            <div className="border-b border-border px-5 py-3 text-xs text-muted-foreground">
              Registro imutável de ações administrativas, alterações de permissão e sessões de{" "}
              <strong className="text-foreground">acesso assistido</strong>.
            </div>
            {filteredAuditLogs.length === 0 ? (
              <p className="p-8 text-center text-xs text-muted-foreground">
                Nenhum evento de auditoria encontrado para os filtros aplicados.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {filteredAuditLogs.map((log) => {
                  const orgName = log.organizationId
                    ? state.organizations.find((o) => o.id === log.organizationId)?.tradeName
                    : "Global";
                  const badge = auditActionLabel(log.action);
                  return (
                    <div
                      key={log.id}
                      className="flex flex-col gap-1.5 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                          <p className="text-sm font-medium">{log.summary}</p>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {log.actorName} ({ROLE_LABELS[log.actorRole]}) · {orgName ?? "Global"}
                        </p>
                      </div>
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                        {formatDateTime(log.createdAt)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="config">
          <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveAgencySettings({
                  platformName: agPlatformName,
                  supportEmail: agSupportEmail,
                  defaultSlaHours: agDefaultSla,
                  lgpdRetentionDays: agRetentionDays,
                  lgpdDpoName: agDpoName,
                  defaultPaymentGateway: agGateway,
                });
              }}
              className="ocean-card grid gap-4 rounded-2xl p-6 sm:grid-cols-2"
            >
              <div className="sm:col-span-2">
                <h2 className="text-base font-semibold">Configurações Gerais do Ecossistema</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Parâmetros globais da agência proprietária (SLA padrão, política de retenção LGPD
                  e gateway de cobrança).
                </p>
              </div>
              <Field label="Nome comercial da plataforma">
                <input
                  value={agPlatformName}
                  onChange={(e) => setAgPlatformName(e.target.value)}
                  className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm"
                />
              </Field>
              <Field label="E-mail oficial de suporte">
                <input
                  type="email"
                  value={agSupportEmail}
                  onChange={(e) => setAgSupportEmail(e.target.value)}
                  className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm"
                />
              </Field>
              <Field label="SLA padrão de suporte (horas)">
                <input
                  type="number"
                  min={1}
                  value={agDefaultSla}
                  onChange={(e) => setAgDefaultSla(Number(e.target.value))}
                  className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm"
                />
              </Field>
              <Field label="Retenção de dados LGPD (dias)">
                <input
                  type="number"
                  min={30}
                  value={agRetentionDays}
                  onChange={(e) => setAgRetentionDays(Number(e.target.value))}
                  className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm"
                />
              </Field>
              <Field label="Encarregado LGPD (DPO)">
                <input
                  value={agDpoName}
                  onChange={(e) => setAgDpoName(e.target.value)}
                  className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm"
                />
              </Field>
              <Field label="Gateway de pagamento padrão">
                <select
                  value={agGateway}
                  onChange={(e) => setAgGateway(e.target.value as typeof agGateway)}
                  className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm"
                >
                  <option value="asaas">Asaas (Boleto / Pix / Cartão)</option>
                  <option value="pagarme">Pagar.me</option>
                  <option value="stripe_br">Stripe Brasil</option>
                  <option value="manual">Faturamento Manual</option>
                </select>
              </Field>
              <div className="flex justify-end border-t border-border pt-4 sm:col-span-2">
                <button
                  type="submit"
                  className="pill-primary h-9 rounded-full bg-primary px-5 text-xs font-semibold text-primary-foreground hover:opacity-90"
                >
                  Salvar configurações globais
                </button>
              </div>
            </form>

            {/* Painel lateral: Governança & Conformidade */}
            <div className="ocean-card flex flex-col justify-between space-y-4 rounded-2xl p-6 text-xs">
              <div className="space-y-4">
                <div className="flex items-start gap-2.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-chart-1/15 text-chart-1">
                    <ShieldCheck className="size-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold">Governança & Conformidade</h3>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      Resumo das políticas ativas aplicadas a todas as empresas da carteira.
                    </p>
                  </div>
                </div>

                <dl className="divide-y divide-border rounded-xl border border-border/80 bg-background/50 px-3.5">
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-muted-foreground">SLA padrão de atendimento</dt>
                    <dd className="font-semibold tabular-nums">{agDefaultSla}h</dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-muted-foreground">Retenção LGPD configurada</dt>
                    <dd className="font-semibold tabular-nums">{agRetentionDays} dias</dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-muted-foreground">DPO responsável</dt>
                    <dd className="truncate font-semibold">{agDpoName || "Não informado"}</dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-muted-foreground">Empresas monitoradas</dt>
                    <dd className="font-semibold tabular-nums">{orgs.length} empresa(s)</dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-muted-foreground">Eventos na trilha de auditoria</dt>
                    <dd className="font-semibold tabular-nums text-chart-1">
                      {state.auditLogs.length} registros
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="flex flex-wrap gap-2 border-t border-border pt-4">
                <button
                  type="button"
                  onClick={() => setActiveTab("auditoria")}
                  className="inline-flex h-8 items-center gap-1 rounded-full border border-border px-3 text-[11px] font-medium hover:bg-accent"
                >
                  Ver auditoria
                  <ArrowRight className="size-3" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("planos")}
                  className="inline-flex h-8 items-center gap-1 rounded-full border border-border px-3 text-[11px] font-medium hover:bg-accent"
                >
                  Ajustar planos
                  <ArrowRight className="size-3" />
                </button>
              </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      <CreatePlanDialog
        open={createPlanOpen}
        onOpenChange={setCreatePlanOpen}
        onSubmit={(input) => {
          const res = addPlan(input);
          if (res.ok) setCreatePlanOpen(false);
          return res;
        }}
      />

      <CreateOrganizationDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        plans={state.plans}
        onSubmit={(data) => {
          createOrg(data);
          setCreateOpen(false);
        }}
      />

      {selectedOrg && (
        <OrganizationDetailModal org={selectedOrg} onClose={() => setSelectedOrgId(null)} />
      )}

      {editingPlan && (
        <EditPlanDialog
          plan={editingPlan}
          onClose={() => setEditingPlan(null)}
          onSave={(patch) => {
            savePlanLimits(editingPlan.code, patch);
            setEditingPlan(null);
          }}
        />
      )}
    </>
  );
}

function CreateOrganizationDialog({
  open,
  onOpenChange,
  plans,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  plans: Plan[];
  onSubmit: (data: {
    legalName: string;
    tradeName: string;
    cnpj: string;
    segment: string;
    phone: string;
    email: string;
    ownerName: string;
    planCode: PlanCode;
    status: OrganizationStatus;
    notes: string;
  }) => void;
}) {
  const [tradeName, setTradeName] = useState("");
  const [legalName, setLegalName] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [segment, setSegment] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [planCode, setPlanCode] = useState<PlanCode>("profissional");
  const [status, setStatus] = useState<OrganizationStatus>("implantacao");
  const [notes, setNotes] = useState("");
  const [cnpjError, setCnpjError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCnpjError(null);
    if (!tradeName.trim() || !email.trim() || !ownerName.trim()) return;
    if (!isValidCnpj(cnpj)) {
      setCnpjError("CNPJ inválido. Informe 14 dígitos válidos ou deixe em branco.");
      return;
    }
    onSubmit({
      tradeName,
      legalName: legalName.trim() || tradeName.trim(),
      cnpj,
      segment: segment.trim() || "Serviços",
      ownerName,
      email,
      phone,
      planCode,
      status,
      notes,
    });
    setTradeName("");
    setLegalName("");
    setCnpj("");
    setSegment("");
    setOwnerName("");
    setEmail("");
    setPhone("");
    setNotes("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Nova empresa (Onboarding assistido)</DialogTitle>
          <DialogDescription>
            Cadastre a organização, associe o plano e envie o convite inicial para o administrador.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid gap-4 py-2 sm:grid-cols-2">
          <Field label="Nome fantasia *">
            <input
              required
              value={tradeName}
              onChange={(e) => setTradeName(e.target.value)}
              placeholder="Ex.: Odontologia Sorriso"
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm outline-hidden focus:border-ring"
            />
          </Field>
          <Field label="Razão social">
            <input
              value={legalName}
              onChange={(e) => setLegalName(e.target.value)}
              placeholder="Ex.: Sorriso Serviços Ltda"
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm outline-hidden focus:border-ring"
            />
          </Field>
          <Field label="CNPJ">
            <input
              value={cnpj}
              onChange={(e) => setCnpj(e.target.value)}
              placeholder="00.000.000/0001-00"
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm outline-hidden focus:border-ring"
            />
          </Field>
          <Field label="Segmento">
            <input
              value={segment}
              onChange={(e) => setSegment(e.target.value)}
              placeholder="Ex.: Saúde, Imobiliário, Varejo"
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm outline-hidden focus:border-ring"
            />
          </Field>
          <Field label="Responsável principal *">
            <input
              required
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="Nome completo"
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm outline-hidden focus:border-ring"
            />
          </Field>
          <Field label="E-mail do administrador *">
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@empresa.com.br"
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm outline-hidden focus:border-ring"
            />
          </Field>
          <Field label="Telefone / WhatsApp">
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+55 11 99999-9999"
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm outline-hidden focus:border-ring"
            />
          </Field>
          <Field label="Plano contratado">
            <select
              value={planCode}
              onChange={(e) => setPlanCode(e.target.value as PlanCode)}
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm outline-hidden focus:border-ring"
            >
              {plans.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.name} ({brl(p.monthlyPriceBrl)}/mês)
                </option>
              ))}
            </select>
          </Field>
          <Field label="Status inicial">
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as OrganizationStatus)}
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm outline-hidden focus:border-ring"
            >
              {(["prospect", "em_negociacao", "implantacao", "ativo"] as OrganizationStatus[]).map(
                (st) => (
                  <option key={st} value={st}>
                    {STATUS_LABELS[st]}
                  </option>
                ),
              )}
            </select>
          </Field>
          <Field label="Observações" className="sm:col-span-2">
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contexto comercial, integrações previstas e escopo da implantação…"
              className="w-full rounded-md border border-border bg-card p-3 text-sm outline-hidden focus:border-ring"
            />
          </Field>
          {cnpjError && (
            <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive sm:col-span-2">
              {cnpjError}
            </p>
          )}
          <DialogFooter className="sm:col-span-2">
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
              Cadastrar empresa
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditPlanDialog({
  plan,
  onClose,
  onSave,
}: {
  plan: Plan;
  onClose: () => void;
  onSave: (patch: {
    monthlyPriceBrl: number;
    maxUsers: number;
    maxAgents: number;
    maxKbDocs: number;
    maxAutomations: number;
    monthlyAiExecutions: number;
    maxMessagesPerMonth: number;
    maxStorageMb: number;
    maxIntegrations: number;
  }) => void;
}) {
  const [monthlyPriceBrl, setMonthlyPriceBrl] = useState(plan.monthlyPriceBrl);
  const [maxUsers, setMaxUsers] = useState(plan.maxUsers);
  const [maxAgents, setMaxAgents] = useState(plan.maxAgents);
  const [maxKbDocs, setMaxKbDocs] = useState(plan.maxKbDocs);
  const [maxAutomations, setMaxAutomations] = useState(plan.maxAutomations);
  const [monthlyAiExecutions, setMonthlyAiExecutions] = useState(plan.monthlyAiExecutions);
  const [maxMessagesPerMonth, setMaxMessagesPerMonth] = useState(plan.maxMessagesPerMonth ?? 10000);
  const [maxStorageMb, setMaxStorageMb] = useState(plan.maxStorageMb ?? 1024);
  const [maxIntegrations, setMaxIntegrations] = useState(plan.maxIntegrations ?? 5);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Editar plano {plan.name}</DialogTitle>
          <DialogDescription>
            Ajuste os limites operacionais e a cota mensal de execuções de IA.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSave({
              monthlyPriceBrl,
              maxUsers,
              maxAgents,
              maxKbDocs,
              maxAutomations,
              monthlyAiExecutions,
              maxMessagesPerMonth,
              maxStorageMb,
              maxIntegrations,
            });
          }}
          className="grid grid-cols-3 gap-3 py-2"
        >
          <Field label="Mensalidade (BRL)">
            <input
              type="number"
              min={0}
              value={monthlyPriceBrl}
              onChange={(e) => setMonthlyPriceBrl(Number(e.target.value))}
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            />
          </Field>
          <Field label="Máx. usuários">
            <input
              type="number"
              min={1}
              value={maxUsers}
              onChange={(e) => setMaxUsers(Number(e.target.value))}
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            />
          </Field>
          <Field label="Máx. agentes">
            <input
              type="number"
              min={1}
              value={maxAgents}
              onChange={(e) => setMaxAgents(Number(e.target.value))}
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            />
          </Field>
          <Field label="Máx. docs RAG">
            <input
              type="number"
              min={1}
              value={maxKbDocs}
              onChange={(e) => setMaxKbDocs(Number(e.target.value))}
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            />
          </Field>
          <Field label="Máx. automações">
            <input
              type="number"
              min={1}
              value={maxAutomations}
              onChange={(e) => setMaxAutomations(Number(e.target.value))}
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            />
          </Field>
          <Field label="Execuções IA/mês">
            <input
              type="number"
              min={100}
              step={100}
              value={monthlyAiExecutions}
              onChange={(e) => setMonthlyAiExecutions(Number(e.target.value))}
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            />
          </Field>
          <Field label="Mensagens/mês">
            <input
              type="number"
              min={500}
              step={500}
              value={maxMessagesPerMonth}
              onChange={(e) => setMaxMessagesPerMonth(Number(e.target.value))}
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            />
          </Field>
          <Field label="Storage (MB)">
            <input
              type="number"
              min={128}
              step={128}
              value={maxStorageMb}
              onChange={(e) => setMaxStorageMb(Number(e.target.value))}
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            />
          </Field>
          <Field label="Integrações">
            <input
              type="number"
              min={1}
              value={maxIntegrations}
              onChange={(e) => setMaxIntegrations(Number(e.target.value))}
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            />
          </Field>
          <DialogFooter className="col-span-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg border border-border px-4 text-sm hover:bg-accent"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="h-9 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              Salvar limites
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function CreatePlanDialog({
  open,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSubmit: (input: {
    name: string;
    description: string;
    monthlyPriceBrl: number;
    maxUsers: number;
    maxAgents: number;
    maxKbDocs: number;
    maxAutomations: number;
    monthlyAiExecutions: number;
    maxMessagesPerMonth: number;
    maxStorageMb: number;
    maxIntegrations: number;
  }) => { ok: boolean; error?: string };
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [monthlyPriceBrl, setMonthlyPriceBrl] = useState(6990);
  const [maxUsers, setMaxUsers] = useState(100);
  const [maxAgents, setMaxAgents] = useState(20);
  const [maxKbDocs, setMaxKbDocs] = useState(1000);
  const [maxAutomations, setMaxAutomations] = useState(200);
  const [monthlyAiExecutions, setMonthlyAiExecutions] = useState(80000);
  const [maxMessagesPerMonth, setMaxMessagesPerMonth] = useState(250000);
  const [maxStorageMb, setMaxStorageMb] = useState(20480);
  const [maxIntegrations, setMaxIntegrations] = useState(50);
  const [error, setError] = useState<string | null>(null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Criar novo plano comercial</DialogTitle>
          <DialogDescription>
            Defina preço mensal e todos os limites de utilização do novo plano.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            const res = onSubmit({
              name,
              description,
              monthlyPriceBrl,
              maxUsers,
              maxAgents,
              maxKbDocs,
              maxAutomations,
              monthlyAiExecutions,
              maxMessagesPerMonth,
              maxStorageMb,
              maxIntegrations,
            });
            if (!res.ok) {
              setError(res.error ?? "Erro ao criar plano.");
              return;
            }
            setName("");
            setDescription("");
          }}
          className="grid grid-cols-3 gap-3 py-2"
        >
          <Field label="Nome do plano *" className="col-span-2">
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Enterprise"
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            />
          </Field>
          <Field label="Mensalidade (BRL)">
            <input
              type="number"
              min={0}
              value={monthlyPriceBrl}
              onChange={(e) => setMonthlyPriceBrl(Number(e.target.value))}
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            />
          </Field>
          <Field label="Descrição" className="col-span-3">
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex.: Operações multi-unidade com SLA dedicado"
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            />
          </Field>
          <Field label="Usuários">
            <input
              type="number"
              min={1}
              value={maxUsers}
              onChange={(e) => setMaxUsers(Number(e.target.value))}
              className="h-9 w-full rounded-md border border-border bg-card px-2.5 text-xs"
            />
          </Field>
          <Field label="Agentes">
            <input
              type="number"
              min={1}
              value={maxAgents}
              onChange={(e) => setMaxAgents(Number(e.target.value))}
              className="h-9 w-full rounded-md border border-border bg-card px-2.5 text-xs"
            />
          </Field>
          <Field label="Docs RAG">
            <input
              type="number"
              min={1}
              value={maxKbDocs}
              onChange={(e) => setMaxKbDocs(Number(e.target.value))}
              className="h-9 w-full rounded-md border border-border bg-card px-2.5 text-xs"
            />
          </Field>
          <Field label="Automações">
            <input
              type="number"
              min={1}
              value={maxAutomations}
              onChange={(e) => setMaxAutomations(Number(e.target.value))}
              className="h-9 w-full rounded-md border border-border bg-card px-2.5 text-xs"
            />
          </Field>
          <Field label="Execuções IA/mês">
            <input
              type="number"
              min={100}
              step={100}
              value={monthlyAiExecutions}
              onChange={(e) => setMonthlyAiExecutions(Number(e.target.value))}
              className="h-9 w-full rounded-md border border-border bg-card px-2.5 text-xs"
            />
          </Field>
          <Field label="Mensagens/mês">
            <input
              type="number"
              min={500}
              step={500}
              value={maxMessagesPerMonth}
              onChange={(e) => setMaxMessagesPerMonth(Number(e.target.value))}
              className="h-9 w-full rounded-md border border-border bg-card px-2.5 text-xs"
            />
          </Field>
          <Field label="Storage (MB)">
            <input
              type="number"
              min={128}
              value={maxStorageMb}
              onChange={(e) => setMaxStorageMb(Number(e.target.value))}
              className="h-9 w-full rounded-md border border-border bg-card px-2.5 text-xs"
            />
          </Field>
          <Field label="Integrações">
            <input
              type="number"
              min={1}
              value={maxIntegrations}
              onChange={(e) => setMaxIntegrations(Number(e.target.value))}
              className="h-9 w-full rounded-md border border-border bg-card px-2.5 text-xs"
            />
          </Field>
          {error && (
            <p className="col-span-3 rounded border border-destructive/30 bg-destructive/10 px-3 py-1.5 text-xs text-destructive">
              {error}
            </p>
          )}
          <DialogFooter className="col-span-3 pt-2">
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
              Criar plano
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
