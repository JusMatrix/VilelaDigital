import { describe, expect, it } from "vitest";
import { createInitialAgencyOpsState, getTicketResponseMetrics } from "@/lib/agency/store";
import {
  createInitialAiOpsState,
  generateExecutiveAnalysis,
  sendHumanMessage,
  transferConversationToHuman,
  updateKnowledgeDocument,
} from "@/lib/ai/store";
import {
  createInitialAutomationState,
  restoreWorkflowVersion,
  updateWorkflowWithVersion,
} from "@/lib/automation/store";
import {
  addDealProposal,
  addTaskAttachment,
  anonymizeContactLgpd,
  createInitialCommercialState,
  importContactsFromCsv,
  updateTaskStatus,
} from "@/lib/commercial/store";
import {
  createInitialExpansionState,
  createMarketingCampaign,
  MARKETPLACE_TEMPLATES,
} from "@/lib/expansion/store";
import {
  createInitialFoundationState,
  createPlan,
  updateAgencySettings,
  updateMemberModules,
  type ActorContext,
} from "@/lib/foundation/store";

const superadminActor: ActorContext = {
  id: "u-rodrigo",
  name: "Rodrigo Vasconcelos",
  role: "superadmin",
};

describe("PRD completeness — functional gaps", () => {
  it("gera análise executiva separando fatos (com origem), inferências e recomendações", () => {
    const report = generateExecutiveAnalysis({
      organizationName: "Clínica Vida Plena",
      periodLabel: "Últimos 30 dias",
      dealsCount: 10,
      openDealsValue: 120000,
      wonDealsCount: 3,
      overdueTasksCount: 2,
      openConversationsCount: 5,
      handoffConversationsCount: 3,
      activeAgentsCount: 3,
      agentErrorExecutionsCount: 0,
      quotaPercent: 85,
      workflowRunsCount: 340,
    });

    expect(report.facts.length).toBe(4);
    expect(report.facts.every((f) => f.source.length > 0)).toBe(true);
    expect(report.inferences.length).toBeGreaterThanOrEqual(2);
    expect(report.recommendations.some((r) => r.priority === "alta")).toBe(true);
  });

  it("permite editar documento na Base de Conhecimento, transferir conversa e enviar anexo", () => {
    let state = createInitialAiOpsState();
    const doc = state.documents[0]!;
    state = updateKnowledgeDocument(state, doc.id, {
      title: "Tabela 2027 Atualizada",
      content: "Novos valores oficiais 2027.",
    });
    expect(state.documents.find((d) => d.id === doc.id)?.title).toBe("Tabela 2027 Atualizada");

    const conv = state.conversations[0]!;
    state = transferConversationToHuman(
      state,
      conv.id,
      "Marina Costa",
      "Cliente solicitou negociação especial",
      "Rodrigo Vasconcelos",
    );
    const transferred = state.conversations.find((c) => c.id === conv.id)!;
    expect(transferred.assigneeName).toBe("Marina Costa");
    expect(transferred.aiPaused).toBe(true);

    const sent = sendHumanMessage(state, conv.id, "Marina Costa", "Segue proposta", {
      attachmentName: "proposta-2027.pdf",
    });
    expect(sent.error).toBeUndefined();
    const lastMsg = sent.state.conversations.find((c) => c.id === conv.id)!.messages.at(-1)!;
    expect(lastMsg.attachmentName).toBe("proposta-2027.pdf");
  });

  it("cria novo plano com limites completos, salva config da agência e permissões granulares", () => {
    let state = createInitialFoundationState();
    const created = createPlan(
      state,
      {
        name: "Enterprise",
        description: "Multi-unidade",
        monthlyPriceBrl: 7990,
        maxUsers: 100,
        maxAgents: 25,
        maxKbDocs: 1000,
        maxAutomations: 200,
        monthlyAiExecutions: 100000,
        maxMessagesPerMonth: 300000,
        maxStorageMb: 20480,
        maxIntegrations: 50,
      },
      superadminActor,
    );
    expect(created.error).toBeUndefined();
    expect(created.plan?.code).toBe("enterprise");
    state = created.state;

    state = updateAgencySettings(
      state,
      { defaultSlaHours: 4, lgpdRetentionDays: 180 },
      superadminActor,
    );
    expect(state.agencySettings?.defaultSlaHours).toBe(4);
    expect(state.agencySettings?.lgpdRetentionDays).toBe(180);

    const member = state.memberships[0]!;
    state = updateMemberModules(state, member.id, ["painel", "crm"], superadminActor);
    expect(state.memberships.find((m) => m.id === member.id)?.allowedModules).toEqual([
      "painel",
      "crm",
    ]);
  });

  it("importa contatos CSV com deduplicação, registra proposta, histórico/anexo em tarefa e anonimiza LGPD", () => {
    let state = createInitialCommercialState();
    const csv = [
      "nome,email,telefone,empresa,origem,tags",
      "Novo Lead 1,novolead1@empresa.com,11988887777,Empresa Alpha,Google,VIP|Quente",
      "Novo Lead Duplicado,novolead1@empresa.com,11988887777,Empresa Alpha,Google,VIP",
    ].join("\n");

    const imported = importContactsFromCsv(state, "org-vida-plena", csv, "Marina Costa");
    expect(imported.imported).toBe(1);
    expect(imported.skippedDuplicates).toBe(1);
    state = imported.state;

    const deal = state.deals[0]!;
    state = addDealProposal(
      state,
      deal.id,
      {
        title: "Proposta Plano Gestão",
        value: 44900,
        validUntil: "2027-02-15",
        attachmentName: "proposta.pdf",
      },
      "Marina Costa",
    );
    expect(state.deals.find((d) => d.id === deal.id)?.proposals?.length).toBe(1);

    const task = state.tasks[0]!;
    state = updateTaskStatus(state, task.id, "em_andamento", "Marina Costa");
    state = addTaskAttachment(state, task.id, "checklist.pdf", "Marina Costa");
    const updatedTask = state.tasks.find((t) => t.id === task.id)!;
    expect(updatedTask.attachments).toContain("checklist.pdf");
    expect(updatedTask.history?.length ?? 0).toBeGreaterThanOrEqual(2);

    const contact = state.contacts[0]!;
    state = anonymizeContactLgpd(state, contact.id);
    const anon = state.contacts.find((c) => c.id === contact.id)!;
    expect(anon.name).toContain("Titular Anonimizado");
    expect(anon.phoneE164).toBe("");
    expect(anon.lgpdOptIn).toBe(false);
  });

  it("versiona e restaura automações, calcula métricas de suporte e cadastra campanhas de marketing", () => {
    let auto = createInitialAutomationState();
    const wf = auto.workflows[0]!;
    auto = updateWorkflowWithVersion(
      auto,
      wf.id,
      {
        trigger: "Webhook recebido",
        condition: { field: "score", operator: "gte", value: "80" },
        actionType: "generate_document",
        actionLabel: "Gerar proposta PDF",
        actionConfig: "proposta-v2.pdf",
        requiresAi: false,
        changelog: "Adicionado gerador de PDF",
      },
      "Ana Ribeiro",
    );
    expect(auto.workflows.find((w) => w.id === wf.id)?.currentVersion).toBe(2);
    auto = restoreWorkflowVersion(auto, wf.id, 1, "Ana Ribeiro");
    expect(auto.workflows.find((w) => w.id === wf.id)?.currentVersion).toBe(3);
    expect(auto.workflows.find((w) => w.id === wf.id)?.trigger).toBe(wf.trigger);

    const agency = createInitialAgencyOpsState();
    const resolvedTicket = agency.tickets.find((t) => t.resolvedAt)!;
    const metrics = getTicketResponseMetrics(resolvedTicket);
    expect(metrics.firstResponseLabel).not.toBe("—");
    expect(metrics.resolutionLabel).not.toBe("—");

    let exp = createInitialExpansionState();
    exp = createMarketingCampaign(exp, {
      organizationId: "org-vida-plena",
      name: "Campanha Q2",
      channel: "Instagram",
      briefing: "Foco em consultas preventivas",
      budgetBrl: 5000,
    }).state;
    expect((exp.campaigns ?? []).some((c) => c.name === "Campanha Q2")).toBe(true);
    expect(MARKETPLACE_TEMPLATES.length).toBeGreaterThanOrEqual(8);
  });
});
