import type {
  AgencyActivityLog,
  AgencyDepartment,
  AgencyModuleKey,
  AgencyOsState,
  AgencyProfile,
  AgencyRoleCode,
  AgencyRoleConfig,
  AgencyUser,
  AgencyUserStatus,
} from "./types";

import { notifyCloudModuleChange } from "@/lib/supabase/cloudBridge";

const STORAGE_KEY = "agency_os.foundation.v1";

export const AGENCY_MODULES: readonly { key: AgencyModuleKey; label: string }[] = [
  { key: "diretoria", label: "Diretoria" },
  { key: "comercial", label: "Comercial" },
  { key: "clientes", label: "Clientes" },
  { key: "operacional", label: "Operacional" },
  { key: "marketing", label: "Marketing" },
  { key: "financeiro", label: "Financeiro" },
  { key: "pessoas", label: "Pessoas" },
  { key: "ia", label: "Inteligência Artificial" },
  { key: "administracao", label: "Administração" },
];

export const DEFAULT_ROLES: AgencyRoleConfig[] = [
  {
    code: "proprietario",
    label: "Proprietário",
    description: "Visão executiva consolidada de todos os departamentos, finanças e permissões.",
    modules: [
      "diretoria",
      "comercial",
      "clientes",
      "operacional",
      "marketing",
      "financeiro",
      "pessoas",
      "ia",
      "administracao",
    ],
    canWrite: true,
    canManagePermissions: true,
  },
  {
    code: "administrador",
    label: "Administrador",
    description: "Gerencia configurações da agência, usuários, perfis, catálogo e operação.",
    modules: [
      "diretoria",
      "comercial",
      "clientes",
      "operacional",
      "marketing",
      "financeiro",
      "pessoas",
      "ia",
      "administracao",
    ],
    canWrite: true,
    canManagePermissions: true,
  },
  {
    code: "gestor_comercial",
    label: "Gestor comercial",
    description: "Coordena prospecção, CRM, propostas, contratos, metas e equipe de vendas.",
    modules: ["diretoria", "comercial", "clientes", "ia"],
    canWrite: true,
    canManagePermissions: false,
  },
  {
    code: "vendedor",
    label: "Vendedor",
    description: "Atua em leads, oportunidades atribuídas, propostas e follow-ups comerciais.",
    modules: ["comercial", "clientes"],
    canWrite: true,
    canManagePermissions: false,
  },
  {
    code: "gestor_marketing",
    label: "Gestor de marketing",
    description: "Administra marketing da agência, marketing dos clientes, campanhas e aprovações.",
    modules: ["diretoria", "marketing", "clientes", "operacional", "ia"],
    canWrite: true,
    canManagePermissions: false,
  },
  {
    code: "gestor_operacional",
    label: "Gestor operacional",
    description: "Gerencia projetos, tarefas, entregas, onboarding e capacidade da equipe.",
    modules: ["diretoria", "clientes", "operacional", "pessoas", "ia"],
    canWrite: true,
    canManagePermissions: false,
  },
  {
    code: "colaborador",
    label: "Colaborador",
    description: "Executa tarefas, projetos e entregas autorizadas com apontamento de horas.",
    modules: ["operacional", "marketing"],
    canWrite: true,
    canManagePermissions: false,
  },
  {
    code: "financeiro",
    label: "Financeiro",
    description:
      "Controla recebíveis, pagáveis, fluxo de caixa, recorrências, rentabilidade e DRE.",
    modules: ["diretoria", "financeiro", "clientes", "pessoas"],
    canWrite: true,
    canManagePermissions: false,
  },
  {
    code: "cliente",
    label: "Cliente",
    description:
      "Acesso exclusivo ao portal do cliente: entregas, aprovações, relatórios e faturas.",
    modules: ["clientes"],
    canWrite: false,
    canManagePermissions: false,
  },
];

function nextId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Formata datas ISO ou YYYY-MM-DD estritamente no padrão brasileiro DD/MM/AAAA (Princípio 13).
 */
export function formatDateBr(value: string, includeTime = false): string {
  if (!value) return "—";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split("-");
    return `${d}/${m}/${y}`;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();
  if (!includeTime) return `${dd}/${mm}/${yyyy}`;
  const hh = String(date.getHours()).padStart(2, "0");
  const min = String(date.getMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

export function createDemoAgencyOsState(): AgencyOsState {
  const agencyId = "agency-main";
  const now = "2026-12-27T10:00:00.000Z";

  const departments: AgencyDepartment[] = [
    {
      id: "dep-dir",
      agencyId,
      name: "Diretoria",
      headName: "Rodrigo Vasconcelos",
      active: true,
      createdAt: now,
    },
    {
      id: "dep-com",
      agencyId,
      name: "Comercial",
      headName: "Marina Costa",
      active: true,
      createdAt: now,
    },
    {
      id: "dep-ops",
      agencyId,
      name: "Operacional",
      headName: "Lucas Ferreira",
      active: true,
      createdAt: now,
    },
    {
      id: "dep-mkt",
      agencyId,
      name: "Marketing",
      headName: "Camila Duarte",
      active: true,
      createdAt: now,
    },
    {
      id: "dep-fin",
      agencyId,
      name: "Financeiro",
      headName: "Rafael Nogueira",
      active: true,
      createdAt: now,
    },
    {
      id: "dep-ia",
      agencyId,
      name: "Inteligência Artificial",
      headName: "Rodrigo Vasconcelos",
      active: true,
      createdAt: now,
    },
  ];

  const users: AgencyUser[] = [
    {
      id: "au-1",
      agencyId,
      name: "Rodrigo Vasconcelos",
      email: "rodrigo@agencyos.com.br",
      roleCode: "proprietario",
      departmentId: "dep-dir",
      jobTitle: "Sócio-Diretor",
      status: "ativo",
      createdAt: "2026-01-10T09:00:00.000Z",
      updatedAt: now,
    },
    {
      id: "au-2",
      agencyId,
      name: "Marina Costa",
      email: "marina@agencyos.com.br",
      roleCode: "gestor_comercial",
      departmentId: "dep-com",
      jobTitle: "Head Comercial",
      status: "ativo",
      createdAt: "2026-02-05T10:00:00.000Z",
      updatedAt: now,
    },
    {
      id: "au-3",
      agencyId,
      name: "Lucas Ferreira",
      email: "lucas@agencyos.com.br",
      roleCode: "gestor_operacional",
      departmentId: "dep-ops",
      jobTitle: "Head de Operações",
      status: "ativo",
      createdAt: "2026-03-12T11:00:00.000Z",
      updatedAt: now,
    },
    {
      id: "au-4",
      agencyId,
      name: "Camila Duarte",
      email: "camila@agencyos.com.br",
      roleCode: "gestor_marketing",
      departmentId: "dep-mkt",
      jobTitle: "Líder de Marketing",
      status: "ativo",
      createdAt: "2026-04-02T14:00:00.000Z",
      updatedAt: now,
    },
    {
      id: "au-5",
      agencyId,
      name: "Rafael Nogueira",
      email: "rafael@agencyos.com.br",
      roleCode: "financeiro",
      departmentId: "dep-fin",
      jobTitle: "Controller Financeiro",
      status: "ativo",
      createdAt: "2026-05-18T09:30:00.000Z",
      updatedAt: now,
    },
    {
      id: "au-6",
      agencyId,
      name: "Bruno Almeida",
      email: "bruno@agencyos.com.br",
      roleCode: "vendedor",
      departmentId: "dep-com",
      jobTitle: "Executivo de Contas",
      status: "ativo",
      createdAt: "2026-06-22T15:00:00.000Z",
      updatedAt: now,
    },
    {
      id: "au-7",
      agencyId,
      name: "Fernanda Lima",
      email: "fernanda@agencyos.com.br",
      roleCode: "colaborador",
      departmentId: "dep-ops",
      jobTitle: "Especialista em Automação e IA",
      status: "ativo",
      createdAt: "2026-08-01T08:30:00.000Z",
      updatedAt: now,
    },
  ];

  const activityLogs: AgencyActivityLog[] = [
    {
      id: "alog-1",
      agencyId,
      actorName: "Rodrigo Vasconcelos",
      actorRole: "proprietario",
      action: "agency.initialized",
      entityType: "agency",
      entityId: agencyId,
      summary: "Etapa 1 (Fundação Agency OS) inicializada com 9 perfis e 6 departamentos.",
      createdAt: now,
    },
  ];

  return {
    agency: {
      id: agencyId,
      name: "Agency OS",
      legalName: "Agency OS Soluções de Marketing e IA Ltda.",
      cnpj: "45.678.901/0001-23",
      email: "contato@agencyos.com.br",
      phone: "(11) 99999-0000",
      website: "https://agencyos.com.br",
      address: "Av. Paulista, 1000 · São Paulo/SP",
      primaryAccent: "orange",
      currency: "BRL",
      dateFormat: "DD/MM/YYYY",
      isDemoMode: true,
      updatedAt: now,
    },
    departments,
    roles: DEFAULT_ROLES.map((r) => ({ ...r, modules: [...r.modules] })),
    users,
    activityLogs,
  };
}

/**
 * Cria uma base limpa pronta para dados reais (Princípios 5, 15 e 16).
 */
export function createCleanAgencyOsState(
  ownerName = "Proprietário",
  ownerEmail = "admin@suaagencia.com.br",
): AgencyOsState {
  const agencyId = "agency-main";
  const now = new Date().toISOString();
  return {
    agency: {
      id: agencyId,
      name: "Agency OS",
      legalName: "",
      cnpj: "",
      email: ownerEmail,
      phone: "",
      website: "",
      address: "",
      primaryAccent: "orange",
      currency: "BRL",
      dateFormat: "DD/MM/YYYY",
      isDemoMode: false,
      updatedAt: now,
    },
    departments: [
      {
        id: "dep-dir",
        agencyId,
        name: "Diretoria",
        headName: ownerName,
        active: true,
        createdAt: now,
      },
      { id: "dep-com", agencyId, name: "Comercial", headName: "", active: true, createdAt: now },
      { id: "dep-ops", agencyId, name: "Operacional", headName: "", active: true, createdAt: now },
      { id: "dep-fin", agencyId, name: "Financeiro", headName: "", active: true, createdAt: now },
    ],
    roles: DEFAULT_ROLES.map((r) => ({ ...r, modules: [...r.modules] })),
    users: [
      {
        id: "au-owner",
        agencyId,
        name: ownerName,
        email: ownerEmail,
        roleCode: "proprietario",
        departmentId: "dep-dir",
        jobTitle: "Proprietário",
        status: "ativo",
        createdAt: now,
        updatedAt: now,
      },
    ],
    activityLogs: [
      {
        id: nextId("alog"),
        agencyId,
        actorName: ownerName,
        actorRole: "proprietario",
        action: "workspace.cleaned",
        entityType: "workspace",
        entityId: agencyId,
        summary: "Base limpa iniciada para operação com dados reais (sem dados de demonstração).",
        createdAt: now,
      },
    ],
  };
}

export function loadAgencyOsState(): AgencyOsState {
  if (typeof window === "undefined") return createDemoAgencyOsState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDemoAgencyOsState();
    const parsed = JSON.parse(raw) as Partial<AgencyOsState>;
    if (!parsed.agency || !parsed.roles || !parsed.users) {
      return createDemoAgencyOsState();
    }
    return {
      agency: parsed.agency,
      departments: parsed.departments ?? [],
      roles: parsed.roles,
      users: parsed.users,
      activityLogs: parsed.activityLogs ?? [],
    };
  } catch {
    return createDemoAgencyOsState();
  }
}

export function saveAgencyOsState(state: AgencyOsState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
  notifyCloudModuleChange("foundation", state);
}

function appendLog(
  state: AgencyOsState,
  entry: Omit<AgencyActivityLog, "id" | "agencyId" | "createdAt">,
): AgencyOsState {
  const log: AgencyActivityLog = {
    ...entry,
    id: nextId("alog"),
    agencyId: state.agency.id,
    createdAt: new Date().toISOString(),
  };
  return {
    ...state,
    activityLogs: [log, ...state.activityLogs].slice(0, 200),
  };
}

export function updateAgencyProfile(
  state: AgencyOsState,
  patch: Partial<
    Pick<
      AgencyProfile,
      | "name"
      | "legalName"
      | "cnpj"
      | "email"
      | "phone"
      | "website"
      | "address"
      | "logoDataUrl"
      | "primaryAccent"
      | "isDemoMode"
    >
  >,
  actor: { name: string; role: AgencyRoleCode },
): AgencyOsState {
  const next: AgencyOsState = {
    ...state,
    agency: {
      ...state.agency,
      ...patch,
      name: patch.name !== undefined ? patch.name.trim() || "Agency OS" : state.agency.name,
      updatedAt: new Date().toISOString(),
    },
  };
  return appendLog(next, {
    actorName: actor.name,
    actorRole: actor.role,
    action: "agency.updated",
    entityType: "agency",
    entityId: state.agency.id,
    summary: `Atualizou dados/identidade da agência "${next.agency.name}".`,
  });
}

export function createAgencyDepartment(
  state: AgencyOsState,
  input: { name: string; headName: string },
  actor: { name: string; role: AgencyRoleCode },
): { state: AgencyOsState; error?: string } {
  const name = input.name.trim();
  if (!name) return { state, error: "Informe o nome do departamento." };
  if (state.departments.some((d) => d.name.toLowerCase() === name.toLowerCase())) {
    return { state, error: `O departamento "${name}" já está cadastrado.` };
  }
  const dep: AgencyDepartment = {
    id: nextId("dep"),
    agencyId: state.agency.id,
    name,
    headName: input.headName.trim(),
    active: true,
    createdAt: new Date().toISOString(),
  };
  return {
    state: appendLog(
      { ...state, departments: [...state.departments, dep] },
      {
        actorName: actor.name,
        actorRole: actor.role,
        action: "department.created",
        entityType: "department",
        entityId: dep.id,
        summary: `Cadastrou departamento "${dep.name}".`,
      },
    ),
  };
}

export function toggleAgencyDepartment(
  state: AgencyOsState,
  departmentId: string,
  actor: { name: string; role: AgencyRoleCode },
): AgencyOsState {
  const target = state.departments.find((d) => d.id === departmentId);
  if (!target) return state;
  const nextActive = !target.active;
  return appendLog(
    {
      ...state,
      departments: state.departments.map((d) =>
        d.id === departmentId ? { ...d, active: nextActive } : d,
      ),
    },
    {
      actorName: actor.name,
      actorRole: actor.role,
      action: "department.toggled",
      entityType: "department",
      entityId: departmentId,
      summary: `${nextActive ? "Ativou" : "Arquivou"} departamento "${target.name}".`,
    },
  );
}

export function createAgencyUser(
  state: AgencyOsState,
  input: {
    name: string;
    email: string;
    roleCode: AgencyRoleCode;
    departmentId: string | null;
    jobTitle: string;
  },
  actor: { name: string; role: AgencyRoleCode },
): { state: AgencyOsState; user?: AgencyUser; error?: string } {
  const normEmail = input.email.trim().toLowerCase();
  if (!input.name.trim() || !normEmail) {
    return { state, error: "Nome e e-mail são obrigatórios." };
  }
  // Princípio 3: Evitar cadastros duplicados
  if (state.users.some((u) => u.email.toLowerCase() === normEmail)) {
    return { state, error: `Já existe um usuário cadastrado com o e-mail ${normEmail}.` };
  }
  const now = new Date().toISOString();
  const user: AgencyUser = {
    id: nextId("au"),
    agencyId: state.agency.id,
    name: input.name.trim(),
    email: normEmail,
    roleCode: input.roleCode,
    departmentId: input.departmentId,
    jobTitle: input.jobTitle.trim() || "Especialista",
    status: "ativo",
    createdAt: now,
    updatedAt: now,
  };
  return {
    user,
    state: appendLog(
      { ...state, users: [user, ...state.users] },
      {
        actorName: actor.name,
        actorRole: actor.role,
        action: "user.created",
        entityType: "user",
        entityId: user.id,
        summary: `Cadastrou usuário ${user.name} (${user.email}) com perfil ${user.roleCode}.`,
      },
    ),
  };
}

export function updateAgencyUser(
  state: AgencyOsState,
  userId: string,
  patch: Partial<
    Pick<AgencyUser, "name" | "email" | "roleCode" | "departmentId" | "jobTitle" | "status">
  >,
  actor: { name: string; role: AgencyRoleCode },
): { state: AgencyOsState; error?: string } {
  const target = state.users.find((u) => u.id === userId);
  if (!target) return { state, error: "Usuário não encontrado." };
  if (patch.email) {
    const norm = patch.email.trim().toLowerCase();
    if (state.users.some((u) => u.id !== userId && u.email.toLowerCase() === norm)) {
      return { state, error: `Já existe outro usuário com o e-mail ${norm}.` };
    }
  }
  const nextUsers = state.users.map((u) =>
    u.id === userId
      ? {
          ...u,
          ...patch,
          name: patch.name !== undefined ? patch.name.trim() || u.name : u.name,
          email: patch.email !== undefined ? patch.email.trim().toLowerCase() : u.email,
          updatedAt: new Date().toISOString(),
        }
      : u,
  );
  return {
    state: appendLog(
      { ...state, users: nextUsers },
      {
        actorName: actor.name,
        actorRole: actor.role,
        action: "user.updated",
        entityType: "user",
        entityId: userId,
        summary: `Atualizou usuário ${target.name} (${patch.status ? `status: ${patch.status}` : patch.roleCode ? `perfil: ${patch.roleCode}` : "dados cadastrais"}).`,
      },
    ),
  };
}

export function setAgencyUserStatus(
  state: AgencyOsState,
  userId: string,
  status: AgencyUserStatus,
  actor: { name: string; role: AgencyRoleCode },
): AgencyOsState {
  return updateAgencyUser(state, userId, { status }, actor).state;
}

export function updateAgencyRolePermissions(
  state: AgencyOsState,
  roleCode: AgencyRoleCode,
  patch: Partial<Pick<AgencyRoleConfig, "modules" | "canWrite" | "canManagePermissions">>,
  actor: { name: string; role: AgencyRoleCode },
): AgencyOsState {
  const target = state.roles.find((r) => r.code === roleCode);
  if (!target) return state;
  // Proteção: Proprietário sempre mantém administração e gestão de permissões
  const safeModules =
    roleCode === "proprietario" && patch.modules
      ? Array.from(new Set<AgencyModuleKey>([...patch.modules, "diretoria", "administracao"]))
      : (patch.modules ?? target.modules);
  const nextRoles = state.roles.map((r) =>
    r.code === roleCode
      ? {
          ...r,
          ...patch,
          modules: safeModules,
          canManagePermissions:
            roleCode === "proprietario"
              ? true
              : (patch.canManagePermissions ?? r.canManagePermissions),
        }
      : r,
  );
  return appendLog(
    { ...state, roles: nextRoles },
    {
      actorName: actor.name,
      actorRole: actor.role,
      action: "role.permissions_updated",
      entityType: "role",
      entityId: roleCode,
      summary: `Atualizou permissões do perfil ${target.label} (${safeModules.length} módulos liberados).`,
    },
  );
}

export function exportAgencyUsersCsv(state: AgencyOsState): string {
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const header = ["Nome", "E-mail", "Perfil", "Departamento", "Cargo", "Status", "Cadastro"].join(
    ",",
  );
  const rows = state.users.map((u) => {
    const role = state.roles.find((r) => r.code === u.roleCode)?.label ?? u.roleCode;
    const dep = state.departments.find((d) => d.id === u.departmentId)?.name ?? "—";
    return [u.name, u.email, role, dep, u.jobTitle, u.status, formatDateBr(u.createdAt)]
      .map(esc)
      .join(",");
  });
  return [header, ...rows].join("\n");
}
