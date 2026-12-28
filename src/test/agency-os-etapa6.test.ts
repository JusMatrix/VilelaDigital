import { describe, expect, it } from "vitest";
import { createDemoAgencyCommercialState } from "@/lib/agency-os/commercial/store";
import { createDemoAgencyFinanceState } from "@/lib/agency-os/finance/store";
import { createDemoAgencyMarketingState } from "@/lib/agency-os/marketing/store";
import { createDemoAgencyOperationsState } from "@/lib/agency-os/operations/store";
import {
  calculateNpsSummary,
  createClientRequest,
  createDemoAgencyRelationshipState,
  createSatisfactionSurvey,
  evaluateClientHealth,
  filterPortalDataForClient,
  toggleFileReleaseToClient,
  updateClientRequest,
  updateRenewalStatus,
} from "@/lib/agency-os/relationship/store";

describe("Agency OS — Etapa 6 (Relacionamento & Portal do Cliente)", () => {
  it("enforces strict client isolation and file release controls in the Client Portal", () => {
    let rel = createDemoAgencyRelationshipState();
    const com = createDemoAgencyCommercialState();
    const ops = createDemoAgencyOperationsState();
    const fin = createDemoAgencyFinanceState();
    const mkt = createDemoAgencyMarketingState();

    const portalBefore = filterPortalDataForClient({
      clientName: "Clínica Vida Plena",
      projects: ops.projects,
      deliverables: ops.deliverables,
      contents: mkt.contents,
      contracts: com.contracts,
      receivables: fin.receivables,
      relationship: rel,
    });

    // Only data belonging to Clínica Vida Plena
    expect(portalBefore.projects.every((p) => p.clientName === "Clínica Vida Plena")).toBe(true);
    expect(portalBefore.receivables.every((r) => r.clientName === "Clínica Vida Plena")).toBe(true);
    expect(portalBefore.contents.every((c) => c.clientName === "Clínica Vida Plena")).toBe(true);

    // Internal file (releasedToClient: false) MUST NOT appear in portal
    expect(portalBefore.files.some((f) => f.id === "fil-2")).toBe(false);
    expect(portalBefore.files.some((f) => f.id === "fil-1")).toBe(true);

    // Explicitly releasing the file exposes it in the portal
    rel = toggleFileReleaseToClient(rel, "fil-2");
    const portalAfter = filterPortalDataForClient({
      clientName: "Clínica Vida Plena",
      projects: ops.projects,
      deliverables: ops.deliverables,
      contents: mkt.contents,
      contracts: com.contracts,
      receivables: fin.receivables,
      relationship: rel,
    });
    expect(portalAfter.files.some((f) => f.id === "fil-2")).toBe(true);
  });

  it("evaluates live client health across Stages 2, 3, 4 and 6 attention signals", () => {
    const rel = createDemoAgencyRelationshipState();
    const com = createDemoAgencyCommercialState();
    const ops = createDemoAgencyOperationsState();
    const fin = createDemoAgencyFinanceState();

    const health = evaluateClientHealth({
      clientNames: ["Clínica Vida Plena", "Farmácia Bem Estar"],
      referenceDate: "2026-12-27",
      relationship: rel,
      tasks: ops.tasks,
      receivables: fin.receivables,
      contracts: com.contracts,
    });

    const clinica = health.find((h) => h.clientName === "Clínica Vida Plena")!;
    const farmacia = health.find((h) => h.clientName === "Farmácia Bem Estar")!;

    expect(clinica.healthLevel).toBe("saudavel");
    expect(farmacia.healthLevel).toBe("critico");
    const codes = new Set(farmacia.signals.map((s) => s.code));
    expect(codes.has("reclamacoes_abertas")).toBe(true);
    expect(codes.has("pagamentos_vencidos")).toBe(true);
    expect(codes.has("nps_baixo")).toBe(true);
    expect(codes.has("contrato_vencendo")).toBe(true);
    expect(codes.has("sem_reunioes")).toBe(true);
  });

  it("requires a cancellation reason when cancelling a renewal contract", () => {
    const rel = createDemoAgencyRelationshipState();
    const blocked = updateRenewalStatus(rel, "ren-2", "cancelado", "   ");
    expect(blocked.error).toBeDefined();

    const confirmed = updateRenewalStatus(
      rel,
      "ren-2",
      "cancelado",
      "Corte orçamentário temporário do cliente",
    );
    expect(confirmed.error).toBeUndefined();
    const updated = confirmed.state.renewals.find((r) => r.id === "ren-2")!;
    expect(updated.status).toBe("cancelado");
    expect(updated.cancellationReason).toContain("Corte orçamentário");
  });

  it("validates NPS bounds and classifies satisfaction surveys accurately", () => {
    const rel = createDemoAgencyRelationshipState();
    const invalid = createSatisfactionSurvey(rel, {
      clientName: "Teste",
      respondentName: "Ana",
      npsScore: 11,
      comment: "Fora do limite",
      surveyDate: "2026-12-27",
    });
    expect(invalid.error).toBeDefined();

    const valid = createSatisfactionSurvey(rel, {
      clientName: "Clínica Vida Plena",
      respondentName: "Dra. Helena",
      npsScore: 9,
      comment: "Excelente suporte",
      surveyDate: "2026-12-27",
    });
    expect(valid.error).toBeUndefined();
    expect(valid.state.surveys[0]!.classification).toBe("promotor");

    const summary = calculateNpsSummary(valid.state.surveys);
    expect(summary.promoters).toBe(2);
    expect(summary.detractors).toBe(1);
    expect(summary.npsIndex).toBe(25);
  });

  it("registers client requests from the Portal and updates status with agency reply", () => {
    const rel = createDemoAgencyRelationshipState();
    const created = createClientRequest(rel, {
      clientName: "Clínica Vida Plena",
      kind: "solicitacao",
      title: "Alterar horário de atendimento no sábado",
      description: "Passar a funcionar até 13h.",
      priority: "media",
      assigneeName: "Marina Costa",
      openedFrom: "portal",
    });
    expect(created.error).toBeUndefined();
    const reqId = created.request!.id;
    expect(created.state.requests[0]!.openedFrom).toBe("portal");

    const replied = updateClientRequest(created.state, reqId, {
      status: "resolvida",
      responseNote: "Horário atualizado no agente WhatsApp e no Google Perfil.",
    });
    const updated = replied.requests.find((r) => r.id === reqId)!;
    expect(updated.status).toBe("resolvida");
    expect(updated.responseNote).toContain("Horário atualizado");
  });
});
