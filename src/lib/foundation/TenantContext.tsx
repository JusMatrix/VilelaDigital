import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { CLOUD_HYDRATED_EVENT, runWithoutCloudEcho } from "@/lib/supabase/cloudBridge";
import { canAccessModule, hasPermission, ROLE_LABELS } from "./rbac";
import {
  addExtraAiQuota,
  appendAuditLog,
  createInitialFoundationState,
  createOrganization,
  createPlan,
  DEFAULT_AGENCY_SETTINGS,
  getAccessibleOrganizations,
  getOrganizationMembers,
  getScopedAuditLogs,
  getUserRoleInOrg,
  inviteMember,
  loadFoundationState,
  revokeMember,
  saveFoundationState,
  setOrganizationStatus,
  toggleImplementationStep,
  updateAgencySettings,
  updateMemberModules,
  updateMemberRole,
  updateOrganization,
  updatePlanLimits,
  type ActorContext,
  type CreateOrganizationInput,
  type InviteMemberInput,
} from "./store";
import type {
  AgencySettings,
  AuditLog,
  FoundationState,
  Membership,
  ModuleKey,
  Organization,
  OrganizationStatus,
  OrgRoleCode,
  Permission,
  Plan,
  PlanCode,
  RoleCode,
  SessionUser,
  TenantScope,
} from "./types";

interface TenantContextValue {
  state: FoundationState;
  user: SessionUser | null;
  scope: TenantScope;
  activeOrganization: Organization | null;
  activePlan: Plan | null;
  accessibleOrganizations: Organization[];
  effectiveRole: RoleCode;
  isImpersonating: boolean;
  activeOrgMembers: Membership[];
  scopedAuditLogs: AuditLog[];
  can: (permission: Permission) => boolean;
  canAccess: (module: ModuleKey) => boolean;
  loginWithEmail: (email: string) => { ok: boolean; error?: string };
  switchDemoUser: (userId: string) => void;
  logout: () => void;
  enterAgencyMode: () => void;
  selectOrganization: (orgId: string) => void;
  createOrg: (input: CreateOrganizationInput) => Organization | null;
  updateOrg: (orgId: string, patch: Parameters<typeof updateOrganization>[2]) => void;
  changeOrgStatus: (orgId: string, status: OrganizationStatus) => void;
  grantExtraQuota: (orgId: string, extraExecutions: number) => void;
  toggleImplStep: (orgId: string, stepId: string) => void;
  addPlan: (input: Parameters<typeof createPlan>[1]) => { ok: boolean; error?: string };
  savePlanLimits: (code: PlanCode, patch: Parameters<typeof updatePlanLimits>[2]) => void;
  agencySettings: AgencySettings;
  saveAgencySettings: (patch: Partial<AgencySettings>) => void;
  inviteOrgMember: (input: InviteMemberInput) => { ok: boolean; error?: string };
  changeMemberRole: (membershipId: string, role: OrgRoleCode) => void;
  changeMemberModules: (membershipId: string, modules: ModuleKey[] | undefined) => void;
  revokeOrgMember: (membershipId: string) => void;
  recordLgpdAudit: (summary: string) => void;
  resetDemoData: () => void;
}

const TenantContext = createContext<TenantContextValue | null>(null);

export function TenantProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<FoundationState>(() => createInitialFoundationState());
  const [hydrated, setHydrated] = useState(false);
  const [userId, setUserId] = useState<string | null>("u-rodrigo");
  const [scope, setScope] = useState<TenantScope>("agency");
  const [activeOrgId, setActiveOrgId] = useState<string | null>(null);

  useEffect(() => {
    setState(loadFoundationState());
    setHydrated(true);
    const onHydrated = () => {
      runWithoutCloudEcho(() => {
        setState(loadFoundationState());
      });
    };
    window.addEventListener(CLOUD_HYDRATED_EVENT, onHydrated);
    return () => window.removeEventListener(CLOUD_HYDRATED_EVENT, onHydrated);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveFoundationState(state);
  }, [state, hydrated]);

  const user = useMemo(
    () => (userId ? (state.users.find((u) => u.id === userId) ?? null) : null),
    [state.users, userId],
  );

  const accessibleOrganizations = useMemo(
    () => (user ? getAccessibleOrganizations(state, user) : []),
    [state, user],
  );

  const activeOrganization = useMemo(() => {
    if (!user || scope === "agency") return null;
    if (activeOrgId) {
      const found = accessibleOrganizations.find((o) => o.id === activeOrgId);
      if (found) return found;
    }
    return accessibleOrganizations[0] ?? null;
  }, [user, scope, activeOrgId, accessibleOrganizations]);

  const activePlan = useMemo(() => {
    if (!activeOrganization) return null;
    return state.plans.find((p) => p.code === activeOrganization.planCode) ?? null;
  }, [activeOrganization, state.plans]);

  const effectiveRole: RoleCode = useMemo(() => {
    if (!user) return "viewer";
    return getUserRoleInOrg(state, user, activeOrganization?.id ?? null);
  }, [state, user, activeOrganization]);

  const isImpersonating = Boolean(
    user?.isSuperadmin && scope === "organization" && activeOrganization !== null,
  );

  const actor: ActorContext | null = useMemo(() => {
    if (!user) return null;
    return { id: user.id, name: user.name, role: effectiveRole };
  }, [user, effectiveRole]);

  const activeOrgMembers = useMemo(
    () => (activeOrganization ? getOrganizationMembers(state, activeOrganization.id) : []),
    [state, activeOrganization],
  );

  const scopedAuditLogs = useMemo(
    () => getScopedAuditLogs(state, scope, activeOrganization?.id ?? null, effectiveRole),
    [state, scope, activeOrganization, effectiveRole],
  );

  const can = useCallback(
    (permission: Permission) => hasPermission(effectiveRole, permission),
    [effectiveRole],
  );

  const currentUserMembership = useMemo(() => {
    if (!user || !activeOrganization) return null;
    return (
      state.memberships.find(
        (m) =>
          m.organizationId === activeOrganization.id &&
          m.userId === user.id &&
          m.status === "active",
      ) ?? null
    );
  }, [state.memberships, user, activeOrganization]);

  const canAccess = useCallback(
    (module: ModuleKey) => {
      if (!canAccessModule(effectiveRole, scope, module, activePlan?.modules)) return false;
      if (
        scope === "organization" &&
        effectiveRole !== "superadmin" &&
        currentUserMembership?.allowedModules &&
        currentUserMembership.allowedModules.length > 0
      ) {
        return currentUserMembership.allowedModules.includes(module);
      }
      return true;
    },
    [effectiveRole, scope, activePlan, currentUserMembership],
  );

  const loginWithEmail = useCallback(
    (email: string): { ok: boolean; error?: string } => {
      const normalized = email.trim().toLowerCase();
      const found = state.users.find((u) => u.email.toLowerCase() === normalized);
      if (!found) {
        return {
          ok: false,
          error: "Usuário não encontrado. No MVP, o cadastro de empresas é assistido pela agência.",
        };
      }
      const orgs = getAccessibleOrganizations(state, found);
      if (!found.isSuperadmin && orgs.length === 0) {
        return {
          ok: false,
          error: "Acesso indisponível: sua empresa está suspensa ou sem vínculo ativo.",
        };
      }

      setUserId(found.id);
      if (found.isSuperadmin) {
        setScope("agency");
        setActiveOrgId(null);
      } else {
        setScope("organization");
        setActiveOrgId(orgs[0]?.id ?? null);
      }

      setState((prev) =>
        appendAuditLog(prev, {
          organizationId: found.isSuperadmin ? null : (orgs[0]?.id ?? null),
          actorId: found.id,
          actorName: found.name,
          actorRole: found.isSuperadmin
            ? "superadmin"
            : getUserRoleInOrg(prev, found, orgs[0]?.id ?? null),
          action: "auth.login",
          targetType: "auth",
          targetId: found.id,
          summary: `${found.name} iniciou sessão na plataforma.`,
        }),
      );
      toast.success(`Bem-vindo(a), ${found.name}`);
      return { ok: true };
    },
    [state],
  );

  const switchDemoUser = useCallback(
    (targetUserId: string) => {
      const found = state.users.find((u) => u.id === targetUserId);
      if (!found) return;
      const orgs = getAccessibleOrganizations(state, found);
      if (!found.isSuperadmin && orgs.length === 0) {
        toast.error("Esta conta pertence a uma empresa suspensa ou sem acesso ativo.");
        return;
      }
      setUserId(found.id);
      if (found.isSuperadmin) {
        setScope("agency");
        setActiveOrgId(null);
        toast.success(`Sessão alterada para ${found.name} (Superadministrador)`);
      } else {
        const nextOrg = orgs[0] ?? null;
        setScope("organization");
        setActiveOrgId(nextOrg?.id ?? null);
        const role = getUserRoleInOrg(state, found, nextOrg?.id ?? null);
        toast.success(`Sessão alterada para ${found.name} (${ROLE_LABELS[role]})`);
      }
    },
    [state],
  );

  const logout = useCallback(() => {
    if (actor) {
      setState((prev) =>
        appendAuditLog(prev, {
          organizationId: activeOrganization?.id ?? null,
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          action: "auth.logout",
          targetType: "auth",
          targetId: actor.id,
          summary: `${actor.name} encerrou a sessão.`,
        }),
      );
    }
    setUserId(null);
    toast("Sessão encerrada");
  }, [actor, activeOrganization]);

  const enterAgencyMode = useCallback(() => {
    if (!user?.isSuperadmin || !actor) return;
    if (isImpersonating && activeOrganization) {
      setState((prev) =>
        appendAuditLog(prev, {
          organizationId: activeOrganization.id,
          actorId: actor.id,
          actorName: actor.name,
          actorRole: "superadmin",
          action: "impersonation.ended",
          targetType: "impersonation",
          targetId: activeOrganization.id,
          summary: `${actor.name} encerrou modo suporte administrativo em ${activeOrganization.tradeName}.`,
        }),
      );
    }
    setScope("agency");
    setActiveOrgId(null);
    toast.success("Retornou ao Modo Agência (visão global)");
  }, [user, actor, isImpersonating, activeOrganization]);

  const selectOrganization = useCallback(
    (orgId: string) => {
      if (!user || !actor) return;
      const target = accessibleOrganizations.find((o) => o.id === orgId);
      if (!target) {
        toast.error("Você não tem permissão para acessar esta empresa.");
        return;
      }
      setScope("organization");
      setActiveOrgId(target.id);

      if (user.isSuperadmin) {
        setState((prev) =>
          appendAuditLog(prev, {
            organizationId: target.id,
            actorId: actor.id,
            actorName: actor.name,
            actorRole: "superadmin",
            action: "impersonation.started",
            targetType: "impersonation",
            targetId: target.id,
            summary: `${actor.name} acessou ${target.tradeName} em modo suporte administrativo (auditado).`,
          }),
        );
        toast.success(`Modo suporte ativo em ${target.tradeName} (sessão auditada)`);
      } else {
        toast.success(`Empresa ativa: ${target.tradeName}`);
      }
    },
    [user, actor, accessibleOrganizations],
  );

  const createOrg = useCallback(
    (input: CreateOrganizationInput): Organization | null => {
      if (!actor || !hasPermission(actor.role, "agency:manage_orgs")) {
        toast.error("Sem permissão para cadastrar empresas.");
        return null;
      }
      let created: Organization | null = null;
      setState((prev) => {
        const res = createOrganization(prev, input, actor);
        created = res.organization;
        return res.state;
      });
      toast.success(`Empresa ${input.tradeName} cadastrada (onboarding assistido)`);
      return created;
    },
    [actor],
  );

  const updateOrg = useCallback(
    (orgId: string, patch: Parameters<typeof updateOrganization>[2]) => {
      if (!actor || !hasPermission(actor.role, "org:manage_settings")) {
        toast.error("Sem permissão para editar dados da empresa.");
        return;
      }
      setState((prev) => updateOrganization(prev, orgId, patch, actor));
      toast.success("Dados da empresa atualizados");
    },
    [actor],
  );

  const changeOrgStatus = useCallback(
    (orgId: string, status: OrganizationStatus) => {
      if (!actor || !hasPermission(actor.role, "agency:manage_orgs")) {
        toast.error("Sem permissão para alterar status da empresa.");
        return;
      }
      setState((prev) => setOrganizationStatus(prev, orgId, status, actor));
      toast.success(
        status === "suspenso"
          ? "Empresa suspensa — acessos e agentes pausados"
          : "Status da empresa atualizado",
      );
    },
    [actor],
  );

  const grantExtraQuota = useCallback(
    (orgId: string, extraExecutions: number) => {
      if (!actor || !hasPermission(actor.role, "agency:manage_orgs")) {
        toast.error("Sem permissão para adicionar cota extra.");
        return;
      }
      setState((prev) => addExtraAiQuota(prev, orgId, extraExecutions, actor));
      toast.success(`+${extraExecutions.toLocaleString("pt-BR")} execuções adicionadas à cota`);
    },
    [actor],
  );

  const toggleImplStep = useCallback(
    (orgId: string, stepId: string) => {
      if (!actor || !hasPermission(actor.role, "agency:manage_orgs")) return;
      setState((prev) => toggleImplementationStep(prev, orgId, stepId, actor));
    },
    [actor],
  );

  const addPlan = useCallback(
    (input: Parameters<typeof createPlan>[1]): { ok: boolean; error?: string } => {
      if (!actor || !hasPermission(actor.role, "agency:manage_plans")) {
        return { ok: false, error: "Sem permissão para criar planos." };
      }
      const res = createPlan(state, input, actor);
      if (res.error) return { ok: false, error: res.error };
      setState(res.state);
      toast.success(`Plano "${input.name}" criado com sucesso`);
      return { ok: true };
    },
    [actor, state],
  );

  const savePlanLimits = useCallback(
    (code: PlanCode, patch: Parameters<typeof updatePlanLimits>[2]) => {
      if (!actor || !hasPermission(actor.role, "agency:manage_plans")) {
        toast.error("Sem permissão para editar planos.");
        return;
      }
      setState((prev) => updatePlanLimits(prev, code, patch, actor));
      toast.success("Limites do plano atualizados");
    },
    [actor],
  );

  const saveAgencySettings = useCallback(
    (patch: Partial<AgencySettings>) => {
      if (!actor || !hasPermission(actor.role, "agency:manage_orgs")) {
        toast.error("Sem permissão para alterar configurações globais.");
        return;
      }
      setState((prev) => updateAgencySettings(prev, patch, actor));
      toast.success("Configurações gerais da agência salvas");
    },
    [actor],
  );

  const changeMemberModules = useCallback(
    (membershipId: string, modules: ModuleKey[] | undefined) => {
      if (!actor || !hasPermission(actor.role, "org:manage_users")) return;
      setState((prev) => updateMemberModules(prev, membershipId, modules, actor));
      toast.success("Permissões granulares de módulos atualizadas");
    },
    [actor],
  );

  const recordLgpdAudit = useCallback(
    (summary: string) => {
      if (!actor) return;
      setState((prev) =>
        appendAuditLog(prev, {
          organizationId: activeOrganization?.id ?? null,
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          action: "lgpd.data_subject_request",
          targetType: "lgpd",
          targetId: activeOrganization?.id ?? null,
          summary,
        }),
      );
    },
    [actor, activeOrganization],
  );

  const inviteOrgMember = useCallback(
    (input: InviteMemberInput): { ok: boolean; error?: string } => {
      if (!actor || !hasPermission(actor.role, "org:manage_users")) {
        return { ok: false, error: "Sem permissão para convidar usuários." };
      }
      const res = inviteMember(state, input, actor);
      if (res.error) {
        return { ok: false, error: res.error };
      }
      setState(res.state);
      toast.success(`Convite enviado para ${input.email}`);
      return { ok: true };
    },
    [actor, state],
  );

  const changeMemberRole = useCallback(
    (membershipId: string, role: OrgRoleCode) => {
      if (!actor || !hasPermission(actor.role, "org:manage_users")) {
        toast.error("Sem permissão para alterar papéis.");
        return;
      }
      setState((prev) => updateMemberRole(prev, membershipId, role, actor));
      toast.success(`Papel atualizado para ${ROLE_LABELS[role]}`);
    },
    [actor],
  );

  const revokeOrgMember = useCallback(
    (membershipId: string) => {
      if (!actor || !hasPermission(actor.role, "org:manage_users")) {
        toast.error("Sem permissão para revogar acessos.");
        return;
      }
      setState((prev) => revokeMember(prev, membershipId, actor));
      toast.success("Acesso revogado com registro em auditoria");
    },
    [actor],
  );

  const resetDemoData = useCallback(() => {
    const fresh = createInitialFoundationState();
    setState(fresh);
    setUserId("u-rodrigo");
    setScope("agency");
    setActiveOrgId(null);
    toast.success("Dados de demonstração restaurados");
  }, []);

  const value: TenantContextValue = {
    state,
    user,
    scope,
    activeOrganization,
    activePlan,
    accessibleOrganizations,
    effectiveRole,
    isImpersonating,
    activeOrgMembers,
    scopedAuditLogs,
    can,
    canAccess,
    loginWithEmail,
    switchDemoUser,
    logout,
    enterAgencyMode,
    selectOrganization,
    createOrg,
    updateOrg,
    changeOrgStatus,
    grantExtraQuota,
    toggleImplStep,
    addPlan,
    savePlanLimits,
    agencySettings: state.agencySettings ?? DEFAULT_AGENCY_SETTINGS,
    saveAgencySettings,
    inviteOrgMember,
    changeMemberRole,
    changeMemberModules,
    revokeOrgMember,
    recordLgpdAudit,
    resetDemoData,
  };

  return <TenantContext.Provider value={value}>{children}</TenantContext.Provider>;
}

export function useTenant() {
  const ctx = useContext(TenantContext);
  if (!ctx) {
    throw new Error("useTenant deve ser utilizado dentro de TenantProvider");
  }
  return ctx;
}
