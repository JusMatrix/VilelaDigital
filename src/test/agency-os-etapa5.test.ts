import { describe, expect, it } from "vitest";
import {
  advanceContentStage,
  approveContentItem,
  calculateAgencyMarketingMetrics,
  calculateChannelPerformance,
  createCampaign,
  createContentItem,
  createDemoAgencyMarketingState,
  publishContentItem,
  registerCampaignLeadAttribution,
  requestContentRevision,
  upsertClientMarketingProfile,
} from "@/lib/agency-os/marketing/store";

describe("Agency OS — Etapa 5 (Marketing da Agência & Marketing dos Clientes)", () => {
  it("isolates agency acquisition metrics (CPL, CAC, ROI) from client campaigns", () => {
    const state = createDemoAgencyMarketingState();
    const before = calculateAgencyMarketingMetrics(state.campaigns);

    // Demo agency campaigns: investment 3200 + 2400 + 600 = 6200; leads 52 + 26 + 14 = 92; contracts 3 + 2 + 2 = 7
    expect(before.totalInvestmentBrl).toBe(6200);
    expect(before.totalLeads).toBe(92);
    expect(before.totalContracts).toBe(7);
    expect(before.cplBrl).toBeGreaterThan(0);
    expect(before.cacBrl).toBeGreaterThan(0);
    expect(before.roiPct).toBeGreaterThan(0);

    // Adding a massive client campaign MUST NOT contaminate agency metrics
    const addedClient = createCampaign(state, {
      scope: "cliente",
      clientName: "Cliente Gigante",
      name: "Black Friday Cliente",
      channel: "Meta Ads",
      channelType: "trafego_pago",
      objective: "Vendas varejo",
      startDate: "2026-12-27",
      investmentBrl: 50000,
    });
    expect(addedClient.error).toBeUndefined();

    const after = calculateAgencyMarketingMetrics(addedClient.state.campaigns);
    expect(after).toEqual(before);

    const channels = calculateChannelPerformance(addedClient.state.campaigns);
    expect(channels.reduce((s, ch) => s + ch.investmentBrl, 0)).toBe(6200);
  });

  it("requires clientName when creating client campaigns", () => {
    const state = createDemoAgencyMarketingState();
    const invalid = createCampaign(state, {
      scope: "cliente",
      name: "Sem cliente",
      channel: "Instagram",
      channelType: "organico",
      objective: "Teste",
      startDate: "2026-12-27",
      investmentBrl: 1000,
    });
    expect(invalid.error).toBeDefined();
  });

  it("enforces the 6-stage editorial workflow and blocks unauthorized direct publication", () => {
    let state = createDemoAgencyMarketingState();
    const created = createContentItem(state, {
      scope: "cliente",
      clientName: "Clínica Vida Plena",
      title: "Carrossel Prevenção",
      format: "Carrossel",
      channel: "Instagram",
      objective: "Educação preventiva",
      caption: "Texto inicial",
      assigneeName: "Carla Mendes",
      publishDate: "2027-01-10",
    });
    expect(created.error).toBeUndefined();
    state = created.state;
    const id = created.content!.id;
    expect(state.contents[0]!.status).toBe("planejado");
    expect(state.contents[0]!.version).toBe(1);

    // Cannot publish directly before approval
    const prematurePub = publishContentItem(state, id, "Carla Mendes");
    expect(prematurePub.error).toBeDefined();

    // Advance: planejado -> producao -> revisao_interna -> aprovacao_cliente
    state = advanceContentStage(state, id, "Carla Mendes").state;
    expect(state.contents[0]!.status).toBe("producao");
    state = advanceContentStage(state, id, "Carla Mendes").state;
    expect(state.contents[0]!.status).toBe("revisao_interna");
    state = advanceContentStage(state, id, "Carla Mendes").state;
    expect(state.contents[0]!.status).toBe("aprovacao_cliente");

    // Approve moves to aprovado
    state = approveContentItem(state, id, "Dra. Helena", "Tudo certo").state;
    expect(state.contents[0]!.status).toBe("aprovado");

    // advanceContentStage refuses to auto-publish (Princípio 20)
    const blockedAutoPub = advanceContentStage(state, id, "Carla Mendes");
    expect(blockedAutoPub.error).toBeDefined();

    // Explicit authorized publication succeeds
    const pub = publishContentItem(state, id, "Carla Mendes", "Publicado com autorização");
    expect(pub.error).toBeUndefined();
    expect(pub.state.contents[0]!.status).toBe("publicado");
  });

  it("returns content to producao, increments version, and logs comment when revision is requested", () => {
    const state = createDemoAgencyMarketingState();
    const target = state.contents.find((c) => c.status === "aprovacao_cliente");
    expect(target).toBeDefined();

    // Empty comment must be rejected
    const missingComment = requestContentRevision(state, target!.id, "Cliente", "   ");
    expect(missingComment.error).toBeDefined();

    const revised = requestContentRevision(
      state,
      target!.id,
      "Dra. Helena",
      "Trocar CTA final para link direto do WhatsApp.",
    );
    expect(revised.error).toBeUndefined();
    const updated = revised.state.contents.find((c) => c.id === target!.id)!;
    expect(updated.status).toBe("producao");
    expect(updated.version).toBe(target!.version + 1);
    expect(updated.lastFeedback).toContain("WhatsApp");
    expect(updated.approvals[0]!.action).toBe("alteracao_solicitada");
    expect(updated.approvals[0]!.toStatus).toBe("producao");
  });

  it("updates client marketing profile and attributes leads to agency campaigns", () => {
    let state = createDemoAgencyMarketingState();
    state = upsertClientMarketingProfile(state, {
      clientName: "Nova Empresa Cliente",
      positioning: "Referência regional",
      targetAudience: "B2B",
      toneOfVoice: "Consultivo",
      visualIdentity: "Azul e branco",
      strategicPlan: "Inbound + tráfego pago",
      monthlyGoals: "50 leads/mês",
    });
    expect(
      state.clientProfiles.some(
        (p) => p.clientName === "Nova Empresa Cliente" && p.toneOfVoice === "Consultivo",
      ),
    ).toBe(true);

    const beforeLeads = state.campaigns.find((c) => c.id === "cmp-ag-1")!.leadsGenerated;
    state = registerCampaignLeadAttribution(state, "cmp-ag-1");
    expect(state.campaigns.find((c) => c.id === "cmp-ag-1")!.leadsGenerated).toBe(beforeLeads + 1);
  });
});
