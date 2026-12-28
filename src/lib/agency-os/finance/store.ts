import type { AgencyContract } from "@/lib/agency-os/commercial/types";
import type { AgencyEmployee, TimeEntry } from "@/lib/agency-os/operations/types";
import type {
  AgencyFinanceState,
  ClientProfitabilityRow,
  CostNature,
  DreReport,
  FinancialStatus,
  IndirectAllocationMode,
  MonthlyClosure,
  PayableEntry,
  ReceivableEntry,
  ReceivableKind,
} from "./types";

import { notifyCloudModuleChange } from "@/lib/supabase/cloudBridge";

const STORAGE_KEY = "agency_os.finance.v1";

export const FINANCIAL_STATUS_LABELS: Record<FinancialStatus, string> = {
  previsto: "Previsto",
  aberto: "Aberto",
  parcial: "Parcial",
  liquidado: "Liquidado",
  vencido: "Vencido",
  cancelado: "Cancelado",
};

export const RECEIVABLE_KIND_LABELS: Record<ReceivableKind, string> = {
  mensalidade: "Mensalidade",
  implantacao: "Implantação",
  projeto_pontual: "Projeto pontual",
  parcelamento: "Parcelamento",
  servico_adicional: "Serviço adicional",
  repasse_midia: "Repasse de mídia (não-receita)",
};

export const PAYABLE_CATEGORIES = [
  "Equipe",
  "Prestadores",
  "Ferramentas",
  "Software",
  "Comissões",
  "Impostos",
  "Marketing",
  "Aluguel",
  "Despesas administrativas",
  "Fornecedores",
  "Custos operacionais",
] as const;

export const DEFAULT_COST_CENTERS = [
  "Operacional",
  "Comercial",
  "Marketing",
  "Inteligência Artificial",
  "Administrativo",
] as const;

function nextId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function isCompetenceClosed(state: AgencyFinanceState, competence: string): boolean {
  return state.closures.some((c) => c.competence === competence);
}

export function createDemoAgencyFinanceState(): AgencyFinanceState {
  const now = "2026-12-27T10:00:00.000Z";

  const receivables: ReceivableEntry[] = [
    {
      id: "rec-1",
      clientName: "Clínica Vida Plena",
      contractNumber: "CTR-2026-001",
      kind: "mensalidade",
      description: "Mensalidade Dez/2026 · Growth + Agentes IA",
      category: "Receita Recorrente",
      costCenter: "Operacional",
      competence: "2026-12",
      dueDate: "2026-12-10",
      amountBrl: 4490,
      paidAmountBrl: 4490,
      isMediaPassThrough: false,
      paymentMethod: "Pix",
      status: "liquidado",
      recurrenceKey: "CTR-2026-001:2026-12",
      payments: [
        {
          id: "pay-1",
          amountBrl: 4490,
          paidAt: "2026-12-10",
          method: "Pix",
          isReversal: false,
          notes: "Liquidado no vencimento",
        },
      ],
      createdAt: "2026-12-01T09:00:00.000Z",
    },
    {
      id: "rec-2",
      clientName: "Clínica Vida Plena",
      contractNumber: "CTR-2026-001",
      kind: "repasse_midia",
      description: "Verba de mídia Meta/Google Ads (repasse integral ao cliente)",
      category: "Repasse de Mídia",
      costCenter: "Marketing",
      competence: "2026-12",
      dueDate: "2026-12-08",
      amountBrl: 6000,
      paidAmountBrl: 6000,
      isMediaPassThrough: true,
      paymentMethod: "Boleto",
      status: "liquidado",
      payments: [
        {
          id: "pay-2",
          amountBrl: 6000,
          paidAt: "2026-12-08",
          method: "Boleto",
          isReversal: false,
          notes: "Repasse contabilizado fora da receita própria da agência",
        },
      ],
      createdAt: "2026-12-01T09:10:00.000Z",
    },
    {
      id: "rec-3",
      clientName: "Construtora Alicerce",
      contractNumber: "CTR-2026-002",
      kind: "implantacao",
      description: "Implantação SDR Imobiliário (50% entrada + 50% entrega)",
      category: "Implantação",
      costCenter: "Inteligência Artificial",
      competence: "2026-12",
      dueDate: "2026-12-20",
      amountBrl: 4500,
      paidAmountBrl: 2250,
      isMediaPassThrough: false,
      paymentMethod: "Pix",
      status: "parcial",
      payments: [
        {
          id: "pay-3",
          amountBrl: 2250,
          paidAt: "2026-12-05",
          method: "Pix",
          isReversal: false,
          notes: "Entrada 50%",
        },
      ],
      createdAt: "2026-12-02T10:00:00.000Z",
    },
    {
      id: "rec-4",
      clientName: "Farmácia Bem Estar",
      contractNumber: "CTR-2026-003",
      kind: "mensalidade",
      description: "Mensalidade Dez/2026 · Plano Essencial",
      category: "Receita Recorrente",
      costCenter: "Operacional",
      competence: "2026-12",
      dueDate: "2026-12-15",
      amountBrl: 2190,
      paidAmountBrl: 0,
      isMediaPassThrough: false,
      paymentMethod: "Boleto",
      status: "vencido",
      recurrenceKey: "CTR-2026-003:2026-12",
      payments: [],
      createdAt: "2026-12-01T09:00:00.000Z",
    },
  ];

  const payables: PayableEntry[] = [
    {
      id: "pbl-1",
      supplierName: "Folha Equipe & Prestadores",
      description: "Remuneração equipe fixa / gestão Dez/2026",
      category: "Equipe",
      costCenter: "Operacional",
      costNature: "despesa_indireta",
      competence: "2026-12",
      dueDate: "2026-12-28",
      paidAt: "2026-12-26",
      amountBrl: 3800,
      paidAmountBrl: 3800,
      paymentMethod: "Transferência",
      status: "liquidado",
      createdAt: now,
    },
    {
      id: "pbl-2",
      supplierName: "Provedores IA & WhatsApp Cloud",
      clientName: "Clínica Vida Plena",
      contractNumber: "CTR-2026-001",
      description: "Consumo APIs IA + mensagens HSM Dez/2026",
      category: "Ferramentas",
      costCenter: "Inteligência Artificial",
      costNature: "custo_direto",
      competence: "2026-12",
      dueDate: "2026-12-22",
      paidAt: "2026-12-22",
      amountBrl: 420,
      paidAmountBrl: 420,
      paymentMethod: "Cartão Corporativo",
      status: "liquidado",
      createdAt: now,
    },
    {
      id: "pbl-3",
      supplierName: "Simples Nacional / DAS",
      description: "Guia de impostos sobre faturamento Dez/2026",
      category: "Impostos",
      costCenter: "Administrativo",
      costNature: "imposto",
      competence: "2026-12",
      dueDate: "2027-01-20",
      amountBrl: 670,
      paidAmountBrl: 0,
      paymentMethod: "Boleto",
      status: "aberto",
      createdAt: now,
    },
    {
      id: "pbl-4",
      supplierName: "Coworking & Infra SaaS",
      description: "Aluguel escritório + licenças operacionais",
      category: "Aluguel",
      costCenter: "Administrativo",
      costNature: "despesa_indireta",
      competence: "2026-12",
      dueDate: "2026-12-10",
      paidAt: "2026-12-10",
      amountBrl: 1450,
      paidAmountBrl: 1450,
      paymentMethod: "Boleto",
      status: "liquidado",
      createdAt: now,
    },
  ];

  const commissions = [
    {
      id: "com-1",
      sellerName: "Marina Costa",
      clientName: "Clínica Vida Plena",
      contractNumber: "CTR-2026-001",
      competence: "2026-12",
      baseAmountBrl: 4490,
      ratePct: 8,
      commissionBrl: 359.2,
      status: "pago" as const,
    },
    {
      id: "com-2",
      sellerName: "Bruno Almeida",
      clientName: "Construtora Alicerce",
      contractNumber: "CTR-2026-002",
      competence: "2026-12",
      baseAmountBrl: 4500,
      ratePct: 10,
      commissionBrl: 450,
      status: "pendente" as const,
    },
  ];

  return {
    openingCashBalanceBrl: 18500,
    targetMarginPct: 45,
    costCenters: [...DEFAULT_COST_CENTERS],
    receivables,
    payables,
    commissions,
    closures: [],
  };
}

export function loadAgencyFinanceState(): AgencyFinanceState {
  if (typeof window === "undefined") return createDemoAgencyFinanceState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDemoAgencyFinanceState();
    const parsed = JSON.parse(raw) as Partial<AgencyFinanceState>;
    const base = createDemoAgencyFinanceState();
    return {
      openingCashBalanceBrl: parsed.openingCashBalanceBrl ?? base.openingCashBalanceBrl,
      targetMarginPct: parsed.targetMarginPct ?? base.targetMarginPct,
      costCenters: parsed.costCenters ?? base.costCenters,
      receivables: parsed.receivables ?? base.receivables,
      payables: parsed.payables ?? base.payables,
      commissions: parsed.commissions ?? base.commissions,
      closures: parsed.closures ?? base.closures,
    };
  } catch {
    return createDemoAgencyFinanceState();
  }
}

export function saveAgencyFinanceState(state: AgencyFinanceState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
  notifyCloudModuleChange("finance", state);
}

export function createReceivable(
  state: AgencyFinanceState,
  input: {
    clientName: string;
    contractNumber: string;
    kind: ReceivableKind;
    description: string;
    category: string;
    costCenter: string;
    competence: string;
    dueDate: string;
    amountBrl: number;
    paymentMethod: string;
  },
): { state: AgencyFinanceState; error?: string } {
  if (isCompetenceClosed(state, input.competence)) {
    return {
      state,
      error: `Competência ${input.competence} já está fechada. Não é possível criar lançamentos retroativos.`,
    };
  }
  const entry: ReceivableEntry = {
    id: nextId("rec"),
    clientName: input.clientName.trim(),
    contractNumber: input.contractNumber.trim(),
    kind: input.kind,
    description: input.description.trim(),
    category: input.category.trim() || "Receita",
    costCenter: input.costCenter,
    competence: input.competence,
    dueDate: input.dueDate,
    amountBrl: Math.max(0, input.amountBrl),
    paidAmountBrl: 0,
    isMediaPassThrough: input.kind === "repasse_midia",
    paymentMethod: input.paymentMethod,
    status: "aberto",
    payments: [],
    createdAt: new Date().toISOString(),
  };
  return { state: { ...state, receivables: [entry, ...state.receivables] } };
}

/**
 * Registra pagamento parcial, integral ou estorno em um recebível (Seção 17).
 */
export function registerReceivablePayment(
  state: AgencyFinanceState,
  receivableId: string,
  input: {
    amountBrl: number;
    paidAt: string;
    method: string;
    isReversal?: boolean;
    notes?: string;
  },
): { state: AgencyFinanceState; error?: string } {
  const target = state.receivables.find((r) => r.id === receivableId);
  if (!target) return { state, error: "Recebível não encontrado." };
  if (isCompetenceClosed(state, target.competence)) {
    return { state, error: `Competência ${target.competence} fechada.` };
  }
  const signedAmount = input.isReversal ? -Math.abs(input.amountBrl) : Math.abs(input.amountBrl);
  if (signedAmount === 0) return { state, error: "Valor inválido." };

  const nextPaid = Number(
    Math.max(0, Math.min(target.amountBrl, target.paidAmountBrl + signedAmount)).toFixed(2),
  );
  const nextStatus: FinancialStatus =
    nextPaid >= target.amountBrl ? "liquidado" : nextPaid > 0 ? "parcial" : "aberto";

  return {
    state: {
      ...state,
      receivables: state.receivables.map((r) =>
        r.id === receivableId
          ? {
              ...r,
              paidAmountBrl: nextPaid,
              status: nextStatus,
              payments: [
                {
                  id: nextId("pay"),
                  amountBrl: signedAmount,
                  paidAt: input.paidAt,
                  method: input.method,
                  isReversal: Boolean(input.isReversal),
                  notes: input.notes?.trim() || (input.isReversal ? "Estorno registrado" : "Baixa"),
                },
                ...r.payments,
              ],
            }
          : r,
      ),
    },
  };
}

/**
 * Gera cobranças recorrentes da competência a partir de contratos ativos sem duplicar (Seção 17 + 23).
 */
export function generateRecurringReceivables(
  state: AgencyFinanceState,
  contracts: AgencyContract[],
  competence: string,
): { state: AgencyFinanceState; createdCount: number; skippedDuplicates: number; error?: string } {
  if (isCompetenceClosed(state, competence)) {
    return {
      state,
      createdCount: 0,
      skippedDuplicates: 0,
      error: `Competência ${competence} já está fechada.`,
    };
  }
  const activeContracts = contracts.filter((c) => c.status === "ativo" && c.monthlyValueBrl > 0);
  const next = [...state.receivables];
  let createdCount = 0;
  let skippedDuplicates = 0;

  for (const ctr of activeContracts) {
    const key = `${ctr.contractNumber}:${competence}`;
    if (next.some((r) => r.recurrenceKey === key)) {
      skippedDuplicates += 1;
      continue;
    }
    const dueDay = String(Math.min(28, Math.max(1, ctr.billingDay))).padStart(2, "0");
    next.unshift({
      id: nextId("rec"),
      clientName: ctr.clientName,
      contractNumber: ctr.contractNumber,
      kind: "mensalidade",
      description: `Mensalidade ${competence} · ${ctr.contractNumber}`,
      category: "Receita Recorrente",
      costCenter: "Operacional",
      competence,
      dueDate: `${competence}-${dueDay}`,
      amountBrl: ctr.monthlyValueBrl,
      paidAmountBrl: 0,
      isMediaPassThrough: false,
      paymentMethod: "Boleto/Pix",
      status: "aberto",
      recurrenceKey: key,
      payments: [],
      createdAt: new Date().toISOString(),
    });
    createdCount += 1;
  }

  return {
    createdCount,
    skippedDuplicates,
    state: { ...state, receivables: next },
  };
}

export function createPayable(
  state: AgencyFinanceState,
  input: {
    supplierName: string;
    clientName?: string | undefined;
    description: string;
    category: string;
    costCenter: string;
    costNature: CostNature;
    competence: string;
    dueDate: string;
    amountBrl: number;
    paymentMethod: string;
  },
): { state: AgencyFinanceState; error?: string } {
  if (isCompetenceClosed(state, input.competence)) {
    return {
      state,
      error: `Competência ${input.competence} já está fechada.`,
    };
  }
  const payable: PayableEntry = {
    id: nextId("pbl"),
    supplierName: input.supplierName.trim(),
    clientName: input.clientName?.trim() || undefined,
    description: input.description.trim(),
    category: input.category,
    costCenter: input.costCenter,
    costNature: input.costNature,
    competence: input.competence,
    dueDate: input.dueDate,
    amountBrl: Math.max(0, input.amountBrl),
    paidAmountBrl: 0,
    paymentMethod: input.paymentMethod,
    status: "aberto",
    createdAt: new Date().toISOString(),
  };
  return { state: { ...state, payables: [payable, ...state.payables] } };
}

export function liquidatePayable(
  state: AgencyFinanceState,
  payableId: string,
  paidAt: string,
): AgencyFinanceState {
  return {
    ...state,
    payables: state.payables.map((p) =>
      p.id === payableId ? { ...p, paidAmountBrl: p.amountBrl, paidAt, status: "liquidado" } : p,
    ),
  };
}

/**
 * Calcula DRE Gerencial por competência separando repasse de mídia da receita própria (Seção 17).
 */
export function calculateDreReport(
  state: AgencyFinanceState,
  competence: string,
  directHoursCostBrl = 0,
): DreReport {
  const compRecs = state.receivables.filter(
    (r) => r.competence === competence && r.status !== "cancelado",
  );
  const compPays = state.payables.filter(
    (p) => p.competence === competence && p.status !== "cancelado",
  );

  const grossOwnRevenueBrl = compRecs
    .filter((r) => !r.isMediaPassThrough)
    .reduce((s, r) => s + r.amountBrl, 0);
  const mediaPassThroughBrl = compRecs
    .filter((r) => r.isMediaPassThrough)
    .reduce((s, r) => s + r.amountBrl, 0);
  const taxesBrl = compPays
    .filter((p) => p.costNature === "imposto")
    .reduce((s, p) => s + p.amountBrl, 0);
  const netRevenueBrl = grossOwnRevenueBrl - taxesBrl;
  const directPayablesBrl = compPays
    .filter((p) => p.costNature === "custo_direto")
    .reduce((s, p) => s + p.amountBrl, 0);
  const directCostsBrl = Number((directPayablesBrl + directHoursCostBrl).toFixed(2));
  const contributionMarginBrl = Number((netRevenueBrl - directCostsBrl).toFixed(2));
  const contributionMarginPct =
    grossOwnRevenueBrl > 0 ? Math.round((contributionMarginBrl / grossOwnRevenueBrl) * 100) : 0;
  const indirectExpensesBrl = compPays
    .filter((p) => p.costNature === "despesa_indireta")
    .reduce((s, p) => s + p.amountBrl, 0);
  const operatingResultBrl = Number((contributionMarginBrl - indirectExpensesBrl).toFixed(2));
  const operatingMarginPct =
    grossOwnRevenueBrl > 0 ? Math.round((operatingResultBrl / grossOwnRevenueBrl) * 100) : 0;
  const cmRatio = grossOwnRevenueBrl > 0 ? contributionMarginBrl / grossOwnRevenueBrl : 0;
  const breakEvenRevenueBrl = cmRatio > 0.05 ? Math.round(indirectExpensesBrl / cmRatio) : 0;

  return {
    competence,
    grossOwnRevenueBrl,
    mediaPassThroughBrl,
    taxesBrl,
    netRevenueBrl,
    directCostsBrl,
    contributionMarginBrl,
    contributionMarginPct,
    indirectExpensesBrl,
    operatingResultBrl,
    operatingMarginPct,
    breakEvenRevenueBrl,
  };
}

/**
 * Rentabilidade por cliente cruzando Receita Própria (Etapa 4) + Horas Apontadas (Etapa 3)
 * + rateio configurável de despesas indiretas (Seção 17).
 */
export function calculateClientProfitability(
  state: AgencyFinanceState,
  competence: string,
  timeEntries: TimeEntry[],
  employees: AgencyEmployee[],
  allocationMode: IndirectAllocationMode,
): ClientProfitabilityRow[] {
  const compRecs = state.receivables.filter(
    (r) => r.competence === competence && r.status !== "cancelado",
  );
  const compPays = state.payables.filter(
    (p) => p.competence === competence && p.status !== "cancelado",
  );
  const indirectTotal = compPays
    .filter((p) => p.costNature === "despesa_indireta")
    .reduce((s, p) => s + p.amountBrl, 0);

  const clientSet = new Set<string>();
  for (const r of compRecs) clientSet.add(r.clientName);
  for (const te of timeEntries) {
    if (te.workDate.startsWith(competence)) clientSet.add(te.clientName);
  }
  const clients = Array.from(clientSet);
  const totalOwnRevenue = compRecs
    .filter((r) => !r.isMediaPassThrough)
    .reduce((s, r) => s + r.amountBrl, 0);

  return clients.map((clientName) => {
    const ownRevenueBrl = compRecs
      .filter((r) => r.clientName === clientName && !r.isMediaPassThrough)
      .reduce((s, r) => s + r.amountBrl, 0);
    const mediaPassThroughBrl = compRecs
      .filter((r) => r.clientName === clientName && r.isMediaPassThrough)
      .reduce((s, r) => s + r.amountBrl, 0);
    const directHoursCostBrl = Number(
      timeEntries
        .filter((te) => te.clientName === clientName && te.workDate.startsWith(competence))
        .reduce((sum, te) => {
          const emp = employees.find((e) => e.name === te.employeeName);
          return sum + te.hours * (emp?.hourlyCostBrl ?? 55);
        }, 0)
        .toFixed(2),
    );
    const directThirdPartyCostBrl = compPays
      .filter((p) => p.costNature === "custo_direto" && p.clientName === clientName)
      .reduce((s, p) => s + p.amountBrl, 0);

    const allocatedIndirectCostBrl =
      allocationMode === "sem_rateio"
        ? 0
        : allocationMode === "igualitario"
          ? Number((indirectTotal / Math.max(1, clients.length)).toFixed(2))
          : totalOwnRevenue > 0
            ? Number(((ownRevenueBrl / totalOwnRevenue) * indirectTotal).toFixed(2))
            : 0;

    const contributionMarginBrl = Number(
      (ownRevenueBrl - directHoursCostBrl - directThirdPartyCostBrl).toFixed(2),
    );
    const netResultBrl = Number((contributionMarginBrl - allocatedIndirectCostBrl).toFixed(2));
    const marginPct = ownRevenueBrl > 0 ? Math.round((netResultBrl / ownRevenueBrl) * 100) : 0;

    return {
      clientName,
      ownRevenueBrl,
      mediaPassThroughBrl,
      directHoursCostBrl,
      directThirdPartyCostBrl,
      allocatedIndirectCostBrl,
      contributionMarginBrl,
      netResultBrl,
      marginPct,
      belowTarget: ownRevenueBrl > 0 && marginPct < state.targetMarginPct,
    };
  });
}

export function closeCompetenceMonth(
  state: AgencyFinanceState,
  competence: string,
  closedBy: string,
  directHoursCostBrl = 0,
): { state: AgencyFinanceState; closure?: MonthlyClosure; error?: string } {
  if (isCompetenceClosed(state, competence)) {
    return { state, error: `Competência ${competence} já foi fechada.` };
  }
  const dre = calculateDreReport(state, competence, directHoursCostBrl);
  const closure: MonthlyClosure = {
    competence,
    closedBy,
    closedAt: new Date().toISOString(),
    ownRevenueBrl: dre.grossOwnRevenueBrl,
    totalExpensesBrl: Number(
      (dre.taxesBrl + dre.directCostsBrl + dre.indirectExpensesBrl).toFixed(2),
    ),
    operatingResultBrl: dre.operatingResultBrl,
  };
  return {
    closure,
    state: {
      ...state,
      closures: [closure, ...state.closures],
    },
  };
}
