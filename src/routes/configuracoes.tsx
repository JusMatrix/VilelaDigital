import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  Building,
  Users,
  ShieldCheck,
  KeyRound,
  UserPlus,
  UserX,
  ShieldAlert,
  Sparkles,
  CreditCard,
  LifeBuoy,
  Plus,
  Palette,
  Download,
  Sliders,
  Search,
  Check,
  Globe,
  Mail,
} from "lucide-react";
import { toast } from "sonner";
import { OpenTicketDialog, TicketDetailDialog } from "@/components/app/AgencyPhase5Tabs";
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
import { useAgencyOps } from "@/lib/agency/AgencyOpsContext";
import {
  BILLING_STATUS_LABELS,
  INVOICE_KIND_LABELS,
  INVOICE_STATUS_LABELS,
  TICKET_PRIORITY_LABELS,
  TICKET_PRIORITY_STYLES,
  TICKET_STATUS_LABELS,
} from "@/lib/agency/store";
import { exportRowsToCsv } from "@/lib/automation/store";
import { useCommercial } from "@/lib/commercial/CommercialContext";
import { useExpansion } from "@/lib/expansion/ExpansionContext";
import { useTenant } from "@/lib/foundation/TenantContext";
import { getQuotaStatus, ORG_ROLES, ROLE_DESCRIPTIONS, ROLE_LABELS } from "@/lib/foundation/rbac";
import type { Membership, ModuleKey, OrgRoleCode } from "@/lib/foundation/types";
import { brl } from "@/lib/mock-data";

const CONFIGURABLE_MODULES: readonly { key: ModuleKey; label: string }[] = [
  { key: "painel", label: "Painel" },
  { key: "crm", label: "CRM" },
  { key: "atendimento", label: "Atendimento" },
  { key: "agentes", label: "Agentes IA" },
  { key: "automacoes", label: "Automações" },
  { key: "marketing", label: "Marketing" },
  { key: "inteligencia", label: "Inteligência" },
  { key: "tarefas", label: "Tarefas" },
  { key: "integracoes", label: "Integrações" },
  { key: "relatorios", label: "Relatórios" },
  { key: "configuracoes", label: "Configurações" },
];

const VALID_CONFIG_TABS = [
  "empresa",
  "usuarios",
  "limites",
  "faturamento",
  "whitelabel",
  "seguranca",
] as const;
type ConfigTab = (typeof VALID_CONFIG_TABS)[number];

export const Route = createFileRoute("/configuracoes")({
  validateSearch: (search: Record<string, unknown>): { tab?: ConfigTab | undefined } => {
    const raw = search["tab"];
    if (typeof raw === "string" && (VALID_CONFIG_TABS as readonly string[]).includes(raw)) {
      return { tab: raw as ConfigTab };
    }
    return {};
  },
  head: head("Configurações", "Empresa, usuários, permissões e segurança."),
  component: ConfiguracoesPage,
});

function formatDateTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return `${formatDateBr(iso)}, ${date.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

function personInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return "US";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

function ConfiguracoesPage() {
  const { tab: searchTab } = Route.useSearch();
  const [activeTab, setActiveTab] = useState<ConfigTab>(searchTab ?? "usuarios");

  useEffect(() => {
    if (searchTab) setActiveTab(searchTab);
  }, [searchTab]);

  const {
    activeOrganization,
    activePlan,
    activeOrgMembers,
    scopedAuditLogs,
    agencySettings,
    can,
    updateOrg,
    inviteOrgMember,
    changeMemberRole,
    changeMemberModules,
    revokeOrgMember,
    grantExtraQuota,
    recordLgpdAudit,
  } = useTenant();

  const { activeSubscription, activeOrgInvoices, visibleTickets, openTicket, replyTicket } =
    useAgencyOps();
  const { contacts, anonymizeContact } = useCommercial();
  const { whiteLabel, updateWhiteLabel } = useExpansion();

  const [memberQuery, setMemberQuery] = useState("");
  const [auditQuery, setAuditQuery] = useState("");
  const [editingModulesMember, setEditingModulesMember] = useState<Membership | null>(null);
  const [lgpdContactId, setLgpdContactId] = useState("");

  const [tradeName, setTradeName] = useState(activeOrganization?.tradeName ?? "");
  const [wlEnabled, setWlEnabled] = useState(whiteLabel?.enabled ?? false);
  const [wlBrandName, setWlBrandName] = useState(
    whiteLabel?.brandName ?? activeOrganization?.tradeName ?? "Ecossistema IA",
  );
  const [wlDomain, setWlDomain] = useState(whiteLabel?.customDomain ?? "");
  const [wlSupportEmail, setWlSupportEmail] = useState(
    whiteLabel?.supportEmail ?? activeOrganization?.email ?? "",
  );
  const [ticketDialogOpen, setTicketDialogOpen] = useState(false);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [legalName, setLegalName] = useState(activeOrganization?.legalName ?? "");
  const [segment, setSegment] = useState(activeOrganization?.segment ?? "");
  const [phone, setPhone] = useState(activeOrganization?.phone ?? "");
  const [email, setEmail] = useState(activeOrganization?.email ?? "");
  const [businessHours, setBusinessHours] = useState(activeOrganization?.businessHours ?? "");
  const [timezone, setTimezone] = useState(activeOrganization?.timezone ?? "America/Sao_Paulo");

  const [inviteOpen, setInviteOpen] = useState(false);
  const [invName, setInvName] = useState("");
  const [invEmail, setInvEmail] = useState("");
  const [invDepartment, setInvDepartment] = useState("");
  const [invRole, setInvRole] = useState<OrgRoleCode>("operator");
  const [invError, setInvError] = useState<string | null>(null);

  useEffect(() => {
    if (!activeOrganization) return;
    setTradeName(activeOrganization.tradeName);
    setLegalName(activeOrganization.legalName);
    setSegment(activeOrganization.segment);
    setPhone(activeOrganization.phone);
    setEmail(activeOrganization.email);
    setBusinessHours(activeOrganization.businessHours);
    setTimezone(activeOrganization.timezone);
  }, [activeOrganization]);

  useEffect(() => {
    setWlEnabled(whiteLabel?.enabled ?? false);
    setWlBrandName(whiteLabel?.brandName ?? activeOrganization?.tradeName ?? "Ecossistema IA");
    setWlDomain(whiteLabel?.customDomain ?? "");
    setWlSupportEmail(whiteLabel?.supportEmail ?? activeOrganization?.email ?? "");
  }, [whiteLabel, activeOrganization]);

  const filteredMembers = useMemo(() => {
    const q = memberQuery.trim().toLowerCase();
    if (!q) return activeOrgMembers;
    return activeOrgMembers.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.department.toLowerCase().includes(q),
    );
  }, [activeOrgMembers, memberQuery]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditQuery.trim().toLowerCase();
    if (!q) return scopedAuditLogs;
    return scopedAuditLogs.filter(
      (log) =>
        log.summary.toLowerCase().includes(q) ||
        log.actorName.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q),
    );
  }, [scopedAuditLogs, auditQuery]);

  if (!activeOrganization || !activePlan) {
    return (
      <div className="ocean-card mx-auto max-w-lg rounded-2xl p-8 text-center">
        <Building className="mx-auto size-10 text-muted-foreground" />
        <h1 className="mt-4 text-xl font-semibold">Selecione uma empresa</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Para gerenciar dados cadastrais, usuários e limites de IA, selecione uma empresa ativa no
          seletor lateral.
        </p>
      </div>
    );
  }

  if (!can("org:manage_settings")) {
    return (
      <div className="ocean-card mx-auto max-w-lg rounded-2xl p-8 text-center">
        <ShieldAlert className="mx-auto size-10 text-warning" />
        <h1 className="mt-4 text-xl font-semibold">Permissão insuficiente</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Apenas <strong>Administradores da empresa</strong> ou{" "}
          <strong>Superadministradores</strong> podem alterar configurações e permissões.
        </p>
      </div>
    );
  }

  const totalLimit = activePlan.monthlyAiExecutions + activeOrganization.extraAiExecutions;
  const quota = getQuotaStatus(activeOrganization.usedAiExecutions, totalLimit);
  const remainingQuota = Math.max(0, quota.limit - quota.used);
  const activeMembers = activeOrgMembers.filter((m) => m.status !== "revoked");

  const handleSaveOrg = (e: React.FormEvent) => {
    e.preventDefault();
    updateOrg(activeOrganization.id, {
      tradeName,
      legalName,
      segment,
      phone,
      email,
      businessHours,
      timezone,
    });
  };

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    setInvError(null);
    const res = inviteOrgMember({
      organizationId: activeOrganization.id,
      name: invName,
      email: invEmail,
      department: invDepartment,
      role: invRole,
    });
    if (!res.ok) {
      setInvError(res.error ?? "Não foi possível enviar o convite.");
      return;
    }
    setInvName("");
    setInvEmail("");
    setInvDepartment("");
    setInvRole("operator");
    setInviteOpen(false);
  };

  const handleExportAuditCsv = () => {
    const csv = exportRowsToCsv(
      ["Data/Hora", "Ator", "Papel", "Ação", "Resumo"],
      filteredAuditLogs.map((l) => [
        formatDateTime(l.createdAt),
        l.actorName,
        ROLE_LABELS[l.actorRole],
        l.action,
        l.summary,
      ]),
    );
    if (typeof window !== "undefined") {
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `auditoria-${activeOrganization.id}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    }
    toast.success(`Exportados ${filteredAuditLogs.length} evento(s) de auditoria em CSV`);
  };

  return (
    <>
      <PageHeader
        title="Configurações"
        description={`Administração de ${activeOrganization.tradeName} · Plano ${activePlan.name}.`}
      />

      {/* 4 KPIs clicáveis no padrão ocean-card */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveTab("faturamento")}
          className={`ocean-card rounded-2xl p-4 text-left transition-colors ${
            activeTab === "faturamento" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Plano Atual
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <CreditCard className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-xl font-bold tracking-tight">{activePlan.name}</p>
          <p className="mt-1 text-xs text-success tabular-nums">
            {activeSubscription
              ? `${brl(activeSubscription.monthlyAmountBrl)}/mês · ${BILLING_STATUS_LABELS[activeSubscription.status]}`
              : `${brl(activePlan.monthlyPriceBrl)}/mês`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("usuarios")}
          className={`ocean-card rounded-2xl p-4 text-left transition-colors ${
            activeTab === "usuarios" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Usuários & RBAC
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-chart-1/15 text-chart-1">
              <Users className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-xl font-bold tracking-tight tabular-nums">
            {activeMembers.length}/{activePlan.maxUsers}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Assentos ocupados no plano</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("limites")}
          className={`ocean-card rounded-2xl p-4 text-left transition-colors ${
            activeTab === "limites" ? "border-warning/60" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Cota Mensal de IA
            </span>
            <span
              className={`flex size-7 items-center justify-center rounded-lg ${
                quota.level === "blocked_100"
                  ? "bg-destructive/15 text-destructive"
                  : quota.level === "warning_80"
                    ? "bg-warning/15 text-warning"
                    : "bg-success/15 text-success"
              }`}
            >
              <KeyRound className="size-3.5" />
            </span>
          </div>
          <p
            className={`mt-2 text-xl font-bold tracking-tight tabular-nums ${
              quota.level === "blocked_100"
                ? "text-destructive"
                : quota.level === "warning_80"
                  ? "text-warning"
                  : "text-success"
            }`}
          >
            {quota.percent}%
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {remainingQuota.toLocaleString("pt-BR")} execuções restantes
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("seguranca")}
          className={`ocean-card rounded-2xl p-4 text-left transition-colors ${
            activeTab === "seguranca" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Auditoria & LGPD
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-success/15 text-success">
              <ShieldCheck className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-xl font-bold tracking-tight tabular-nums">
            {scopedAuditLogs.length}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Eventos auditados isolados</p>
        </button>
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as ConfigTab)}
        className="space-y-5"
      >
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="empresa" className="gap-1.5">
            <Building className="size-3.5" />
            Dados da empresa
          </TabsTrigger>
          <TabsTrigger value="usuarios" className="gap-1.5">
            <Users className="size-3.5" />
            Usuários e RBAC ({activeMembers.length}/{activePlan.maxUsers})
          </TabsTrigger>
          <TabsTrigger value="limites" className="gap-1.5">
            <KeyRound className="size-3.5" />
            Limites de IA
          </TabsTrigger>
          <TabsTrigger value="faturamento" className="gap-1.5">
            <CreditCard className="size-3.5" />
            Faturamento & Suporte
          </TabsTrigger>
          <TabsTrigger value="whitelabel" className="gap-1.5">
            <Palette className="size-3.5" />
            White Label
          </TabsTrigger>
          <TabsTrigger value="seguranca" className="gap-1.5">
            <ShieldCheck className="size-3.5" />
            Segurança e Auditoria
          </TabsTrigger>
        </TabsList>

        <TabsContent value="empresa">
          <div className="grid gap-5 lg:grid-cols-3">
            <form
              onSubmit={handleSaveOrg}
              className="ocean-card grid gap-4 rounded-2xl p-6 sm:grid-cols-2 lg:col-span-2"
            >
              <Field label="Nome fantasia">
                <input
                  required
                  value={tradeName}
                  onChange={(e) => setTradeName(e.target.value)}
                  className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm outline-hidden focus:border-ring"
                />
              </Field>
              <Field label="Razão social">
                <input
                  value={legalName}
                  onChange={(e) => setLegalName(e.target.value)}
                  className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm outline-hidden focus:border-ring"
                />
              </Field>
              <Field label="Segmento">
                <input
                  value={segment}
                  onChange={(e) => setSegment(e.target.value)}
                  className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm outline-hidden focus:border-ring"
                />
              </Field>
              <Field label="Telefone / WhatsApp">
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm tabular-nums outline-hidden focus:border-ring"
                />
              </Field>
              <Field label="E-mail de contato">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm outline-hidden focus:border-ring"
                />
              </Field>
              <Field label="Fuso horário">
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm outline-hidden focus:border-ring"
                >
                  <option value="America/Sao_Paulo">America/Sao_Paulo (BRT)</option>
                  <option value="America/Manaus">America/Manaus (AMT)</option>
                  <option value="America/Fortaleza">America/Fortaleza (BRT)</option>
                </select>
              </Field>
              <Field label="Horário de atendimento" className="sm:col-span-2">
                <input
                  value={businessHours}
                  onChange={(e) => setBusinessHours(e.target.value)}
                  className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm outline-hidden focus:border-ring"
                />
              </Field>
              <div className="flex justify-end pt-2 sm:col-span-2">
                <button
                  type="submit"
                  className="pill-primary h-9 rounded-full bg-primary px-5 text-xs font-semibold text-primary-foreground hover:opacity-90"
                >
                  Salvar alterações
                </button>
              </div>
            </form>

            <div className="ocean-card space-y-4 rounded-2xl p-6">
              <div className="flex items-center gap-2">
                <Building className="size-4 text-primary" />
                <h3 className="text-sm font-semibold">Resumo do Plano</h3>
              </div>
              <p className="text-xs text-muted-foreground">
                Limites contratados para <strong>{activeOrganization.tradeName}</strong> no plano{" "}
                <strong className="text-foreground">{activePlan.name}</strong>.
              </p>
              <div className="space-y-2.5 rounded-xl border border-border/60 bg-sidebar p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Assentos de usuários</span>
                  <strong className="tabular-nums">
                    {activeMembers.length} / {activePlan.maxUsers}
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Agentes de IA ativos</span>
                  <strong className="tabular-nums">até {activePlan.maxAgents}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Fluxos de automação</span>
                  <strong className="tabular-nums">até {activePlan.maxAutomations}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Documentos RAG</span>
                  <strong className="tabular-nums">até {activePlan.maxKbDocs}</strong>
                </div>
                <div className="flex items-center justify-between border-t border-border/60 pt-2.5">
                  <span className="text-muted-foreground">Execuções mensais IA</span>
                  <strong className="tabular-nums text-primary">
                    {totalLimit.toLocaleString("pt-BR")}
                  </strong>
                </div>
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="usuarios" className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <h2 className="text-sm font-semibold">Membros de {activeOrganization.tradeName}</h2>
                <p className="text-xs text-muted-foreground">
                  {activeMembers.length} de {activePlan.maxUsers} assentos utilizados no plano{" "}
                  {activePlan.name}.
                </p>
              </div>
              <div className="relative min-w-[210px] sm:w-64">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={memberQuery}
                  onChange={(e) => setMemberQuery(e.target.value)}
                  placeholder="Buscar membro, e-mail ou área…"
                  className="h-8 w-full rounded-full border border-border bg-card pr-3 pl-8 text-xs outline-hidden placeholder:text-muted-foreground focus:border-ring"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setInvError(null);
                setInviteOpen(true);
              }}
              className="pill-primary flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-90"
            >
              <UserPlus className="size-3.5" />
              Convidar usuário
            </button>
          </div>

          <div className="ocean-card overflow-hidden rounded-2xl">
            <div className="divide-y divide-border">
              {filteredMembers.length === 0 ? (
                <p className="p-8 text-center text-sm text-muted-foreground">
                  Nenhum membro encontrado para a busca informada.
                </p>
              ) : (
                filteredMembers.map((member) => (
                  <div
                    key={member.id}
                    className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-accent/15 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold text-foreground">
                        {personInitials(member.name)}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-semibold">{member.name}</p>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              member.status === "active"
                                ? "bg-success/15 text-success"
                                : member.status === "invited"
                                  ? "bg-warning/15 text-warning"
                                  : "bg-secondary text-muted-foreground"
                            }`}
                          >
                            {member.status === "active"
                              ? "Ativo"
                              : member.status === "invited"
                                ? "Convite pendente"
                                : "Revogado"}
                          </span>
                        </div>
                        <p className="truncate text-xs text-muted-foreground">
                          {member.email} · {member.department}
                        </p>
                      </div>
                    </div>

                    {member.status !== "revoked" && (
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label={`Papel de ${member.name}`}
                          value={member.role}
                          onChange={(e) =>
                            changeMemberRole(member.id, e.target.value as OrgRoleCode)
                          }
                          className="h-8 rounded-full border border-border bg-background px-3 text-xs outline-hidden focus:border-ring"
                        >
                          {ORG_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABELS[r]}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => setEditingModulesMember(member)}
                          className="flex h-8 items-center gap-1.5 rounded-full border border-border bg-background/60 px-3 text-xs font-medium hover:bg-accent"
                        >
                          <Sliders className="size-3.5" />
                          {member.allowedModules?.length
                            ? `${member.allowedModules.length} mód.`
                            : "Módulos"}
                        </button>
                        <button
                          type="button"
                          onClick={() => revokeOrgMember(member.id)}
                          className="flex h-8 items-center gap-1.5 rounded-full border border-destructive/40 px-3 text-xs font-medium text-destructive hover:bg-destructive/10"
                        >
                          <UserX className="size-3.5" />
                          Revogar
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {ORG_ROLES.map((role) => (
              <div key={role} className="ocean-card rounded-2xl p-4">
                <p className="text-sm font-semibold">{ROLE_LABELS[role]}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {ROLE_DESCRIPTIONS[role]}
                </p>
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="limites">
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="ocean-card space-y-6 rounded-2xl p-6 lg:col-span-2">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold">Cota mensal de execuções de IA</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Plano {activePlan.name}:{" "}
                    {activePlan.monthlyAiExecutions.toLocaleString("pt-BR")} execuções/mês
                    {activeOrganization.extraAiExecutions > 0
                      ? ` + ${activeOrganization.extraAiExecutions.toLocaleString("pt-BR")} pacote extra`
                      : ""}
                    .
                  </p>
                </div>
                {can("agency:manage_orgs") ? (
                  <button
                    type="button"
                    onClick={() => grantExtraQuota(activeOrganization.id, 2000)}
                    className="pill-primary flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-90"
                  >
                    <Sparkles className="size-3.5" />
                    Adicionar +2.000 execuções
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      toast.success("Solicitação de pacote extra enviada para a equipe da agência")
                    }
                    className="h-9 rounded-full border border-border px-4 text-xs font-medium hover:bg-accent"
                  >
                    Solicitar pacote extra
                  </button>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Consumo atual</span>
                  <span className="font-semibold tabular-nums">
                    {quota.used.toLocaleString("pt-BR")} / {quota.limit.toLocaleString("pt-BR")} (
                    {quota.percent}%)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className={`h-full rounded-full transition-all ${
                      quota.level === "blocked_100"
                        ? "bg-destructive"
                        : quota.level === "warning_80"
                          ? "bg-warning"
                          : "bg-primary"
                    }`}
                    style={{ width: `${Math.min(100, quota.percent)}%` }}
                  />
                </div>
              </div>

              <div className="grid gap-3 border-t border-border/80 pt-4 text-xs sm:grid-cols-2">
                <div className="rounded-xl border border-warning/25 bg-sidebar p-4">
                  <p className="font-semibold text-warning">Regra de alerta (80%)</p>
                  <p className="mt-1 leading-relaxed text-muted-foreground">
                    Notificação automática in-app e por e-mail para o Administrador da empresa e
                    para a Agência.
                  </p>
                </div>
                <div className="rounded-xl border border-destructive/25 bg-sidebar p-4">
                  <p className="font-semibold text-destructive">Regra de limite (100%)</p>
                  <p className="mt-1 leading-relaxed text-muted-foreground">
                    Pausa automática dos agentes e transbordo imediato das conversas para
                    atendimento humano sem perda de mensagens.
                  </p>
                </div>
              </div>
            </div>

            <div className="ocean-card space-y-4 rounded-2xl p-6">
              <div className="flex items-center gap-2">
                <KeyRound className="size-4 text-primary" />
                <h3 className="text-sm font-semibold">Saldo da Cota</h3>
              </div>
              <div className="rounded-xl border border-border/60 bg-sidebar p-4">
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  Saldo disponível
                </p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-foreground">
                  {remainingQuota.toLocaleString("pt-BR")}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">execuções livres neste ciclo</p>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Cota base do plano</span>
                  <strong className="tabular-nums">
                    {activePlan.monthlyAiExecutions.toLocaleString("pt-BR")}
                  </strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Pacotes extras</span>
                  <strong className="tabular-nums text-primary">
                    +{activeOrganization.extraAiExecutions.toLocaleString("pt-BR")}
                  </strong>
                </div>
                <div className="flex items-center justify-between border-t border-border/60 pt-2">
                  <span className="text-muted-foreground">Já consumido</span>
                  <strong className="tabular-nums">{quota.used.toLocaleString("pt-BR")}</strong>
                </div>
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="faturamento" className="space-y-6">
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="ocean-card rounded-2xl p-5">
              <div className="flex items-center gap-2">
                <span className="flex size-8 items-center justify-center rounded-xl bg-primary/15 text-primary">
                  <CreditCard className="size-4" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold">Assinatura e Faturas</h2>
                  {activeSubscription && (
                    <p className="text-xs text-muted-foreground">
                      Plano {activePlan.name} · {brl(activeSubscription.monthlyAmountBrl)}/mês ·{" "}
                      <strong className="text-success">
                        {BILLING_STATUS_LABELS[activeSubscription.status]}
                      </strong>{" "}
                      · Próx. venc.: {formatDateBr(activeSubscription.nextBillingDate)}
                    </p>
                  )}
                </div>
              </div>
              <div className="mt-4 divide-y divide-border">
                {activeOrgInvoices.length === 0 ? (
                  <p className="py-4 text-xs text-muted-foreground">
                    Nenhuma fatura registrada para esta empresa.
                  </p>
                ) : (
                  activeOrgInvoices.map((inv) => (
                    <div
                      key={inv.id}
                      className="flex items-center justify-between gap-2 py-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-foreground">{inv.description}</p>
                        <p className="mt-0.5 text-muted-foreground tabular-nums">
                          {INVOICE_KIND_LABELS[inv.kind]} · Venc. {formatDateBr(inv.dueDate)}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="font-semibold tabular-nums">{brl(inv.amountBrl)}</p>
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            inv.status === "paga"
                              ? "bg-success/15 text-success"
                              : inv.status === "atrasada"
                                ? "bg-destructive/15 text-destructive"
                                : "bg-warning/15 text-warning"
                          }`}
                        >
                          {INVOICE_STATUS_LABELS[inv.status]}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="ocean-card rounded-2xl p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex size-8 items-center justify-center rounded-xl bg-primary/15 text-primary">
                    <LifeBuoy className="size-4" />
                  </span>
                  <div>
                    <h2 className="text-sm font-semibold">Chamados de Suporte</h2>
                    <p className="text-xs text-muted-foreground">
                      Atendimento técnico dedicado à {activeOrganization.tradeName}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTicketDialogOpen(true)}
                  className="pill-primary flex h-8 items-center gap-1 rounded-full bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
                >
                  <Plus className="size-3.5" />
                  Abrir chamado
                </button>
              </div>
              <div className="mt-4 divide-y divide-border">
                {visibleTickets.length === 0 ? (
                  <p className="py-4 text-xs text-muted-foreground">
                    Nenhum chamado aberto para esta empresa.
                  </p>
                ) : (
                  visibleTickets.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedTicketId(t.id)}
                      className="flex w-full items-center justify-between gap-2 py-3 text-left text-xs transition-colors hover:text-primary"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{t.subject}</p>
                        <p className="mt-0.5 text-muted-foreground">
                          SLA {t.slaHours}h · {TICKET_STATUS_LABELS[t.status]}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${TICKET_PRIORITY_STYLES[t.priority]}`}
                      >
                        {TICKET_PRIORITY_LABELS[t.priority]}
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>

          <OpenTicketDialog
            open={ticketDialogOpen}
            onOpenChange={setTicketDialogOpen}
            fixedOrgId={activeOrganization.id}
            onSubmit={(input) => {
              openTicket(input);
              setTicketDialogOpen(false);
            }}
          />

          {selectedTicketId &&
            (() => {
              const found = visibleTickets.find((t) => t.id === selectedTicketId);
              if (!found) return null;
              return (
                <TicketDetailDialog
                  ticket={found}
                  orgName={activeOrganization.tradeName}
                  allowInternalNote={can("agency:manage_orgs")}
                  onClose={() => setSelectedTicketId(null)}
                  onReply={(body, isInternal) => replyTicket(found.id, body, isInternal)}
                />
              );
            })()}
        </TabsContent>

        <TabsContent value="whitelabel">
          <div className="grid gap-5 lg:grid-cols-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateWhiteLabel({
                  enabled: wlEnabled,
                  brandName: wlBrandName.trim() || activeOrganization.tradeName,
                  customDomain: wlDomain.trim(),
                  supportEmail: wlSupportEmail.trim(),
                });
              }}
              className="ocean-card space-y-5 rounded-2xl p-6 lg:col-span-2"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold">Personalização White Label</h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Substitui o nome da marca exibido no cabeçalho lateral da plataforma em tempo
                    real para {activeOrganization.tradeName}.
                  </p>
                </div>
                <Switch
                  aria-label="Ativar White Label"
                  checked={wlEnabled}
                  onCheckedChange={setWlEnabled}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nome da marca exibida">
                  <input
                    value={wlBrandName}
                    onChange={(e) => setWlBrandName(e.target.value)}
                    placeholder="Ex.: Vida Plena AI"
                    className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm outline-hidden focus:border-ring"
                  />
                </Field>
                <Field label="Domínio customizado">
                  <input
                    value={wlDomain}
                    onChange={(e) => setWlDomain(e.target.value)}
                    placeholder="ia.suaempresa.com.br"
                    className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm outline-hidden focus:border-ring"
                  />
                </Field>
                <Field label="E-mail de suporte da marca" className="sm:col-span-2">
                  <input
                    type="email"
                    value={wlSupportEmail}
                    onChange={(e) => setWlSupportEmail(e.target.value)}
                    placeholder="suporte@suaempresa.com.br"
                    className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm outline-hidden focus:border-ring"
                  />
                </Field>
              </div>
              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="pill-primary h-9 rounded-full bg-primary px-5 text-xs font-semibold text-primary-foreground hover:opacity-90"
                >
                  Aplicar White Label
                </button>
              </div>
            </form>

            <div className="ocean-card flex flex-col justify-between space-y-4 rounded-2xl p-6">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-sm font-semibold">
                    <Palette className="size-4 text-primary" />
                    Prévia da Marca
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                      wlEnabled
                        ? "bg-success/15 text-success"
                        : "bg-secondary text-muted-foreground"
                    }`}
                  >
                    {wlEnabled ? "Ativo" : "Desativado"}
                  </span>
                </div>

                <div className="rounded-xl border border-border/80 bg-sidebar p-4">
                  <div className="flex items-center gap-3">
                    <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground">
                      {personInitials(wlBrandName || activeOrganization.tradeName)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">
                        {wlBrandName.trim() || activeOrganization.tradeName}
                      </p>
                      <p className="text-[11px] text-muted-foreground">Portal exclusivo</p>
                    </div>
                  </div>
                  <div className="mt-4 space-y-2 border-t border-border/60 pt-3 text-xs text-muted-foreground">
                    <p className="flex items-center gap-2 truncate">
                      <Globe className="size-3.5 shrink-0 text-primary" />
                      {wlDomain.trim() || "dominio-padrao.ecossistemaia.com.br"}
                    </p>
                    <p className="flex items-center gap-2 truncate">
                      <Mail className="size-3.5 shrink-0 text-primary" />
                      {wlSupportEmail.trim() || activeOrganization.email}
                    </p>
                  </div>
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Ative a chave ao lado e clique em <strong>Aplicar White Label</strong> para refletir
                no cabeçalho lateral.
              </p>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="seguranca" className="space-y-5">
          <div className="ocean-card space-y-4 rounded-2xl p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold">Central LGPD & Direitos dos Titulares</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Controladora:{" "}
                  <strong className="text-foreground">{activeOrganization.tradeName}</strong> ·
                  Operadora:{" "}
                  <strong className="text-foreground">{agencySettings.platformName}</strong> · DPO:{" "}
                  <strong className="text-foreground">{agencySettings.lgpdDpoName}</strong> ·
                  Retenção padrão:{" "}
                  <strong className="text-foreground">
                    {agencySettings.lgpdRetentionDays} dias
                  </strong>
                  .
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Selecionar titular para ação LGPD"
                value={lgpdContactId || contacts[0]?.id || ""}
                onChange={(e) => setLgpdContactId(e.target.value)}
                className="h-9 min-w-[240px] flex-1 rounded-full border border-border bg-background px-4 text-xs outline-hidden focus:border-ring"
              >
                {contacts.length === 0 ? (
                  <option value="">Nenhum contato cadastrado</option>
                ) : (
                  contacts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.email || c.phoneE164 || "sem contato"})
                    </option>
                  ))
                )}
              </select>
              <button
                type="button"
                disabled={contacts.length === 0}
                onClick={() => {
                  const target = contacts.find((c) => c.id === (lgpdContactId || contacts[0]?.id));
                  if (!target) return;
                  const payload = JSON.stringify(
                    {
                      exportedAt: new Date().toISOString(),
                      organization: activeOrganization.tradeName,
                      legalBasis: "LGPD Art. 18 — Portabilidade / Acesso do Titular",
                      contact: target,
                    },
                    null,
                    2,
                  );
                  if (typeof window !== "undefined") {
                    const blob = new Blob([payload], { type: "application/json" });
                    const url = window.URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `lgpd-titular-${target.id}.json`;
                    a.click();
                    window.URL.revokeObjectURL(url);
                  }
                  recordLgpdAudit(`Exportou pacote de dados pessoais (LGPD) de ${target.name}.`);
                  toast.success(`Dados pessoais de ${target.name} exportados em JSON`);
                }}
                className="flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-4 text-xs font-medium hover:bg-accent disabled:opacity-50"
              >
                <Download className="size-3.5" />
                Exportar dados (JSON)
              </button>
              <button
                type="button"
                disabled={contacts.length === 0}
                onClick={() => {
                  const target = contacts.find((c) => c.id === (lgpdContactId || contacts[0]?.id));
                  if (!target) return;
                  anonymizeContact(target.id);
                  recordLgpdAudit(
                    `Anonimizou dados pessoais (LGPD Art. 18) do contato ${target.name} (${target.id}).`,
                  );
                }}
                className="flex h-9 items-center gap-1.5 rounded-full border border-destructive/40 px-4 text-xs font-medium text-destructive hover:bg-destructive/10 disabled:opacity-50"
              >
                Anonimizar titular
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={auditQuery}
                  onChange={(e) => setAuditQuery(e.target.value)}
                  placeholder="Buscar evento, ator ou código…"
                  className="h-8 w-full rounded-full border border-border bg-card pr-3 pl-8 text-xs outline-hidden placeholder:text-muted-foreground focus:border-ring"
                />
              </div>
              <button
                type="button"
                onClick={handleExportAuditCsv}
                className="flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium hover:bg-accent"
              >
                <Download className="size-3.5" />
                CSV
              </button>
            </div>

            <div className="ocean-card overflow-hidden rounded-2xl">
              <div className="border-b border-border px-5 py-3 text-xs text-muted-foreground">
                Logs de auditoria isolados para <strong>{activeOrganization.tradeName}</strong>{" "}
                (incluindo acessos de suporte administrativo da agência e ações LGPD).
              </div>
              {filteredAuditLogs.length === 0 ? (
                <p className="p-8 text-center text-sm text-muted-foreground">
                  Nenhum evento auditado encontrado para este filtro.
                </p>
              ) : (
                <div className="divide-y divide-border">
                  {filteredAuditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-col gap-1 px-5 py-3.5 transition-colors hover:bg-accent/15 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium">{log.summary}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <span>
                            {log.actorName} ({ROLE_LABELS[log.actorRole]})
                          </span>
                          <code className="rounded-full bg-secondary px-2 py-0.5 text-[10px] text-foreground/80">
                            {log.action}
                          </code>
                        </div>
                      </div>
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                        {formatDateTime(log.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Convidar usuário</DialogTitle>
            <DialogDescription>
              O usuário receberá acesso exclusivo a {activeOrganization.tradeName}.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleInvite} className="space-y-3 py-2">
            <Field label="Nome completo *">
              <input
                required
                value={invName}
                onChange={(e) => setInvName(e.target.value)}
                placeholder="Ex.: Camila Ferreira"
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm outline-hidden focus:border-ring"
              />
            </Field>
            <Field label="E-mail corporativo *">
              <input
                required
                type="email"
                value={invEmail}
                onChange={(e) => setInvEmail(e.target.value)}
                placeholder="camila@empresa.com.br"
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm outline-hidden focus:border-ring"
              />
            </Field>
            <Field label="Departamento">
              <input
                value={invDepartment}
                onChange={(e) => setInvDepartment(e.target.value)}
                placeholder="Ex.: Comercial, Atendimento"
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm outline-hidden focus:border-ring"
              />
            </Field>
            <Field label="Papel (RBAC)">
              <select
                value={invRole}
                onChange={(e) => setInvRole(e.target.value as OrgRoleCode)}
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm outline-hidden focus:border-ring"
              >
                {ORG_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </Field>
            {invError && (
              <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {invError}
              </p>
            )}
            <DialogFooter className="pt-2">
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                className="h-9 rounded-full border border-border px-4 text-sm hover:bg-accent"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="pill-primary h-9 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
              >
                Enviar convite
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {editingModulesMember && (
        <MemberModulesDialog
          member={editingModulesMember}
          onClose={() => setEditingModulesMember(null)}
          onSave={(mods) => {
            changeMemberModules(editingModulesMember.id, mods);
            setEditingModulesMember(null);
          }}
        />
      )}
    </>
  );
}

function MemberModulesDialog({
  member,
  onClose,
  onSave,
}: {
  member: Membership;
  onClose: () => void;
  onSave: (modules: ModuleKey[] | undefined) => void;
}) {
  const [customEnabled, setCustomEnabled] = useState(
    Boolean(member.allowedModules && member.allowedModules.length > 0),
  );
  const [selected, setSelected] = useState<ModuleKey[]>(
    member.allowedModules && member.allowedModules.length > 0
      ? member.allowedModules
      : ["painel", "crm", "atendimento", "tarefas"],
  );

  const toggle = (key: ModuleKey) => {
    setSelected((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Permissões granulares · {member.name}</DialogTitle>
          <DialogDescription>
            Restrinja os módulos acessíveis por departamento/usuário além do papel RBAC padrão (
            {ROLE_LABELS[member.role]}).
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="flex items-center justify-between rounded-xl border border-border bg-sidebar p-3 text-xs">
            <span>Sobrescrever módulos do papel padrão</span>
            <Switch checked={customEnabled} onCheckedChange={setCustomEnabled} />
          </div>
          {customEnabled && (
            <div className="grid grid-cols-2 gap-2">
              {CONFIGURABLE_MODULES.map((m) => {
                const isSelected = selected.includes(m.key);
                return (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => toggle(m.key)}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors ${
                      isSelected
                        ? "border-primary/50 bg-primary/15 text-primary"
                        : "border-border bg-card text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <span>{m.label}</span>
                    {isSelected && <Check className="size-3.5" />}
                  </button>
                );
              })}
            </div>
          )}
          <DialogFooter>
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-full border border-border px-4 text-sm hover:bg-accent"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => onSave(customEnabled ? selected : undefined)}
              className="pill-primary h-9 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              Salvar permissões
            </button>
          </DialogFooter>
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
    <label className={`block space-y-1.5 ${className}`}>
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
