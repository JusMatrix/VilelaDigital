export type PlanCode = string;

export type OrganizationStatus =
  "prospect" | "em_negociacao" | "implantacao" | "ativo" | "suspenso" | "cancelado";

export type RoleCode = "superadmin" | "org_admin" | "manager" | "operator" | "viewer";
export type OrgRoleCode = Exclude<RoleCode, "superadmin">;

export type MembershipStatus = "active" | "invited" | "revoked";

export type TenantScope = "agency" | "organization";

export type ModuleKey =
  | "painel"
  | "empresas"
  | "crm"
  | "atendimento"
  | "agentes"
  | "automacoes"
  | "marketing"
  | "inteligencia"
  | "tarefas"
  | "integracoes"
  | "relatorios"
  | "configuracoes";

export type Permission =
  | "agency:view"
  | "agency:manage_orgs"
  | "agency:manage_plans"
  | "agency:impersonate"
  | "org:view_dashboard"
  | "org:manage_settings"
  | "org:manage_users"
  | "org:view_audit"
  | "crm:view"
  | "crm:write"
  | "inbox:view"
  | "inbox:reply"
  | "agents:view"
  | "agents:manage"
  | "automations:view"
  | "automations:manage"
  | "tasks:view"
  | "tasks:write"
  | "integrations:manage"
  | "reports:view";

export interface Plan {
  code: PlanCode;
  name: string;
  description: string;
  monthlyPriceBrl: number;
  maxUsers: number;
  maxAgents: number;
  maxKbDocs: number;
  maxAutomations: number;
  monthlyAiExecutions: number;
  maxMessagesPerMonth?: number | undefined;
  maxStorageMb?: number | undefined;
  maxIntegrations?: number | undefined;
  modules: ModuleKey[];
}

export interface FileAttachmentMeta {
  id: string;
  name: string;
  uploadedAt: string;
}

export interface AgencySettings {
  platformName: string;
  supportEmail: string;
  defaultSlaHours: number;
  lgpdRetentionDays: number;
  lgpdDpoName: string;
  defaultPaymentGateway: "asaas" | "pagarme" | "stripe_br" | "manual";
}

export interface ImplementationStep {
  id: string;
  label: string;
  done: boolean;
}

export interface Organization {
  id: string;
  initials: string;
  legalName: string;
  tradeName: string;
  cnpj: string;
  segment: string;
  activityDescription: string;
  phone: string;
  email: string;
  website: string;
  address: string;
  ownerName: string;
  timezone: string;
  businessHours: string;
  planCode: PlanCode;
  extraAiExecutions: number;
  usedAiExecutions: number;
  activeAgentsCount: number;
  status: OrganizationStatus;
  contractedAt: string;
  notes: string;
  implementationOwner: string;
  implementationDueDate: string;
  implementationBlockers: string;
  implementationSteps: ImplementationStep[];
  contractAttachments?: FileAttachmentMeta[] | undefined;
  implementationAttachments?: FileAttachmentMeta[] | undefined;
  createdAt: string;
}

export interface Membership {
  id: string;
  organizationId: string;
  userId: string | null;
  name: string;
  email: string;
  role: OrgRoleCode;
  department: string;
  allowedModules?: ModuleKey[] | undefined;
  status: MembershipStatus;
  createdAt: string;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  initials: string;
  isSuperadmin: boolean;
}

export interface AuditLog {
  id: string;
  organizationId: string | null;
  actorId: string;
  actorName: string;
  actorRole: RoleCode;
  action: string;
  targetType:
    "organization" | "membership" | "plan" | "impersonation" | "auth" | "lgpd" | "settings";
  targetId: string | null;
  summary: string;
  createdAt: string;
}

export interface FoundationState {
  plans: Plan[];
  organizations: Organization[];
  memberships: Membership[];
  auditLogs: AuditLog[];
  users: SessionUser[];
  agencySettings?: AgencySettings | undefined;
}
