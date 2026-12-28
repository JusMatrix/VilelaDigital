import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import {
  LayoutDashboard,
  Building2,
  Users,
  MessagesSquare,
  Bot,
  Workflow,
  Megaphone,
  BookOpen,
  CheckSquare,
  Plug,
  BarChart3,
  Settings,
  Search,
  Bell,
  Menu,
  ChevronsUpDown,
  ChevronDown,
  ChevronRight,
  Check,
  ShieldAlert,
  LogOut,
  RotateCcw,
  AlertTriangle,
  Globe,
  Wallet,
  Star,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Moon,
  Target,
  FolderKanban,
  HeartHandshake,
} from "lucide-react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AuthGate } from "@/components/app/AuthGate";
import { SupabaseCloudButton } from "@/components/app/SupabaseCloudDialog";
import { useAgencyOs } from "@/lib/agency-os/AgencyOsContext";
import type { AgencyModuleKey } from "@/lib/agency-os/types";
import { useAiOps } from "@/lib/ai/AiOpsContext";
import { useAutomation } from "@/lib/automation/AutomationContext";
import { useCommercial } from "@/lib/commercial/CommercialContext";
import { useExpansion } from "@/lib/expansion/ExpansionContext";
import { useTenant } from "@/lib/foundation/TenantContext";
import { getQuotaStatus, ROLE_LABELS, STATUS_LABELS } from "@/lib/foundation/rbac";
import { getUserRoleInOrg } from "@/lib/foundation/store";
import type { ModuleKey } from "@/lib/foundation/types";

type NavItem = {
  to:
    | "/"
    | "/empresas"
    | "/crm"
    | "/atendimento"
    | "/agentes"
    | "/automacoes"
    | "/marketing"
    | "/inteligencia"
    | "/tarefas"
    | "/integracoes"
    | "/relatorios"
    | "/configuracoes";
  module: ModuleKey;
  label: string;
  icon: typeof LayoutDashboard;
};

const dailyNav: readonly NavItem[] = [
  { to: "/", module: "painel", label: "Painel", icon: LayoutDashboard },
  { to: "/atendimento", module: "atendimento", label: "Atendimento", icon: MessagesSquare },
  { to: "/crm", module: "crm", label: "CRM", icon: Users },
  { to: "/tarefas", module: "tarefas", label: "Tarefas", icon: CheckSquare },
];

const aiNav: readonly NavItem[] = [
  { to: "/agentes", module: "agentes", label: "Agentes IA", icon: Bot },
  { to: "/automacoes", module: "automacoes", label: "Automações", icon: Workflow },
];

const moreNav: readonly NavItem[] = [
  { to: "/inteligencia", module: "inteligencia", label: "Base de Conhecimento", icon: BookOpen },
  { to: "/marketing", module: "marketing", label: "Marketing", icon: Megaphone },
  { to: "/relatorios", module: "relatorios", label: "Relatórios", icon: BarChart3 },
  { to: "/integracoes", module: "integracoes", label: "Integrações", icon: Plug },
  { to: "/configuracoes", module: "configuracoes", label: "Configurações", icon: Settings },
];

function Brand({ collapsed = false }: { collapsed?: boolean }) {
  const { scope } = useTenant();
  const { whiteLabel } = useExpansion();
  const { state: agencyOs } = useAgencyOs();
  const brandTitle =
    scope === "organization" && whiteLabel?.enabled && whiteLabel.brandName
      ? whiteLabel.brandName
      : agencyOs.agency.name || "Agency OS";

  return (
    <div className={`flex items-center gap-2.5 ${collapsed ? "justify-center px-2" : "px-3.5"}`}>
      {agencyOs.agency.logoDataUrl ? (
        <img
          src={agencyOs.agency.logoDataUrl}
          alt={brandTitle}
          className="size-8 shrink-0 rounded-lg border border-border object-cover"
        />
      ) : (
        <div className="pill-primary grid size-8 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
          <svg
            viewBox="0 0 24 24"
            className="size-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
          >
            <polygon points="7,4 20,12 7,20" fill="currentColor" stroke="none" opacity="0.25" />
            <polygon points="7,4 20,12 7,20" strokeLinejoin="round" />
          </svg>
        </div>
      )}
      {!collapsed && (
        <div className="min-w-0">
          <p className="truncate text-sm font-bold leading-tight tracking-tight">{brandTitle}</p>
          <p className="truncate text-[10px] font-medium text-muted-foreground">
            {scope === "agency" ? "Gestão Integrada" : "Operação do Cliente"}
          </p>
        </div>
      )}
    </div>
  );
}

const navBaseClass =
  "flex items-center gap-2.5 rounded-full px-3 py-2 text-[13px] font-medium text-muted-foreground transition-all hover:bg-sidebar-accent hover:text-foreground";
const navActiveClass =
  "bg-primary !text-primary-foreground font-semibold pill-primary hover:!bg-primary";

function NavList({
  onNavigate,
  collapsed = false,
}: {
  onNavigate?: () => void;
  collapsed?: boolean;
}) {
  const { scope, canAccess } = useTenant();
  const { canAccessAgencyModule } = useAgencyOs();
  const { pendingApprovalsCount } = useAiOps();
  const location = useLocation();
  const pathname = location.pathname;

  const visibleDaily = dailyNav.filter((item) => canAccess(item.module));
  const visibleAi = aiNav.filter((item) => canAccess(item.module));
  const visibleMore = moreNav.filter((item) => canAccess(item.module));
  const isMoreRouteActive = visibleMore.some((item) => pathname.startsWith(item.to));
  const [moreOpen, setMoreOpen] = useState(isMoreRouteActive);

  const [agencyGroupsOpen, setAgencyGroupsOpen] = useState<{
    operacao: boolean;
    crescimento: boolean;
    sistema: boolean;
  }>({
    operacao: true,
    crescimento: true,
    sistema: pathname === "/empresas" || pathname === "/administracao",
  });

  if (scope === "agency") {
    type AgencyLink = {
      key: string;
      moduleKey: AgencyModuleKey;
      to:
        | "/"
        | "/comercial"
        | "/operacional"
        | "/relacionamento"
        | "/marketing-agencia"
        | "/financeiro"
        | "/inteligencia-agencia"
        | "/empresas"
        | "/administracao";
      label: string;
      icon: typeof LayoutDashboard;
    };

    const agencyGroups: {
      id: "operacao" | "crescimento" | "sistema";
      title: string;
      items: AgencyLink[];
    }[] = [
      {
        id: "operacao",
        title: "Operação",
        items: [
          {
            key: "painel",
            moduleKey: "diretoria",
            to: "/",
            label: "Dashboard",
            icon: LayoutDashboard,
          },
          {
            key: "comercial",
            moduleKey: "comercial",
            to: "/comercial",
            label: "Comercial",
            icon: Target,
          },
          {
            key: "operacional",
            moduleKey: "operacional",
            to: "/operacional",
            label: "Operacional",
            icon: FolderKanban,
          },
          {
            key: "relacionamento",
            moduleKey: "clientes",
            to: "/relacionamento",
            label: "Clientes",
            icon: HeartHandshake,
          },
        ],
      },
      {
        id: "crescimento",
        title: "Gestão & IA",
        items: [
          {
            key: "marketing",
            moduleKey: "marketing",
            to: "/marketing-agencia",
            label: "Marketing",
            icon: Megaphone,
          },
          {
            key: "financeiro",
            moduleKey: "financeiro",
            to: "/financeiro",
            label: "Financeiro",
            icon: Wallet,
          },
          {
            key: "ia",
            moduleKey: "ia",
            to: "/inteligencia-agencia",
            label: "Inteligência & IA",
            icon: Bot,
          },
        ],
      },
      {
        id: "sistema",
        title: "Sistema",
        items: [
          {
            key: "empresas",
            moduleKey: "clientes",
            to: "/empresas",
            label: "Carteira SaaS",
            icon: Building2,
          },
          {
            key: "administracao",
            moduleKey: "administracao",
            to: "/administracao",
            label: "Administração",
            icon: Settings,
          },
        ],
      },
    ];

    const toggleGroup = (id: "operacao" | "crescimento" | "sistema") => {
      setAgencyGroupsOpen((prev) => ({ ...prev, [id]: !prev[id] }));
    };

    return (
      <div className={`flex flex-1 flex-col overflow-y-auto ${collapsed ? "px-2 py-2" : "px-3"}`}>
        <nav className={`flex flex-col ${collapsed ? "gap-5" : "gap-3"}`}>
          {agencyGroups.map((group, groupIdx) => {
            const visibleItems = group.items.filter((item) =>
              canAccessAgencyModule(item.moduleKey),
            );
            if (visibleItems.length === 0) return null;
            const hasActive = visibleItems.some((item) =>
              item.to === "/" ? pathname === "/" : pathname.startsWith(item.to),
            );
            const isOpen = collapsed || agencyGroupsOpen[group.id] || hasActive;

            return (
              <div key={group.id}>
                {collapsed && groupIdx > 0 && (
                  <div className="mx-3 mb-4 h-px bg-sidebar-border/70" />
                )}
                {!collapsed && (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    className="mb-1 flex w-full items-center justify-between gap-2 px-3 text-left text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/80 transition-colors hover:text-foreground"
                  >
                    <span className="truncate whitespace-nowrap">{group.title}</span>
                    {isOpen ? (
                      <ChevronDown className="size-3.5 shrink-0" />
                    ) : (
                      <ChevronRight className="size-3.5 shrink-0" />
                    )}
                  </button>
                )}
                {isOpen && (
                  <div className={`flex flex-col ${collapsed ? "items-center gap-2.5" : "gap-1"}`}>
                    {visibleItems.map(({ key, to, label, icon: Icon }) => {
                      const active = to === "/" ? pathname === "/" : pathname.startsWith(to);
                      const cls = `${navBaseClass} ${
                        collapsed ? "size-11 justify-center rounded-2xl p-0" : ""
                      } ${active ? navActiveClass : ""}`;
                      return (
                        <Link key={key} to={to} title={label} onClick={onNavigate} className={cls}>
                          <Icon className={`${collapsed ? "size-5" : "size-4"} shrink-0`} />
                          {!collapsed && <span className="truncate">{label}</span>}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </div>
    );
  }

  return (
    <div className={`flex flex-1 flex-col overflow-y-auto ${collapsed ? "px-2 py-2" : "px-3"}`}>
      <nav className={`flex flex-col ${collapsed ? "gap-5" : "gap-4"}`}>
        {visibleDaily.length > 0 && (
          <div>
            {!collapsed && (
              <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                Dia a dia
              </p>
            )}
            <div className={`flex flex-col ${collapsed ? "items-center gap-2.5" : "gap-1"}`}>
              {visibleDaily.map(({ to, label, icon: Icon }) => (
                <Link
                  key={to}
                  to={to}
                  title={label}
                  onClick={onNavigate}
                  activeOptions={{ exact: to === "/" }}
                  className={`${navBaseClass} ${
                    collapsed ? "size-11 justify-center rounded-2xl p-0" : ""
                  }`}
                  activeProps={{ className: navActiveClass }}
                >
                  <Icon className={`${collapsed ? "size-5" : "size-4"} shrink-0`} />
                  {!collapsed && label}
                </Link>
              ))}
            </div>
          </div>
        )}

        {visibleAi.length > 0 && (
          <div>
            {collapsed && <div className="mx-3 mb-4 h-px bg-sidebar-border/70" />}
            {!collapsed && (
              <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/80">
                IA & Automação
              </p>
            )}
            <div className={`flex flex-col ${collapsed ? "items-center gap-2.5" : "gap-1"}`}>
              {visibleAi.map(({ to, label, icon: Icon }) => (
                <Link
                  key={to}
                  to={to}
                  title={label}
                  onClick={onNavigate}
                  className={`${navBaseClass} ${
                    collapsed ? "size-11 justify-center rounded-2xl p-0" : ""
                  }`}
                  activeProps={{ className: navActiveClass }}
                >
                  <Icon className={`${collapsed ? "size-5" : "size-4"} shrink-0`} />
                  {!collapsed && <span className="flex-1">{label}</span>}
                  {!collapsed && to === "/agentes" && pendingApprovalsCount > 0 && (
                    <span className="rounded-full bg-warning/20 px-2 py-0.5 text-[10px] font-bold text-warning">
                      {pendingApprovalsCount}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          </div>
        )}

        {visibleMore.length > 0 && (
          <div>
            {collapsed && <div className="mx-3 mb-4 h-px bg-sidebar-border/70" />}
            {!collapsed && (
              <button
                type="button"
                onClick={() => setMoreOpen((v) => !v)}
                className="mb-1.5 flex w-full items-center justify-between px-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/80 transition-colors hover:text-foreground"
              >
                <span>Gestão & Setup</span>
                {moreOpen || isMoreRouteActive ? (
                  <ChevronDown className="size-3.5" />
                ) : (
                  <ChevronRight className="size-3.5" />
                )}
              </button>
            )}
            {(collapsed || moreOpen || isMoreRouteActive) && (
              <div className={`flex flex-col ${collapsed ? "items-center gap-2.5" : "gap-1"}`}>
                {visibleMore.map(({ to, label, icon: Icon }) => (
                  <Link
                    key={to}
                    to={to}
                    title={label}
                    onClick={onNavigate}
                    className={`${navBaseClass} ${
                      collapsed ? "size-11 justify-center rounded-2xl p-0" : ""
                    }`}
                    activeProps={{ className: navActiveClass }}
                  >
                    <Icon className={`${collapsed ? "size-5" : "size-4"} shrink-0`} />
                    {!collapsed && label}
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </nav>
    </div>
  );
}

function SidebarUsageCard() {
  const { scope, state, activeOrganization, activePlan } = useTenant();

  if (scope === "agency") {
    const totalUsed = state.organizations.reduce((s, o) => s + o.usedAiExecutions, 0);
    const totalLimit = state.organizations.reduce((s, o) => {
      const p = state.plans.find((pl) => pl.code === o.planCode);
      return s + (p?.monthlyAiExecutions ?? 0) + o.extraAiExecutions;
    }, 0);
    const pct = totalLimit > 0 ? Math.min(100, Math.round((totalUsed / totalLimit) * 100)) : 0;

    return (
      <div className="ocean-card mx-3 rounded-xl border border-border p-3">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-medium text-muted-foreground">Consumo Global IA</span>
          <span className="font-semibold text-primary">{pct}%</span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="mt-1.5 text-[10px] tabular-nums text-muted-foreground">
          {totalUsed.toLocaleString("pt-BR")} / {totalLimit.toLocaleString("pt-BR")} execuções
        </p>
      </div>
    );
  }

  if (!activeOrganization || !activePlan) return null;
  const limit = activePlan.monthlyAiExecutions + activeOrganization.extraAiExecutions;
  const quota = getQuotaStatus(activeOrganization.usedAiExecutions, limit);

  return (
    <div className="ocean-card mx-3 rounded-xl border border-border p-3">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-medium text-muted-foreground">Uso Mensal IA</span>
        <span className="font-semibold text-primary">{quota.percent}%</span>
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
        <div
          className={`h-full rounded-full transition-all ${
            quota.level === "blocked_100" ? "bg-destructive" : "bg-primary"
          }`}
          style={{ width: `${Math.min(100, quota.percent)}%` }}
        />
      </div>
      <p className="mt-1.5 text-[10px] tabular-nums text-muted-foreground">
        {quota.used.toLocaleString("pt-BR")} / {quota.limit.toLocaleString("pt-BR")} ·{" "}
        {activePlan.name}
      </p>
    </div>
  );
}

function CompanySwitch() {
  const navigate = useNavigate();
  const {
    user,
    scope,
    activeOrganization,
    activePlan,
    accessibleOrganizations,
    state,
    enterAgencyMode,
    selectOrganization,
  } = useTenant();

  const isAgency = scope === "agency";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="ocean-card mx-3 flex items-center gap-2.5 rounded-xl border border-border p-2.5 text-left transition-all hover:border-primary/40 hover:bg-accent"
        >
          <div
            className={`grid size-7 shrink-0 place-items-center rounded-md text-[11px] font-semibold ${
              isAgency ? "bg-primary/15 text-primary" : "bg-secondary"
            }`}
          >
            {isAgency ? <Globe className="size-3.5" /> : (activeOrganization?.initials ?? "IA")}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold">
              {isAgency ? "Modo Agência" : (activeOrganization?.tradeName ?? "Sem empresa")}
            </p>
            <p className="truncate text-[11px] text-muted-foreground">
              {isAgency
                ? `${state.organizations.length} empresas`
                : `Plano ${activePlan?.name ?? "—"}`}
            </p>
          </div>
          <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-64">
        {user?.isSuperadmin && (
          <>
            <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
              Administração Global
            </DropdownMenuLabel>
            <DropdownMenuItem
              onClick={() => {
                enterAgencyMode();
                void navigate({ to: "/empresas" });
              }}
              className="flex items-center gap-2.5 py-2"
            >
              <div className="grid size-7 shrink-0 place-items-center rounded-md bg-primary/15 text-primary">
                <Globe className="size-3.5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">Modo Agência (Global)</p>
                <p className="truncate text-xs text-muted-foreground">
                  Carteira, planos e auditoria
                </p>
              </div>
              {isAgency && <Check className="size-4 shrink-0 text-primary" />}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
          {user?.isSuperadmin ? "Acessar como empresa (auditado)" : "Suas empresas"}
        </DropdownMenuLabel>
        {accessibleOrganizations.map((org) => {
          const plan = state.plans.find((p) => p.code === org.planCode);
          return (
            <DropdownMenuItem
              key={org.id}
              onClick={() => {
                selectOrganization(org.id);
                void navigate({ to: "/" });
              }}
              className="flex items-center gap-2.5 py-2"
            >
              <div className="grid size-7 shrink-0 place-items-center rounded-md bg-secondary text-[11px] font-semibold">
                {org.initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{org.tradeName}</p>
                <p className="truncate text-xs text-muted-foreground">
                  Plano {plan?.name ?? org.planCode} · {STATUS_LABELS[org.status]}
                </p>
              </div>
              {!isAgency && activeOrganization?.id === org.id && (
                <Check className="size-4 shrink-0 text-primary" />
              )}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const { runGlobalSearch } = useCommercial();
  const { pendingApprovalsCount } = useAiOps();
  const { notifications, unreadNotificationsCount, readNotification, readAllNotifications } =
    useAutomation();
  const totalBadgeCount = unreadNotificationsCount + pendingApprovalsCount;
  const searchResults = search.trim() ? runGlobalSearch(search) : [];

  const {
    state: agencyOs,
    activeProfile,
    activeRoleConfig,
    setActiveProfile,
    sidebarCollapsed,
    toggleSidebarCollapsed,
    themeMode,
    toggleThemeMode,
  } = useAgencyOs();

  const {
    user,
    state,
    scope,
    effectiveRole,
    isImpersonating,
    activeOrganization,
    activePlan,
    enterAgencyMode,
    switchDemoUser,
    logout,
    resetDemoData,
  } = useTenant();

  if (!user) {
    return <AuthGate />;
  }

  const quota =
    activeOrganization && activePlan
      ? getQuotaStatus(
          activeOrganization.usedAiExecutions,
          activePlan.monthlyAiExecutions + activeOrganization.extraAiExecutions,
        )
      : null;

  return (
    <div className="min-h-screen text-foreground">
      <aside
        className={`fixed inset-y-0 left-0 z-30 hidden flex-col gap-3 border-r border-sidebar-border bg-sidebar/95 py-4 backdrop-blur-xl transition-all lg:flex ${
          sidebarCollapsed ? "w-[72px]" : "w-56"
        }`}
      >
        <Brand collapsed={sidebarCollapsed} />
        <NavList collapsed={sidebarCollapsed} />
        {!sidebarCollapsed && (
          <div className="mt-auto space-y-2.5">
            <SidebarUsageCard />
            <CompanySwitch />
          </div>
        )}
      </aside>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="flex w-64 flex-col gap-3 bg-sidebar py-4">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <Brand />
          <NavList onNavigate={() => setOpen(false)} />
          <div className="mt-auto space-y-2.5">
            <SidebarUsageCard />
            <CompanySwitch />
          </div>
        </SheetContent>
      </Sheet>
      <div className={`transition-all ${sidebarCollapsed ? "lg:pl-[72px]" : "lg:pl-56"}`}>
        {agencyOs.agency.isDemoMode && !isImpersonating && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-primary/20 bg-primary/8 px-4 py-1.5 text-[11px] sm:px-6">
            <span className="text-foreground/85">
              <strong>Ambiente de demonstração</strong> · Exibindo dados ilustrativos para
              avaliação.
            </span>
            <Link
              to="/administracao"
              search={{ tab: "agencia" }}
              className="font-semibold text-primary hover:underline"
            >
              Iniciar base limpa →
            </Link>
          </div>
        )}
        {isImpersonating && activeOrganization && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-warning/30 bg-warning/10 px-4 py-2 text-xs sm:px-6">
            <div className="flex flex-wrap items-center gap-2 text-warning">
              <ShieldAlert className="size-4 shrink-0" />
              <span>
                <strong>Modo suporte administrativo</strong> — Visualizando:{" "}
                <strong>{activeOrganization.tradeName}</strong> · Sessão auditada
              </span>
              {quota && quota.level !== "ok" && (
                <Link
                  to="/configuracoes"
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                    quota.level === "blocked_100"
                      ? "border-destructive/40 bg-destructive/15 text-destructive hover:bg-destructive/20"
                      : "border-warning/40 bg-background/50 text-warning hover:bg-warning/20"
                  }`}
                >
                  <AlertTriangle className="size-3" />
                  Cota IA {quota.percent}%
                </Link>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                enterAgencyMode();
                void navigate({ to: "/empresas" });
              }}
              className="rounded-full border border-warning/40 bg-background/60 px-3 py-1 text-[11px] font-medium text-warning transition-colors hover:bg-warning/15"
            >
              Voltar ao Modo Agência
            </button>
          </div>
        )}

        {!isImpersonating && quota && quota.level !== "ok" && activeOrganization && (
          <div
            className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-xs sm:px-6 ${
              quota.level === "blocked_100"
                ? "border-destructive/30 bg-destructive/10 text-destructive"
                : "border-warning/30 bg-warning/10 text-warning"
            }`}
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="size-4 shrink-0" />
              <span>
                {quota.level === "blocked_100"
                  ? `Cota mensal de IA atingida (${quota.used.toLocaleString("pt-BR")}/${quota.limit.toLocaleString("pt-BR")}). Agentes pausados com transbordo automático para atendimento humano.`
                  : `Consumo de IA em ${quota.percent}% da cota mensal (${quota.used.toLocaleString("pt-BR")}/${quota.limit.toLocaleString("pt-BR")}). Considere adicionar um pacote extra.`}
              </span>
            </div>
            <Link
              to="/configuracoes"
              className="rounded-full border border-current/30 px-3 py-0.5 text-[11px] font-medium hover:bg-background/40"
            >
              Ver limites
            </Link>
          </div>
        )}

        <header className="sticky top-0 z-20 flex h-14 items-center gap-2.5 border-b border-border/80 bg-background/55 px-4 backdrop-blur-xl sm:px-6">
          <button
            type="button"
            aria-label="Abrir menu"
            onClick={() => setOpen(true)}
            className="rounded-full p-1.5 hover:bg-accent lg:hidden"
          >
            <Menu className="size-4.5" />
          </button>
          <button
            type="button"
            aria-label={sidebarCollapsed ? "Expandir menu lateral" : "Recolher menu lateral"}
            onClick={toggleSidebarCollapsed}
            className="hidden rounded-full p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground lg:inline-flex"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="size-4" />
            ) : (
              <PanelLeftClose className="size-4" />
            )}
          </button>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const first = searchResults[0];
              if (first) {
                setSearchOpen(false);
                setSearch("");
                void navigate({ to: first.to });
              }
            }}
            className="relative max-w-sm flex-1"
          >
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onFocus={() => setSearchOpen(true)}
              onBlur={() => window.setTimeout(() => setSearchOpen(false), 150)}
              onChange={(e) => {
                setSearch(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Buscar contatos, oportunidades, tarefas…"
              className="h-9 w-full rounded-full border border-border bg-card/75 pl-9 pr-3.5 text-xs outline-hidden placeholder:text-muted-foreground focus:border-ring"
            />
            {searchOpen && search.trim().length > 0 && (
              <div className="absolute left-0 right-0 top-12 z-40 overflow-hidden rounded-xl border border-border bg-popover shadow-xl">
                {searchResults.length === 0 ? (
                  <p className="px-4 py-3 text-xs text-muted-foreground">
                    Nenhum resultado encontrado para &ldquo;{search.trim()}&rdquo; na empresa ativa.
                  </p>
                ) : (
                  <div className="divide-y divide-border">
                    {searchResults.map((item) => (
                      <button
                        key={`${item.kind}-${item.id}`}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setSearchOpen(false);
                          setSearch("");
                          void navigate({ to: item.to });
                        }}
                        className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-accent"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{item.title}</p>
                          <p className="truncate text-xs text-muted-foreground">{item.subtitle}</p>
                        </div>
                        <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                          {item.kind === "deal"
                            ? "CRM"
                            : item.kind === "contact"
                              ? "Contato"
                              : "Tarefa"}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </form>
          <div className="ml-auto flex items-center gap-2">
            <SupabaseCloudButton />
            <button
              type="button"
              aria-label={themeMode === "dark" ? "Ativar modo claro" : "Ativar modo escuro"}
              onClick={toggleThemeMode}
              className="ocean-card grid size-8.5 place-items-center rounded-full border border-border text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
            >
              {themeMode === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>
            <span className="ocean-card hidden items-center gap-1.5 rounded-full border border-border px-3 py-1 text-[11px] font-semibold text-foreground md:inline-flex">
              <span>
                {scope === "agency"
                  ? activeRoleConfig.label
                  : activePlan
                    ? `Plano ${activePlan.name}`
                    : ROLE_LABELS[effectiveRole]}
              </span>
              <Star className="size-3 fill-primary text-primary" />
            </span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Central de notificações"
                  className="ocean-card relative grid size-8.5 place-items-center rounded-full border border-border transition-colors hover:border-primary/40 hover:bg-accent"
                >
                  <Bell className="size-4" />
                  {totalBadgeCount > 0 && (
                    <span className="pill-primary absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground">
                      {totalBadgeCount}
                    </span>
                  )}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-80">
                <DropdownMenuLabel className="flex items-center justify-between">
                  <span>Central de Notificações</span>
                  {unreadNotificationsCount > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        readAllNotifications();
                      }}
                      className="text-[11px] font-normal text-primary hover:underline"
                    >
                      Marcar lidas
                    </button>
                  )}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {pendingApprovalsCount > 0 && (
                  <>
                    <DropdownMenuItem
                      onClick={() => void navigate({ to: "/agentes" })}
                      className="flex flex-col items-start gap-0.5 bg-warning/10 py-2.5"
                    >
                      <span className="text-xs font-medium text-warning">
                        {pendingApprovalsCount} aprovação(ões) humana(s) pendente(s)
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        Clique para revisar a fila de agentes em modo Assistido.
                      </span>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                  </>
                )}
                {notifications.length === 0 ? (
                  <p className="px-3 py-4 text-center text-xs text-muted-foreground">
                    Nenhuma notificação para a empresa ativa.
                  </p>
                ) : (
                  <div className="max-h-72 overflow-y-auto">
                    {notifications.slice(0, 6).map((n) => (
                      <DropdownMenuItem
                        key={n.id}
                        onClick={() => {
                          readNotification(n.id);
                          void navigate({ to: n.targetRoute });
                        }}
                        className="flex flex-col items-start gap-0.5 py-2.5"
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span
                            className={`truncate text-xs font-medium ${
                              n.severity === "critical"
                                ? "text-destructive"
                                : n.severity === "warning"
                                  ? "text-warning"
                                  : "text-foreground"
                            }`}
                          >
                            {!n.read && "• "}
                            {n.title}
                          </span>
                          {n.emailDispatched && (
                            <span className="shrink-0 rounded bg-secondary px-1.5 py-0.5 text-[9px] text-muted-foreground">
                              E-mail
                            </span>
                          )}
                        </div>
                        <span className="line-clamp-2 text-[11px] text-muted-foreground">
                          {n.message}
                        </span>
                      </DropdownMenuItem>
                    ))}
                  </div>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Menu do usuário"
                  className="grid size-8.5 place-items-center rounded-full border border-primary/50 bg-secondary text-[11px] font-bold text-foreground transition-all hover:border-primary hover:bg-accent"
                >
                  {user.initials}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel>
                  <p className="truncate text-sm font-medium">{user.name}</p>
                  <p className="truncate text-xs font-normal text-muted-foreground">
                    {user.email} · {ROLE_LABELS[effectiveRole]}
                  </p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {scope === "agency" && (
                  <>
                    <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
                      Perfil Agency OS (9 perfis)
                    </DropdownMenuLabel>
                    <div className="max-h-44 overflow-y-auto">
                      {agencyOs.roles.map((r) => (
                        <DropdownMenuItem
                          key={r.code}
                          onClick={() => setActiveProfile(r.code)}
                          className="flex items-center justify-between gap-2"
                        >
                          <span className="truncate text-xs">{r.label}</span>
                          {activeProfile === r.code && (
                            <Check className="size-3.5 shrink-0 text-primary" />
                          )}
                        </DropdownMenuItem>
                      ))}
                    </div>
                    <DropdownMenuSeparator />
                  </>
                )}
                <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
                  Testar conta multi-tenant (RBAC)
                </DropdownMenuLabel>
                {state.users.map((u) => {
                  const firstOrgId =
                    state.memberships.find((m) => m.userId === u.id && m.status === "active")
                      ?.organizationId ?? null;
                  const role = getUserRoleInOrg(state, u, firstOrgId);
                  return (
                    <DropdownMenuItem
                      key={u.id}
                      onClick={() => {
                        switchDemoUser(u.id);
                        void navigate({ to: "/" });
                      }}
                      className="flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm">{u.name}</p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {ROLE_LABELS[role]}
                        </p>
                      </div>
                      {u.id === user.id && <Check className="size-4 shrink-0 text-primary" />}
                    </DropdownMenuItem>
                  );
                })}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={resetDemoData} className="gap-2">
                  <RotateCcw className="size-4" />
                  Restaurar dados demo
                </DropdownMenuItem>
                <DropdownMenuItem onClick={logout} className="gap-2 text-destructive">
                  <LogOut className="size-4" />
                  Sair da conta
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6 sm:py-6">{children}</main>
      </div>
    </div>
  );
}

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{title}</h1>
        <p className="mt-1 text-xs text-muted-foreground sm:text-sm">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function StatCard({
  label,
  value,
  delta,
  positive = true,
}: {
  label: string;
  value: string;
  delta?: string | undefined;
  positive?: boolean | undefined;
}) {
  return (
    <div className="ocean-card rounded-xl border border-border p-4 transition-all hover:-translate-y-0.5 hover:border-primary/40">
      <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className="mt-1.5 text-xl font-bold tracking-tight tabular-nums">{value}</p>
      {delta && (
        <p
          className={`mt-1 text-[11px] font-semibold ${positive ? "text-success" : "text-destructive"}`}
        >
          {delta}
        </p>
      )}
    </div>
  );
}

export function head(title: string, description: string) {
  const t = `${title} · Ecossistema IA`;
  return () => ({
    meta: [
      { title: t },
      { name: "description", content: description },
      { property: "og:title", content: t },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  });
}
