import type { PlanCode, RoleCode } from "@/lib/foundation/types";

export type BillingCycle = "mensal" | "anual";
export type BillingStatus = "ativa" | "pendente" | "inadimplente" | "suspensa" | "cancelada";
export type PaymentGateway = "asaas" | "pagarme" | "stripe_br" | "manual";

export interface Subscription {
  id: string;
  organizationId: string;
  planCode: PlanCode;
  billingCycle: BillingCycle;
  status: BillingStatus;
  gateway: PaymentGateway;
  monthlyAmountBrl: number;
  setupFeeBrl: number;
  nextBillingDate: string; // YYYY-MM-DD
}

export type InvoiceKind = "mensalidade" | "implantacao" | "pacote_ia";
export type InvoiceStatus = "aberta" | "paga" | "atrasada" | "cancelada";

export interface Invoice {
  id: string;
  organizationId: string;
  kind: InvoiceKind;
  description: string;
  amountBrl: number;
  dueDate: string; // YYYY-MM-DD
  paidAt?: string | undefined;
  status: InvoiceStatus;
  createdAt: string;
}

export interface ClientCostRecord {
  organizationId: string;
  aiCostBrl: number;
  whatsappCostBrl: number;
  infraCostBrl: number;
}

export interface ClientMarginRow {
  organizationId: string;
  tradeName: string;
  planName: string;
  billingStatus: BillingStatus;
  mrrBrl: number;
  aiCostBrl: number;
  otherCostBrl: number;
  totalCostBrl: number;
  marginBrl: number;
  marginPct: number;
  healthy: boolean;
}

export type TicketCategory = "tecnico" | "ia_agente" | "whatsapp" | "financeiro" | "implantacao";
export type TicketPriority = "baixa" | "media" | "alta" | "critica";
export type TicketStatus =
  "aberto" | "em_analise" | "aguardando_cliente" | "resolvido" | "encerrado";

export interface TicketComment {
  id: string;
  authorName: string;
  authorRole: RoleCode;
  body: string;
  isInternal: boolean;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  organizationId: string;
  subject: string;
  description: string;
  category: TicketCategory;
  priority: TicketPriority;
  status: TicketStatus;
  requesterName: string;
  assigneeName: string;
  slaHours: number;
  firstResponseAt?: string | undefined;
  resolvedAt?: string | undefined;
  attachments?: string[] | undefined;
  comments: TicketComment[];
  createdAt: string;
}

export interface AgencyOpsState {
  subscriptions: Subscription[];
  invoices: Invoice[];
  costs: ClientCostRecord[];
  tickets: SupportTicket[];
}
