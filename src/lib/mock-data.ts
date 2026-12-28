export type PlanName = "Essencial" | "Profissional" | "Gestão";

export interface Company {
  id: string;
  initials: string;
  name: string;
  plan: PlanName;
}

export const companies: Company[] = [
  { id: "org1", initials: "CV", name: "Clínica Vida Plena", plan: "Profissional" },
  { id: "org2", initials: "FB", name: "Farmácia Bem Estar", plan: "Essencial" },
  { id: "org3", initials: "CA", name: "Construtora Alicerce", plan: "Gestão" },
];

export type Stage = "Novo lead" | "Qualificado" | "Proposta" | "Negociação" | "Ganho";
export const stages: Stage[] = ["Novo lead", "Qualificado", "Proposta", "Negociação", "Ganho"];

export interface Deal {
  id: string;
  company: string;
  contact: string;
  value: number;
  stage: Stage;
  owner: string;
  source: string;
  score: number;
}

export const deals: Deal[] = [
  {
    id: "d1",
    company: "Clínica Vida Plena",
    contact: "Ana Ribeiro",
    value: 18400,
    stage: "Novo lead",
    owner: "Agente SDR",
    source: "WhatsApp",
    score: 72,
  },
  {
    id: "d2",
    company: "Farmácia Bem Estar",
    contact: "Carlos Mendes",
    value: 9600,
    stage: "Novo lead",
    owner: "Marina",
    source: "Site",
    score: 54,
  },
  {
    id: "d3",
    company: "Construtora Alicerce",
    contact: "Júlia Prado",
    value: 42000,
    stage: "Qualificado",
    owner: "Agente SDR",
    source: "Instagram",
    score: 88,
  },
  {
    id: "d4",
    company: "Studio Forma",
    contact: "Pedro Lins",
    value: 7200,
    stage: "Qualificado",
    owner: "Rafael",
    source: "Indicação",
    score: 61,
  },
  {
    id: "d5",
    company: "Restaurante Sabor & Arte",
    contact: "Luiza Campos",
    value: 12800,
    stage: "Proposta",
    owner: "Marina",
    source: "Google",
    score: 79,
  },
  {
    id: "d6",
    company: "Auto Center Prime",
    contact: "Bruno Teixeira",
    value: 23500,
    stage: "Negociação",
    owner: "Rafael",
    source: "WhatsApp",
    score: 83,
  },
  {
    id: "d7",
    company: "Escola Novo Saber",
    contact: "Fernanda Luz",
    value: 31000,
    stage: "Negociação",
    owner: "Agente SDR",
    source: "Site",
    score: 91,
  },
  {
    id: "d8",
    company: "Imobiliária Horizonte",
    contact: "Diego Rocha",
    value: 27900,
    stage: "Ganho",
    owner: "Marina",
    source: "Indicação",
    score: 95,
  },
];

export interface Message {
  id: string;
  from: "cliente" | "agente" | "humano";
  text: string;
  time: string;
}

export type ConversationStatus =
  "IA atendendo" | "Aguardando humano" | "Em atendimento humano" | "Resolvida";

export interface Conversation {
  id: string;
  name: string;
  channel: "WhatsApp" | "Instagram" | "Site";
  status: ConversationStatus;
  preview: string;
  time: string;
  unread: number;
  messages: Message[];
}

export const conversations: Conversation[] = [
  {
    id: "c1",
    name: "Ana Ribeiro",
    channel: "WhatsApp",
    status: "IA atendendo",
    preview: "Vocês atendem aos sábados?",
    time: "09:42",
    unread: 2,
    messages: [
      { id: "m1", from: "cliente", text: "Olá! Gostaria de saber sobre os planos.", time: "09:38" },
      {
        id: "m2",
        from: "agente",
        text: "Olá, Ana! Temos os planos Essencial, Profissional e Gestão. Posso entender melhor a sua necessidade para indicar o ideal?",
        time: "09:38",
      },
      {
        id: "m3",
        from: "cliente",
        text: "Somos uma clínica com 4 recepcionistas. Vocês atendem aos sábados?",
        time: "09:42",
      },
    ],
  },
  {
    id: "c2",
    name: "Bruno Teixeira",
    channel: "Instagram",
    status: "Aguardando humano",
    preview: "Quero falar com um consultor",
    time: "09:15",
    unread: 1,
    messages: [
      {
        id: "m4",
        from: "cliente",
        text: "Recebi a proposta. Dá para negociar o valor?",
        time: "09:12",
      },
      {
        id: "m5",
        from: "agente",
        text: "Vou transferir você para um consultor que pode avaliar condições especiais.",
        time: "09:13",
      },
      { id: "m6", from: "cliente", text: "Quero falar com um consultor", time: "09:15" },
    ],
  },
  {
    id: "c3",
    name: "Luiza Campos",
    channel: "Site",
    status: "Resolvida",
    preview: "Perfeito, obrigada!",
    time: "Ontem",
    unread: 0,
    messages: [
      { id: "m7", from: "cliente", text: "Como integro com meu cardápio digital?", time: "16:20" },
      {
        id: "m8",
        from: "agente",
        text: "Basta acessar Integrações e conectar seu sistema. Enviei o passo a passo por e-mail.",
        time: "16:21",
      },
      { id: "m9", from: "cliente", text: "Perfeito, obrigada!", time: "16:24" },
    ],
  },
  {
    id: "c4",
    name: "Diego Rocha",
    channel: "WhatsApp",
    status: "IA atendendo",
    preview: "Qual o prazo de implantação?",
    time: "Ontem",
    unread: 0,
    messages: [
      { id: "m10", from: "cliente", text: "Qual o prazo de implantação?", time: "11:02" },
      {
        id: "m11",
        from: "agente",
        text: "A implantação assistida leva de 7 a 15 dias úteis.",
        time: "11:02",
      },
    ],
  },
];

export type AutonomyLevel = "Assistido" | "Supervisionado" | "Autônomo limitado";

export interface Agent {
  id: string;
  name: string;
  department: string;
  description: string;
  active: boolean;
  autonomy: AutonomyLevel;
  runs: number;
  success: number;
  cost: number;
}

export const agents: Agent[] = [
  {
    id: "a1",
    name: "Agente SDR",
    department: "Comercial",
    description: "Qualifica leads, agenda reuniões e registra oportunidades no CRM.",
    active: true,
    autonomy: "Supervisionado",
    runs: 1284,
    success: 96.2,
    cost: 184.3,
  },
  {
    id: "a2",
    name: "Agente de Atendimento",
    department: "Atendimento",
    description:
      "Responde dúvidas frequentes com base autorizada e transfere casos complexos para humanos.",
    active: true,
    autonomy: "Autônomo limitado",
    runs: 3412,
    success: 94.8,
    cost: 312.9,
  },
  {
    id: "a3",
    name: "Agente de Follow-up",
    department: "Comercial",
    description: "Envia lembretes e retoma contato com oportunidades paradas.",
    active: true,
    autonomy: "Assistido",
    runs: 640,
    success: 98.1,
    cost: 41.6,
  },
  {
    id: "a4",
    name: "Agente de Marketing",
    department: "Marketing",
    description: "Sugere campanhas e cria rascunhos de conteúdo para aprovação humana.",
    active: false,
    autonomy: "Assistido",
    runs: 92,
    success: 91.3,
    cost: 22.4,
  },
  {
    id: "a5",
    name: "Agente Financeiro",
    department: "Financeiro",
    description: "Concilia cobranças e alerta sobre inadimplência.",
    active: false,
    autonomy: "Supervisionado",
    runs: 0,
    success: 0,
    cost: 0,
  },
];

export interface Automation {
  id: string;
  name: string;
  trigger: string;
  action: string;
  active: boolean;
  runs: number;
  last: string;
}

export const automations: Automation[] = [
  {
    id: "f1",
    name: "Novo lead → Qualificação",
    trigger: "Lead criado",
    action: "Acionar Agente SDR",
    active: true,
    runs: 412,
    last: "há 4 min",
  },
  {
    id: "f2",
    name: "Oportunidade parada 3 dias",
    trigger: "Sem atividade por 3 dias",
    action: "Enviar follow-up",
    active: true,
    runs: 188,
    last: "há 1 h",
  },
  {
    id: "f3",
    name: "Pedido de humano",
    trigger: "Cliente pede atendente",
    action: "Notificar equipe",
    active: true,
    runs: 76,
    last: "há 22 min",
  },
  {
    id: "f4",
    name: "Negócio ganho → Onboarding",
    trigger: "Etapa = Ganho",
    action: "Criar tarefas de implantação",
    active: false,
    runs: 24,
    last: "há 2 dias",
  },
];

export const periods = ["7 dias", "30 dias", "90 dias"] as const;
export type DashboardPeriod = (typeof periods)[number];

export interface PeriodKpi {
  label: string;
  value: string;
  delta?: string;
  positive?: boolean;
}

export interface DashboardSeriesPoint {
  label: string;
  leads: number;
  conversas: number;
  execucoes: number;
}

export interface DashboardSnapshot {
  comercial: PeriodKpi[];
  atendimento: PeriodKpi[];
  series: DashboardSeriesPoint[];
  operacional: {
    tarefasPendentes: number;
    tarefasAtrasadas: number;
    aprovacoesPendentes: number;
    automacoesExecutadas: number;
    alertasAtivos: number;
    custoIa: number;
  };
}

export const dashboardByPeriod: Record<DashboardPeriod, DashboardSnapshot> = {
  "7 dias": {
    comercial: [
      { label: "Novos leads", value: "245", delta: "+12,4% vs. período anterior" },
      { label: "Qualificados", value: "118", delta: "+8,1%" },
      { label: "Oportunidades abertas", value: "37", delta: "+3" },
      { label: "Taxa de conversão", value: "18,6%", delta: "−1,2 p.p.", positive: false },
    ],
    atendimento: [
      { label: "Conversas recebidas", value: "845", delta: "+15%" },
      { label: "Em andamento", value: "42" },
      { label: "Tempo médio de resposta", value: "38s", delta: "−22s" },
      { label: "Transferidas para humanos", value: "9,4%", delta: "−2,1 p.p." },
    ],
    series: [
      { label: "Seg", leads: 32, conversas: 120, execucoes: 410 },
      { label: "Ter", leads: 41, conversas: 138, execucoes: 452 },
      { label: "Qua", leads: 38, conversas: 151, execucoes: 498 },
      { label: "Qui", leads: 52, conversas: 162, execucoes: 541 },
      { label: "Sex", leads: 47, conversas: 149, execucoes: 520 },
      { label: "Sáb", leads: 21, conversas: 74, execucoes: 260 },
      { label: "Dom", leads: 14, conversas: 51, execucoes: 188 },
    ],
    operacional: {
      tarefasPendentes: 24,
      tarefasAtrasadas: 5,
      aprovacoesPendentes: 3,
      automacoesExecutadas: 700,
      alertasAtivos: 2,
      custoIa: 561,
    },
  },
  "30 dias": {
    comercial: [
      { label: "Novos leads", value: "984", delta: "+18,2% vs. período anterior" },
      { label: "Qualificados", value: "472", delta: "+14,6%" },
      { label: "Oportunidades abertas", value: "64", delta: "+11" },
      { label: "Taxa de conversão", value: "21,3%", delta: "+1,9 p.p." },
    ],
    atendimento: [
      { label: "Conversas recebidas", value: "3.420", delta: "+21%" },
      { label: "Em andamento", value: "42" },
      { label: "Tempo médio de resposta", value: "41s", delta: "−18s" },
      { label: "Transferidas para humanos", value: "10,2%", delta: "−1,5 p.p." },
    ],
    series: [
      { label: "Sem 1", leads: 218, conversas: 790, execucoes: 2680 },
      { label: "Sem 2", leads: 244, conversas: 855, execucoes: 2910 },
      { label: "Sem 3", leads: 259, conversas: 882, execucoes: 3120 },
      { label: "Sem 4", leads: 263, conversas: 893, execucoes: 3240 },
    ],
    operacional: {
      tarefasPendentes: 24,
      tarefasAtrasadas: 5,
      aprovacoesPendentes: 3,
      automacoesExecutadas: 2890,
      alertasAtivos: 2,
      custoIa: 2140,
    },
  },
  "90 dias": {
    comercial: [
      { label: "Novos leads", value: "2.890", delta: "+26,7% vs. período anterior" },
      { label: "Qualificados", value: "1.340", delta: "+22,4%" },
      { label: "Oportunidades abertas", value: "64", delta: "+19" },
      { label: "Taxa de conversão", value: "22,1%", delta: "+3,4 p.p." },
    ],
    atendimento: [
      { label: "Conversas recebidas", value: "9.840", delta: "+29%" },
      { label: "Em andamento", value: "42" },
      { label: "Tempo médio de resposta", value: "44s", delta: "−31s" },
      { label: "Transferidas para humanos", value: "11,1%", delta: "−3,8 p.p." },
    ],
    series: [
      { label: "Mês 1", leads: 860, conversas: 2980, execucoes: 9400 },
      { label: "Mês 2", leads: 970, conversas: 3290, execucoes: 10850 },
      { label: "Mês 3", leads: 1060, conversas: 3570, execucoes: 12190 },
    ],
    operacional: {
      tarefasPendentes: 24,
      tarefasAtrasadas: 5,
      aprovacoesPendentes: 3,
      automacoesExecutadas: 8420,
      alertasAtivos: 2,
      custoIa: 6280,
    },
  },
};

export const brl = (n: number, decimals = 0) =>
  n.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
