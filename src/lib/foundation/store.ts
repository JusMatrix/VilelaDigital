import { notifyCloudModuleChange } from "@/lib/supabase/cloudBridge";
import type {
  AgencySettings,
  AuditLog,
  FoundationState,
  ImplementationStep,
  Membership,
  ModuleKey,
  Organization,
  OrganizationStatus,
  OrgRoleCode,
  Plan,
  PlanCode,
  RoleCode,
  SessionUser,
  TenantScope,
} from "./types";

const STORAGE_KEY = "ecossistema_ia.foundation.v1";

export interface ActorContext {
  id: string;
  name: string;
  role: RoleCode;
}

export function makeInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 0);
  if (parts.length === 0) return "IA";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

/**
 * Validates Brazilian CNPJ (accepts empty when optional, otherwise checks 14 digits + check digits).
 */
export function isValidCnpj(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length !== 14 || /^(\d)\1{13}$/.test(digits)) return false;

  const calcDigit = (base: string, weights: number[]) => {
    const sum = weights.reduce((acc, w, i) => acc + Number(base[i]) * w, 0);
    const mod = sum % 11;
    return mod < 2 ? 0 : 11 - mod;
  };

  const d1 = calcDigit(digits, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = calcDigit(digits, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return Number(digits[12]) === d1 && Number(digits[13]) === d2;
}

function defaultImplementationSteps(doneCount = 1): ImplementationStep[] {
  const labels = [
    "Setup da empresa e usuários iniciais",
    "Conexão WhatsApp Cloud API (Meta)",
    "Base de conhecimento (RAG) e FAQs",
    "Validação em Sandbox (SDR + Atendimento)",
    "Go-Live assistido e monitoramento",
  ];
  return labels.map((label, idx) => ({
    id: `step-${idx + 1}`,
    label,
    done: idx < doneCount,
  }));
}

export function createInitialFoundationState(): FoundationState {
  const plans: Plan[] = [
    {
      code: "essencial",
      name: "Essencial",
      description: "Pequenas operações iniciando com CRM, atendimento e 1 agente ativo.",
      monthlyPriceBrl: 990,
      maxUsers: 5,
      maxAgents: 1,
      maxKbDocs: 20,
      maxAutomations: 5,
      monthlyAiExecutions: 2000,
      maxMessagesPerMonth: 5000,
      maxStorageMb: 512,
      maxIntegrations: 2,
      modules: [
        "painel",
        "crm",
        "atendimento",
        "agentes",
        "automacoes",
        "tarefas",
        "integracoes",
        "relatorios",
        "configuracoes",
      ],
    },
    {
      code: "profissional",
      name: "Profissional",
      description: "Operação comercial e atendimento integrados com até 3 agentes ativos.",
      monthlyPriceBrl: 2190,
      maxUsers: 15,
      maxAgents: 3,
      maxKbDocs: 100,
      maxAutomations: 20,
      monthlyAiExecutions: 10000,
      maxMessagesPerMonth: 25000,
      maxStorageMb: 2048,
      maxIntegrations: 5,
      modules: [
        "painel",
        "crm",
        "atendimento",
        "agentes",
        "automacoes",
        "marketing",
        "inteligencia",
        "tarefas",
        "integracoes",
        "relatorios",
        "configuracoes",
      ],
    },
    {
      code: "gestao",
      name: "Gestão",
      description:
        "Múltiplos departamentos, alta escala, automações avançadas e relatórios completos.",
      monthlyPriceBrl: 4490,
      maxUsers: 50,
      maxAgents: 10,
      maxKbDocs: 500,
      maxAutomations: 100,
      monthlyAiExecutions: 35000,
      maxMessagesPerMonth: 100000,
      maxStorageMb: 10240,
      maxIntegrations: 20,
      modules: [
        "painel",
        "crm",
        "atendimento",
        "agentes",
        "automacoes",
        "marketing",
        "inteligencia",
        "tarefas",
        "integracoes",
        "relatorios",
        "configuracoes",
      ],
    },
  ];

  const users: SessionUser[] = [
    {
      id: "u-rodrigo",
      name: "Rodrigo Vasconcelos",
      email: "rodrigo@ecossistemaia.com.br",
      initials: "RV",
      isSuperadmin: true,
    },
    {
      id: "u-ana",
      name: "Ana Ribeiro",
      email: "ana@clinicavidaplena.com.br",
      initials: "AR",
      isSuperadmin: false,
    },
    {
      id: "u-marina",
      name: "Marina Costa",
      email: "marina@clinicavidaplena.com.br",
      initials: "MC",
      isSuperadmin: false,
    },
    {
      id: "u-rafael",
      name: "Rafael Souza",
      email: "rafael@clinicavidaplena.com.br",
      initials: "RS",
      isSuperadmin: false,
    },
    {
      id: "u-carlos",
      name: "Carlos Mendes",
      email: "carlos@farmaciabemestar.com.br",
      initials: "CM",
      isSuperadmin: false,
    },
  ];

  const organizations: Organization[] = [
    {
      id: "org-vida-plena",
      initials: "CV",
      legalName: "Vida Plena Serviços Médicos Ltda",
      tradeName: "Clínica Vida Plena",
      cnpj: "11.222.333/0001-81",
      segment: "Saúde e Clínicas",
      activityDescription: "Clínica multidisciplinar com atendimento particular e exames rápidos.",
      phone: "+55 11 98765-4321",
      email: "contato@clinicavidaplena.com.br",
      website: "https://clinicavidaplena.com.br",
      address: "Rua Oscar Freire, 1240 — Jardins, São Paulo/SP",
      ownerName: "Ana Ribeiro",
      timezone: "America/Sao_Paulo",
      businessHours: "Seg a Sáb, 08h às 19h",
      planCode: "profissional",
      extraAiExecutions: 0,
      usedAiExecutions: 8420,
      activeAgentsCount: 3,
      status: "ativo",
      contractedAt: "2026-08-14",
      notes: "Operação com Agente SDR e Atendimento conectados ao WhatsApp oficial.",
      implementationOwner: "Rodrigo Vasconcelos",
      implementationDueDate: "2026-08-29",
      implementationBlockers: "",
      implementationSteps: defaultImplementationSteps(5),
      createdAt: "2026-08-14T12:00:00.000Z",
    },
    {
      id: "org-bem-estar",
      initials: "FB",
      legalName: "Bem Estar Comércio Farmacêutico Ltda",
      tradeName: "Farmácia Bem Estar",
      cnpj: "11.444.777/0001-61",
      segment: "Varejo Farmacêutico",
      activityDescription: "Farmácia com delivery rápido e convênios corporativos.",
      phone: "+55 11 97654-3210",
      email: "gestao@farmaciabemestar.com.br",
      website: "https://farmaciabemestar.com.br",
      address: "Av. Paulista, 810 — Bela Vista, São Paulo/SP",
      ownerName: "Carlos Mendes",
      timezone: "America/Sao_Paulo",
      businessHours: "Seg a Dom, 08h às 22h",
      planCode: "essencial",
      extraAiExecutions: 0,
      usedAiExecutions: 2000,
      activeAgentsCount: 1,
      status: "ativo",
      contractedAt: "2026-09-22",
      notes: "Atingiu 100% da cota mensal — agentes pausados com transbordo humano ativo.",
      implementationOwner: "Rodrigo Vasconcelos",
      implementationDueDate: "2026-10-06",
      implementationBlockers: "",
      implementationSteps: defaultImplementationSteps(5),
      createdAt: "2026-09-22T14:30:00.000Z",
    },
    {
      id: "org-alicerce",
      initials: "CA",
      legalName: "Alicerce Engenharia e Incorporações S.A.",
      tradeName: "Construtora Alicerce",
      cnpj: "27.865.757/0001-02",
      segment: "Construção e Imobiliário",
      activityDescription: "Incorporação de empreendimentos residenciais de médio e alto padrão.",
      phone: "+55 11 96543-2109",
      email: "ti@construtoraalicerce.com.br",
      website: "https://construtoraalicerce.com.br",
      address: "Av. Faria Lima, 3100 — Itaim Bibi, São Paulo/SP",
      ownerName: "Júlia Prado",
      timezone: "America/Sao_Paulo",
      businessHours: "Seg a Sex, 08h às 18h",
      planCode: "gestao",
      extraAiExecutions: 5000,
      usedAiExecutions: 4120,
      activeAgentsCount: 2,
      status: "implantacao",
      contractedAt: "2026-12-05",
      notes:
        "Onboarding assistido na etapa 3: validação da base de conhecimento de empreendimentos.",
      implementationOwner: "Rodrigo Vasconcelos",
      implementationDueDate: "2027-01-10",
      implementationBlockers: "Aguardando PDF final da tabela de financiamento de janeiro.",
      implementationSteps: defaultImplementationSteps(3),
      createdAt: "2026-12-05T10:15:00.000Z",
    },
    {
      id: "org-forma",
      initials: "SF",
      legalName: "Studio Forma Arquitetura Ltda",
      tradeName: "Studio Forma",
      cnpj: "04.252.011/0001-10",
      segment: "Arquitetura e Design",
      activityDescription: "Projetos residenciais e comerciais sob medida.",
      phone: "+55 21 99876-5432",
      email: "contato@studioforma.arq.br",
      website: "https://studioforma.arq.br",
      address: "Rua Visconde de Pirajá, 450 — Ipanema, Rio de Janeiro/RJ",
      ownerName: "Pedro Lins",
      timezone: "America/Sao_Paulo",
      businessHours: "Seg a Sex, 09h às 18h",
      planCode: "essencial",
      extraAiExecutions: 0,
      usedAiExecutions: 320,
      activeAgentsCount: 0,
      status: "suspenso",
      contractedAt: "2026-07-01",
      notes: "Acesso suspenso temporariamente a pedido do cliente durante reestruturação.",
      implementationOwner: "Rodrigo Vasconcelos",
      implementationDueDate: "2026-07-15",
      implementationBlockers: "",
      implementationSteps: defaultImplementationSteps(5),
      createdAt: "2026-07-01T09:00:00.000Z",
    },
  ];

  const memberships: Membership[] = [
    {
      id: "mem-1",
      organizationId: "org-vida-plena",
      userId: "u-ana",
      name: "Ana Ribeiro",
      email: "ana@clinicavidaplena.com.br",
      role: "org_admin",
      department: "Diretoria",
      status: "active",
      createdAt: "2026-08-14T12:05:00.000Z",
    },
    {
      id: "mem-2",
      organizationId: "org-vida-plena",
      userId: "u-marina",
      name: "Marina Costa",
      email: "marina@clinicavidaplena.com.br",
      role: "manager",
      department: "Comercial",
      status: "active",
      createdAt: "2026-08-15T09:30:00.000Z",
    },
    {
      id: "mem-3",
      organizationId: "org-vida-plena",
      userId: "u-rafael",
      name: "Rafael Souza",
      email: "rafael@clinicavidaplena.com.br",
      role: "operator",
      department: "Atendimento",
      status: "active",
      createdAt: "2026-08-16T11:10:00.000Z",
    },
    {
      id: "mem-4",
      organizationId: "org-vida-plena",
      userId: null,
      name: "Fernanda Luz",
      email: "fernanda@clinicavidaplena.com.br",
      role: "viewer",
      department: "Financeiro",
      status: "invited",
      createdAt: "2026-11-20T16:45:00.000Z",
    },
    {
      id: "mem-5",
      organizationId: "org-bem-estar",
      userId: "u-carlos",
      name: "Carlos Mendes",
      email: "carlos@farmaciabemestar.com.br",
      role: "org_admin",
      department: "Operações",
      status: "active",
      createdAt: "2026-09-22T14:40:00.000Z",
    },
    {
      id: "mem-6",
      organizationId: "org-alicerce",
      userId: null,
      name: "Júlia Prado",
      email: "julia@construtoraalicerce.com.br",
      role: "org_admin",
      department: "Comercial",
      status: "invited",
      createdAt: "2026-11-05T10:20:00.000Z",
    },
  ];

  const auditLogs: AuditLog[] = [
    {
      id: "aud-1",
      organizationId: "org-bem-estar",
      actorId: "system",
      actorName: "Monitor de Cota IA",
      actorRole: "superadmin",
      action: "quota.reached_100",
      targetType: "organization",
      targetId: "org-bem-estar",
      summary:
        "Farmácia Bem Estar atingiu 100% da cota mensal (2.000/2.000). Agentes pausados com transbordo humano.",
      createdAt: "2026-11-29T18:10:00.000Z",
    },
    {
      id: "aud-2",
      organizationId: "org-vida-plena",
      actorId: "u-ana",
      actorName: "Ana Ribeiro",
      actorRole: "org_admin",
      action: "membership.invited",
      targetType: "membership",
      targetId: "mem-4",
      summary: "Convidou Fernanda Luz (Visualizador) para Clínica Vida Plena.",
      createdAt: "2026-11-20T16:45:00.000Z",
    },
    {
      id: "aud-3",
      organizationId: "org-alicerce",
      actorId: "u-rodrigo",
      actorName: "Rodrigo Vasconcelos",
      actorRole: "superadmin",
      action: "organization.created",
      targetType: "organization",
      targetId: "org-alicerce",
      summary: "Cadastrou Construtora Alicerce no plano Gestão (onboarding assistido).",
      createdAt: "2026-11-05T10:15:00.000Z",
    },
  ];

  return { plans, organizations, memberships, auditLogs, users };
}

export function loadFoundationState(): FoundationState {
  if (typeof window === "undefined") {
    return createInitialFoundationState();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialFoundationState();
    const parsed = JSON.parse(raw) as Partial<FoundationState>;
    if (!parsed.plans || !parsed.organizations || !parsed.memberships || !parsed.auditLogs) {
      return createInitialFoundationState();
    }
    return {
      plans: parsed.plans,
      organizations: parsed.organizations.map((o) => ({
        ...o,
        activityDescription: o.activityDescription ?? "",
        address: o.address ?? "",
        implementationDueDate: o.implementationDueDate ?? "",
        implementationBlockers: o.implementationBlockers ?? "",
      })),
      memberships: parsed.memberships,
      auditLogs: parsed.auditLogs,
      users: parsed.users ?? createInitialFoundationState().users,
      agencySettings: parsed.agencySettings ?? DEFAULT_AGENCY_SETTINGS,
    };
  } catch {
    return createInitialFoundationState();
  }
}

export function saveFoundationState(state: FoundationState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota/storage errors in private browsing
  }
  notifyCloudModuleChange("client_foundation", state);
}

function nextId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function appendAuditLog(
  state: FoundationState,
  entry: Omit<AuditLog, "id" | "createdAt">,
): FoundationState {
  const log: AuditLog = {
    ...entry,
    id: nextId("aud"),
    createdAt: new Date().toISOString(),
  };
  return {
    ...state,
    auditLogs: [log, ...state.auditLogs].slice(0, 200),
  };
}

export function getAccessibleOrganizations(
  state: FoundationState,
  user: SessionUser,
): Organization[] {
  if (user.isSuperadmin) {
    return state.organizations;
  }
  const activeOrgIds = new Set(
    state.memberships
      .filter((m) => m.userId === user.id && m.status === "active")
      .map((m) => m.organizationId),
  );
  return state.organizations.filter(
    (org) => activeOrgIds.has(org.id) && org.status !== "suspenso" && org.status !== "cancelado",
  );
}

export function getUserRoleInOrg(
  state: FoundationState,
  user: SessionUser,
  orgId: string | null,
): RoleCode {
  if (user.isSuperadmin) return "superadmin";
  if (!orgId) return "viewer";
  const membership = state.memberships.find(
    (m) => m.organizationId === orgId && m.userId === user.id && m.status === "active",
  );
  return membership?.role ?? "viewer";
}

export function getOrganizationMembers(state: FoundationState, orgId: string): Membership[] {
  return state.memberships.filter((m) => m.organizationId === orgId);
}

export function getScopedAuditLogs(
  state: FoundationState,
  scope: TenantScope,
  activeOrgId: string | null,
  role: RoleCode,
): AuditLog[] {
  if (scope === "agency") {
    return role === "superadmin" ? state.auditLogs : [];
  }
  if (!activeOrgId) return [];
  if (role !== "superadmin" && role !== "org_admin") return [];
  return state.auditLogs.filter((log) => log.organizationId === activeOrgId);
}

export interface CreateOrganizationInput {
  legalName: string;
  tradeName: string;
  cnpj: string;
  segment: string;
  activityDescription?: string;
  phone: string;
  email: string;
  website?: string;
  address?: string;
  ownerName: string;
  planCode: PlanCode;
  status: OrganizationStatus;
  notes?: string;
  implementationDueDate?: string;
}

export function createOrganization(
  state: FoundationState,
  input: CreateOrganizationInput,
  actor: ActorContext,
): { state: FoundationState; organization: Organization } {
  const now = new Date().toISOString();
  const orgId = nextId("org");
  const defaultDue = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const organization: Organization = {
    id: orgId,
    initials: makeInitials(input.tradeName),
    legalName: input.legalName.trim(),
    tradeName: input.tradeName.trim(),
    cnpj: input.cnpj.trim(),
    segment: input.segment.trim(),
    activityDescription: input.activityDescription?.trim() ?? "",
    phone: input.phone.trim(),
    email: input.email.trim().toLowerCase(),
    website: input.website?.trim() ?? "",
    address: input.address?.trim() ?? "",
    ownerName: input.ownerName.trim(),
    timezone: "America/Sao_Paulo",
    businessHours: "Seg a Sex, 08h às 18h",
    planCode: input.planCode,
    extraAiExecutions: 0,
    usedAiExecutions: 0,
    activeAgentsCount: 0,
    status: input.status,
    contractedAt: now.slice(0, 10),
    notes: input.notes?.trim() ?? "",
    implementationOwner: actor.name,
    implementationDueDate: input.implementationDueDate?.trim() || defaultDue,
    implementationBlockers: "",
    implementationSteps: defaultImplementationSteps(1),
    createdAt: now,
  };

  const initialMembership: Membership = {
    id: nextId("mem"),
    organizationId: orgId,
    userId: null,
    name: input.ownerName.trim(),
    email: input.email.trim().toLowerCase(),
    role: "org_admin",
    department: "Administração",
    status: "invited",
    createdAt: now,
  };

  const plan = state.plans.find((p) => p.code === input.planCode);
  const updated: FoundationState = {
    ...state,
    organizations: [organization, ...state.organizations],
    memberships: [initialMembership, ...state.memberships],
  };

  return {
    organization,
    state: appendAuditLog(updated, {
      organizationId: orgId,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: "organization.created",
      targetType: "organization",
      targetId: orgId,
      summary: `Cadastrou ${organization.tradeName} no plano ${plan?.name ?? input.planCode} (onboarding assistido).`,
    }),
  };
}

export function updateOrganization(
  state: FoundationState,
  orgId: string,
  patch: Partial<
    Pick<
      Organization,
      | "legalName"
      | "tradeName"
      | "cnpj"
      | "segment"
      | "activityDescription"
      | "phone"
      | "email"
      | "website"
      | "address"
      | "ownerName"
      | "timezone"
      | "businessHours"
      | "planCode"
      | "notes"
      | "implementationOwner"
      | "implementationDueDate"
      | "implementationBlockers"
      | "contractAttachments"
      | "implementationAttachments"
    >
  >,
  actor: ActorContext,
): FoundationState {
  const target = state.organizations.find((o) => o.id === orgId);
  if (!target) return state;
  const nextTradeName = patch.tradeName?.trim() || target.tradeName;
  const planChanged = Boolean(patch.planCode && patch.planCode !== target.planCode);
  const nextPlan = patch.planCode
    ? (state.plans.find((p) => p.code === patch.planCode)?.name ?? patch.planCode)
    : null;

  const updated: FoundationState = {
    ...state,
    organizations: state.organizations.map((o) =>
      o.id === orgId
        ? {
            ...o,
            ...patch,
            tradeName: nextTradeName,
            initials: makeInitials(nextTradeName),
          }
        : o,
    ),
  };

  return appendAuditLog(updated, {
    organizationId: orgId,
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: planChanged ? "organization.plan_changed" : "organization.updated",
    targetType: "organization",
    targetId: orgId,
    summary: planChanged
      ? `Alterou plano de ${nextTradeName} para ${nextPlan}.`
      : `Atualizou dados cadastrais de ${nextTradeName}.`,
  });
}

export function setOrganizationStatus(
  state: FoundationState,
  orgId: string,
  status: OrganizationStatus,
  actor: ActorContext,
): FoundationState {
  const target = state.organizations.find((o) => o.id === orgId);
  if (!target || target.status === status) return state;

  const updated: FoundationState = {
    ...state,
    organizations: state.organizations.map((o) => (o.id === orgId ? { ...o, status } : o)),
  };

  return appendAuditLog(updated, {
    organizationId: orgId,
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: status === "suspenso" ? "organization.suspended" : "organization.status_changed",
    targetType: "organization",
    targetId: orgId,
    summary:
      status === "suspenso"
        ? `Suspendeu acesso e agentes de ${target.tradeName}.`
        : `Alterou status de ${target.tradeName} para ${status}.`,
  });
}

export function addExtraAiQuota(
  state: FoundationState,
  orgId: string,
  extraExecutions: number,
  actor: ActorContext,
): FoundationState {
  if (extraExecutions <= 0) return state;
  const target = state.organizations.find((o) => o.id === orgId);
  if (!target) return state;

  const updated: FoundationState = {
    ...state,
    organizations: state.organizations.map((o) =>
      o.id === orgId ? { ...o, extraAiExecutions: o.extraAiExecutions + extraExecutions } : o,
    ),
  };

  return appendAuditLog(updated, {
    organizationId: orgId,
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: "quota.extra_added",
    targetType: "organization",
    targetId: orgId,
    summary: `Adicionou pacote extra de +${extraExecutions.toLocaleString("pt-BR")} execuções de IA para ${target.tradeName}.`,
  });
}

export function toggleImplementationStep(
  state: FoundationState,
  orgId: string,
  stepId: string,
  actor: ActorContext,
): FoundationState {
  const target = state.organizations.find((o) => o.id === orgId);
  if (!target) return state;
  const step = target.implementationSteps.find((s) => s.id === stepId);
  if (!step) return state;

  const nextDone = !step.done;
  const updated: FoundationState = {
    ...state,
    organizations: state.organizations.map((o) =>
      o.id === orgId
        ? {
            ...o,
            implementationSteps: o.implementationSteps.map((s) =>
              s.id === stepId ? { ...s, done: nextDone } : s,
            ),
          }
        : o,
    ),
  };

  return appendAuditLog(updated, {
    organizationId: orgId,
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: "implementation.step_updated",
    targetType: "organization",
    targetId: orgId,
    summary: `${nextDone ? "Concluiu" : "Reabriu"} etapa "${step.label}" em ${target.tradeName}.`,
  });
}

export const DEFAULT_AGENCY_SETTINGS: AgencySettings = {
  platformName: "Ecossistema IA",
  supportEmail: "suporte@ecossistemaia.com.br",
  defaultSlaHours: 8,
  lgpdRetentionDays: 365,
  lgpdDpoName: "Rodrigo Vasconcelos (DPO)",
  defaultPaymentGateway: "asaas",
};

export function createPlan(
  state: FoundationState,
  input: {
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
  },
  actor: ActorContext,
): { state: FoundationState; plan?: Plan; error?: string } {
  const code = input.name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
  if (!code) return { state, error: "Informe um nome válido para o plano." };
  if (state.plans.some((p) => p.code === code)) {
    return { state, error: `Já existe um plano com o código "${code}".` };
  }
  const plan: Plan = {
    code,
    name: input.name.trim(),
    description: input.description.trim() || "Plano personalizado da agência.",
    monthlyPriceBrl: Math.max(0, input.monthlyPriceBrl),
    maxUsers: Math.max(1, input.maxUsers),
    maxAgents: Math.max(1, input.maxAgents),
    maxKbDocs: Math.max(1, input.maxKbDocs),
    maxAutomations: Math.max(1, input.maxAutomations),
    monthlyAiExecutions: Math.max(100, input.monthlyAiExecutions),
    maxMessagesPerMonth: Math.max(500, input.maxMessagesPerMonth),
    maxStorageMb: Math.max(128, input.maxStorageMb),
    maxIntegrations: Math.max(1, input.maxIntegrations),
    modules: [
      "painel",
      "crm",
      "atendimento",
      "agentes",
      "automacoes",
      "marketing",
      "inteligencia",
      "tarefas",
      "integracoes",
      "relatorios",
      "configuracoes",
    ],
  };
  const updated: FoundationState = {
    ...state,
    plans: [...state.plans, plan],
  };
  return {
    plan,
    state: appendAuditLog(updated, {
      organizationId: null,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: "plan.created",
      targetType: "plan",
      targetId: plan.code,
      summary: `Criou novo plano comercial "${plan.name}" (R$ ${plan.monthlyPriceBrl}/mês).`,
    }),
  };
}

export function updateAgencySettings(
  state: FoundationState,
  patch: Partial<AgencySettings>,
  actor: ActorContext,
): FoundationState {
  const current = state.agencySettings ?? DEFAULT_AGENCY_SETTINGS;
  const updated: FoundationState = {
    ...state,
    agencySettings: { ...current, ...patch },
  };
  return appendAuditLog(updated, {
    organizationId: null,
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: "agency.settings_updated",
    targetType: "settings",
    targetId: "agency",
    summary: `Atualizou configurações gerais da agência (SLA padrão: ${updated.agencySettings?.defaultSlaHours}h, LGPD: ${updated.agencySettings?.lgpdRetentionDays}d).`,
  });
}

export function updateMemberModules(
  state: FoundationState,
  membershipId: string,
  allowedModules: ModuleKey[] | undefined,
  actor: ActorContext,
): FoundationState {
  const target = state.memberships.find((m) => m.id === membershipId);
  if (!target) return state;
  const updated: FoundationState = {
    ...state,
    memberships: state.memberships.map((m) =>
      m.id === membershipId ? { ...m, allowedModules } : m,
    ),
  };
  return appendAuditLog(updated, {
    organizationId: target.organizationId,
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: "membership.modules_updated",
    targetType: "membership",
    targetId: membershipId,
    summary: `Atualizou permissões granulares de módulos para ${target.name}.`,
  });
}

export function updatePlanLimits(
  state: FoundationState,
  code: PlanCode,
  patch: Partial<
    Pick<
      Plan,
      | "monthlyPriceBrl"
      | "maxUsers"
      | "maxAgents"
      | "maxKbDocs"
      | "maxAutomations"
      | "monthlyAiExecutions"
      | "maxMessagesPerMonth"
      | "maxStorageMb"
      | "maxIntegrations"
    >
  >,
  actor: ActorContext,
): FoundationState {
  const target = state.plans.find((p) => p.code === code);
  if (!target) return state;

  const updated: FoundationState = {
    ...state,
    plans: state.plans.map((p) => (p.code === code ? { ...p, ...patch } : p)),
  };

  return appendAuditLog(updated, {
    organizationId: null,
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: "plan.updated",
    targetType: "plan",
    targetId: code,
    summary: `Atualizou limites do plano ${target.name}.`,
  });
}

export interface InviteMemberInput {
  organizationId: string;
  name: string;
  email: string;
  role: OrgRoleCode;
  department: string;
}

export function inviteMember(
  state: FoundationState,
  input: InviteMemberInput,
  actor: ActorContext,
): { state: FoundationState; error?: string } {
  const normalizedEmail = input.email.trim().toLowerCase();
  const duplicate = state.memberships.find(
    (m) =>
      m.organizationId === input.organizationId &&
      m.email.toLowerCase() === normalizedEmail &&
      m.status !== "revoked",
  );
  if (duplicate) {
    return { state, error: "Este e-mail já está vinculado a esta empresa." };
  }

  const org = state.organizations.find((o) => o.id === input.organizationId);
  const plan = state.plans.find((p) => p.code === org?.planCode);
  const currentActiveCount = state.memberships.filter(
    (m) => m.organizationId === input.organizationId && m.status !== "revoked",
  ).length;
  if (plan && currentActiveCount >= plan.maxUsers) {
    return {
      state,
      error: `Limite de ${plan.maxUsers} usuários do plano ${plan.name} atingido.`,
    };
  }

  const membership: Membership = {
    id: nextId("mem"),
    organizationId: input.organizationId,
    userId: null,
    name: input.name.trim(),
    email: normalizedEmail,
    role: input.role,
    department: input.department.trim() || "Geral",
    status: "invited",
    createdAt: new Date().toISOString(),
  };

  const updated: FoundationState = {
    ...state,
    memberships: [membership, ...state.memberships],
  };

  return {
    state: appendAuditLog(updated, {
      organizationId: input.organizationId,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      action: "membership.invited",
      targetType: "membership",
      targetId: membership.id,
      summary: `Convidou ${membership.name} (${membership.email}) como ${membership.role}.`,
    }),
  };
}

export function updateMemberRole(
  state: FoundationState,
  membershipId: string,
  role: OrgRoleCode,
  actor: ActorContext,
): FoundationState {
  const target = state.memberships.find((m) => m.id === membershipId);
  if (!target || target.role === role) return state;

  const updated: FoundationState = {
    ...state,
    memberships: state.memberships.map((m) => (m.id === membershipId ? { ...m, role } : m)),
  };

  return appendAuditLog(updated, {
    organizationId: target.organizationId,
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: "membership.role_updated",
    targetType: "membership",
    targetId: membershipId,
    summary: `Alterou papel de ${target.name} de ${target.role} para ${role}.`,
  });
}

export function revokeMember(
  state: FoundationState,
  membershipId: string,
  actor: ActorContext,
): FoundationState {
  const target = state.memberships.find((m) => m.id === membershipId);
  if (!target || target.status === "revoked") return state;

  const updated: FoundationState = {
    ...state,
    memberships: state.memberships.map((m) =>
      m.id === membershipId ? { ...m, status: "revoked" } : m,
    ),
  };

  return appendAuditLog(updated, {
    organizationId: target.organizationId,
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: "membership.revoked",
    targetType: "membership",
    targetId: membershipId,
    summary: `Revogou acesso de ${target.name} (${target.email}).`,
  });
}
