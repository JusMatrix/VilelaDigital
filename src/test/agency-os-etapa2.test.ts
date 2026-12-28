import { describe, expect, it } from "vitest";
import {
  activateAgencyContract,
  addDiagnosticToLead,
  calculatePackageTotals,
  convertLeadToOpportunity,
  createAgencyProposal,
  createDemoAgencyCommercialState,
  createProspectLead,
  duplicateOrVersionProposal,
  importProspectsCsv,
  moveAgencyOpportunityStage,
  setProposalStatus,
} from "@/lib/agency-os/commercial/store";

describe("Agency OS — Etapa 2 (Comercial)", () => {
  it("bloqueia lead duplicado, recalcula score com diagnóstico, importa CSV e converte para CRM sem duplicar", () => {
    let state = createDemoAgencyCommercialState();

    const dup = createProspectLead(state, {
      companyName: "Instituto Odonto Sorriso",
      tradeName: "Odonto Sorriso",
      legalName: "",
      cnpj: "",
      segment: "Saúde",
      city: "São Paulo",
      stateUf: "SP",
      address: "",
      phone: "",
      whatsapp: "(11) 98888-1122",
      email: "diretoria@odontosorriso.com.br",
      website: "",
      instagram: "",
      googleProfile: "Não verificado",
      contactName: "Juliana",
      source: "Manual",
      ownerName: "Marina Costa",
      digitalPresence: "sem_site",
      suggestedServices: [],
      nextAction: "Ligar",
      followUpDate: "2026-12-30",
      notes: "",
    });
    expect(dup.duplicate).toBeDefined();

    const csv = [
      "empresa,segmento,cidade,uf,contato,whatsapp,email",
      "Academia Pulse,Fitness,Belo Horizonte,MG,Carlos,31999990001,contato@pulse.com.br",
      "Academia Pulse Dup,Fitness,Belo Horizonte,MG,Carlos,31999990001,contato@pulse.com.br",
    ].join("\n");
    const imp = importProspectsCsv(state, csv, "Marina Costa");
    expect(imp.imported).toBe(1);
    expect(imp.skippedDuplicates).toBe(1);
    state = imp.state;

    const newLead = state.leads.find((l) => l.companyName === "Academia Pulse")!;
    const scoreBefore = newLead.score;
    state = addDiagnosticToLead(state, newLead.id, {
      category: "Atendimento com IA",
      evidence: "Demora superior a 2h para responder leads de aula experimental.",
      source: "Diagnóstico Comercial",
      analyzedAt: "2026-12-27",
    });
    expect(state.leads.find((l) => l.id === newLead.id)!.score).toBeGreaterThan(scoreBefore);

    const conv1 = convertLeadToOpportunity(state, newLead.id, "Marina Costa");
    expect(conv1.opportunity).toBeDefined();
    expect(conv1.alreadyConverted).toBeUndefined();
    state = conv1.state;

    const conv2 = convertLeadToOpportunity(state, newLead.id, "Marina Costa");
    expect(conv2.alreadyConverted).toBe(true);
  });

  it("exige motivo obrigatório ao marcar venda perdida no CRM de 10 etapas", () => {
    const state = createDemoAgencyCommercialState();
    expect(state.stages).toHaveLength(10);
    const opp = state.opportunities[0]!;
    const lostStage = state.stages.find((s) => s.kind === "lost")!;

    const fail = moveAgencyOpportunityStage(state, opp.id, lostStage.id, "Bruno Almeida", "");
    expect(fail.error).toBeTruthy();

    const ok = moveAgencyOpportunityStage(
      state,
      opp.id,
      lostStage.id,
      "Bruno Almeida",
      "Orçamento adiado para Q3",
    );
    expect(ok.error).toBeUndefined();
    expect(ok.state.opportunities.find((o) => o.id === opp.id)?.lossReason).toBe(
      "Orçamento adiado para Q3",
    );
  });

  it("calcula margem de pacotes, versiona proposta, gera contrato ao aceitar e ativa contrato de forma idempotente", () => {
    let state = createDemoAgencyCommercialState();
    const pkgTotals = calculatePackageTotals(state.packages[0]!, state.services);
    expect(pkgTotals.monthlyBrl).toBeGreaterThan(0);
    expect(pkgTotals.marginPct).toBeGreaterThan(50);

    const opp = state.opportunities[1]!;
    const createdProp = createAgencyProposal(state, {
      opportunityId: opp.id,
      title: "Proposta Agente WhatsApp + CRM",
      items: [
        {
          id: "i1",
          label: state.services[2]!.name,
          quantity: 1,
          setupUnitBrl: 4500,
          monthlyUnitBrl: 2800,
          scopeNotes: "Implantação assistida",
        },
      ],
      discountPct: 10,
      paymentTerms: "2x + dia 10",
      validUntil: "2027-01-20",
      executionDeadline: "15 dias úteis",
      createdBy: "Marina Costa",
    });
    expect(createdProp.proposal?.monthlyTotalBrl).toBe(2520);
    state = createdProp.state;

    state = duplicateOrVersionProposal(
      state,
      createdProp.proposal!.id,
      "new_version",
      "Marina Costa",
    );
    expect(
      state.proposals.some((p) => p.code === createdProp.proposal!.code && p.version === 2),
    ).toBe(true);

    const accepted = setProposalStatus(state, createdProp.proposal!.id, "aceita", "Marina Costa");
    expect(accepted.generatedContract).toBeDefined();
    state = accepted.state;

    const act1 = activateAgencyContract(state, accepted.generatedContract!.id, "Marina Costa");
    expect(act1.alreadyActivated).toBe(false);
    expect(
      act1.state.contracts.find((c) => c.id === accepted.generatedContract!.id)?.activation
        ?.onboardingCreated,
    ).toBe(true);
    state = act1.state;

    const act2 = activateAgencyContract(state, accepted.generatedContract!.id, "Marina Costa");
    expect(act2.alreadyActivated).toBe(true);
  });
});
