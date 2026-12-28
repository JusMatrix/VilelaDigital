import { describe, expect, it } from "vitest";

import { canAccessModule, getQuotaStatus, hasPermission } from "@/lib/foundation/rbac";
import {
  addExtraAiQuota,
  createInitialFoundationState,
  createOrganization,
  getAccessibleOrganizations,
  getOrganizationMembers,
  getScopedAuditLogs,
  inviteMember,
  isValidCnpj,
  revokeMember,
  setOrganizationStatus,
  updateMemberRole,
  updateOrganization,
  updatePlanLimits,
  type ActorContext,
} from "@/lib/foundation/store";

const superadminActor: ActorContext = {
  id: "u-rodrigo",
  name: "Rodrigo Vasconcelos",
  role: "superadmin",
};

const orgAdminActor: ActorContext = {
  id: "u-ana",
  name: "Ana Ribeiro",
  role: "org_admin",
};

describe("Phase 1 — RBAC & module visibility", () => {
  it("enforces permissions across the 5 official roles", () => {
    expect(hasPermission("superadmin", "agency:manage_orgs")).toBe(true);
    expect(hasPermission("superadmin", "agency:impersonate")).toBe(true);

    expect(hasPermission("org_admin", "agency:manage_orgs")).toBe(false);
    expect(hasPermission("org_admin", "org:manage_users")).toBe(true);
    expect(hasPermission("org_admin", "org:view_audit")).toBe(true);

    expect(hasPermission("manager", "org:manage_users")).toBe(false);
    expect(hasPermission("manager", "agents:manage")).toBe(true);

    expect(hasPermission("operator", "agents:manage")).toBe(false);
    expect(hasPermission("operator", "inbox:reply")).toBe(true);

    expect(hasPermission("viewer", "inbox:reply")).toBe(false);
    expect(hasPermission("viewer", "crm:write")).toBe(false);
    expect(hasPermission("viewer", "reports:view")).toBe(true);
  });

  it("filters navigation by scope, role, and contracted plan modules", () => {
    const state = createInitialFoundationState();
    const essencial = state.plans.find((p) => p.code === "essencial")!;
    const gestao = state.plans.find((p) => p.code === "gestao")!;

    expect(canAccessModule("superadmin", "agency", "empresas")).toBe(true);
    expect(canAccessModule("superadmin", "agency", "crm")).toBe(false);
    expect(canAccessModule("org_admin", "agency", "empresas")).toBe(false);

    expect(canAccessModule("org_admin", "organization", "empresas", gestao.modules)).toBe(false);
    expect(canAccessModule("org_admin", "organization", "configuracoes", essencial.modules)).toBe(
      true,
    );
    expect(canAccessModule("operator", "organization", "configuracoes", essencial.modules)).toBe(
      false,
    );
    expect(canAccessModule("org_admin", "organization", "marketing", essencial.modules)).toBe(
      false,
    );
    expect(canAccessModule("org_admin", "organization", "marketing", gestao.modules)).toBe(true);
  });
});

describe("Phase 1 — Multi-tenant isolation & suspension", () => {
  it("isolates organizations, members, and audit logs per tenant", () => {
    const state = createInitialFoundationState();
    const ana = state.users.find((u) => u.id === "u-ana")!;
    const carlos = state.users.find((u) => u.id === "u-carlos")!;
    const rodrigo = state.users.find((u) => u.id === "u-rodrigo")!;

    expect(getAccessibleOrganizations(state, ana).map((o) => o.id)).toEqual(["org-vida-plena"]);
    expect(getAccessibleOrganizations(state, carlos).map((o) => o.id)).toEqual(["org-bem-estar"]);
    expect(getAccessibleOrganizations(state, rodrigo).length).toBe(state.organizations.length);

    const vidaPlenaMembers = getOrganizationMembers(state, "org-vida-plena");
    expect(vidaPlenaMembers.every((m) => m.organizationId === "org-vida-plena")).toBe(true);

    const vidaPlenaLogs = getScopedAuditLogs(state, "organization", "org-vida-plena", "org_admin");
    expect(vidaPlenaLogs.every((l) => l.organizationId === "org-vida-plena")).toBe(true);
    expect(getScopedAuditLogs(state, "organization", "org-vida-plena", "operator")).toEqual([]);
  });

  it("blocks member access when an organization is suspended", () => {
    const initial = createInitialFoundationState();
    const ana = initial.users.find((u) => u.id === "u-ana")!;

    const suspended = setOrganizationStatus(initial, "org-vida-plena", "suspenso", superadminActor);
    expect(getAccessibleOrganizations(suspended, ana)).toEqual([]);
    expect(suspended.auditLogs[0]?.action).toBe("organization.suspended");
  });
});

describe("Phase 1 — AI quota rule (80% / 100%) & CRUD mutations", () => {
  it("evaluates 80% warning and 100% blocked thresholds and recovers with extra quota", () => {
    expect(getQuotaStatus(7900, 10000).level).toBe("ok");
    expect(getQuotaStatus(8000, 10000).level).toBe("warning_80");
    expect(getQuotaStatus(10000, 10000).level).toBe("blocked_100");

    const state = createInitialFoundationState();
    const bemEstarBefore = state.organizations.find((o) => o.id === "org-bem-estar")!;
    const essencial = state.plans.find((p) => p.code === "essencial")!;
    expect(
      getQuotaStatus(
        bemEstarBefore.usedAiExecutions,
        essencial.monthlyAiExecutions + bemEstarBefore.extraAiExecutions,
      ).level,
    ).toBe("blocked_100");

    const afterQuota = addExtraAiQuota(state, "org-bem-estar", 2000, superadminActor);
    const bemEstarAfter = afterQuota.organizations.find((o) => o.id === "org-bem-estar")!;
    expect(
      getQuotaStatus(
        bemEstarAfter.usedAiExecutions,
        essencial.monthlyAiExecutions + bemEstarAfter.extraAiExecutions,
      ).level,
    ).toBe("ok");
  });

  it("creates organizations with initial admin invite and enforces user limits", () => {
    const initial = createInitialFoundationState();
    const { state: withOrg, organization } = createOrganization(
      initial,
      {
        legalName: "Odonto Prime Ltda",
        tradeName: "Odonto Prime",
        cnpj: "56.789.012/0001-34",
        segment: "Saúde",
        phone: "+55 11 91111-2222",
        email: "contato@odontoprime.com.br",
        ownerName: "Lucas Lima",
        planCode: "essencial",
        status: "implantacao",
      },
      superadminActor,
    );

    expect(organization.initials).toBe("OP");
    expect(getOrganizationMembers(withOrg, organization.id)).toHaveLength(1);
    expect(withOrg.auditLogs[0]?.action).toBe("organization.created");

    const dup = inviteMember(
      withOrg,
      {
        organizationId: organization.id,
        name: "Duplicado",
        email: "contato@odontoprime.com.br",
        role: "operator",
        department: "Comercial",
      },
      orgAdminActor,
    );
    expect(dup.error).toBeDefined();

    const invited = inviteMember(
      withOrg,
      {
        organizationId: organization.id,
        name: "Camila Ferreira",
        email: "camila@odontoprime.com.br",
        role: "operator",
        department: "Atendimento",
      },
      orgAdminActor,
    );
    expect(invited.error).toBeUndefined();
    const newMem = getOrganizationMembers(invited.state, organization.id).find(
      (m) => m.email === "camila@odontoprime.com.br",
    )!;

    const promoted = updateMemberRole(invited.state, newMem.id, "manager", orgAdminActor);
    expect(promoted.memberships.find((m) => m.id === newMem.id)?.role).toBe("manager");

    const revoked = revokeMember(promoted, newMem.id, orgAdminActor);
    expect(revoked.memberships.find((m) => m.id === newMem.id)?.status).toBe("revoked");

    const updatedPlans = updatePlanLimits(
      revoked,
      "essencial",
      { monthlyAiExecutions: 3000 },
      superadminActor,
    );
    expect(updatedPlans.plans.find((p) => p.code === "essencial")?.monthlyAiExecutions).toBe(3000);
  });

  it("validates Brazilian CNPJ check digits and logs plan upgrades on organization edits", () => {
    expect(isValidCnpj("")).toBe(true);
    expect(isValidCnpj("11.222.333/0001-81")).toBe(true);
    expect(isValidCnpj("11.111.111/1111-11")).toBe(false);
    expect(isValidCnpj("11.222.333/0001-99")).toBe(false);

    const state = createInitialFoundationState();
    const upgraded = updateOrganization(
      state,
      "org-bem-estar",
      { planCode: "profissional", implementationBlockers: "Validando template HSM" },
      superadminActor,
    );
    expect(upgraded.organizations.find((o) => o.id === "org-bem-estar")?.planCode).toBe(
      "profissional",
    );
    expect(upgraded.auditLogs[0]?.action).toBe("organization.plan_changed");
  });
});
