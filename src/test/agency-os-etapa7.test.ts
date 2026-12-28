import { describe, expect, it } from "vitest";
import { createDemoAgencyCommercialState } from "@/lib/agency-os/commercial/store";
import { createDemoAgencyFinanceState } from "@/lib/agency-os/finance/store";
import {
  computePredictiveSnapshot,
  configureExternalIntegration,
  createDemoAgencyIntelligenceState,
  DEFAULT_AUTOMATION_RULES,
  disconnectExternalIntegration,
  executeAutomationRule,
  reviewAssistantRunAction,
  runDepartmentAssistant,
  type AgencyLiveDataBundle,
} from "@/lib/agency-os/intelligence/store";
import type { AssistantRole } from "@/lib/agency-os/intelligence/types";
import { createDemoAgencyMarketingState } from "@/lib/agency-os/marketing/store";
import { createDemoAgencyOperationsState } from "@/lib/agency-os/operations/store";
import { createDemoAgencyRelationshipState } from "@/lib/agency-os/relationship/store";

function createBundle(): AgencyLiveDataBundle {
  return {
    competence: "2026-12",
    referenceDate: "2026-12-27",
    commercial: createDemoAgencyCommercialState(),
    operations: createDemoAgencyOperationsState(),
    finance: createDemoAgencyFinanceState(),
    marketing: createDemoAgencyMarketingState(),
    relationship: createDemoAgencyRelationshipState(),
  };
}

describe("Agency OS — Etapa 7 (Central de IA, Automações, Integrações & Preditiva)", () => {
  it("runs all 7 department AI assistants distinguishing facts, hypotheses, recommendations and requiring human approval", () => {
    const bundle = createBundle();
    let state = createDemoAgencyIntelligenceState();
    const roles: AssistantRole[] = [
      "diretor_executivo",
      "prospeccao",
      "comercial",
      "marketing",
      "operacional",
      "financeiro",
      "relacionamento",
    ];

    for (const role of roles) {
      const res = runDepartmentAssistant(state, {
        role,
        prompt: "",
        requestedBy: "Rodrigo",
        bundle,
      });
      state = res.state;
      expect(res.run.analyzedPeriod).toContain("2026-12");
      expect(res.run.dataSources.length).toBeGreaterThan(0);
      expect(res.run.facts.length).toBeGreaterThan(0);
      expect(res.run.hypotheses.length).toBeGreaterThan(0);
      expect(res.run.recommendations.length).toBeGreaterThan(0);
    }

    expect(state.aiRuns).toHaveLength(7);
    const pendingRun = state.aiRuns.find((r) => r.approvalStatus === "aguardando_aprovacao");
    expect(pendingRun).toBeDefined();

    const approvedState = reviewAssistantRunAction(state, pendingRun!.id, "aprovada", "Rodrigo");
    const updated = approvedState.aiRuns.find((r) => r.id === pendingRun!.id)!;
    expect(updated.approvalStatus).toBe("aprovada");
    expect(updated.reviewedBy).toBe("Rodrigo");
  });

  it("provides all 14 official automation rules and prevents duplicate runs via idempotency keys", () => {
    expect(DEFAULT_AUTOMATION_RULES).toHaveLength(14);
    const bundle = createBundle();
    const initial = createDemoAgencyIntelligenceState();

    const first = executeAutomationRule(initial, "overdue_payment_alert", "Rodrigo", bundle);
    expect(first.run.status).toBe("sucesso");
    expect(first.run.affectedCount).toBeGreaterThan(0);

    const second = executeAutomationRule(first.state, "overdue_payment_alert", "Rodrigo", bundle);
    expect(second.run.status).toBe("duplicidade_evitada");
    expect(second.run.affectedCount).toBe(0);
  });

  it("starts with zero connected external integrations (Principle 19) and requires explicit configuration", () => {
    let state = createDemoAgencyIntelligenceState();
    expect(state.integrations.length).toBeGreaterThan(0);
    expect(state.integrations.every((i) => i.status === "nao_configurada")).toBe(true);

    const target = state.integrations[0]!;
    const invalid = configureExternalIntegration(state, target.id, {
      endpointOrAccount: "   ",
      credentialsProvided: true,
    });
    expect(invalid.error).toBeDefined();

    // Without credentials -> 'configurada' (NOT conectada)
    const configured = configureExternalIntegration(state, target.id, {
      endpointOrAccount: "conta-agencia-prod",
      credentialsProvided: false,
    });
    expect(configured.error).toBeUndefined();
    state = configured.state;
    expect(state.integrations[0]!.status).toBe("configurada");

    // With backend Secrets confirmed -> 'conectada'
    const connected = configureExternalIntegration(state, target.id, {
      endpointOrAccount: "conta-agencia-prod",
      credentialsProvided: true,
    });
    state = connected.state;
    expect(state.integrations[0]!.status).toBe("conectada");

    // Disconnect returns to nao_configurada
    state = disconnectExternalIntegration(state, target.id);
    expect(state.integrations[0]!.status).toBe("nao_configurada");
  });

  it("computes 90-day predictive revenue, cash and churn risk snapshot from live data", () => {
    const bundle = createBundle();
    const snapshot = computePredictiveSnapshot(bundle);

    expect(snapshot.forecastMonths).toHaveLength(3);
    expect(snapshot.currentMrrBrl).toBeGreaterThan(0);
    expect(snapshot.atRiskClientsCount).toBeGreaterThan(0);
    expect(snapshot.mrrAtChurnRiskBrl).toBeGreaterThan(0);
    for (const m of snapshot.forecastMonths) {
      expect(m.conservativeRevenueBrl).toBeLessThanOrEqual(m.baseRevenueBrl);
      expect(m.baseRevenueBrl).toBeLessThanOrEqual(m.optimisticRevenueBrl);
    }
  });
});
