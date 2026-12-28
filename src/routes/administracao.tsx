import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  Building2,
  Users,
  Shield,
  Layers,
  History,
  Plus,
  Search,
  Download,
  Archive,
  RotateCcw,
  Pencil,
  Upload,
  AlertTriangle,
  ArrowUpDown,
  Database,
  Check,
  Palette,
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
import { useAgencyOs } from "@/lib/agency-os/AgencyOsContext";
import { AGENCY_MODULES, exportAgencyUsersCsv, formatDateBr } from "@/lib/agency-os/store";
import type {
  AgencyModuleKey,
  AgencyRoleCode,
  AgencyUser,
  AgencyUserStatus,
  PrimaryAccent,
} from "@/lib/agency-os/types";
import { exportRowsToCsv } from "@/lib/automation/store";
import { isValidCnpj } from "@/lib/foundation/store";

const VALID_ADMIN_TABS = ["agencia", "usuarios", "perfis", "departamentos", "auditoria"] as const;
type AdminTab = (typeof VALID_ADMIN_TABS)[number];

export const Route = createFileRoute("/administracao")({
  validateSearch: (search: Record<string, unknown>): { tab?: AdminTab | undefined } => {
    const raw = search["tab"];
    if (typeof raw === "string" && (VALID_ADMIN_TABS as readonly string[]).includes(raw)) {
      return { tab: raw as AdminTab };
    }
    return {};
  },
  head: head("Administração", "Cadastro da agência, usuários, 9 perfis de acesso e auditoria."),
  component: AdministracaoPage,
});

const ACCENT_OPTIONS: readonly { code: PrimaryAccent; label: string; swatchClass: string }[] = [
  { code: "orange", label: "Laranja Coral", swatchClass: "bg-primary" },
  { code: "blue", label: "Azul Corporativo", swatchClass: "bg-chart-1" },
  { code: "emerald", label: "Verde Esmeralda", swatchClass: "bg-success" },
  { code: "violet", label: "Violeta Executivo", swatchClass: "bg-chart-3" },
];

const USER_STATUS_LABELS: Record<AgencyUserStatus, string> = {
  ativo: "Ativo",
  inativo: "Inativo",
  arquivado: "Arquivado",
};

function userInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return "US";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

function adminAuditBadge(action: string): { label: string; className: string } {
  if (action.startsWith("user.")) {
    return { label: "Usuários", className: "bg-chart-1/15 text-chart-1" };
  }
  if (action.startsWith("role.") || action.startsWith("permission.")) {
    return { label: "Permissões", className: "bg-warning/15 text-warning" };
  }
  if (action.startsWith("department.")) {
    return { label: "Departamentos", className: "bg-success/15 text-success" };
  }
  if (action === "agency.initialized") {
    return { label: "Sistema", className: "bg-secondary text-muted-foreground" };
  }
  if (action.startsWith("agency.")) {
    return { label: "Agência", className: "bg-primary/15 text-primary" };
  }
  return { label: action.replace(/\./g, " · "), className: "bg-secondary text-muted-foreground" };
}

const PAGE_SIZE = 5;

function AdministracaoPage() {
  const { tab: searchTab } = Route.useSearch();
  const [activeTab, setActiveTab] = useState<AdminTab>(searchTab ?? "agencia");

  useEffect(() => {
    if (searchTab) setActiveTab(searchTab);
  }, [searchTab]);

  const {
    state,
    activeRoleConfig,
    saveAgencyProfile,
    addDepartment,
    toggleDepartment,
    addUser,
    editUser,
    changeUserStatus,
    saveRolePermissions,
    startCleanBase,
    restoreDemoBase,
  } = useAgencyOs();

  const canManage = activeRoleConfig.canManagePermissions;

  // Agency profile form
  const [name, setName] = useState(state.agency.name);
  const [legalName, setLegalName] = useState(state.agency.legalName);
  const [cnpj, setCnpj] = useState(state.agency.cnpj);
  const [email, setEmail] = useState(state.agency.email);
  const [phone, setPhone] = useState(state.agency.phone);
  const [website, setWebsite] = useState(state.agency.website);
  const [address, setAddress] = useState(state.agency.address);
  const [primaryAccent, setPrimaryAccent] = useState<PrimaryAccent>(state.agency.primaryAccent);
  const [cnpjError, setCnpjError] = useState<string | null>(null);

  useEffect(() => {
    setName(state.agency.name);
    setLegalName(state.agency.legalName);
    setCnpj(state.agency.cnpj);
    setEmail(state.agency.email);
    setPhone(state.agency.phone);
    setWebsite(state.agency.website);
    setAddress(state.agency.address);
    setPrimaryAccent(state.agency.primaryAccent);
  }, [state.agency]);

  // Users table: search, filter, sort, pagination
  const [userQuery, setUserQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"todos" | AgencyRoleCode>("todos");
  const [deptFilter, setDeptFilter] = useState<string>("todos");
  const [statusFilter, setStatusFilter] = useState<"todos" | AgencyUserStatus>("todos");
  const [sortBy, setSortBy] = useState<"name" | "createdAt">("name");
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(1);

  const [auditQuery, setAuditQuery] = useState("");

  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AgencyUser | null>(null);

  // Departments form
  const [depName, setDepName] = useState("");
  const [depHead, setDepHead] = useState("");
  const [depError, setDepError] = useState<string | null>(null);

  const filteredUsers = useMemo(() => {
    const q = userQuery.trim().toLowerCase();
    const list = state.users.filter((u) => {
      if (roleFilter !== "todos" && u.roleCode !== roleFilter) return false;
      if (deptFilter !== "todos" && u.departmentId !== deptFilter) return false;
      if (statusFilter !== "todos" && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.jobTitle.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      const cmp =
        sortBy === "name"
          ? a.name.localeCompare(b.name, "pt-BR")
          : a.createdAt.localeCompare(b.createdAt);
      return sortAsc ? cmp : -cmp;
    });
  }, [state.users, userQuery, roleFilter, deptFilter, statusFilter, sortBy, sortAsc]);

  const filteredLogs = useMemo(() => {
    const q = auditQuery.trim().toLowerCase();
    if (!q) return state.activityLogs;
    return state.activityLogs.filter(
      (l) =>
        l.summary.toLowerCase().includes(q) ||
        l.actorName.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q),
    );
  }, [state.activityLogs, auditQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedUsers = filteredUsers.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const activeUsersCount = state.users.filter((u) => u.status === "ativo").length;
  const activeDeptsCount = state.departments.filter((d) => d.active).length;

  const handleSaveAgency = (e: React.FormEvent) => {
    e.preventDefault();
    setCnpjError(null);
    if (!isValidCnpj(cnpj)) {
      setCnpjError("CNPJ inválido. Informe 14 dígitos válidos ou deixe em branco.");
      return;
    }
    saveAgencyProfile({
      name,
      legalName,
      cnpj,
      email,
      phone,
      website,
      address,
      primaryAccent,
    });
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 512_000) {
      toast.error("Logotipo deve ter no máximo 500 KB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        saveAgencyProfile({ logoDataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleExportUsers = () => {
    const csv = exportAgencyUsersCsv(state);
    if (typeof window !== "undefined") {
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "usuarios-agency-os.csv";
      a.click();
      window.URL.revokeObjectURL(url);
    }
    toast.success("Usuários exportados em CSV");
  };

  const handleExportAuditLogs = () => {
    const csv = exportRowsToCsv(
      ["Data/Hora", "Usuário", "Perfil", "Categoria", "Resumo"],
      filteredLogs.map((l) => {
        const roleLabel = state.roles.find((r) => r.code === l.actorRole)?.label ?? l.actorRole;
        return [
          formatDateBr(l.createdAt, true),
          l.actorName,
          roleLabel,
          adminAuditBadge(l.action).label,
          l.summary,
        ];
      }),
    );
    if (typeof window !== "undefined") {
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "auditoria-administracao.csv";
      a.click();
      window.URL.revokeObjectURL(url);
    }
    toast.success("Auditoria exportada em CSV");
  };

  const selectedAccentOption =
    ACCENT_OPTIONS.find((a) => a.code === primaryAccent) ?? ACCENT_OPTIONS[0]!;

  return (
    <>
      <PageHeader
        title="Administração"
        description={`Governança da ${state.agency.name} · moeda ${state.agency.currency} · datas DD/MM/AAAA · ${activeUsersCount} usuários ativos.`}
        action={
          canManage ? (
            <button
              type="button"
              onClick={() => setCreateUserOpen(true)}
              className="pill-primary flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-90"
            >
              <Plus className="size-3.5" />
              Novo usuário
            </button>
          ) : undefined
        }
      />

      {/* 4 KPIs clicáveis no padrão ocean-card */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveTab("usuarios")}
          className={`ocean-card group rounded-2xl p-4 text-left transition-colors ${
            activeTab === "usuarios" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
              Usuários Ativos
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <Users className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{activeUsersCount}</p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            <span className="font-medium text-success">{state.users.length} cadastrados</span> na
            agência
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("perfis")}
          className={`ocean-card group rounded-2xl p-4 text-left transition-colors ${
            activeTab === "perfis" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
              Perfis de Acesso
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-chart-1/15 text-chart-1">
              <Shield className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
            {state.roles.length}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Controle RBAC por módulo</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("departamentos")}
          className={`ocean-card group rounded-2xl p-4 text-left transition-colors ${
            activeTab === "departamentos" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
              Departamentos
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-success/15 text-success">
              <Layers className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{activeDeptsCount}</p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            de {state.departments.length} cadastrados
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("agencia")}
          className={`ocean-card group rounded-2xl p-4 text-left transition-colors ${
            activeTab === "agencia" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
              Ambiente de Dados
            </span>
            <span
              className={`flex size-7 items-center justify-center rounded-lg ${
                state.agency.isDemoMode
                  ? "bg-warning/15 text-warning"
                  : "bg-success/15 text-success"
              }`}
            >
              <Database className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight">
            {state.agency.isDemoMode ? "Demonstração" : "Produção"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            Atualizado {formatDateBr(state.agency.updatedAt)}
          </p>
        </button>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as AdminTab)}
        className="space-y-5"
      >
        <TabsList>
          <TabsTrigger value="agencia" className="gap-1.5">
            <Building2 className="size-3.5" />
            Dados da Agência
          </TabsTrigger>
          <TabsTrigger value="usuarios" className="gap-1.5">
            <Users className="size-3.5" />
            Usuários ({state.users.length})
          </TabsTrigger>
          <TabsTrigger value="perfis" className="gap-1.5">
            <Shield className="size-3.5" />
            Perfis de Acesso ({state.roles.length})
          </TabsTrigger>
          <TabsTrigger value="departamentos" className="gap-1.5">
            <Layers className="size-3.5" />
            Departamentos ({state.departments.length})
          </TabsTrigger>
          <TabsTrigger value="auditoria" className="gap-1.5">
            <History className="size-3.5" />
            Auditoria ({state.activityLogs.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="agencia" className="space-y-5">
          <div className="grid gap-4 lg:grid-cols-[1.45fr_1fr]">
            <form
              onSubmit={handleSaveAgency}
              className="ocean-card grid gap-4 rounded-2xl p-6 sm:grid-cols-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4 sm:col-span-2">
                <div className="flex items-center gap-3">
                  {state.agency.logoDataUrl ? (
                    <img
                      src={state.agency.logoDataUrl}
                      alt={state.agency.name}
                      className="size-12 rounded-xl border border-border object-cover"
                    />
                  ) : (
                    <div className="pill-primary grid size-12 place-items-center rounded-xl bg-primary text-sm font-bold text-primary-foreground">
                      {state.agency.name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <h2 className="text-sm font-semibold">{state.agency.name}</h2>
                    <p className="text-xs text-muted-foreground">
                      Identidade personalizável (nome, logotipo, cor primária e dados cadastrais).
                    </p>
                  </div>
                </div>
                {canManage && (
                  <label className="flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-sidebar px-3.5 py-1.5 text-xs font-medium hover:bg-accent">
                    <Upload className="size-3.5 text-primary" />
                    Enviar logotipo
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleLogoUpload}
                    />
                  </label>
                )}
              </div>

              <Field label="Nome do sistema / agência *">
                <input
                  required
                  disabled={!canManage}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm"
                />
              </Field>
              <Field label="Razão social">
                <input
                  disabled={!canManage}
                  value={legalName}
                  onChange={(e) => setLegalName(e.target.value)}
                  className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm"
                />
              </Field>
              <Field label="CNPJ">
                <input
                  disabled={!canManage}
                  value={cnpj}
                  onChange={(e) => setCnpj(e.target.value)}
                  placeholder="00.000.000/0001-00"
                  className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm"
                />
              </Field>
              <Field label="Cor primária da marca">
                <div className="grid grid-cols-2 gap-1.5">
                  {ACCENT_OPTIONS.map((opt) => {
                    const selected = primaryAccent === opt.code;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        disabled={!canManage}
                        onClick={() => setPrimaryAccent(opt.code)}
                        className={`flex h-9 items-center gap-2 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                          selected
                            ? "border-primary/70 bg-primary/10 text-foreground"
                            : "border-border bg-background text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        <span className={`size-3 shrink-0 rounded-full ${opt.swatchClass}`} />
                        <span className="truncate">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </Field>
              <Field label="E-mail comercial">
                <input
                  type="email"
                  disabled={!canManage}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm"
                />
              </Field>
              <Field label="Telefone / WhatsApp">
                <input
                  disabled={!canManage}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm"
                />
              </Field>
              <Field label="Site">
                <input
                  disabled={!canManage}
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm"
                />
              </Field>
              <Field label="Endereço">
                <input
                  disabled={!canManage}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="h-9 w-full rounded-lg border border-border bg-background px-3 text-sm"
                />
              </Field>

              {cnpjError && (
                <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive sm:col-span-2">
                  {cnpjError}
                </p>
              )}

              {canManage && (
                <div className="flex justify-end border-t border-border pt-4 sm:col-span-2">
                  <button
                    type="submit"
                    className="pill-primary h-9 rounded-full bg-primary px-5 text-xs font-semibold text-primary-foreground hover:opacity-90"
                  >
                    Salvar dados da agência
                  </button>
                </div>
              )}
            </form>

            {/* Painel lateral: Preview da Marca & Ambiente de Dados */}
            <div className="ocean-card flex flex-col justify-between space-y-5 rounded-2xl p-6 text-xs">
              <div className="space-y-4">
                <div className="flex items-start gap-2.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                    <Palette className="size-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold">Preview da Marca & Ambiente</h3>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      Visualização em tempo real da identidade e parâmetros regionais.
                    </p>
                  </div>
                </div>

                {/* Mini cartão de preview */}
                <div className="rounded-xl border border-border bg-sidebar/80 p-4">
                  <div className="flex items-center gap-3">
                    {state.agency.logoDataUrl ? (
                      <img
                        src={state.agency.logoDataUrl}
                        alt={name}
                        className="size-10 rounded-xl border border-border object-cover"
                      />
                    ) : (
                      <div
                        className={`grid size-10 place-items-center rounded-xl text-xs font-bold text-primary-foreground ${selectedAccentOption.swatchClass}`}
                      >
                        {(name || "AG").slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{name || "Agency OS"}</p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {legalName || "Razão social não informada"}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-muted-foreground">
                      Cor: {selectedAccentOption.label}
                    </span>
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-muted-foreground">
                      Moeda {state.agency.currency}
                    </span>
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-muted-foreground">
                      DD/MM/AAAA
                    </span>
                  </div>
                </div>

                {/* Status da base */}
                <div className="space-y-2 rounded-xl border border-border/80 bg-background/50 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">Base de Dados</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        state.agency.isDemoMode
                          ? "bg-warning/15 text-warning"
                          : "bg-success/15 text-success"
                      }`}
                    >
                      {state.agency.isDemoMode ? "Demonstração" : "Base Limpa"}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {state.agency.isDemoMode
                      ? "Os registros ilustrativos permitem testar todos os módulos antes de operar com dados reais."
                      : "Base limpa ativa para operação em produção."}
                  </p>
                </div>
              </div>

              {canManage && (
                <div className="flex items-center justify-between gap-2 border-t border-border pt-4">
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <AlertTriangle className="size-3.5 text-warning" />
                    Alternar base
                  </span>
                  {state.agency.isDemoMode ? (
                    <button
                      type="button"
                      onClick={startCleanBase}
                      className="h-8 rounded-full border border-warning/40 px-3.5 text-xs font-medium text-warning hover:bg-warning/10"
                    >
                      Iniciar com base limpa
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={restoreDemoBase}
                      className="h-8 rounded-full border border-border px-3.5 text-xs font-medium hover:bg-accent"
                    >
                      Restaurar base demo
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="usuarios" className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                value={userQuery}
                onChange={(e) => {
                  setUserQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Buscar por nome, e-mail ou cargo…"
                className="h-9 w-full rounded-full border border-border bg-card pr-3 pl-9 text-xs outline-hidden focus:border-ring"
              />
            </div>
            <select
              aria-label="Filtrar perfil"
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value as "todos" | AgencyRoleCode);
                setPage(1);
              }}
              className="h-9 rounded-full border border-border bg-card px-3 text-xs"
            >
              <option value="todos">Todos os perfis</option>
              {state.roles.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.label}
                </option>
              ))}
            </select>
            <select
              aria-label="Filtrar departamento"
              value={deptFilter}
              onChange={(e) => {
                setDeptFilter(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-full border border-border bg-card px-3 text-xs"
            >
              <option value="todos">Todos departamentos</option>
              {state.departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Filtrar status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as "todos" | AgencyUserStatus);
                setPage(1);
              }}
              className="h-9 rounded-full border border-border bg-card px-3 text-xs"
            >
              <option value="todos">Todos status</option>
              <option value="ativo">Ativo</option>
              <option value="inativo">Inativo</option>
              <option value="arquivado">Arquivado</option>
            </select>
            <button
              type="button"
              onClick={() => {
                if (sortBy === "name") setSortAsc((v) => !v);
                else {
                  setSortBy("name");
                  setSortAsc(true);
                }
              }}
              className="flex h-9 items-center gap-1 rounded-full border border-border bg-card px-3 text-xs hover:bg-accent"
            >
              <ArrowUpDown className="size-3.5" />
              Nome
            </button>
            <button
              type="button"
              onClick={handleExportUsers}
              className="flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs hover:bg-accent"
            >
              <Download className="size-3.5" />
              CSV
            </button>
          </div>

          <div className="ocean-card overflow-hidden rounded-2xl">
            {pagedUsers.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground">
                Nenhum usuário encontrado para os filtros aplicados.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {pagedUsers.map((u) => {
                  const roleLabel =
                    state.roles.find((r) => r.code === u.roleCode)?.label ?? u.roleCode;
                  const deptName =
                    state.departments.find((d) => d.id === u.departmentId)?.name ?? "Sem depto";
                  return (
                    <div
                      key={u.id}
                      className="flex flex-col gap-3 px-4 py-3.5 hover:bg-accent/20 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-secondary/70 text-xs font-bold">
                          {userInitials(u.name)}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-sm font-semibold">{u.name}</p>
                            <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">
                              {roleLabel}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                u.status === "ativo"
                                  ? "bg-success/15 text-success"
                                  : "bg-secondary text-muted-foreground"
                              }`}
                            >
                              {USER_STATUS_LABELS[u.status]}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-xs text-muted-foreground">
                            {u.email} · {deptName} · {u.jobTitle} · Cadastro{" "}
                            {formatDateBr(u.createdAt)}
                          </p>
                        </div>
                      </div>
                      {canManage && (
                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingUser(u)}
                            className="flex h-8 items-center gap-1 rounded-full border border-border px-3 text-xs font-medium hover:bg-accent"
                          >
                            <Pencil className="size-3" />
                            Editar
                          </button>
                          {u.status === "arquivado" ? (
                            <button
                              type="button"
                              onClick={() => changeUserStatus(u.id, "ativo")}
                              className="flex h-8 items-center gap-1 rounded-full border border-success/40 px-3 text-xs font-medium text-success hover:bg-success/10"
                            >
                              <RotateCcw className="size-3" />
                              Reativar
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => changeUserStatus(u.id, "arquivado")}
                              className="flex h-8 items-center gap-1 rounded-full border border-destructive/40 px-3 text-xs font-medium text-destructive hover:bg-destructive/10"
                            >
                              <Archive className="size-3" />
                              Arquivar
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Exibindo {pagedUsers.length} de {filteredUsers.length} usuário(s) · Página {safePage}{" "}
              de {totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-8 rounded-full border border-border bg-card px-3 hover:bg-accent disabled:opacity-40"
              >
                Anterior
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="h-8 rounded-full border border-border bg-card px-3 hover:bg-accent disabled:opacity-40"
              >
                Próxima
              </button>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="perfis" className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Configure as permissões por módulo para os {state.roles.length} perfis de acesso. Toda
            alteração é registrada automaticamente na auditoria.
          </p>
          <div className="grid gap-3 md:grid-cols-2">
            {state.roles.map((role) => {
              const roleUsersCount = state.users.filter((u) => u.roleCode === role.code).length;
              const toggleMod = (mod: AgencyModuleKey) => {
                const nextMods = role.modules.includes(mod)
                  ? role.modules.filter((m) => m !== mod)
                  : [...role.modules, mod];
                saveRolePermissions(role.code, { modules: nextMods });
              };
              return (
                <div key={role.code} className="ocean-card space-y-3 rounded-2xl p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold">{role.label}</h3>
                      <p className="mt-0.5 text-xs text-muted-foreground">{role.description}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-secondary px-2.5 py-0.5 text-[10px] font-medium tabular-nums text-muted-foreground">
                      {roleUsersCount} {roleUsersCount === 1 ? "usuário" : "usuários"} ·{" "}
                      {role.modules.length} módulos
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {AGENCY_MODULES.map((m) => {
                      const active = role.modules.includes(m.key);
                      return (
                        <button
                          key={m.key}
                          type="button"
                          disabled={!canManage}
                          onClick={() => toggleMod(m.key)}
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] transition-colors ${
                            active
                              ? "border-primary/50 bg-primary/15 font-medium text-primary"
                              : "border-border bg-sidebar text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {active && <Check className="size-3" />}
                          {m.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="departamentos" className="space-y-4">
          {canManage && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setDepError(null);
                const res = addDepartment({ name: depName, headName: depHead });
                if (!res.ok) {
                  setDepError(res.error ?? "Erro ao criar departamento.");
                  return;
                }
                setDepName("");
                setDepHead("");
              }}
              className="ocean-card grid gap-3 rounded-2xl p-4 sm:grid-cols-[1fr_1fr_auto]"
            >
              <input
                required
                value={depName}
                onChange={(e) => setDepName(e.target.value)}
                placeholder="Nome do departamento *"
                className="h-9 rounded-lg border border-border bg-background px-3 text-sm"
              />
              <input
                value={depHead}
                onChange={(e) => setDepHead(e.target.value)}
                placeholder="Gestor responsável"
                className="h-9 rounded-lg border border-border bg-background px-3 text-sm"
              />
              <button
                type="submit"
                className="pill-primary inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-primary px-5 text-xs font-semibold text-primary-foreground hover:opacity-90"
              >
                <Plus className="size-3.5" />
                Adicionar departamento
              </button>
              {depError && <p className="text-xs text-destructive sm:col-span-3">{depError}</p>}
            </form>
          )}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {state.departments.map((dep) => {
              const count = state.users.filter(
                (u) => u.departmentId === dep.id && u.status === "ativo",
              ).length;
              return (
                <div
                  key={dep.id}
                  className="ocean-card flex items-center justify-between gap-3 rounded-2xl p-4"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${
                        dep.active
                          ? "bg-chart-1/15 text-chart-1"
                          : "bg-secondary text-muted-foreground"
                      }`}
                    >
                      <Layers className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{dep.name}</p>
                      <p className="text-xs text-muted-foreground">
                        Líder: {dep.headName || "A definir"} ·{" "}
                        <span className={count === 0 ? "text-warning" : "text-foreground"}>
                          {count} ativo(s)
                        </span>
                      </p>
                    </div>
                  </div>
                  <Switch
                    aria-label={`Ativar departamento ${dep.name}`}
                    disabled={!canManage}
                    checked={dep.active}
                    onCheckedChange={() => toggleDepartment(dep.id)}
                  />
                </div>
              );
            })}
          </div>
        </TabsContent>

        <TabsContent value="auditoria" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={auditQuery}
                onChange={(e) => setAuditQuery(e.target.value)}
                placeholder="Buscar evento ou usuário..."
                className="h-8 w-full rounded-full border border-border bg-card pr-3 pl-8 text-xs outline-hidden focus:border-ring"
              />
            </div>
            <button
              type="button"
              onClick={handleExportAuditLogs}
              className="flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium hover:bg-accent"
            >
              <Download className="size-3.5" />
              Exportar CSV ({filteredLogs.length})
            </button>
          </div>

          <div className="ocean-card overflow-hidden rounded-2xl">
            {filteredLogs.length === 0 ? (
              <p className="p-8 text-center text-xs text-muted-foreground">
                Nenhum evento de auditoria encontrado.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {filteredLogs.map((log) => {
                  const badge = adminAuditBadge(log.action);
                  const roleLabel =
                    state.roles.find((r) => r.code === log.actorRole)?.label ?? log.actorRole;
                  return (
                    <div
                      key={log.id}
                      className="flex flex-col gap-1.5 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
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
                          {log.actorName} ({roleLabel})
                        </p>
                      </div>
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                        {formatDateBr(log.createdAt, true)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>

      <UserFormDialog
        open={createUserOpen}
        onOpenChange={setCreateUserOpen}
        roles={state.roles}
        departments={state.departments.filter((d) => d.active)}
        onSubmit={(input) => {
          const res = addUser(input);
          if (res.ok) setCreateUserOpen(false);
          return res;
        }}
      />

      {editingUser && (
        <UserFormDialog
          open
          onOpenChange={(v) => !v && setEditingUser(null)}
          initialUser={editingUser}
          roles={state.roles}
          departments={state.departments}
          onSubmit={(input) => {
            const res = editUser(editingUser.id, input);
            if (res.ok) setEditingUser(null);
            return res;
          }}
        />
      )}
    </>
  );
}

function UserFormDialog({
  open,
  onOpenChange,
  initialUser,
  roles,
  departments,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initialUser?: AgencyUser;
  roles: { code: AgencyRoleCode; label: string }[];
  departments: { id: string; name: string }[];
  onSubmit: (input: {
    name: string;
    email: string;
    roleCode: AgencyRoleCode;
    departmentId: string | null;
    jobTitle: string;
  }) => { ok: boolean; error?: string };
}) {
  const [name, setName] = useState(initialUser?.name ?? "");
  const [email, setEmail] = useState(initialUser?.email ?? "");
  const [roleCode, setRoleCode] = useState<AgencyRoleCode>(initialUser?.roleCode ?? "colaborador");
  const [departmentId, setDepartmentId] = useState<string>(
    initialUser?.departmentId ?? departments[0]?.id ?? "",
  );
  const [jobTitle, setJobTitle] = useState(initialUser?.jobTitle ?? "");
  const [error, setError] = useState<string | null>(null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{initialUser ? "Editar usuário" : "Cadastrar usuário"}</DialogTitle>
          <DialogDescription>
            E-mails duplicados são bloqueados automaticamente (Princípio 3).
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            const res = onSubmit({
              name,
              email,
              roleCode,
              departmentId: departmentId || null,
              jobTitle,
            });
            if (!res.ok) setError(res.error ?? "Erro ao salvar usuário.");
          }}
          className="space-y-3 py-2"
        >
          <Field label="Nome completo *">
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            />
          </Field>
          <Field label="E-mail corporativo *">
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            />
          </Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Perfil de acesso">
              <select
                value={roleCode}
                onChange={(e) => setRoleCode(e.target.value as AgencyRoleCode)}
                className="h-9 w-full rounded-md border border-border bg-card px-2 text-xs"
              >
                {roles.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Departamento">
              <select
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-card px-2 text-xs"
              >
                <option value="">Sem departamento</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Cargo">
            <input
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="Ex.: Gestor de Tráfego, SDR, Controller"
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            />
          </Field>
          {error && (
            <p className="rounded border border-destructive/30 bg-destructive/10 px-3 py-1.5 text-xs text-destructive">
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
              Salvar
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
