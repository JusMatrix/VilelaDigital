import type {
  ModuleKey,
  OrganizationStatus,
  OrgRoleCode,
  Permission,
  RoleCode,
  TenantScope,
} from "./types";

export const ROLE_LABELS: Record<RoleCode, string> = {
  superadmin: "Superadministrador",
  org_admin: "Administrador da empresa",
  manager: "Gestor",
  operator: "Operador",
  viewer: "Visualizador",
};

export const ROLE_DESCRIPTIONS: Record<RoleCode, string> = {
  superadmin: "Acesso global à agência, empresas, planos e suporte auditado.",
  org_admin: "Administra usuários, integrações, agentes, limites e configurações da empresa.",
  manager: "Gerencia CRM, atendimento, agentes, automações, tarefas e relatórios.",
  operator: "Opera conversas, atualiza oportunidades e executa tarefas atribuídas.",
  viewer: "Somente leitura em dashboards e relatórios autorizados.",
};

export const ORG_ROLES: OrgRoleCode[] = ["org_admin", "manager", "operator", "viewer"];

export const STATUS_LABELS: Record<OrganizationStatus, string> = {
  prospect: "Prospect",
  em_negociacao: "Em negociação",
  implantacao: "Implantação",
  ativo: "Ativo",
  suspenso: "Suspenso",
  cancelado: "Cancelado",
};

export const STATUS_STYLES: Record<OrganizationStatus, string> = {
  prospect: "bg-secondary text-muted-foreground",
  em_negociacao: "bg-primary/15 text-primary",
  implantacao: "bg-warning/15 text-warning",
  ativo: "bg-success/15 text-success",
  suspenso: "bg-destructive/15 text-destructive",
  cancelado: "bg-secondary text-muted-foreground line-through",
};

const ALL_ORG_PERMISSIONS: Permission[] = [
  "org:view_dashboard",
  "org:manage_settings",
  "org:manage_users",
  "org:view_audit",
  "crm:view",
  "crm:write",
  "inbox:view",
  "inbox:reply",
  "agents:view",
  "agents:manage",
  "automations:view",
  "automations:manage",
  "tasks:view",
  "tasks:write",
  "integrations:manage",
  "reports:view",
];

export const ROLE_PERMISSIONS: Record<RoleCode, readonly Permission[]> = {
  superadmin: [
    "agency:view",
    "agency:manage_orgs",
    "agency:manage_plans",
    "agency:impersonate",
    ...ALL_ORG_PERMISSIONS,
  ],
  org_admin: ALL_ORG_PERMISSIONS,
  manager: [
    "org:view_dashboard",
    "crm:view",
    "crm:write",
    "inbox:view",
    "inbox:reply",
    "agents:view",
    "agents:manage",
    "automations:view",
    "automations:manage",
    "tasks:view",
    "tasks:write",
    "reports:view",
  ],
  operator: [
    "org:view_dashboard",
    "crm:view",
    "crm:write",
    "inbox:view",
    "inbox:reply",
    "tasks:view",
    "tasks:write",
  ],
  viewer: ["org:view_dashboard", "crm:view", "inbox:view", "agents:view", "reports:view"],
};

export function hasPermission(role: RoleCode, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

const MODULE_PERMISSION: Record<ModuleKey, Permission> = {
  painel: "org:view_dashboard",
  empresas: "agency:manage_orgs",
  crm: "crm:view",
  atendimento: "inbox:view",
  agentes: "agents:view",
  automacoes: "automations:view",
  marketing: "reports:view",
  inteligencia: "reports:view",
  tarefas: "tasks:view",
  integracoes: "integrations:manage",
  relatorios: "reports:view",
  configuracoes: "org:manage_settings",
};

export function canAccessModule(
  role: RoleCode,
  scope: TenantScope,
  module: ModuleKey,
  planModules?: readonly ModuleKey[],
): boolean {
  if (scope === "agency") {
    if (role !== "superadmin") return false;
    return module === "painel" || module === "empresas" || module === "relatorios";
  }

  if (module === "empresas") {
    return role === "superadmin";
  }

  if (planModules && !planModules.includes(module)) {
    return false;
  }

  return hasPermission(role, MODULE_PERMISSION[module]);
}

export interface QuotaStatus {
  used: number;
  limit: number;
  percent: number;
  level: "ok" | "warning_80" | "blocked_100";
}

/**
 * PRD v1.1 §17.2:
 * - >= 80% e < 100%: alerta preventivo (warning_80)
 * - >= 100%: pausa automática dos agentes + transbordo para humano (blocked_100)
 */
export function getQuotaStatus(used: number, limit: number): QuotaStatus {
  if (limit <= 0) {
    return { used, limit, percent: 100, level: "blocked_100" };
  }
  const percent = Math.min(999, Math.round((used / limit) * 100));
  if (percent >= 100) {
    return { used, limit, percent, level: "blocked_100" };
  }
  if (percent >= 80) {
    return { used, limit, percent, level: "warning_80" };
  }
  return { used, limit, percent, level: "ok" };
}
