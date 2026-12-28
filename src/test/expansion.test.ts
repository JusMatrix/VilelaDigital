import { describe, expect, it } from "vitest";

import {
  createInitialExpansionState,
  generateMarketingContent,
  MARKETPLACE_TEMPLATES,
  reviewMarketingContent,
  runDirectorOrchestration,
  saveBrandProfile,
  saveCalendarConnection,
  saveWhiteLabelConfig,
} from "@/lib/expansion/store";

describe("Phase 6 — Marketing AI, human approval & brand profile", () => {
  it("generates content always awaiting human approval and transitions to scheduled/approved", () => {
    const initial = createInitialExpansionState();
    const withBrand = saveBrandProfile(initial, "org-vida-plena", {
      targetAudience: "Pacientes de check-up",
      toneOfVoice: "Acolhedor e técnico",
      valueProposition: "Check-up completo em 1 manhã",
      productsSummary: "Consultas e exames",
    });

    const { state: generated, content } = generateMarketingContent(withBrand, {
      organizationId: "org-vida-plena",
      orgName: "Clínica Vida Plena",
      title: "Campanha Check-up 2027",
      contentType: "roteiro_video",
      objective: "Agendar exames preventivos",
      scheduledFor: "2027-01-15",
    });

    expect(content.status).toBe("aguardando_aprovacao");
    expect(content.copyText).toContain("Check-up completo em 1 manhã");

    const scheduled = reviewMarketingContent(generated, content.id, "agendado", "Ana Ribeiro", {
      scheduledFor: "2027-01-18",
    });
    const updated = scheduled.contents.find((c) => c.id === content.id)!;
    expect(updated.status).toBe("agendado");
    expect(updated.scheduledFor).toBe("2027-01-18");
    expect(updated.reviewedBy).toBe("Ana Ribeiro");
  });
});

describe("Phase 6 — Marketplace, Director Agent, Calendar & White Label", () => {
  it("provides the official specialized agent templates including Director Agent", () => {
    const names = MARKETPLACE_TEMPLATES.map((t) => t.name);
    expect(names).toContain("Copywriter IA");
    expect(names).toContain("Social Media IA");
    expect(names).toContain("Analista Comercial");
    expect(names).toContain("Analista de Gestão");
    expect(names).toContain("Assistente Operacional");
    expect(names).toContain("Agente Diretor (Multiagente)");
  });

  it("orchestrates multi-agent briefings separating facts, inferences, and recommendations", () => {
    const initial = createInitialExpansionState();
    const { state, briefing } = runDirectorOrchestration(initial, {
      organizationId: "org-vida-plena",
      orgName: "Clínica Vida Plena",
      goal: "Dobrar agendamentos via WhatsApp",
      activeAgentNames: ["Agente SDR", "Agente de Atendimento"],
      openDealsCount: 4,
      openConvsCount: 3,
      quotaPercent: 84,
      createdBy: "Rodrigo Vasconcelos",
    });

    expect(briefing.facts.length).toBeGreaterThan(0);
    expect(briefing.inferences.length).toBeGreaterThan(0);
    expect(briefing.recommendations.length).toBeGreaterThan(0);
    expect(briefing.delegations.length).toBeGreaterThan(0);
    expect(state.briefings[0]?.id).toBe(briefing.id);
  });

  it("isolates White Label and Google Calendar settings per organization", () => {
    const initial = createInitialExpansionState();
    const withWl = saveWhiteLabelConfig(initial, "org-vida-plena", {
      enabled: true,
      brandName: "Vida Plena OS",
      customDomain: "ia.vidaplena.com.br",
      supportEmail: "suporte@vidaplena.com.br",
    });

    expect(withWl.whiteLabels.find((w) => w.organizationId === "org-vida-plena")?.brandName).toBe(
      "Vida Plena OS",
    );
    expect(withWl.whiteLabels.find((w) => w.organizationId === "org-alicerce")?.brandName).toBe(
      "Alicerce OS",
    );

    const withCal = saveCalendarConnection(withWl, "org-bem-estar", {
      connected: true,
      email: "agenda@farmaciabemestar.com.br",
      defaultDurationMinutes: 20,
      erpConnectedName: "Omie",
    });
    expect(withCal.calendars.find((c) => c.organizationId === "org-bem-estar")?.connected).toBe(
      true,
    );
  });
});
