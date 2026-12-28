export type AgencyRoleCode =
  | "proprietario"
  | "administrador"
  | "gestor_comercial"
  | "vendedor"
  | "gestor_marketing"
  | "gestor_operacional"
  | "colaborador"
  | "financeiro"
  | "cliente";

export type AgencyModuleKey =
  | "diretoria"
  | "comercial"
  | "clientes"
  | "operacional"
  | "marketing"
  | "financeiro"
  | "pessoas"
  | "ia"
  | "administracao";

export type PrimaryAccent = "orange" | "blue" | "emerald" | "violet";
export type ThemeMode = "dark" | "light";
export type AgencyUserStatus = "ativo" | "inativo" | "arquivado";

export interface AgencyProfile {
  id: string;
  name: string;
  legalName: string;
  cnpj: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  logoDataUrl?: string | undefined;
  primaryAccent: PrimaryAccent;
  currency: "BRL";
  dateFormat: "DD/MM/YYYY";
  isDemoMode: boolean;
  updatedAt: string;
}

export interface AgencyDepartment {
  id: string;
  agencyId: string;
  name: string;
  headName: string;
  active: boolean;
  createdAt: string;
}

export interface AgencyRoleConfig {
  code: AgencyRoleCode;
  label: string;
  description: string;
  modules: AgencyModuleKey[];
  canWrite: boolean;
  canManagePermissions: boolean;
}

export interface AgencyUser {
  id: string;
  agencyId: string;
  name: string;
  email: string;
  roleCode: AgencyRoleCode;
  departmentId: string | null;
  jobTitle: string;
  status: AgencyUserStatus;
  createdAt: string;
  updatedAt: string;
}

export interface AgencyActivityLog {
  id: string;
  agencyId: string;
  actorName: string;
  actorRole: AgencyRoleCode;
  action: string;
  entityType: "agency" | "user" | "role" | "department" | "workspace";
  entityId: string | null;
  summary: string;
  createdAt: string;
}

export interface AgencyOsState {
  agency: AgencyProfile;
  departments: AgencyDepartment[];
  roles: AgencyRoleConfig[];
  users: AgencyUser[];
  activityLogs: AgencyActivityLog[];
}
