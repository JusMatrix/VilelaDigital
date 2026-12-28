export type FinancialStatus =
  "previsto" | "aberto" | "parcial" | "liquidado" | "vencido" | "cancelado";

export type ReceivableKind =
  | "mensalidade"
  | "implantacao"
  | "projeto_pontual"
  | "parcelamento"
  | "servico_adicional"
  | "repasse_midia";

export type CostNature = "custo_direto" | "despesa_indireta" | "imposto";
export type IndirectAllocationMode = "sem_rateio" | "proporcional_receita" | "igualitario";

export interface PaymentRecord {
  id: string;
  amountBrl: number; // negativo quando estorno
  paidAt: string; // YYYY-MM-DD
  method: string;
  isReversal: boolean;
  notes: string;
}

export interface ReceivableEntry {
  id: string;
  clientName: string;
  contractNumber: string;
  projectName?: string | undefined;
  kind: ReceivableKind;
  description: string;
  category: string;
  costCenter: string;
  competence: string; // YYYY-MM
  dueDate: string; // YYYY-MM-DD
  amountBrl: number;
  paidAmountBrl: number;
  isMediaPassThrough: boolean;
  paymentMethod: string;
  status: FinancialStatus;
  recurrenceKey?: string | undefined;
  payments: PaymentRecord[];
  createdAt: string;
}

export interface PayableEntry {
  id: string;
  supplierName: string;
  clientName?: string | undefined;
  contractNumber?: string | undefined;
  description: string;
  category: string;
  costCenter: string;
  costNature: CostNature;
  competence: string; // YYYY-MM
  dueDate: string; // YYYY-MM-DD
  paidAt?: string | undefined;
  amountBrl: number;
  paidAmountBrl: number;
  paymentMethod: string;
  receiptName?: string | undefined;
  status: FinancialStatus;
  createdAt: string;
}

export interface CommissionEntry {
  id: string;
  sellerName: string;
  clientName: string;
  contractNumber: string;
  competence: string; // YYYY-MM
  baseAmountBrl: number;
  ratePct: number;
  commissionBrl: number;
  status: "pendente" | "pago";
}

export interface MonthlyClosure {
  competence: string; // YYYY-MM
  closedBy: string;
  closedAt: string;
  ownRevenueBrl: number;
  totalExpensesBrl: number;
  operatingResultBrl: number;
}

export interface DreReport {
  competence: string;
  grossOwnRevenueBrl: number;
  mediaPassThroughBrl: number;
  taxesBrl: number;
  netRevenueBrl: number;
  directCostsBrl: number;
  contributionMarginBrl: number;
  contributionMarginPct: number;
  indirectExpensesBrl: number;
  operatingResultBrl: number;
  operatingMarginPct: number;
  breakEvenRevenueBrl: number;
}

export interface ClientProfitabilityRow {
  clientName: string;
  ownRevenueBrl: number;
  mediaPassThroughBrl: number;
  directHoursCostBrl: number;
  directThirdPartyCostBrl: number;
  allocatedIndirectCostBrl: number;
  contributionMarginBrl: number;
  netResultBrl: number;
  marginPct: number;
  belowTarget: boolean;
}

export interface AgencyFinanceState {
  openingCashBalanceBrl: number;
  targetMarginPct: number;
  costCenters: string[];
  receivables: ReceivableEntry[];
  payables: PayableEntry[];
  commissions: CommissionEntry[];
  closures: MonthlyClosure[];
}
