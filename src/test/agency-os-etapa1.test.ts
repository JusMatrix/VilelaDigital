import { describe, expect, it } from "vitest";
import {
  createAgencyDepartment,
  createAgencyUser,
  createCleanAgencyOsState,
  createDemoAgencyOsState,
  exportAgencyUsersCsv,
  formatDateBr,
  setAgencyUserStatus,
  toggleAgencyDepartment,
  updateAgencyProfile,
  updateAgencyRolePermissions,
  updateAgencyUser,
} from "@/lib/agency-os/store";

const ownerActor = { name: "Rodrigo Vasconcelos", role: "proprietario" as const };

describe("Agency OS — Etapa 1 (Fundação)", () => {
  it("contém os 9 perfis oficiais de acesso e formata datas em DD/MM/AAAA", () => {
    const state = createDemoAgencyOsState();
    expect(state.agency.name).toBe("Agency OS");
    expect(state.agency.currency).toBe("BRL");
    expect(state.agency.isDemoMode).toBe(true);
    expect(state.roles.map((r) => r.code)).toEqual([
      "proprietario",
      "administrador",
      "gestor_comercial",
      "vendedor",
      "gestor_marketing",
      "gestor_operacional",
      "colaborador",
      "financeiro",
      "cliente",
    ]);
    expect(formatDateBr("2026-12-27")).toBe("27/12/2026");
  });

  it("permite iniciar base limpa sem dados de demonstração", () => {
    const clean = createCleanAgencyOsState("Rodrigo", "rodrigo@agencia.com.br");
    expect(clean.agency.isDemoMode).toBe(false);
    expect(clean.users).toHaveLength(1);
    expect(clean.users[0]?.roleCode).toBe("proprietario");
  });

  it("impede cadastro duplicado de e-mail, permite editar/arquivar e exporta CSV", () => {
    let state = createDemoAgencyOsState();
    const dup = createAgencyUser(
      state,
      {
        name: "Duplicado",
        email: "RODRIGO@AGENCYOS.COM.BR",
        roleCode: "vendedor",
        departmentId: "dep-com",
        jobTitle: "Vendedor",
      },
      ownerActor,
    );
    expect(dup.error).toBeTruthy();

    const created = createAgencyUser(
      state,
      {
        name: "Paula Mendes",
        email: "paula@agencyos.com.br",
        roleCode: "vendedor",
        departmentId: "dep-com",
        jobTitle: "Executiva Comercial",
      },
      ownerActor,
    );
    expect(created.error).toBeUndefined();
    expect(created.user).toBeDefined();
    state = created.state;

    const edited = updateAgencyUser(
      state,
      created.user!.id,
      { jobTitle: "Executiva Sênior" },
      ownerActor,
    );
    expect(edited.error).toBeUndefined();
    state = edited.state;

    state = setAgencyUserStatus(state, created.user!.id, "arquivado", ownerActor);
    expect(state.users.find((u) => u.id === created.user!.id)?.status).toBe("arquivado");

    const csv = exportAgencyUsersCsv(state);
    expect(csv).toContain("Paula Mendes");
    expect(csv).toContain("arquivado");
  });

  it("protege módulos críticos do Proprietário, registra auditoria e gerencia departamentos/identidade", () => {
    let state = createDemoAgencyOsState();
    state = updateAgencyProfile(
      state,
      { name: "Minha Agência OS", primaryAccent: "blue" },
      ownerActor,
    );
    expect(state.agency.name).toBe("Minha Agência OS");
    expect(state.agency.primaryAccent).toBe("blue");

    state = updateAgencyRolePermissions(
      state,
      "proprietario",
      { modules: ["comercial"] },
      ownerActor,
    );
    const ownerRole = state.roles.find((r) => r.code === "proprietario")!;
    expect(ownerRole.modules).toContain("diretoria");
    expect(ownerRole.modules).toContain("administracao");

    const depRes = createAgencyDepartment(
      state,
      { name: "Criação", headName: "Camila" },
      ownerActor,
    );
    expect(depRes.error).toBeUndefined();
    state = depRes.state;
    const dupDep = createAgencyDepartment(state, { name: "criação", headName: "" }, ownerActor);
    expect(dupDep.error).toBeTruthy();

    const depId = state.departments.find((d) => d.name === "Criação")!.id;
    state = toggleAgencyDepartment(state, depId, ownerActor);
    expect(state.departments.find((d) => d.id === depId)?.active).toBe(false);
    expect(state.activityLogs.length).toBeGreaterThanOrEqual(5);
  });
});
