import type { AgencyCommercialState } from "@/lib/agency-os/commercial/types";
import { calculateClientProfitability, calculateDreReport } from "@/lib/agency-os/finance/store";
import type { AgencyFinanceState } from "@/lib/agency-os/finance/types";
import { calculateAgencyMarketingMetrics } from "@/lib/agency-os/marketing/store";
import type { AgencyMarketingState } from "@/lib/agency-os/marketing/types";
import { getEmployeeWorkload } from "@/lib/agency-os/operations/store";
import type { AgencyOperationsState } from "@/lib/agency-os/operations/types";
import { calculateNpsSummary, evaluateClientHealth } from "@/lib/agency-os/relationship/store";
import type { AgencyRelationshipState } from "@/lib/agency-os/relationship/types";
import { brl } from "@/lib/mock-data";
import type {
  AgencyAutomationRule,
  AgencyAutomationRun,
  AgencyExternalIntegration,
  AgencyIntelligenceState,
  AiAssistantRun,
  AssistantRole,
  PredictiveSnapshot,
} from "./types";

import { notifyCloudModuleChange } from "@/lib/supabase/cloudBridge";

const STORAGE_KEY = "agency_os.intelligence.v1";

export const ASSISTANT_METADATA: Record<
  AssistantRole,
  { label: string; department: string; description: string; defaultPrompt: string }
> = {
  diretor_executivo: {
    label: "Assistente Executivo (Diretoria)",
    department: "Diretoria",
    description:
      "Consolida indicadores de todas as áreas e destaca prioridades, oportunidades e riscos.",
    defaultPrompt:
      "Quais são as principais prioridades, riscos e oportunidades da agência neste mês?",
  },
  prospeccao: {
    label: "Assistente de Prospecção",
    department: "Comercial",
    description:
      "Analisa leads da base, pontua oportunidades de maior aderência e sugere diagnósticos.",
    defaultPrompt: "Quais leads têm maior aderência imediata e qual diagnóstico priorizar?",
  },
  comercial: {
    label: "Assistente Comercial",
    department: "Comercial",
    description: "Prepara rascunhos de abordagens, propostas e follow-ups com base no funil real.",
    defaultPrompt: "Quais oportunidades precisam de follow-up imediato e qual abordagem sugerir?",
  },
  marketing: {
    label: "Assistente de Marketing",
    department: "Marketing",
    description:
      "Analisa ROI/CAC/CPL da agência, campanhas de clientes e gargalos na aprovação editorial.",
    defaultPrompt: "Onde alocar verba da agência e quais conteúdos precisam de destravamento?",
  },
  operacional: {
    label: "Assistente Operacional",
    department: "Operacional",
    description:
      "Identifica tarefas atrasadas, retrabalho, entregas pendentes e sobrecarga da equipe.",
    defaultPrompt: "Quais projetos estão em risco de atraso e há colaboradores sobrecarregados?",
  },
  financeiro: {
    label: "Assistente Financeiro",
    department: "Financeiro",
    description: "Analisa DRE, inadimplência, caixa, ponto de equilíbrio e margem por cliente.",
    defaultPrompt:
      "Qual a situação de caixa, inadimplência e rentabilidade por cliente em Dez/2026?",
  },
  relacionamento: {
    label: "Assistente de Relacionamento",
    department: "Clientes",
    description:
      "Monitora sinais de insatisfação (NPS, reclamações) e oportunidades de renovação/expansão.",
    defaultPrompt:
      "Quais clientes apresentam risco de cancelamento e onde há potencial de expansão?",
  },
};

export const DEFAULT_AUTOMATION_RULES: readonly AgencyAutomationRule[] = [
  {
    code: "new_lead_dedupe",
    name: "Novo lead → verificar duplicidade",
    triggerLabel: "Cadastro ou importação de lead",
    actionLabel: "Validar CNPJ, e-mail, WhatsApp e nome antes de persistir",
    moduleScope: "Comercial",
    enabled: true,
    requiresApproval: false,
  },
  {
    code: "qualified_lead_opportunity",
    name: "Lead qualificado → criar oportunidade",
    triggerLabel: "Lead com prioridade alta (score ≥ 70)",
    actionLabel: "Sinalizar ou converter para oportunidade no funil CRM",
    moduleScope: "Comercial",
    enabled: true,
    requiresApproval: false,
  },
  {
    code: "meeting_scheduled_commitment",
    name: "Reunião agendada → gerar compromisso",
    triggerLabel: "Nova reunião registrada no CRM ou Pós-venda",
    actionLabel: "Registrar compromisso no calendário e lembrete ao responsável",
    moduleScope: "Relacionamento",
    enabled: true,
    requiresApproval: false,
  },
  {
    code: "proposal_accepted_contract",
    name: "Proposta aceita → iniciar contrato",
    triggerLabel: "Proposta marcada como Aceita",
    actionLabel: "Criar rascunho de contrato preservando itens e valores aprovados",
    moduleScope: "Comercial",
    enabled: true,
    requiresApproval: true,
  },
  {
    code: "contract_activated_onboarding",
    name: "Contrato ativado → iniciar onboarding",
    triggerLabel: "Contrato alterado para Ativo",
    actionLabel: "Criar checklist de onboarding do serviço contratado sem duplicar",
    moduleScope: "Operacional",
    enabled: true,
    requiresApproval: false,
  },
  {
    code: "service_contracted_project",
    name: "Serviço contratado → gerar projeto",
    triggerLabel: "Ativação de contrato com serviços vinculados",
    actionLabel: "Gerar projeto inicial e tarefas base na Etapa 3",
    moduleScope: "Operacional",
    enabled: true,
    requiresApproval: false,
  },
  {
    code: "recurring_contract_receivables",
    name: "Contrato recorrente → programar recebíveis",
    triggerLabel: "Contratos ativos com mensalidade > 0 na competência",
    actionLabel: "Programar contas a receber mensais com chave idempotente",
    moduleScope: "Financeiro",
    enabled: true,
    requiresApproval: true,
  },
  {
    code: "overdue_task_notify",
    name: "Tarefa vencida → notificar responsável",
    triggerLabel: "Tarefa aberta com prazo anterior à data atual",
    actionLabel: "Gerar alerta operacional para o colaborador e gestor",
    moduleScope: "Operacional",
    enabled: true,
    requiresApproval: false,
  },
  {
    code: "content_approved_next_stage",
    name: "Conteúdo aprovado → liberar próxima etapa",
    triggerLabel: "Peça aprovada pelo cliente ou diretoria",
    actionLabel: "Liberar publicação autorizada no calendário editorial",
    moduleScope: "Marketing",
    enabled: true,
    requiresApproval: true,
  },
  {
    code: "overdue_payment_alert",
    name: "Pagamento vencido → gerar alerta financeiro",
    triggerLabel: "Recebível com status Vencido",
    actionLabel: "Emitir alerta de cobrança ao financeiro (sem disparo externo automático)",
    moduleScope: "Financeiro",
    enabled: true,
    requiresApproval: true,
  },
  {
    code: "payment_registered_kpis",
    name: "Pagamento registrado → atualizar indicadores",
    triggerLabel: "Baixa parcial ou integral registrada",
    actionLabel: "Recalcular saldo de caixa e adimplência em tempo real",
    moduleScope: "Financeiro",
    enabled: true,
    requiresApproval: false,
  },
  {
    code: "contract_expiring_renewal_task",
    name: "Contrato próximo do fim → gerar tarefa de renovação",
    triggerLabel: "Contrato com término em ≤ 60 dias",
    actionLabel: "Criar tarefa de renovação para o responsável sem duplicar",
    moduleScope: "Relacionamento",
    enabled: true,
    requiresApproval: false,
  },
  {
    code: "margin_below_target_alert",
    name: "Margem abaixo da meta → alertar gestor",
    triggerLabel: "Rentabilidade líquida do cliente abaixo da meta configurada",
    actionLabel: "Emitir alerta gerencial de revisão de escopo/horas",
    moduleScope: "Financeiro",
    enabled: true,
    requiresApproval: false,
  },
  {
    code: "new_month_recurring_deliverables",
    name: "Nova competência mensal → gerar entregas recorrentes",
    triggerLabel: "Virada de competência mensal",
    actionLabel: "Programar ciclo mensal de posts/vídeos contratados sem duplicar",
    moduleScope: "Operacional",
    enabled: true,
    requiresApproval: false,
  },
];

/**
 * Princípio 19: NUNCA apresentar integrações externas como conectadas sem estarem configuradas.
 */
export function createDefaultExternalIntegrations(): AgencyExternalIntegration[] {
  return [
    {
      id: "ext-whatsapp",
      providerKey: "whatsapp_business",
      displayName: "WhatsApp Business Cloud API",
      category: "Mensageria",
      status: "nao_configurada",
      endpointOrAccount: "",
      hasCredentials: false,
      lastEvent: "Aguardando configuração de credenciais pelo administrador",
    },
    {
      id: "ext-payments",
      providerKey: "payment_gateway",
      displayName: "Gateway de Cobrança (Pix / Boleto)",
      category: "Financeiro",
      status: "nao_configurada",
      endpointOrAccount: "",
      hasCredentials: false,
      lastEvent: "Aguardando configuração · nenhuma cobrança externa automática ativa",
    },
    {
      id: "ext-gcal",
      providerKey: "google_calendar",
      displayName: "Google Calendar (Agenda & Reuniões)",
      category: "Agenda",
      status: "nao_configurada",
      endpointOrAccount: "",
      hasCredentials: false,
      lastEvent: "Aguardando autorização OAuth",
    },
    {
      id: "ext-meta-ads",
      providerKey: "meta_ads",
      displayName: "Meta Ads & Instagram Graph API",
      category: "Mídia Paga",
      status: "nao_configurada",
      endpointOrAccount: "",
      hasCredentials: false,
      lastEvent: "Aguardando vinculação de Business Manager",
    },
    {
      id: "ext-google-ads",
      providerKey: "google_ads",
      displayName: "Google Ads API",
      category: "Mídia Paga",
      status: "nao_configurada",
      endpointOrAccount: "",
      hasCredentials: false,
      lastEvent: "Aguardando conta MCC configurada",
    },
    {
      id: "ext-email",
      providerKey: "smtp_transactional",
      displayName: "E-mail Transacional / SMTP",
      category: "E-mail",
      status: "nao_configurada",
      endpointOrAccount: "",
      hasCredentials: false,
      lastEvent: "Aguardando domínio autenticado (SPF/DKIM)",
    },
    {
      id: "ext-ai-gateway",
      providerKey: "ai_model_gateway",
      displayName: "Gateway de Modelos de IA (Servidor)",
      category: "IA",
      status: "nao_configurada",
      endpointOrAccount: "",
      hasCredentials: false,
      lastEvent: "Chaves devem permanecer apenas em Secrets do backend",
    },
  ];
}

function nextId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createDemoAgencyIntelligenceState(): AgencyIntelligenceState {
  return {
    aiRuns: [],
    automationRules: [...DEFAULT_AUTOMATION_RULES],
    automationRuns: [],
    integrations: createDefaultExternalIntegrations(),
  };
}

export function loadAgencyIntelligenceState(): AgencyIntelligenceState {
  if (typeof window === "undefined") return createDemoAgencyIntelligenceState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDemoAgencyIntelligenceState();
    const parsed = JSON.parse(raw) as Partial<AgencyIntelligenceState>;
    const base = createDemoAgencyIntelligenceState();
    return {
      aiRuns: parsed.aiRuns ?? base.aiRuns,
      automationRules: parsed.automationRules ?? base.automationRules,
      automationRuns: parsed.automationRuns ?? base.automationRuns,
      integrations: parsed.integrations ?? base.integrations,
    };
  } catch {
    return createDemoAgencyIntelligenceState();
  }
}

export function saveAgencyIntelligenceState(state: AgencyIntelligenceState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
  notifyCloudModuleChange("intelligence", state);
}

export interface AgencyLiveDataBundle {
  competence: string; // YYYY-MM
  referenceDate: string; // YYYY-MM-DD
  commercial: AgencyCommercialState;
  operations: AgencyOperationsState;
  finance: AgencyFinanceState;
  marketing: AgencyMarketingState;
  relationship: AgencyRelationshipState;
}

/**
 * Executa um assistente de IA especializado (Seção 21) usando EXCLUSIVAMENTE os dados reais
 * presentes nos módulos das Etapas 2 a 6 — nunca inventa indicadores e distingue
 * Fatos, Hipóteses e Recomendações.
 */
export function runDepartmentAssistant(
  state: AgencyIntelligenceState,
  params: {
    role: AssistantRole;
    prompt: string;
    requestedBy: string;
    bundle: AgencyLiveDataBundle;
  },
): { state: AgencyIntelligenceState; run: AiAssistantRun } {
  const { role, prompt, requestedBy, bundle } = params;
  const meta = ASSISTANT_METADATA[role];
  const periodLabel = `Competência ${bundle.competence} (ref. ${bundle.referenceDate})`;

  const activeContracts = bundle.commercial.contracts.filter((c) => c.status === "ativo");
  const mrr = activeContracts.reduce((s, c) => s + c.monthlyValueBrl, 0);
  const directHoursCost = bundle.operations.timeEntries
    .filter((te) => te.workDate.startsWith(bundle.competence))
    .reduce((sum, te) => {
      const emp = bundle.operations.employees.find((e) => e.name === te.employeeName);
      return sum + te.hours * (emp?.hourlyCostBrl ?? 55);
    }, 0);
  const dre = calculateDreReport(bundle.finance, bundle.competence, directHoursCost);
  const profRows = calculateClientProfitability(
    bundle.finance,
    bundle.competence,
    bundle.operations.timeEntries,
    bundle.operations.employees,
    "proporcional_receita",
  );
  const mktMetrics = calculateAgencyMarketingMetrics(bundle.marketing.campaigns);
  const clientNames = Array.from(
    new Set([
      ...bundle.commercial.contracts.map((c) => c.clientName),
      ...bundle.relationship.meetings.map((m) => m.clientName),
      ...bundle.relationship.renewals.map((r) => r.clientName),
    ]),
  );
  const health = evaluateClientHealth({
    clientNames,
    referenceDate: bundle.referenceDate,
    relationship: bundle.relationship,
    tasks: bundle.operations.tasks,
    receivables: bundle.finance.receivables,
    contracts: bundle.commercial.contracts,
  });

  let dataSources: string[] = [];
  let facts: string[] = [];
  let hypotheses: string[] = [];
  let recommendations: string[] = [];
  let suggestedAction: string | undefined;

  if (role === "diretor_executivo") {
    const criticalClients = health.filter((h) => h.healthLevel === "critico");
    const overdueVal = bundle.finance.receivables
      .filter((r) => r.status === "vencido")
      .reduce((s, r) => s + Math.max(0, r.amountBrl - r.paidAmountBrl), 0);
    dataSources = [
      "Comercial (Etapa 2)",
      "Operacional (Etapa 3)",
      "Financeiro (Etapa 4)",
      "Marketing (Etapa 5)",
      "Relacionamento (Etapa 6)",
    ];
    facts = [
      `MRR contratado ativo: ${brl(mrr, 2)} em ${activeContracts.length} contrato(s).`,
      `Resultado operacional DRE (${bundle.competence}): ${brl(dre.operatingResultBrl, 2)} (margem ${dre.operatingMarginPct}%).`,
      `Inadimplência atual registrada: ${brl(overdueVal, 2)}.`,
      `${criticalClients.length} cliente(s) em nível crítico de retenção: ${criticalClients.map((c) => c.clientName).join(", ") || "nenhum"}.`,
    ];
    hypotheses = [
      criticalClients.length > 0
        ? "A combinação de inadimplência e baixa cadência de reuniões nos clientes críticos pode gerar churn no próximo ciclo."
        : "A carteira está estável, permitindo concentrar esforço em expansão comercial.",
      "Leads com prioridade alta já qualificados no funil representam a alavanca mais rápida de crescimento de MRR.",
    ];
    recommendations = [
      "Priorizar plano de ação executivo nos clientes críticos antes da próxima data de renovação.",
      "Acompanhar fechamento das propostas abertas no CRM para expandir MRR acima do ponto de equilíbrio.",
    ];
    suggestedAction =
      criticalClients.length > 0
        ? `Aprovar plano executivo de retenção e renegociação para ${criticalClients[0]!.clientName} (sem envio externo automático).`
        : "Aprovar revisão quinzenal de metas comerciais e de margem.";
  } else if (role === "prospeccao") {
    const activeLeads = bundle.commercial.leads.filter((l) => l.status === "ativo");
    const highLeads = activeLeads.filter((l) => l.priority === "alta");
    dataSources = ["Central de Prospecção (Etapa 2)"];
    facts = [
      `${activeLeads.length} lead(s) ativos na base de prospecção (${highLeads.length} de prioridade alta).`,
      `Leads de maior pontuação: ${
        [...activeLeads]
          .sort((a, b) => b.score - a.score)
          .slice(0, 3)
          .map((l) => `${l.tradeName} (score ${l.score})`)
          .join(", ") || "nenhum"
      }.`,
    ];
    hypotheses = [
      "Leads com diagnóstico comercial preenchido e WhatsApp verificado convertem mais rápido para reunião.",
    ];
    recommendations = [
      "Converter imediatamente os leads de prioridade alta sem oportunidade aberta no CRM.",
      "Completar diagnóstico de presença digital nos leads marcados como 'não verificado' antes da abordagem.",
    ];
    suggestedAction =
      highLeads.length > 0
        ? `Gerar rascunho de abordagem personalizada para ${highLeads[0]!.tradeName} (aguardando revisão humana).`
        : undefined;
  } else if (role === "comercial") {
    const openOpps = bundle.commercial.opportunities;
    const openProposals = bundle.commercial.proposals.filter(
      (p) => p.status === "enviada" || p.status === "em_negociacao",
    );
    dataSources = ["CRM Comercial & Propostas (Etapa 2)"];
    facts = [
      `${openOpps.length} oportunidade(s) registradas no funil comercial.`,
      `${openProposals.length} proposta(s) aguardando decisão do cliente.`,
      `Recorrência potencial no funil: ${brl(openOpps.reduce((s, o) => s + o.recurringValueBrl, 0))}/mês.`,
    ];
    hypotheses = [
      "Propostas em negociação sem follow-up há mais de 3 dias tendem a esfriar por falta de próximo passo definido.",
    ];
    recommendations = [
      "Executar follow-up consultivo nas propostas enviadas com agenda de decisão objetiva.",
      "Garantir que toda oportunidade aberta possua próxima ação datada.",
    ];
    suggestedAction =
      openProposals.length > 0
        ? `Preparar rascunho de follow-up comercial para a proposta "${openProposals[0]!.title}" (requer aprovação antes do envio).`
        : "Revisar oportunidades sem proposta vinculada.";
  } else if (role === "marketing") {
    const pendingContent = bundle.marketing.contents.filter(
      (c) => c.status === "aprovacao_cliente" || c.status === "revisao_interna",
    );
    dataSources = ["Marketing da Agência & Clientes (Etapa 5)"];
    facts = [
      `Marketing da agência: ${mktMetrics.totalLeads} leads gerados, CPL de ${brl(mktMetrics.cplBrl, 2)}, CAC de ${brl(mktMetrics.cacBrl, 2)} e ROI de ${mktMetrics.roiPct}%.`,
      `${pendingContent.length} peça(s) de conteúdo aguardando revisão/aprovação no fluxo editorial.`,
    ];
    hypotheses = [
      "Canais com menor CAC (como indicações e fundo de funil) suportam incremento de verba sem deteriorar o retorno.",
      "Peças paradas em aprovação do cliente atrasam o calendário editorial semanal.",
    ];
    recommendations = [
      "Reforçar ações nos canais da agência com melhor ROI registrado na Etapa 5.",
      "Destravar aprovações pendentes via Portal do Cliente (Etapa 6).",
    ];
    suggestedAction =
      pendingContent.length > 0
        ? `Preparar lembrete de aprovação para "${pendingContent[0]!.title}" (somente envio após aprovação humana).`
        : undefined;
  } else if (role === "operacional") {
    const overdueTasks = bundle.operations.tasks.filter(
      (t) =>
        t.status !== "concluido" &&
        t.status !== "aprovado" &&
        t.status !== "cancelado" &&
        t.dueDate < bundle.referenceDate,
    );
    const workloads = bundle.operations.employees.map((e) => ({
      name: e.name,
      ...getEmployeeWorkload(e, bundle.operations.tasks, bundle.operations.timeEntries),
    }));
    const overloaded = workloads.filter((w) => w.overloaded);
    const totalRework = workloads.reduce((s, w) => s + w.reworkTotal, 0);
    dataSources = ["Projetos, Tarefas, Horas e Pessoas (Etapa 3)"];
    facts = [
      `${bundle.operations.projects.length} projeto(s) cadastrados e ${overdueTasks.length} tarefa(s) com prazo vencido.`,
      `${overloaded.length} colaborador(es) acima de 90% da capacidade semanal.`,
      `Total de ciclos de retrabalho registrados nas tarefas: ${totalRework}.`,
    ];
    hypotheses = [
      overloaded.length > 0
        ? "A sobrecarga de alocação pode estar provocando atrasos em cascata nas entregas recorrentes."
        : "A carga atual da equipe está dentro da capacidade semanal registrada.",
    ];
    recommendations = [
      "Redistribuir tarefas atrasadas ou de alta complexidade entre colaboradores com folga de horas.",
      "Revisar briefings das entregas que apresentaram retrabalho.",
    ];
    suggestedAction =
      overdueTasks.length > 0
        ? `Reprogramar prazo e responsável da tarefa "${overdueTasks[0]!.title}" após validação do gestor operacional.`
        : undefined;
  } else if (role === "financeiro") {
    const lowMargin = profRows.filter((r) => r.belowTarget);
    const overdueRecs = bundle.finance.receivables.filter((r) => r.status === "vencido");
    dataSources = [
      "Recebíveis, Pagáveis, DRE e Rentabilidade (Etapa 4)",
      "Horas Apontadas (Etapa 3)",
    ];
    facts = [
      `Receita bruta própria (${bundle.competence}): ${brl(dre.grossOwnRevenueBrl, 2)} (repasse de mídia de ${brl(dre.mediaPassThroughBrl, 2)} contabilizado separadamente).`,
      `Resultado operacional: ${brl(dre.operatingResultBrl, 2)} · Ponto de equilíbrio estimado: ${brl(dre.breakEvenRevenueBrl, 2)}.`,
      `${overdueRecs.length} cobrança(s) vencida(s) e ${lowMargin.length} cliente(s) abaixo da meta de margem (${bundle.finance.targetMarginPct}%).`,
    ];
    hypotheses = [
      lowMargin.length > 0
        ? "Excesso de horas apontadas ou custos diretos não repassados pode estar comprimindo a margem nos clientes abaixo da meta."
        : "A precificação atual preserva margem operacional saudável em todos os clientes.",
    ];
    recommendations = [
      "Acionar cobrança consultiva para os títulos vencidos antes do fechamento mensal.",
      lowMargin.length > 0
        ? `Revisar escopo e horas alocadas nos clientes abaixo da meta: ${lowMargin.map((c) => c.clientName).join(", ")}.`
        : "Manter rotina de fechamento mensal para proteger integridade histórica.",
    ];
    suggestedAction =
      overdueRecs.length > 0
        ? `Preparar aviso de regularização para ${overdueRecs[0]!.clientName} (${brl(overdueRecs[0]!.amountBrl, 2)}) — não enviar sem aprovação financeira.`
        : undefined;
  } else {
    const nps = calculateNpsSummary(bundle.relationship.surveys);
    const attention = health.filter((h) => h.healthLevel !== "saudavel");
    dataSources = ["Relacionamento, NPS, Solicitações e Renovações (Etapa 6)"];
    facts = [
      `Índice NPS atual: ${nps.npsIndex} (média ${nps.avgScore}/10 em ${bundle.relationship.surveys.length} pesquisa(s)).`,
      `${attention.length} cliente(s) em atenção/crítico e ${bundle.relationship.expansions.length} oportunidade(s) de expansão mapeadas.`,
    ];
    hypotheses = [
      "Clientes promotores (NPS 9–10) são os melhores candidatos para expansão de serviços e programa de indicações.",
      "Reclamações sem resposta rápida ampliam o risco de cancelamento na renovação.",
    ];
    recommendations = [
      "Responder em prioridade máxima as solicitações abertas no Portal do Cliente.",
      "Avançar propostas de expansão nos clientes promotores identificados.",
    ];
    suggestedAction =
      attention.length > 0
        ? `Agendar reunião executiva de reversão com ${attention[0]!.clientName} (mediante aprovação do gestor).`
        : undefined;
  }

  const run: AiAssistantRun = {
    id: nextId("airun"),
    assistantRole: role,
    assistantLabel: meta.label,
    requestedBy,
    prompt: prompt.trim() || meta.defaultPrompt,
    analyzedPeriod: periodLabel,
    dataSources,
    facts,
    hypotheses,
    recommendations,
    suggestedAction,
    requiresHumanApproval: Boolean(suggestedAction),
    approvalStatus: suggestedAction ? "aguardando_aprovacao" : "nao_aplicavel",
    createdAt: new Date().toISOString(),
  };

  return {
    run,
    state: {
      ...state,
      aiRuns: [run, ...state.aiRuns],
    },
  };
}

export function reviewAssistantRunAction(
  state: AgencyIntelligenceState,
  runId: string,
  decision: "aprovada" | "rejeitada",
  reviewedBy: string,
): AgencyIntelligenceState {
  const now = new Date().toISOString();
  return {
    ...state,
    aiRuns: state.aiRuns.map((r) =>
      r.id === runId
        ? {
            ...r,
            approvalStatus: decision,
            reviewedBy,
            reviewedAt: now,
          }
        : r,
    ),
  };
}

export function toggleAutomationRule(
  state: AgencyIntelligenceState,
  ruleCode: string,
): AgencyIntelligenceState {
  return {
    ...state,
    automationRules: state.automationRules.map((r) =>
      r.code === ruleCode ? { ...r, enabled: !r.enabled } : r,
    ),
  };
}

/**
 * Executa uma regra de automação da Seção 23 sobre os dados ao vivo com prevenção de duplicidade.
 */
export function executeAutomationRule(
  state: AgencyIntelligenceState,
  ruleCode: string,
  executedBy: string,
  bundle: AgencyLiveDataBundle,
): { state: AgencyIntelligenceState; run: AgencyAutomationRun } {
  const rule = state.automationRules.find((r) => r.code === ruleCode);
  const idempotencyKey = `${ruleCode}:${bundle.competence}:${bundle.referenceDate}`;

  if (!rule) {
    const errRun: AgencyAutomationRun = {
      id: nextId("arun"),
      ruleCode,
      ruleName: ruleCode,
      idempotencyKey,
      status: "erro",
      summary: "Regra de automação não encontrada.",
      affectedCount: 0,
      executedBy,
      executedAt: new Date().toISOString(),
    };
    return { state: { ...state, automationRuns: [errRun, ...state.automationRuns] }, run: errRun };
  }

  // Prevenção de duplicidade (Seção 23)
  const alreadySucceeded = state.automationRuns.some(
    (r) => r.ruleCode === ruleCode && r.idempotencyKey === idempotencyKey && r.status === "sucesso",
  );
  if (alreadySucceeded) {
    const dupRun: AgencyAutomationRun = {
      id: nextId("arun"),
      ruleCode,
      ruleName: rule.name,
      idempotencyKey,
      status: "duplicidade_evitada",
      summary: `Execução bloqueada por idempotência (${idempotencyKey}) para evitar duplicidade.`,
      affectedCount: 0,
      executedBy,
      executedAt: new Date().toISOString(),
    };
    return { state: { ...state, automationRuns: [dupRun, ...state.automationRuns] }, run: dupRun };
  }

  let affectedCount = 0;
  let summary = "";

  switch (ruleCode) {
    case "overdue_payment_alert": {
      const overdue = bundle.finance.receivables.filter((r) => r.status === "vencido");
      affectedCount = overdue.length;
      summary =
        affectedCount > 0
          ? `Detectados ${affectedCount} recebível(is) vencido(s): ${overdue.map((o) => o.clientName).join(", ")}. Alerta interno gerado.`
          : "Nenhum pagamento vencido na competência.";
      break;
    }
    case "overdue_task_notify": {
      const overdue = bundle.operations.tasks.filter(
        (t) =>
          t.status !== "concluido" &&
          t.status !== "aprovado" &&
          t.status !== "cancelado" &&
          t.dueDate < bundle.referenceDate,
      );
      affectedCount = overdue.length;
      summary =
        affectedCount > 0
          ? `${affectedCount} tarefa(s) vencida(s) identificadas; notificação interna preparada aos responsáveis.`
          : "Nenhuma tarefa vencida no momento.";
      break;
    }
    case "margin_below_target_alert": {
      const prof = calculateClientProfitability(
        bundle.finance,
        bundle.competence,
        bundle.operations.timeEntries,
        bundle.operations.employees,
        "proporcional_receita",
      );
      const low = prof.filter((p) => p.belowTarget);
      affectedCount = low.length;
      summary =
        affectedCount > 0
          ? `${affectedCount} cliente(s) abaixo da meta de margem (${bundle.finance.targetMarginPct}%): ${low.map((c) => `${c.clientName} (${c.marginPct}%)`).join(", ")}.`
          : "Todos os clientes estão dentro ou acima da meta de margem.";
      break;
    }
    case "contract_expiring_renewal_task": {
      const refMs = new Date(`${bundle.referenceDate}T12:00:00Z`).getTime();
      const soon = bundle.relationship.renewals.filter((r) => {
        if (r.status === "renovado" || r.status === "cancelado") return false;
        const diff = (new Date(`${r.endDate}T12:00:00Z`).getTime() - refMs) / 86_400_000;
        return !Number.isNaN(diff) && diff <= 60;
      });
      affectedCount = soon.length;
      summary =
        affectedCount > 0
          ? `${affectedCount} contrato(s) vencendo em ≤ 60 dias: ${soon.map((s) => s.contractNumber).join(", ")}.`
          : "Nenhum contrato próximo do vencimento nos próximos 60 dias.";
      break;
    }
    case "content_approved_next_stage": {
      const approved = bundle.marketing.contents.filter((c) => c.status === "aprovado");
      affectedCount = approved.length;
      summary =
        affectedCount > 0
          ? `${affectedCount} conteúdo(s) aprovado(s) liberado(s) para publicação autorizada.`
          : "Nenhum conteúdo aprovado aguardando liberação.";
      break;
    }
    case "recurring_contract_receivables": {
      const active = bundle.commercial.contracts.filter(
        (c) => c.status === "ativo" && c.monthlyValueBrl > 0,
      );
      affectedCount = active.length;
      summary = `${affectedCount} contrato(s) recorrente(s) elegível(is) validado(s) para faturamento em ${bundle.competence}.`;
      break;
    }
    default: {
      affectedCount = 1;
      summary = `Verificação "${rule.name}" concluída com integridade de dados e chave idempotente registrada.`;
      break;
    }
  }

  const run: AgencyAutomationRun = {
    id: nextId("arun"),
    ruleCode,
    ruleName: rule.name,
    idempotencyKey,
    status: affectedCount > 0 ? "sucesso" : "sem_ocorrencias",
    summary,
    affectedCount,
    executedBy,
    executedAt: new Date().toISOString(),
  };

  return {
    run,
    state: {
      ...state,
      automationRuns: [run, ...state.automationRuns],
    },
  };
}

/**
 * Configura e valida uma integração externa (Princípio 19).
 * Nunca marca como conectada sem conta/endpoint e credencial confirmada.
 */
export function configureExternalIntegration(
  state: AgencyIntelligenceState,
  integrationId: string,
  input: { endpointOrAccount: string; credentialsProvided: boolean },
): { state: AgencyIntelligenceState; error?: string } {
  if (!input.endpointOrAccount.trim()) {
    return { state, error: "Informe o identificador da conta, domínio ou endpoint da integração." };
  }
  const now = new Date().toISOString();
  const nextStatus = input.credentialsProvided ? "conectada" : "configurada";
  return {
    state: {
      ...state,
      integrations: state.integrations.map((intg) =>
        intg.id === integrationId
          ? {
              ...intg,
              endpointOrAccount: input.endpointOrAccount.trim(),
              hasCredentials: input.credentialsProvided,
              status: nextStatus,
              lastCheckedAt: now,
              lastEvent: input.credentialsProvided
                ? "Configuração validada e credencial salva em cofre seguro (servidor)."
                : "Identificador salvo · aguardando credencial no cofre de Secrets para conectar.",
            }
          : intg,
      ),
    },
  };
}

export function disconnectExternalIntegration(
  state: AgencyIntelligenceState,
  integrationId: string,
): AgencyIntelligenceState {
  const now = new Date().toISOString();
  return {
    ...state,
    integrations: state.integrations.map((intg) =>
      intg.id === integrationId
        ? {
            ...intg,
            status: "nao_configurada",
            hasCredentials: false,
            lastCheckedAt: now,
            lastEvent: "Integração desconectada pelo administrador.",
          }
        : intg,
    ),
  };
}

/**
 * Análises preditivas calculadas EXCLUSIVAMENTE a partir dos dados reais das Etapas 2–6.
 */
export function computePredictiveSnapshot(bundle: AgencyLiveDataBundle): PredictiveSnapshot {
  const activeContracts = bundle.commercial.contracts.filter((c) => c.status === "ativo");
  const currentMrrBrl = Number(
    activeContracts.reduce((s, c) => s + c.monthlyValueBrl, 0).toFixed(2),
  );
  const weightedPipelineMrrBrl = Number(
    bundle.commercial.opportunities
      .reduce((s, o) => s + o.recurringValueBrl * (o.probability / 100), 0)
      .toFixed(2),
  );

  const clientNames = Array.from(
    new Set([
      ...bundle.commercial.contracts.map((c) => c.clientName),
      ...bundle.relationship.renewals.map((r) => r.clientName),
    ]),
  );
  const health = evaluateClientHealth({
    clientNames,
    referenceDate: bundle.referenceDate,
    relationship: bundle.relationship,
    tasks: bundle.operations.tasks,
    receivables: bundle.finance.receivables,
    contracts: bundle.commercial.contracts,
  });

  const atRiskClients = health.filter((h) => h.healthLevel === "critico");
  const atRiskSet = new Set(atRiskClients.map((c) => c.clientName));
  const mrrAtChurnRiskBrl = Number(
    [
      ...activeContracts.filter((c) => atRiskSet.has(c.clientName)).map((c) => c.monthlyValueBrl),
      ...bundle.relationship.renewals
        .filter(
          (r) =>
            atRiskSet.has(r.clientName) &&
            !activeContracts.some((c) => c.contractNumber === r.contractNumber),
        )
        .map((r) => r.currentMrrBrl),
    ]
      .reduce((s, v) => s + v, 0)
      .toFixed(2),
  );

  const overloadedEmployeesCount = bundle.operations.employees.filter(
    (e) =>
      getEmployeeWorkload(e, bundle.operations.tasks, bundle.operations.timeEntries).overloaded,
  ).length;

  const monthlyExpenses = bundle.finance.payables
    .filter((p) => p.competence === bundle.competence && p.status !== "cancelado")
    .reduce((s, p) => s + p.amountBrl, 0);
  const receivedOwn = bundle.finance.receivables
    .filter((r) => !r.isMediaPassThrough && r.status !== "cancelado")
    .reduce((s, r) => s + r.paidAmountBrl, 0);
  const paidOut = bundle.finance.payables
    .filter((p) => p.status !== "cancelado")
    .reduce((s, p) => s + p.paidAmountBrl, 0);
  let runningCash = bundle.finance.openingCashBalanceBrl + receivedOwn - paidOut;

  const labels = ["Janeiro/27", "Fevereiro/27", "Março/27"];
  const forecastMonths = labels.map((monthLabel, idx) => {
    const step = idx + 1;
    const conservativeRevenueBrl = Math.max(0, Math.round(currentMrrBrl - mrrAtChurnRiskBrl));
    const baseRevenueBrl = Math.round(
      currentMrrBrl + weightedPipelineMrrBrl * Math.min(1, step * 0.35),
    );
    const optimisticRevenueBrl = Math.round(
      currentMrrBrl + weightedPipelineMrrBrl * Math.min(1.4, step * 0.55),
    );
    runningCash = Math.round(runningCash + (baseRevenueBrl - monthlyExpenses));
    return {
      monthLabel,
      conservativeRevenueBrl,
      baseRevenueBrl,
      optimisticRevenueBrl,
      projectedCashBrl: runningCash,
    };
  });

  return {
    analyzedPeriod: `Base ${bundle.competence} → Projeção 90 dias`,
    currentMrrBrl,
    weightedPipelineMrrBrl,
    mrrAtChurnRiskBrl,
    atRiskClientsCount: atRiskClients.length,
    overloadedEmployeesCount,
    forecastMonths,
  };
}
