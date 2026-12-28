export type EmploymentType = "CLT" | "PJ" | "Freelancer" | "Sócio";
export type EmployeeStatus = "ativo" | "ferias" | "ausencia" | "inativo";

export interface AgencyEmployee {
  id: string;
  name: string;
  roleTitle: string;
  department: string;
  employmentType: EmploymentType;
  hiredAt: string; // YYYY-MM-DD
  weeklyCapacityHours: number;
  monthlyCostBrl: number;
  hourlyCostBrl: number;
  managerName: string;
  assignedClients: string[];
  status: EmployeeStatus;
}

export type OnboardingStepStatus = "pendente" | "em_andamento" | "concluida";

export interface OnboardingStepItem {
  id: string;
  title: string;
  ownerName: string;
  dueDate: string; // YYYY-MM-DD
  status: OnboardingStepStatus;
  notes: string;
}

export interface OnboardingInstance {
  id: string;
  clientName: string;
  contractNumber: string;
  serviceTemplate: string;
  ownerName: string;
  startedAt: string; // YYYY-MM-DD
  steps: OnboardingStepItem[];
}

export type ProjectStatus = "planejado" | "em_andamento" | "em_atencao" | "concluido" | "arquivado";
export type OpPriority = "baixa" | "media" | "alta" | "urgente";

export interface AgencyProject {
  id: string;
  clientName: string;
  contractNumber: string;
  serviceName: string;
  name: string;
  managerName: string;
  teamMembers: string[];
  startDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  budgetBrl: number;
  plannedHours: number;
  priority: OpPriority;
  status: ProjectStatus;
  createdAt: string;
}

export type OpTaskStatus =
  | "a_fazer"
  | "em_producao"
  | "revisao_interna"
  | "aguardando_cliente"
  | "ajustes"
  | "aprovado"
  | "concluido"
  | "cancelado";

export type TaskComplexity = "baixa" | "media" | "alta";

export interface OpTaskChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface AgencyOpTask {
  id: string;
  projectId: string;
  clientName: string;
  title: string;
  description: string;
  assigneeName: string;
  department: string;
  priority: OpPriority;
  complexity: TaskComplexity;
  startDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  estimatedHours: number;
  reworkCount: number;
  checklist: OpTaskChecklistItem[];
  status: OpTaskStatus;
  createdAt: string;
}

export interface TimeEntry {
  id: string;
  taskId: string;
  projectId: string;
  clientName: string;
  employeeName: string;
  hours: number;
  workDate: string; // YYYY-MM-DD
  notes: string;
  createdAt: string;
}

export interface DeliverableBalance {
  id: string;
  clientName: string;
  contractNumber: string;
  competence: string; // YYYY-MM
  itemLabel: string;
  contractedQty: number;
  producedQty: number;
  approvedQty: number;
}

export interface AgencyOperationsState {
  employees: AgencyEmployee[];
  onboardings: OnboardingInstance[];
  projects: AgencyProject[];
  tasks: AgencyOpTask[];
  timeEntries: TimeEntry[];
  deliverables: DeliverableBalance[];
}
