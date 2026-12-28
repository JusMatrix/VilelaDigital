import { notifyCloudModuleChange } from "@/lib/supabase/cloudBridge";
import type { Organization, Plan, RoleCode, TenantScope } from "@/lib/foundation/types";
import type {
  AgencyOpsState,
  BillingStatus,
  ClientCostRecord,
  ClientMarginRow,
  Invoice,
  InvoiceKind,
  InvoiceStatus,
  PaymentGateway,
  Subscription,
  SupportTicket,
  TicketCategory,
  TicketPriority,
  TicketStatus,
} from "./types";

const STORAGE_KEY = "ecossistema_ia.agency_ops.v1";

export const GATEWAY_LABELS: Record<PaymentGateway, string> = {
  asaas: "Asaas (PIX / Boleto / Cartão)",
  pagarme: "Pagar.me",
  stripe_br: "Stripe Brasil",
  manual: "Faturamento manual",
};

export const BILLING_STATUS_LABELS: Record<BillingStatus, string> = {
  ativa: "Ativa",
  pendente: "Pendente",
  inadimplente: "Inadimplente",
  suspensa: "Suspensa",
  cancelada: "Cancelada",
};

export const INVOICE_KIND_LABELS: Record<InvoiceKind, string> = {
  mensalidade: "Mensalidade",
  implantacao: "Implantação",
  pacote_ia: "Pacote extra IA",
};

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  aberta: "Em aberto",
  paga: "Paga",
  atrasada: "Atrasada",
  cancelada: "Cancelada",
};

export const TICKET_CATEGORY_LABELS: Record<TicketCategory, string> = {
  tecnico: "Técnico",
  ia_agente: "Agentes IA",
  whatsapp: "WhatsApp / Meta",
  financeiro: "Financeiro",
  implantacao: "Implantação",
};

export const TICKET_PRIORITY_LABELS: Record<TicketPriority, string> = {
  baixa: "Baixa",
  media: "Média",
  alta: "Alta",
  critica: "Crítica",
};

export const TICKET_PRIORITY_STYLES: Record<TicketPriority, string> = {
  baixa: "bg-secondary text-muted-foreground",
  media: "bg-primary/15 text-primary",
  alta: "bg-warning/15 text-warning",
  critica: "bg-destructive/15 text-destructive",
};

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  aberto: "Aberto",
  em_analise: "Em análise",
  aguardando_cliente: "Aguardando cliente",
  resolvido: "Resolvido",
  encerrado: "Encerrado",
};

export const SLA_HOURS_BY_PRIORITY: Record<TicketPriority, number> = {
  critica: 2,
  alta: 4,
  media: 12,
  baixa: 24,
};

function nextId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createInitialAgencyOpsState(): AgencyOpsState {
  const subscriptions: Subscription[] = [
    {
      id: "sub-1",
      organizationId: "org-vida-plena",
      planCode: "profissional",
      billingCycle: "mensal",
      status: "ativa",
      gateway: "asaas",
      monthlyAmountBrl: 2190,
      setupFeeBrl: 3500,
      nextBillingDate: "2027-01-14",
    },
    {
      id: "sub-2",
      organizationId: "org-bem-estar",
      planCode: "essencial",
      billingCycle: "mensal",
      status: "inadimplente",
      gateway: "asaas",
      monthlyAmountBrl: 990,
      setupFeeBrl: 1800,
      nextBillingDate: "2027-01-22",
    },
    {
      id: "sub-3",
      organizationId: "org-alicerce",
      planCode: "gestao",
      billingCycle: "mensal",
      status: "ativa",
      gateway: "pagarme",
      monthlyAmountBrl: 4490,
      setupFeeBrl: 6500,
      nextBillingDate: "2027-01-05",
    },
    {
      id: "sub-4",
      organizationId: "org-forma",
      planCode: "essencial",
      billingCycle: "mensal",
      status: "suspensa",
      gateway: "manual",
      monthlyAmountBrl: 990,
      setupFeeBrl: 1500,
      nextBillingDate: "2026-12-01",
    },
  ];

  const invoices: Invoice[] = [
    {
      id: "inv-1",
      organizationId: "org-vida-plena",
      kind: "mensalidade",
      description: "Mensalidade Plano Profissional — Dez/2026",
      amountBrl: 2190,
      dueDate: "2026-12-14",
      paidAt: "2026-12-13T14:20:00.000Z",
      status: "paga",
      createdAt: "2026-12-01T08:00:00.000Z",
    },
    {
      id: "inv-2",
      organizationId: "org-bem-estar",
      kind: "mensalidade",
      description: "Mensalidade Plano Essencial — Dez/2026",
      amountBrl: 990,
      dueDate: "2026-12-22",
      status: "atrasada",
      createdAt: "2026-12-08T08:00:00.000Z",
    },
    {
      id: "inv-3",
      organizationId: "org-alicerce",
      kind: "implantacao",
      description: "Projeto de Implantação Assistida (Parcela 2/2)",
      amountBrl: 3250,
      dueDate: "2026-12-28",
      status: "aberta",
      createdAt: "2026-12-10T10:00:00.000Z",
    },
    {
      id: "inv-4",
      organizationId: "org-alicerce",
      kind: "mensalidade",
      description: "Mensalidade Plano Gestão — Dez/2026",
      amountBrl: 4490,
      dueDate: "2026-12-05",
      paidAt: "2026-12-05T11:10:00.000Z",
      status: "paga",
      createdAt: "2026-11-25T08:00:00.000Z",
    },
  ];

  const costs: ClientCostRecord[] = [
    {
      organizationId: "org-vida-plena",
      aiCostBrl: 538.8,
      whatsappCostBrl: 142.0,
      infraCostBrl: 95.0,
    },
    {
      organizationId: "org-bem-estar",
      aiCostBrl: 142.0,
      whatsappCostBrl: 68.5,
      infraCostBrl: 75.0,
    },
    {
      organizationId: "org-alicerce",
      aiCostBrl: 390.0,
      whatsappCostBrl: 210.0,
      infraCostBrl: 160.0,
    },
    {
      organizationId: "org-forma",
      aiCostBrl: 18.0,
      whatsappCostBrl: 0,
      infraCostBrl: 45.0,
    },
  ];

  const tickets: SupportTicket[] = [
    {
      id: "tkt-1",
      organizationId: "org-vida-plena",
      subject: "Aprovação de novo template HSM para lembrete de sábado",
      description:
        "Submetemos o template confirmacao_reuniao e gostaríamos de validar se os placeholders estão corretos para o Agente SDR.",
      category: "whatsapp",
      priority: "alta",
      status: "em_analise",
      requesterName: "Ana Ribeiro",
      assigneeName: "Rodrigo Vasconcelos",
      slaHours: 4,
      firstResponseAt: "2026-12-26T14:15:00.000Z",
      comments: [
        {
          id: "tcm-1",
          authorName: "Rodrigo Vasconcelos",
          authorRole: "superadmin",
          body: "Olá Ana! Validamos a estrutura do template; assim que a Meta aprovar ele já aparecerá liberado na caixa de entrada.",
          isInternal: false,
          createdAt: "2026-12-26T14:15:00.000Z",
        },
        {
          id: "tcm-2",
          authorName: "Rodrigo Vasconcelos",
          authorRole: "superadmin",
          body: "Nota interna: acompanhar aprovação na WABA 104928374651920 amanhã cedo.",
          isInternal: true,
          createdAt: "2026-12-26T14:18:00.000Z",
        },
      ],
      createdAt: "2026-12-26T13:40:00.000Z",
    },
    {
      id: "tkt-2",
      organizationId: "org-bem-estar",
      subject: "Solicitação de pacote extra +2.000 execuções de IA",
      description:
        "Atingimos 100% da cota mensal hoje de manhã e queremos contratar pacote adicional para reativar o agente de atendimento.",
      category: "financeiro",
      priority: "critica",
      status: "aberto",
      requesterName: "Carlos Mendes",
      assigneeName: "Equipe Ecossistema IA",
      slaHours: 2,
      comments: [],
      createdAt: "2026-12-26T15:02:00.000Z",
    },
    {
      id: "tkt-3",
      organizationId: "org-alicerce",
      subject: "Ajuste de prompt na tabela de financiamento imobiliário",
      description:
        "Precisamos garantir que o Agente SDR nunca informe taxa de juros sem consultar a base PDF.",
      category: "ia_agente",
      priority: "media",
      status: "resolvido",
      requesterName: "Júlia Prado",
      assigneeName: "Rodrigo Vasconcelos",
      slaHours: 12,
      firstResponseAt: "2026-12-24T11:00:00.000Z",
      resolvedAt: "2026-12-24T15:30:00.000Z",
      comments: [
        {
          id: "tcm-3",
          authorName: "Rodrigo Vasconcelos",
          authorRole: "superadmin",
          body: "Publicamos nova versão do prompt com guardrail estrito e validamos no Sandbox.",
          isInternal: false,
          createdAt: "2026-12-24T15:30:00.000Z",
        },
      ],
      createdAt: "2026-12-24T09:50:00.000Z",
    },
  ];

  return { subscriptions, invoices, costs, tickets };
}

export function loadAgencyOpsState(): AgencyOpsState {
  if (typeof window === "undefined") return createInitialAgencyOpsState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialAgencyOpsState();
    const parsed = JSON.parse(raw) as Partial<AgencyOpsState>;
    if (!parsed.subscriptions || !parsed.invoices || !parsed.tickets) {
      return createInitialAgencyOpsState();
    }
    return {
      subscriptions: parsed.subscriptions,
      invoices: parsed.invoices,
      costs: parsed.costs ?? createInitialAgencyOpsState().costs,
      tickets: parsed.tickets,
    };
  } catch {
    return createInitialAgencyOpsState();
  }
}

export function saveAgencyOpsState(state: AgencyOpsState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
  notifyCloudModuleChange("client_agency_ops", state);
}

export function calculateClientMargins(
  organizations: Organization[],
  plans: Plan[],
  state: AgencyOpsState,
): ClientMarginRow[] {
  return organizations.map((org) => {
    const plan = plans.find((p) => p.code === org.planCode);
    const sub = state.subscriptions.find((s) => s.organizationId === org.id);
    const cost = state.costs.find((c) => c.organizationId === org.id);

    const mrrBrl =
      org.status === "suspenso" || org.status === "cancelado"
        ? 0
        : (sub?.monthlyAmountBrl ?? plan?.monthlyPriceBrl ?? 0);
    const aiCostBrl = cost?.aiCostBrl ?? Number((org.usedAiExecutions * 0.04).toFixed(2));
    const otherCostBrl = Number(
      ((cost?.whatsappCostBrl ?? 0) + (cost?.infraCostBrl ?? 60)).toFixed(2),
    );
    const totalCostBrl = Number((aiCostBrl + otherCostBrl).toFixed(2));
    const marginBrl = Number((mrrBrl - totalCostBrl).toFixed(2));
    const marginPct = mrrBrl > 0 ? Math.round((marginBrl / mrrBrl) * 100) : 0;

    return {
      organizationId: org.id,
      tradeName: org.tradeName,
      planName: plan?.name ?? org.planCode,
      billingStatus: sub?.status ?? (org.status === "suspenso" ? "suspensa" : "ativa"),
      mrrBrl,
      aiCostBrl,
      otherCostBrl,
      totalCostBrl,
      marginBrl,
      marginPct,
      healthy: mrrBrl === 0 || marginPct >= 50,
    };
  });
}

function syncSubscriptionStatusFromInvoices(
  subscriptions: Subscription[],
  invoices: Invoice[],
  organizationId: string,
): Subscription[] {
  const hasOverdue = invoices.some(
    (inv) => inv.organizationId === organizationId && inv.status === "atrasada",
  );
  return subscriptions.map((sub) => {
    if (sub.organizationId !== organizationId) return sub;
    if (sub.status === "suspensa" || sub.status === "cancelada") return sub;
    return {
      ...sub,
      status: hasOverdue ? "inadimplente" : "ativa",
    };
  });
}

export function createInvoice(
  state: AgencyOpsState,
  input: {
    organizationId: string;
    kind: InvoiceKind;
    description: string;
    amountBrl: number;
    dueDate: string;
  },
): { state: AgencyOpsState; invoice: Invoice } {
  const invoice: Invoice = {
    id: nextId("inv"),
    organizationId: input.organizationId,
    kind: input.kind,
    description: input.description.trim(),
    amountBrl: Math.max(0, input.amountBrl),
    dueDate: input.dueDate,
    status: "aberta",
    createdAt: new Date().toISOString(),
  };
  return {
    invoice,
    state: {
      ...state,
      invoices: [invoice, ...state.invoices],
    },
  };
}

export function markInvoiceStatus(
  state: AgencyOpsState,
  invoiceId: string,
  status: InvoiceStatus,
): AgencyOpsState {
  const target = state.invoices.find((i) => i.id === invoiceId);
  if (!target) return state;

  const nextInvoices = state.invoices.map((inv) =>
    inv.id === invoiceId
      ? {
          ...inv,
          status,
          paidAt: status === "paga" ? new Date().toISOString() : undefined,
        }
      : inv,
  );

  return {
    ...state,
    invoices: nextInvoices,
    subscriptions: syncSubscriptionStatusFromInvoices(
      state.subscriptions,
      nextInvoices,
      target.organizationId,
    ),
  };
}

export function updateSubscriptionGateway(
  state: AgencyOpsState,
  organizationId: string,
  gateway: PaymentGateway,
): AgencyOpsState {
  return {
    ...state,
    subscriptions: state.subscriptions.map((s) =>
      s.organizationId === organizationId ? { ...s, gateway } : s,
    ),
  };
}

export function createSupportTicket(
  state: AgencyOpsState,
  input: {
    organizationId: string;
    subject: string;
    description: string;
    category: TicketCategory;
    priority: TicketPriority;
    requesterName: string;
    attachments?: string[] | undefined;
  },
): { state: AgencyOpsState; ticket: SupportTicket } {
  const ticket: SupportTicket = {
    id: nextId("tkt"),
    organizationId: input.organizationId,
    subject: input.subject.trim(),
    description: input.description.trim(),
    category: input.category,
    priority: input.priority,
    status: "aberto",
    requesterName: input.requesterName,
    assigneeName: "Equipe Ecossistema IA",
    slaHours: SLA_HOURS_BY_PRIORITY[input.priority],
    attachments: input.attachments,
    comments: [],
    createdAt: new Date().toISOString(),
  };
  return {
    ticket,
    state: {
      ...state,
      tickets: [ticket, ...state.tickets],
    },
  };
}

export function getTicketResponseMetrics(ticket: SupportTicket): {
  firstResponseLabel: string;
  resolutionLabel: string;
} {
  const createdMs = new Date(ticket.createdAt).getTime();
  const formatDiff = (endIso?: string) => {
    if (!endIso || Number.isNaN(createdMs)) return "—";
    const diffMin = Math.max(1, Math.round((new Date(endIso).getTime() - createdMs) / 60_000));
    if (diffMin < 60) return `${diffMin} min`;
    const hours = Math.floor(diffMin / 60);
    const mins = diffMin % 60;
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  };
  return {
    firstResponseLabel: formatDiff(ticket.firstResponseAt),
    resolutionLabel: formatDiff(ticket.resolvedAt),
  };
}

export function updateTicketStatus(
  state: AgencyOpsState,
  ticketId: string,
  status: TicketStatus,
  assigneeName?: string,
): AgencyOpsState {
  const now = new Date().toISOString();
  return {
    ...state,
    tickets: state.tickets.map((t) => {
      if (t.id !== ticketId) return t;
      return {
        ...t,
        status,
        assigneeName: assigneeName ?? t.assigneeName,
        firstResponseAt: t.firstResponseAt ?? (status !== "aberto" ? now : undefined),
        resolvedAt:
          status === "resolvido" || status === "encerrado" ? (t.resolvedAt ?? now) : undefined,
      };
    }),
  };
}

export function assignSupportTicket(
  state: AgencyOpsState,
  ticketId: string,
  assigneeName: string,
): AgencyOpsState {
  const trimmed = assigneeName.trim();
  if (!trimmed) return state;
  return {
    ...state,
    tickets: state.tickets.map((t) => (t.id === ticketId ? { ...t, assigneeName: trimmed } : t)),
  };
}

export function getTicketSlaState(
  ticket: SupportTicket,
  nowMs = Date.now(),
): { elapsedHours: number; breached: boolean; label: string } {
  const createdMs = new Date(ticket.createdAt).getTime();
  const endMs = ticket.resolvedAt ? new Date(ticket.resolvedAt).getTime() : nowMs;
  const elapsedHours = Math.max(0, Math.round(((endMs - createdMs) / 3_600_000) * 10) / 10);
  const breached = elapsedHours > ticket.slaHours;
  if (ticket.resolvedAt) {
    return {
      elapsedHours,
      breached,
      label: breached
        ? `Resolvido fora do SLA (${elapsedHours}h)`
        : `Resolvido no SLA (${elapsedHours}h)`,
    };
  }
  return {
    elapsedHours,
    breached,
    label: breached
      ? `SLA estourado (${elapsedHours}h / ${ticket.slaHours}h)`
      : `No prazo (${elapsedHours}h / ${ticket.slaHours}h)`,
  };
}

export function addTicketComment(
  state: AgencyOpsState,
  ticketId: string,
  input: {
    authorName: string;
    authorRole: RoleCode;
    body: string;
    isInternal: boolean;
  },
): AgencyOpsState {
  const trimmed = input.body.trim();
  if (!trimmed) return state;
  const now = new Date().toISOString();
  // Only superadmin can write internal agency notes
  const safeInternal = input.authorRole === "superadmin" ? input.isInternal : false;

  return {
    ...state,
    tickets: state.tickets.map((t) => {
      if (t.id !== ticketId) return t;
      return {
        ...t,
        firstResponseAt:
          t.firstResponseAt ??
          (input.authorRole === "superadmin" && !safeInternal ? now : undefined),
        comments: [
          ...t.comments,
          {
            id: nextId("tcm"),
            authorName: input.authorName,
            authorRole: input.authorRole,
            body: trimmed,
            isInternal: safeInternal,
            createdAt: now,
          },
        ],
      };
    }),
  };
}

/**
 * Multi-tenant + internal-note protection (mirrors Phase 5 RLS):
 * - Superadmin in agency mode sees all tickets including internal notes.
 * - Client users only see tickets of their active organization and NEVER internal agency notes.
 */
export function getVisibleTickets(
  state: AgencyOpsState,
  scope: TenantScope,
  activeOrgId: string | null,
  role: RoleCode,
): SupportTicket[] {
  const includeInternal = role === "superadmin";
  const filtered =
    scope === "agency" && role === "superadmin"
      ? state.tickets
      : activeOrgId
        ? state.tickets.filter((t) => t.organizationId === activeOrgId)
        : [];

  if (includeInternal) return filtered;
  return filtered.map((t) => ({
    ...t,
    comments: t.comments.filter((c) => !c.isInternal),
  }));
}
