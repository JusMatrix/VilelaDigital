import { describe, expect, it } from "vitest";

import {
  createInitialAutomationState,
  createWorkflow,
  evaluateCondition,
  executeWorkflow,
  exportRowsToCsv,
  markAllNotificationsRead,
  retryWorkflowExecution,
  toggleWorkflowActive,
  updateAlertRule,
} from "@/lib/automation/store";

describe("Phase 4 — Workflows, conditions & plan limits", () => {
  it("evaluates simple workflow conditions accurately", () => {
    expect(evaluateCondition({ field: "", operator: "always", value: "" }, {})).toBe(true);
    expect(
      evaluateCondition({ field: "etapa", operator: "equals", value: "Ganho" }, { etapa: "ganho" }),
    ).toBe(true);
    expect(
      evaluateCondition(
        { field: "origem", operator: "contains", value: "whats" },
        { origem: "WhatsApp" },
      ),
    ).toBe(true);
    expect(evaluateCondition({ field: "score", operator: "gte", value: "70" }, { score: 85 })).toBe(
      true,
    );
    expect(evaluateCondition({ field: "score", operator: "gte", value: "70" }, { score: 50 })).toBe(
      false,
    );
  });

  it("enforces maxAutomations limit on creation and activation", () => {
    const state = createInitialAutomationState();
    // org-vida-plena has 3 active workflows seeded
    const blockedCreate = createWorkflow(
      state,
      {
        organizationId: "org-vida-plena",
        name: "Fluxo Extra",
        trigger: "Novo lead criado",
        condition: { field: "", operator: "always", value: "" },
        actionType: "create_task",
        actionLabel: "Criar tarefa",
        requiresAi: false,
      },
      3,
    );
    expect(blockedCreate.error).toContain("Limite");

    const blockedToggle = toggleWorkflowActive(state, "wf-4", true, 3);
    expect(blockedToggle.error).toContain("Limite");
  });
});

describe("Phase 4 — Idempotency, 100% quota block & controlled retry", () => {
  it("prevents duplicate execution for the same idempotency_key without incrementing runs", () => {
    const state = createInitialAutomationState();
    const runsBefore = state.workflows.find((w) => w.id === "wf-1")!.runs;

    const first = executeWorkflow(state, {
      workflowId: "wf-1",
      idempotencyKey: "evt-unique-001",
      payload: { origem: "WhatsApp" },
      quotaBlocked: false,
    });
    expect(first.execution.status).toBe("sucesso");
    expect(first.state.workflows.find((w) => w.id === "wf-1")!.runs).toBe(runsBefore + 1);

    const second = executeWorkflow(first.state, {
      workflowId: "wf-1",
      idempotencyKey: "evt-unique-001",
      payload: { origem: "WhatsApp" },
      quotaBlocked: false,
    });
    expect(second.execution.status).toBe("duplicado_ignorado");
    expect(second.state.workflows.find((w) => w.id === "wf-1")!.runs).toBe(runsBefore + 1);
  });

  it("blocks AI workflows at 100% quota and dispatches a critical notification with email", () => {
    const state = createInitialAutomationState();
    const res = executeWorkflow(state, {
      workflowId: "wf-1", // requiresAi: true
      idempotencyKey: "evt-quota-block-1",
      payload: { origem: "WhatsApp" },
      quotaBlocked: true,
    });

    expect(res.execution.status).toBe("bloqueado_cota");
    expect(res.state.notifications[0]?.severity).toBe("critical");
    expect(res.state.notifications[0]?.emailDispatched).toBe(true);
  });

  it("retries failed executions cleanly and isolates notifications per organization", () => {
    const state = createInitialAutomationState();
    const retried = retryWorkflowExecution(state, "wex-3");
    const exec = retried.executions.find((e) => e.id === "wex-3")!;
    expect(exec.status).toBe("sucesso");
    expect(exec.attempts).toBe(2);

    const readOrg1 = markAllNotificationsRead(retried, "org-vida-plena");
    expect(
      readOrg1.notifications
        .filter((n) => n.organizationId === "org-vida-plena")
        .every((n) => n.read),
    ).toBe(true);
    expect(
      readOrg1.notifications
        .filter((n) => n.organizationId === "org-bem-estar")
        .some((n) => !n.read),
    ).toBe(true);

    const updatedRule = updateAlertRule(readOrg1, "org-vida-plena-rule-tasks", { threshold: 5 });
    expect(
      updatedRule.alertRules.find((r) => r.id === "org-vida-plena-rule-tasks")?.threshold,
    ).toBe(5);

    const csv = exportRowsToCsv(["Indicador", "Valor"], [["Oportunidades", 12]]);
    expect(csv).toContain('"Indicador","Valor"');
    expect(csv).toContain('"Oportunidades","12"');
  });
});
