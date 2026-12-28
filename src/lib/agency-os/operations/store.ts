import type {
  AgencyEmployee,
  AgencyOperationsState,
  AgencyOpTask,
  AgencyProject,
  DeliverableBalance,
  EmployeeStatus,
  OnboardingInstance,
  OnboardingStepStatus,
  OpPriority,
  OpTaskStatus,
  ProjectStatus,
  TaskComplexity,
  TimeEntry,
} from "./types";

import { notifyCloudModuleChange } from "@/lib/supabase/cloudBridge";

const STORAGE_KEY = "agency_os.operations.v1";

export const OP_TASK_STATUSES: readonly OpTaskStatus[] = [
  "a_fazer",
  "em_producao",
  "revisao_interna",
  "aguardando_cliente",
  "ajustes",
  "aprovado",
  "concluido",
  "cancelado",
];

export const OP_TASK_STATUS_LABELS: Record<OpTaskStatus, string> = {
  a_fazer: "A fazer",
  em_producao: "Em produção",
  revisao_interna: "Revisão interna",
  aguardando_cliente: "Aguardando cliente",
  ajustes: "Ajustes",
  aprovado: "Aprovado",
  concluido: "Concluído",
  cancelado: "Cancelado",
};

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  planejado: "Planejado",
  em_andamento: "Em andamento",
  em_atencao: "Em atenção",
  concluido: "Concluído",
  arquivado: "Arquivado",
};

export const EMPLOYEE_STATUS_LABELS: Record<EmployeeStatus, string> = {
  ativo: "Ativo",
  ferias: "Férias",
  ausencia: "Ausência",
  inativo: "Inativo",
};

export const ONBOARDING_TEMPLATES: Record<string, string[]> = {
  "Agentes IA + WhatsApp": [
    "Cadastro do cliente e formalização contratual",
    "Registro da cobrança e kickoff inicial",
    "Coleta de briefing e documentos da Base de Conhecimento",
    "Conexão WhatsApp Cloud API e aprovação de templates HSM",
    "Validação em Sandbox e Go-Live assistido",
  ],
  "Gestão de Redes Sociais": [
    "Reunião de kickoff e coleta de briefing de marca",
    "Recebimento de identidade visual e acessos",
    "Planejamento estratégico e linha editorial",
    "Apresentação do primeiro calendário mensal",
    "Início da rotina recorrente de entregas",
  ],
  "Tráfego Pago + CRM": [
    "Acesso às contas de anúncios e configuração de Pixel/API",
    "Configuração do funil CRM e integrações",
    "Aprovação de criativos e copies",
    "Publicação das campanhas iniciais e monitoramento",
  ],
};

function nextId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function getOnboardingProgress(ob: OnboardingInstance): number {
  if (ob.steps.length === 0) return 0;
  const done = ob.steps.filter((s) => s.status === "concluida").length;
  return Math.round((done / ob.steps.length) * 100);
}

export function getTaskLoggedHours(entries: TimeEntry[], taskId: string): number {
  return Number(
    entries
      .filter((e) => e.taskId === taskId)
      .reduce((s, e) => s + e.hours, 0)
      .toFixed(2),
  );
}

export function getProjectMetrics(
  project: AgencyProject,
  tasks: AgencyOpTask[],
  entries: TimeEntry[],
): { loggedHours: number; progressPct: number; overdueCount: number } {
  const projTasks = tasks.filter((t) => t.projectId === project.id && t.status !== "cancelado");
  const doneCount = projTasks.filter(
    (t) => t.status === "concluido" || t.status === "aprovado",
  ).length;
  const progressPct = projTasks.length > 0 ? Math.round((doneCount / projTasks.length) * 100) : 0;
  const loggedHours = Number(
    entries
      .filter((e) => e.projectId === project.id)
      .reduce((s, e) => s + e.hours, 0)
      .toFixed(2),
  );
  const today = new Date().toISOString().slice(0, 10);
  const overdueCount = projTasks.filter(
    (t) => t.status !== "concluido" && t.status !== "aprovado" && t.dueDate < today,
  ).length;
  return { loggedHours, progressPct, overdueCount };
}

export function getEmployeeWorkload(
  employee: AgencyEmployee,
  tasks: AgencyOpTask[],
  entries: TimeEntry[],
): {
  allocatedHours: number;
  loggedHours: number;
  utilizationPct: number;
  overloaded: boolean;
  reworkTotal: number;
  directCostLoggedBrl: number;
} {
  const openTasks = tasks.filter(
    (t) => t.assigneeName === employee.name && t.status !== "concluido" && t.status !== "cancelado",
  );
  const allocatedHours = Number(openTasks.reduce((s, t) => s + t.estimatedHours, 0).toFixed(1));
  const loggedHours = Number(
    entries
      .filter((e) => e.employeeName === employee.name)
      .reduce((s, e) => s + e.hours, 0)
      .toFixed(1),
  );
  const utilizationPct =
    employee.weeklyCapacityHours > 0
      ? Math.round((allocatedHours / employee.weeklyCapacityHours) * 100)
      : 0;
  const reworkTotal = tasks
    .filter((t) => t.assigneeName === employee.name)
    .reduce((s, t) => s + t.reworkCount, 0);
  return {
    allocatedHours,
    loggedHours,
    utilizationPct,
    overloaded: utilizationPct > 90,
    reworkTotal,
    directCostLoggedBrl: Number((loggedHours * employee.hourlyCostBrl).toFixed(2)),
  };
}

export function createDemoAgencyOperationsState(): AgencyOperationsState {
  const now = "2026-12-27T10:00:00.000Z";

  const employees: AgencyEmployee[] = [
    {
      id: "emp-1",
      name: "Lucas Ferreira",
      roleTitle: "Head de Operações",
      department: "Operacional",
      employmentType: "CLT",
      hiredAt: "2025-03-10",
      weeklyCapacityHours: 40,
      monthlyCostBrl: 9800,
      hourlyCostBrl: 62,
      managerName: "Rodrigo Vasconcelos",
      assignedClients: ["Clínica Vida Plena", "Construtora Alicerce"],
      status: "ativo",
    },
    {
      id: "emp-2",
      name: "Fernanda Lima",
      roleTitle: "Especialista em Automação e IA",
      department: "Inteligência Artificial",
      employmentType: "PJ",
      hiredAt: "2025-08-01",
      weeklyCapacityHours: 36,
      monthlyCostBrl: 7600,
      hourlyCostBrl: 55,
      managerName: "Lucas Ferreira",
      assignedClients: ["Clínica Vida Plena", "Farmácia Bem Estar"],
      status: "ativo",
    },
    {
      id: "emp-3",
      name: "Camila Duarte",
      roleTitle: "Líder de Marketing & Conteúdo",
      department: "Marketing",
      employmentType: "PJ",
      hiredAt: "2025-04-15",
      weeklyCapacityHours: 40,
      monthlyCostBrl: 8200,
      hourlyCostBrl: 52,
      managerName: "Rodrigo Vasconcelos",
      assignedClients: ["Clínica Vida Plena"],
      status: "ativo",
    },
    {
      id: "emp-4",
      name: "Gabriel Souza",
      roleTitle: "Gestor de Tráfego Pago",
      department: "Marketing",
      employmentType: "Freelancer",
      hiredAt: "2026-01-20",
      weeklyCapacityHours: 24,
      monthlyCostBrl: 4800,
      hourlyCostBrl: 50,
      managerName: "Camila Duarte",
      assignedClients: ["Clínica Vida Plena", "Construtora Alicerce"],
      status: "ativo",
    },
  ];

  const onboardings: OnboardingInstance[] = [
    {
      id: "ob-1",
      clientName: "Construtora Alicerce",
      contractNumber: "CTR-2026-002",
      serviceTemplate: "Agentes IA + WhatsApp",
      ownerName: "Lucas Ferreira",
      startedAt: "2026-12-02",
      steps: [
        {
          id: "obs-1",
          title: "Cadastro do cliente e formalização contratual",
          ownerName: "Marina Costa",
          dueDate: "2026-12-03",
          status: "concluida",
          notes: "Contrato assinado.",
        },
        {
          id: "obs-2",
          title: "Registro da cobrança e kickoff inicial",
          ownerName: "Rafael Nogueira",
          dueDate: "2026-12-05",
          status: "concluida",
          notes: "Setup faturado.",
        },
        {
          id: "obs-3",
          title: "Coleta de briefing e documentos da Base de Conhecimento",
          ownerName: "Fernanda Lima",
          dueDate: "2026-12-12",
          status: "concluida",
          notes: "Tabelas de empreendimentos indexadas.",
        },
        {
          id: "obs-4",
          title: "Conexão WhatsApp Cloud API e aprovação de templates HSM",
          ownerName: "Fernanda Lima",
          dueDate: "2026-12-28",
          status: "em_andamento",
          notes: "Aguardando aprovação de 1 template na Meta.",
        },
        {
          id: "obs-5",
          title: "Validação em Sandbox e Go-Live assistido",
          ownerName: "Lucas Ferreira",
          dueDate: "2027-01-05",
          status: "pendente",
          notes: "",
        },
      ],
    },
  ];

  const projects: AgencyProject[] = [
    {
      id: "prj-1",
      clientName: "Clínica Vida Plena",
      contractNumber: "CTR-2026-001",
      serviceName: "Gestão de Redes Sociais + Tráfego + Agentes IA",
      name: "Operação Growth + IA · Clínica Vida Plena",
      managerName: "Lucas Ferreira",
      teamMembers: ["Lucas Ferreira", "Fernanda Lima", "Camila Duarte", "Gabriel Souza"],
      startDate: "2026-08-15",
      dueDate: "2027-08-15",
      budgetBrl: 4490,
      plannedHours: 48,
      priority: "alta",
      status: "em_andamento",
      createdAt: now,
    },
    {
      id: "prj-2",
      clientName: "Construtora Alicerce",
      contractNumber: "CTR-2026-002",
      serviceName: "Agente de Atendimento + SDR IA",
      name: "Implantação SDR Imobiliário · Alicerce",
      managerName: "Lucas Ferreira",
      teamMembers: ["Lucas Ferreira", "Fernanda Lima"],
      startDate: "2026-12-02",
      dueDate: "2027-01-10",
      budgetBrl: 4500,
      plannedHours: 32,
      priority: "urgente",
      status: "em_andamento",
      createdAt: now,
    },
  ];

  const tasks: AgencyOpTask[] = [
    {
      id: "opt-1",
      projectId: "prj-1",
      clientName: "Clínica Vida Plena",
      title: "Produzir lote de 6 posts de Janeiro (Check-up Preventivo)",
      description: "Seguir manual de tom de voz acolhedor e incluir CTA para WhatsApp aos sábados.",
      assigneeName: "Camila Duarte",
      department: "Marketing",
      priority: "alta",
      complexity: "media",
      startDate: "2026-12-23",
      dueDate: "2026-12-30",
      estimatedHours: 8,
      reworkCount: 0,
      checklist: [
        { id: "chk-1", label: "Redigir copies e legendas", done: true },
        { id: "chk-2", label: "Finalizar artes no padrão da marca", done: false },
      ],
      status: "em_producao",
      createdAt: now,
    },
    {
      id: "opt-2",
      projectId: "prj-1",
      clientName: "Clínica Vida Plena",
      title: "Otimizar campanhas Meta Ads (CPA abaixo de R$ 28)",
      description: "Pausar conjuntos saturados e subir 2 novos criativos de vídeo curto.",
      assigneeName: "Gabriel Souza",
      department: "Marketing",
      priority: "alta",
      complexity: "alta",
      startDate: "2026-12-24",
      dueDate: "2026-12-28",
      estimatedHours: 6,
      reworkCount: 1,
      checklist: [{ id: "chk-3", label: "Revisar pixel e eventos de conversão", done: true }],
      status: "revisao_interna",
      createdAt: now,
    },
    {
      id: "opt-3",
      projectId: "prj-2",
      clientName: "Construtora Alicerce",
      title: "Configurar guardrail de tabela de financiamento no Agente SDR",
      description: "Garantir consulta obrigatória ao PDF oficial antes de informar condições.",
      assigneeName: "Fernanda Lima",
      department: "Inteligência Artificial",
      priority: "urgente",
      complexity: "alta",
      startDate: "2026-12-20",
      dueDate: "2026-12-26",
      estimatedHours: 10,
      reworkCount: 0,
      checklist: [{ id: "chk-4", label: "Executar 10 cenários no Sandbox", done: false }],
      status: "aguardando_cliente",
      createdAt: now,
    },
  ];

  const timeEntries: TimeEntry[] = [
    {
      id: "te-1",
      taskId: "opt-1",
      projectId: "prj-1",
      clientName: "Clínica Vida Plena",
      employeeName: "Camila Duarte",
      hours: 4.5,
      workDate: "2026-12-26",
      notes: "Planejamento de pauta e redação das 6 legendas.",
      createdAt: now,
    },
    {
      id: "te-2",
      taskId: "opt-2",
      projectId: "prj-1",
      clientName: "Clínica Vida Plena",
      employeeName: "Gabriel Souza",
      hours: 3.5,
      workDate: "2026-12-26",
      notes: "Análise de CPA e reestruturação de públicos.",
      createdAt: now,
    },
    {
      id: "te-3",
      taskId: "opt-3",
      projectId: "prj-2",
      clientName: "Construtora Alicerce",
      employeeName: "Fernanda Lima",
      hours: 6,
      workDate: "2026-12-25",
      notes: "Ajuste de system prompt e testes RAG.",
      createdAt: now,
    },
  ];

  const deliverables: DeliverableBalance[] = [
    {
      id: "del-1",
      clientName: "Clínica Vida Plena",
      contractNumber: "CTR-2026-001",
      competence: "2026-12",
      itemLabel: "Posts Instagram (Feed/Carrossel)",
      contractedQty: 12,
      producedQty: 10,
      approvedQty: 9,
    },
    {
      id: "del-2",
      clientName: "Clínica Vida Plena",
      contractNumber: "CTR-2026-001",
      competence: "2026-12",
      itemLabel: "Vídeos Curtos (Reels)",
      contractedQty: 4,
      producedQty: 3,
      approvedQty: 2,
    },
  ];

  return { employees, onboardings, projects, tasks, timeEntries, deliverables };
}

export function loadAgencyOperationsState(): AgencyOperationsState {
  if (typeof window === "undefined") return createDemoAgencyOperationsState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDemoAgencyOperationsState();
    const parsed = JSON.parse(raw) as Partial<AgencyOperationsState>;
    const base = createDemoAgencyOperationsState();
    return {
      employees: parsed.employees ?? base.employees,
      onboardings: parsed.onboardings ?? base.onboardings,
      projects: parsed.projects ?? base.projects,
      tasks: parsed.tasks ?? base.tasks,
      timeEntries: parsed.timeEntries ?? base.timeEntries,
      deliverables: parsed.deliverables ?? base.deliverables,
    };
  } catch {
    return createDemoAgencyOperationsState();
  }
}

export function saveAgencyOperationsState(state: AgencyOperationsState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
  notifyCloudModuleChange("operations", state);
}

export function createOnboardingFromTemplate(
  state: AgencyOperationsState,
  input: {
    clientName: string;
    contractNumber: string;
    serviceTemplate: string;
    ownerName: string;
  },
): { state: AgencyOperationsState; duplicate?: boolean } {
  const exists = state.onboardings.some(
    (o) =>
      o.clientName.toLowerCase() === input.clientName.trim().toLowerCase() &&
      o.serviceTemplate === input.serviceTemplate,
  );
  if (exists) return { state, duplicate: true };
  const templateSteps = ONBOARDING_TEMPLATES[input.serviceTemplate] ?? [
    "Kickoff e alinhamento",
    "Coleta de materiais",
    "Execução inicial e Go-Live",
  ];
  const today = new Date();
  const ob: OnboardingInstance = {
    id: nextId("ob"),
    clientName: input.clientName.trim(),
    contractNumber: input.contractNumber.trim() || "CTR-NOVO",
    serviceTemplate: input.serviceTemplate,
    ownerName: input.ownerName.trim(),
    startedAt: today.toISOString().slice(0, 10),
    steps: templateSteps.map((title, idx) => ({
      id: nextId("obs"),
      title,
      ownerName: input.ownerName.trim(),
      dueDate: new Date(today.getTime() + (idx + 1) * 3 * 86_400_000).toISOString().slice(0, 10),
      status: idx === 0 ? "em_andamento" : "pendente",
      notes: "",
    })),
  };
  return { state: { ...state, onboardings: [ob, ...state.onboardings] } };
}

export function setOnboardingStepStatus(
  state: AgencyOperationsState,
  onboardingId: string,
  stepId: string,
  status: OnboardingStepStatus,
): AgencyOperationsState {
  return {
    ...state,
    onboardings: state.onboardings.map((ob) =>
      ob.id === onboardingId
        ? {
            ...ob,
            steps: ob.steps.map((s) => (s.id === stepId ? { ...s, status } : s)),
          }
        : ob,
    ),
  };
}

export function createProject(
  state: AgencyOperationsState,
  input: Omit<AgencyProject, "id" | "status" | "createdAt">,
): AgencyOperationsState {
  const prj: AgencyProject = {
    ...input,
    id: nextId("prj"),
    name: input.name.trim(),
    status: "em_andamento",
    createdAt: new Date().toISOString(),
  };
  return { ...state, projects: [prj, ...state.projects] };
}

export function createOpTask(
  state: AgencyOperationsState,
  input: {
    projectId: string;
    title: string;
    description: string;
    assigneeName: string;
    department: string;
    priority: OpPriority;
    complexity: TaskComplexity;
    startDate: string;
    dueDate: string;
    estimatedHours: number;
  },
): AgencyOperationsState {
  const prj = state.projects.find((p) => p.id === input.projectId);
  const task: AgencyOpTask = {
    id: nextId("opt"),
    projectId: input.projectId,
    clientName: prj?.clientName ?? "Agência",
    title: input.title.trim(),
    description: input.description.trim(),
    assigneeName: input.assigneeName.trim(),
    department: input.department.trim() || "Operacional",
    priority: input.priority,
    complexity: input.complexity,
    startDate: input.startDate,
    dueDate: input.dueDate,
    estimatedHours: Math.max(0.5, input.estimatedHours),
    reworkCount: 0,
    checklist: [],
    status: "a_fazer",
    createdAt: new Date().toISOString(),
  };
  return { ...state, tasks: [task, ...state.tasks] };
}

export function moveOpTaskStatus(
  state: AgencyOperationsState,
  taskId: string,
  status: OpTaskStatus,
): AgencyOperationsState {
  return {
    ...state,
    tasks: state.tasks.map((t) => {
      if (t.id !== taskId) return t;
      const addedRework = status === "ajustes" && t.status !== "ajustes" ? 1 : 0;
      return { ...t, status, reworkCount: t.reworkCount + addedRework };
    }),
  };
}

export function logTaskTimeEntry(
  state: AgencyOperationsState,
  input: { taskId: string; employeeName: string; hours: number; workDate: string; notes: string },
): { state: AgencyOperationsState; error?: string } {
  const task = state.tasks.find((t) => t.id === input.taskId);
  if (!task) return { state, error: "Tarefa não encontrada." };
  if (input.hours <= 0) return { state, error: "Informe uma quantidade de horas maior que zero." };
  const entry: TimeEntry = {
    id: nextId("te"),
    taskId: task.id,
    projectId: task.projectId,
    clientName: task.clientName,
    employeeName: input.employeeName.trim(),
    hours: Number(input.hours.toFixed(2)),
    workDate: input.workDate,
    notes: input.notes.trim(),
    createdAt: new Date().toISOString(),
  };
  return { state: { ...state, timeEntries: [entry, ...state.timeEntries] } };
}

/**
 * Gera ciclo mensal recorrente de entregas sem duplicar competência (Seção 14 + Seção 23).
 */
export function generateRecurringDeliverablesCycle(
  state: AgencyOperationsState,
  input: {
    clientName: string;
    contractNumber: string;
    competence: string; // YYYY-MM
    items: { itemLabel: string; contractedQty: number }[];
  },
): { state: AgencyOperationsState; createdCount: number; skippedDuplicates: number } {
  const next = [...state.deliverables];
  let createdCount = 0;
  let skippedDuplicates = 0;

  for (const item of input.items) {
    const exists = next.some(
      (d) =>
        d.contractNumber === input.contractNumber &&
        d.competence === input.competence &&
        d.itemLabel.toLowerCase() === item.itemLabel.trim().toLowerCase(),
    );
    if (exists) {
      skippedDuplicates += 1;
      continue;
    }
    next.unshift({
      id: nextId("del"),
      clientName: input.clientName.trim(),
      contractNumber: input.contractNumber.trim(),
      competence: input.competence,
      itemLabel: item.itemLabel.trim(),
      contractedQty: Math.max(1, item.contractedQty),
      producedQty: 0,
      approvedQty: 0,
    });
    createdCount += 1;
  }

  return {
    createdCount,
    skippedDuplicates,
    state: { ...state, deliverables: next },
  };
}

export function incrementDeliverableProgress(
  state: AgencyOperationsState,
  deliverableId: string,
  kind: "produced" | "approved",
): AgencyOperationsState {
  return {
    ...state,
    deliverables: state.deliverables.map((d) => {
      if (d.id !== deliverableId) return d;
      if (kind === "produced") {
        return { ...d, producedQty: Math.min(d.contractedQty, d.producedQty + 1) };
      }
      const nextApproved = Math.min(d.contractedQty, d.approvedQty + 1);
      return {
        ...d,
        approvedQty: nextApproved,
        producedQty: Math.max(d.producedQty, nextApproved),
      };
    }),
  };
}

export function createEmployee(
  state: AgencyOperationsState,
  input: Omit<AgencyEmployee, "id" | "status">,
): AgencyOperationsState {
  const emp: AgencyEmployee = {
    ...input,
    id: nextId("emp"),
    name: input.name.trim(),
    status: "ativo",
  };
  return { ...state, employees: [emp, ...state.employees] };
}

export function setEmployeeStatus(
  state: AgencyOperationsState,
  employeeId: string,
  status: EmployeeStatus,
): AgencyOperationsState {
  return {
    ...state,
    employees: state.employees.map((e) => (e.id === employeeId ? { ...e, status } : e)),
  };
}
