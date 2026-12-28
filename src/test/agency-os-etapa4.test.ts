import { describe, expect, it } from "vitest";
import { createDemoAgencyCommercialState } from "@/lib/agency-os/commercial/store";
import {
  calculateClientProfitability,
  calculateDreReport,
  closeCompetenceMonth,
  createDemoAgencyFinanceState,
  createPayable,
  createReceivable,
  generateRecurringReceivables,
  registerReceivablePayment,
} from "@/lib/agency-os/finance/store";
import { createDemoAgencyOperationsState } from "@/lib/agency-os/operations/store";

describe("Agency OS — Etapa 4 (Financeiro)", () => {
  it("supports partial payments, full settlement, and reversals on receivables", () => {
    let state = createDemoAgencyFinanceState();
    const created = createReceivable(state, {
      clientName: "Clínica Teste",
      contractNumber: "CTR-TEST-01",
      kind: "implantacao",
      description: "Implantação CRM",
      category: "Implantação",
      costCenter: "Operacional",
      competence: "2027-01",
      dueDate: "2027-01-15",
      amountBrl: 3000,
      paymentMethod: "Pix",
    });
    expect(created.error).toBeUndefined();
    state = created.state;
    const recId = state.receivables[0]!.id;
    expect(state.receivables[0]!.status).toBe("aberto");

    // Partial payment
    const step1 = registerReceivablePayment(state, recId, {
      amountBrl: 1200,
      paidAt: "2027-01-10",
      method: "Pix",
      notes: "Entrada 40%",
    });
    expect(step1.error).toBeUndefined();
    state = step1.state;
    expect(state.receivables[0]!.paidAmountBrl).toBe(1200);
    expect(state.receivables[0]!.status).toBe("parcial");

    // Remaining settlement
    const step2 = registerReceivablePayment(state, recId, {
      amountBrl: 1800,
      paidAt: "2027-01-15",
      method: "Pix",
      notes: "Quitação",
    });
    state = step2.state;
    expect(state.receivables[0]!.paidAmountBrl).toBe(3000);
    expect(state.receivables[0]!.status).toBe("liquidado");

    // Reversal brings status back to parcial
    const step3 = registerReceivablePayment(state, recId, {
      amountBrl: 500,
      paidAt: "2027-01-16",
      method: "Pix",
      isReversal: true,
      notes: "Ajuste desconto comercial",
    });
    state = step3.state;
    expect(state.receivables[0]!.paidAmountBrl).toBe(2500);
    expect(state.receivables[0]!.status).toBe("parcial");
    expect(state.receivables[0]!.payments).toHaveLength(3);
  });

  it("generates monthly recurring receivables idempotently without duplicates", () => {
    const fin = createDemoAgencyFinanceState();
    const com = createDemoAgencyCommercialState();
    const activeMonthlyContracts = com.contracts.filter(
      (c) => c.status === "ativo" && c.monthlyValueBrl > 0,
    );
    expect(activeMonthlyContracts.length).toBeGreaterThan(0);

    const first = generateRecurringReceivables(fin, com.contracts, "2027-01");
    expect(first.error).toBeUndefined();
    expect(first.createdCount).toBe(activeMonthlyContracts.length);
    expect(first.skippedDuplicates).toBe(0);

    const second = generateRecurringReceivables(first.state, com.contracts, "2027-01");
    expect(second.createdCount).toBe(0);
    expect(second.skippedDuplicates).toBe(activeMonthlyContracts.length);
  });

  it("separates media pass-through from agency own revenue in DRE report", () => {
    const fin = createDemoAgencyFinanceState();
    const dre = calculateDreReport(fin, "2026-12", 500);

    // Demo state has 4490 + 4500 + 2190 = 11180 own revenue, and 6000 media pass-through
    expect(dre.grossOwnRevenueBrl).toBe(11180);
    expect(dre.mediaPassThroughBrl).toBe(6000);
    expect(dre.taxesBrl).toBe(670);
    expect(dre.netRevenueBrl).toBe(10510);
    // Direct payables (420) + direct hours (500) = 920
    expect(dre.directCostsBrl).toBe(920);
    expect(dre.contributionMarginBrl).toBe(9590);
    // Indirect payables (3800 + 1450 = 5250)
    expect(dre.indirectExpensesBrl).toBe(5250);
    expect(dre.operatingResultBrl).toBe(4340);
    expect(dre.breakEvenRevenueBrl).toBeGreaterThan(0);
  });

  it("calculates client profitability with Etapa 3 time entries and configurable indirect allocation", () => {
    const fin = createDemoAgencyFinanceState();
    const ops = createDemoAgencyOperationsState();

    const withoutAlloc = calculateClientProfitability(
      fin,
      "2026-12",
      ops.timeEntries,
      ops.employees,
      "sem_rateio",
    );
    const withPropAlloc = calculateClientProfitability(
      fin,
      "2026-12",
      ops.timeEntries,
      ops.employees,
      "proporcional_receita",
    );

    const clinicaNoAlloc = withoutAlloc.find((r) => r.clientName === "Clínica Vida Plena");
    const clinicaProp = withPropAlloc.find((r) => r.clientName === "Clínica Vida Plena");

    expect(clinicaNoAlloc).toBeDefined();
    expect(clinicaProp).toBeDefined();
    expect(clinicaNoAlloc!.mediaPassThroughBrl).toBe(6000);
    expect(clinicaNoAlloc!.ownRevenueBrl).toBe(4490);
    expect(clinicaNoAlloc!.allocatedIndirectCostBrl).toBe(0);
    expect(clinicaProp!.allocatedIndirectCostBrl).toBeGreaterThan(0);
    expect(clinicaProp!.netResultBrl).toBeLessThan(clinicaNoAlloc!.netResultBrl);
  });

  it("blocks retroactive receivables, payables, and payments after monthly closure", () => {
    const fin = createDemoAgencyFinanceState();
    const closed = closeCompetenceMonth(fin, "2026-12", "Rodrigo", 0);
    expect(closed.error).toBeUndefined();
    expect(closed.closure?.competence).toBe("2026-12");

    const blockedRec = createReceivable(closed.state, {
      clientName: "Teste",
      contractNumber: "CTR-99",
      kind: "mensalidade",
      description: "Lançamento retroativo",
      category: "Receita",
      costCenter: "Operacional",
      competence: "2026-12",
      dueDate: "2026-12-20",
      amountBrl: 1000,
      paymentMethod: "Pix",
    });
    expect(blockedRec.error).toBeDefined();

    const blockedPay = createPayable(closed.state, {
      supplierName: "Fornecedor Retroativo",
      description: "Despesa retroativa",
      category: "Software",
      costCenter: "Administrativo",
      costNature: "despesa_indireta",
      competence: "2026-12",
      dueDate: "2026-12-20",
      amountBrl: 300,
      paymentMethod: "Pix",
    });
    expect(blockedPay.error).toBeDefined();

    const blockedPayment = registerReceivablePayment(closed.state, "rec-3", {
      amountBrl: 500,
      paidAt: "2026-12-28",
      method: "Pix",
    });
    expect(blockedPayment.error).toBeDefined();
  });
});
