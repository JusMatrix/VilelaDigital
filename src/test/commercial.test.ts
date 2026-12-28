import { describe, expect, it } from "vitest";

import {
  addDealNote,
  addTaskComment,
  createContact,
  createDeal,
  createInitialCommercialState,
  createTask,
  exportDealsCsv,
  getOrgStages,
  isTaskOverdue,
  moveDealStage,
  normalizePhoneE164,
  searchGlobal,
  updatePipelineStage,
  updateTaskStatus,
} from "@/lib/commercial/store";

describe("Phase 2 — Contacts, E.164 normalization & duplicate detection", () => {
  it("normalizes Brazilian phone numbers to E.164 and prevents duplicates per organization", () => {
    expect(normalizePhoneE164("(11) 98765-4321")).toBe("+5511987654321");
    expect(normalizePhoneE164("+55 11 98765-4321")).toBe("+5511987654321");

    const state = createInitialCommercialState();
    const dupPhone = createContact(state, {
      organizationId: "org-vida-plena",
      name: "Ana Duplicada",
      phone: "(11) 98765-4321",
      email: "outro@email.com",
      companyName: "Teste",
      source: "WhatsApp",
      ownerName: "Marina Costa",
      lgpdOptIn: true,
    });
    expect(dupPhone.duplicate?.id).toBe("ct-1");

    // Same phone in a different organization must be allowed (multi-tenant isolation)
    const otherOrg = createContact(state, {
      organizationId: "org-bem-estar",
      name: "Ana Outra Empresa",
      phone: "(11) 98765-4321",
      email: "ana@outro.com",
      companyName: "Outra",
      source: "WhatsApp",
      ownerName: "Carlos Mendes",
      lgpdOptIn: true,
    });
    expect(otherOrg.duplicate).toBeUndefined();
    expect(otherOrg.contact?.organizationId).toBe("org-bem-estar");
  });
});

describe("Phase 2 — Deals, configurable funnel, loss reason & timeline", () => {
  it("requires lossReason when moving to Perdido and records timeline activities", () => {
    const initial = createInitialCommercialState();
    const stages = getOrgStages(initial, "org-vida-plena");
    const lostStage = stages.find((s) => s.kind === "lost")!;
    const qualifiedStage = stages.find((s) => s.slug === "qualificado")!;

    const missingReason = moveDealStage(initial, "dl-1", lostStage.id, "Marina Costa");
    expect(missingReason.error).toBeDefined();

    const movedLost = moveDealStage(
      initial,
      "dl-1",
      lostStage.id,
      "Marina Costa",
      "Preço / Orçamento",
    );
    expect(movedLost.error).toBeUndefined();
    expect(movedLost.state.deals.find((d) => d.id === "dl-1")?.lossReason).toBe(
      "Preço / Orçamento",
    );
    expect(movedLost.state.activities[0]?.content).toContain("Preço / Orçamento");

    const movedBack = moveDealStage(movedLost.state, "dl-1", qualifiedStage.id, "Marina Costa");
    expect(movedBack.state.deals.find((d) => d.id === "dl-1")?.lossReason).toBeUndefined();

    const withNote = addDealNote(movedBack.state, "dl-1", "Marina Costa", "Retomar próxima semana");
    expect(withNote.activities[0]?.type).toBe("note");
  });

  it("allows configuring intermediate stages while keeping core stages enabled", () => {
    const state = createInitialCommercialState();
    const stages = getOrgStages(state, "org-vida-plena");
    const initialStage = stages.find((s) => s.kind === "initial")!;
    const midStage = stages.find((s) => s.slug === "reuniao_agendada")!;

    const attemptedDisableCore = updatePipelineStage(state, "org-vida-plena", initialStage.id, {
      enabled: false,
      name: "Entrada de leads",
    });
    const updatedCore = getOrgStages(attemptedDisableCore, "org-vida-plena").find(
      (s) => s.id === initialStage.id,
    )!;
    expect(updatedCore.enabled).toBe(true);
    expect(updatedCore.name).toBe("Entrada de leads");

    const enabledMid = updatePipelineStage(attemptedDisableCore, "org-vida-plena", midStage.id, {
      enabled: true,
    });
    expect(
      getOrgStages(enabledMid, "org-vida-plena").find((s) => s.id === midStage.id)?.enabled,
    ).toBe(true);
  });

  it("creates deals in the initial stage and exports CSV", () => {
    const initial = createInitialCommercialState();
    const { state, deal } = createDeal(initial, {
      organizationId: "org-vida-plena",
      contactId: "ct-1",
      title: "Expansão Unidade Sul",
      companyName: "Unidade Sul",
      value: 25000,
      score: 80,
      source: "Site",
      interest: "Plano Gestão",
      ownerName: "Marina Costa",
      actorName: "Marina Costa",
    });
    expect(deal.stageId).toBe("org-vida-plena-stg-novo_lead");

    const csv = exportDealsCsv(
      state.deals.filter((d) => d.organizationId === "org-vida-plena"),
      state.contacts,
      getOrgStages(state, "org-vida-plena"),
    );
    expect(csv).toContain("Expansão Unidade Sul");
    expect(csv).toContain("Unidade Sul");
  });
});

describe("Phase 2 — Linked tasks & multi-tenant global search", () => {
  it("creates tasks linked to a deal, updates status, adds comments, and detects overdue", () => {
    const initial = createInitialCommercialState();
    const { state, task } = createTask(initial, {
      organizationId: "org-vida-plena",
      title: "Enviar contrato final",
      description: "Anexar termos LGPD",
      assigneeName: "Marina Costa",
      department: "Comercial",
      priority: "alta",
      origin: "manual",
      dueDate: "2026-12-01",
      dealId: "dl-2",
      contactId: "ct-2",
      actorName: "Marina Costa",
    });

    expect(isTaskOverdue(task, "2026-12-26")).toBe(true);
    expect(state.activities[0]?.type).toBe("task");

    const commented = addTaskComment(state, task.id, "Ana Ribeiro", "Contrato aprovado");
    expect(commented.tasks.find((t) => t.id === task.id)?.comments).toHaveLength(1);

    const completed = updateTaskStatus(commented, task.id, "concluida");
    expect(
      isTaskOverdue(
        completed.tasks.find((t) => t.id === task.id)!,
        "2026-12-26",
      ),
    ).toBe(false);
  });

  it("isolates global search results strictly to the active organization", () => {
    const state = createInitialCommercialState();

    const vidaResults = searchGlobal(state, "org-vida-plena", "Patrícia");
    expect(vidaResults).toEqual([]);

    const bemEstarResults = searchGlobal(state, "org-bem-estar", "Patrícia");
    expect(bemEstarResults.some((r) => r.kind === "contact")).toBe(true);

    const taskResults = searchGlobal(state, "org-vida-plena", "Júlia");
    expect(taskResults.some((r) => r.kind === "task")).toBe(true);
    expect(taskResults.some((r) => r.kind === "contact")).toBe(true);
  });
});
