import { describe, expect, it } from "vitest";

import {
  addInternalNote,
  addKnowledgeDocument,
  assumeConversation,
  createInitialAiOpsState,
  isWhatsappWindowOpen,
  MAX_DOC_SIZE_BYTES,
  publishAgentVersion,
  resolveApproval,
  restoreAgentVersion,
  retrieveKnowledgeSources,
  returnConversationToAi,
  sendHumanMessage,
  simulateAgentRun,
  toggleAgentActive,
} from "@/lib/ai/store";

describe("Phase 3 — Knowledge Base (RAG) isolation & limits", () => {
  it("enforces 10 MB max file size, plan maxKbDocs limit, and tenant/agent scoping", () => {
    const state = createInitialAiOpsState();

    const oversized = addKnowledgeDocument(
      state,
      {
        organizationId: "org-vida-plena",
        title: "Manual Gigante",
        category: "Geral",
        format: "PDF",
        sizeBytes: MAX_DOC_SIZE_BYTES + 1,
        scopeAgentId: null,
        content: "Conteúdo",
      },
      100,
    );
    expect(oversized.error).toContain("10 MB");

    const planExceeded = addKnowledgeDocument(
      state,
      {
        organizationId: "org-vida-plena",
        title: "Doc Extra",
        category: "Geral",
        format: "TXT",
        sizeBytes: 500,
        scopeAgentId: null,
        content: "Conteúdo",
      },
      3, // org-vida-plena already has 3 seeded docs
    );
    expect(planExceeded.error).toContain("Limite");

    // Tenant & agent isolation: org2 doc ("entregas farmacia") must NEVER leak into org1 RAG
    const org1Sources = retrieveKnowledgeSources(
      state.documents,
      "org-vida-plena",
      "ag-atend-1",
      "Vocês fazem entregas de farmácia?",
    );
    expect(org1Sources.every((d) => d.organizationId === "org-vida-plena")).toBe(true);

    // Agent-specific doc (doc-2 scoped to ag-sdr-1) is retrieved for ag-sdr-1, not ag-atend-1
    const sdrSources = retrieveKnowledgeSources(
      state.documents,
      "org-vida-plena",
      "ag-sdr-1",
      "Qual o valor do plano Profissional?",
    );
    expect(sdrSources.some((d) => d.id === "doc-2")).toBe(true);

    const atendSources = retrieveKnowledgeSources(
      state.documents,
      "org-vida-plena",
      "ag-atend-1",
      "Vocês atendem aos sábados?",
    );
    expect(atendSources.some((d) => d.id === "doc-1")).toBe(true);
  });
});

describe("Phase 3 — Quota 100% guard, Assistido approval queue & versioning", () => {
  it("blocks agent run at 100% quota and transfers conversation to human", () => {
    const state = createInitialAiOpsState();
    const res = simulateAgentRun(state, {
      agentId: "ag-atend-1",
      prompt: "Vocês atendem aos sábados?",
      trigger: "whatsapp",
      conversationId: "conv-1",
      quotaBlocked: true,
    });

    expect(res.execution.status).toBe("bloqueado_cota");
    const conv = res.state.conversations.find((c) => c.id === "conv-1")!;
    expect(conv.status).toBe("Aguardando humano");
    expect(conv.aiPaused).toBe(true);

    const blockedReturn = returnConversationToAi(res.state, "conv-1", true);
    expect(blockedReturn.error).toBeDefined();
  });

  it("queues Assistido responses for human approval and delivers only when approved", () => {
    const state = createInitialAiOpsState();
    const msgCountBefore = state.conversations.find((c) => c.id === "conv-1")!.messages.length;

    const run = simulateAgentRun(state, {
      agentId: "ag-followup-1", // Assistido
      prompt: "Vocês atendem aos sábados?",
      trigger: "whatsapp",
      conversationId: "conv-1",
      quotaBlocked: false,
    });

    expect(run.execution.status).toBe("aguardando_aprovacao");
    expect(run.approval?.status).toBe("pendente");
    expect(run.state.conversations.find((c) => c.id === "conv-1")!.messages.length).toBe(
      msgCountBefore,
    );

    const rejected = resolveApproval(run.state, run.approval!.id, "rejeitada", "Ana Ribeiro");
    expect(rejected.conversations.find((c) => c.id === "conv-1")!.messages.length).toBe(
      msgCountBefore,
    );

    const approved = resolveApproval(
      run.state,
      run.approval!.id,
      "editada_e_aprovada",
      "Ana Ribeiro",
      "Resposta revisada pela Ana!",
    );
    const lastMsg = approved.conversations.find((c) => c.id === "conv-1")!.messages.at(-1)!;
    expect(lastMsg.text).toBe("Resposta revisada pela Ana!");
  });

  it("versions agent configuration immutably, restores previous version, and enforces maxAgents", () => {
    const state = createInitialAiOpsState();
    const v3 = publishAgentVersion(state, "ag-sdr-1", {
      autonomy: "Supervisionado",
      model: "google/gemini-2.5-pro",
      temperature: 0.1,
      systemPrompt: "Prompt v3 novo",
      tools: ["consultar_base_conhecimento"],
      changelog: "Upgrade para Pro",
      publishedBy: "Rodrigo Vasconcelos",
    });

    const agentV3 = v3.agents.find((a) => a.id === "ag-sdr-1")!;
    expect(agentV3.currentVersion).toBe(3);
    expect(agentV3.systemPrompt).toBe("Prompt v3 novo");

    const restored = restoreAgentVersion(v3, "ag-sdr-1", 1, "Rodrigo Vasconcelos");
    const agentV4 = restored.agents.find((a) => a.id === "ag-sdr-1")!;
    expect(agentV4.currentVersion).toBe(4);
    expect(agentV4.systemPrompt).toContain("Receba leads");

    const limitHit = toggleAgentActive(restored, "ag-followup-1", true, 2);
    expect(limitHit.error).toContain("Limite");
  });
});

describe("Phase 3 — WhatsApp 24h window, HSM templates & human handoff", () => {
  it("blocks free text outside 24h window, allows HSM template, pauses AI on assume, and keeps internal notes private", () => {
    const state = createInitialAiOpsState();
    const expiredConv = state.conversations.find((c) => c.id === "conv-3")!;
    expect(isWhatsappWindowOpen(expiredConv)).toBe(false);

    const blocked = sendHumanMessage(state, "conv-3", "Marina Costa", "Oi, tudo bem?");
    expect(blocked.error).toContain("24h");

    const withHsm = sendHumanMessage(
      state,
      "conv-3",
      "Marina Costa",
      "Olá Diego, vimos seu interesse.",
      { templateName: "retomada_atendimento_v1" },
    );
    expect(withHsm.error).toBeUndefined();
    expect(
      withHsm.state.conversations.find((c) => c.id === "conv-3")!.messages.at(-1)?.templateName,
    ).toBe("retomada_atendimento_v1");

    const assumed = assumeConversation(withHsm.state, "conv-1", "Rafael Souza");
    const conv1 = assumed.conversations.find((c) => c.id === "conv-1")!;
    expect(conv1.status).toBe("Em atendimento humano");
    expect(conv1.aiPaused).toBe(true);

    const noted = addInternalNote(assumed, "conv-1", "Rafael Souza", "Nota interna sigilosa");
    const lastNote = noted.conversations.find((c) => c.id === "conv-1")!.messages.at(-1)!;
    expect(lastNote.sender).toBe("nota_interna");
    // Preview must NOT leak internal note
    expect(noted.conversations.find((c) => c.id === "conv-1")!.preview).not.toContain("sigilosa");
  });
});
