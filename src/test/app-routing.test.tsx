import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { agents, brl, companies, dashboardByPeriod, periods } from "@/lib/mock-data";
import { routeTree } from "@/routeTree.gen";

const appRoutes = [
  "/",
  "/administracao",
  "/comercial",
  "/operacional",
  "/financeiro",
  "/marketing-agencia",
  "/relacionamento",
  "/inteligencia-agencia",
  "/empresas",
  "/crm",
  "/atendimento",
  "/agentes",
  "/automacoes",
  "/marketing",
  "/inteligencia",
  "/tarefas",
  "/integracoes",
  "/relatorios",
  "/configuracoes",
] as const;

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it.each(appRoutes)("matches a page for %s instead of falling back to not found", (path) => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes(path);

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });
});

describe("PRD v1.1 domain alignment", () => {
  it("provides dashboard snapshots and series for every period", () => {
    for (const period of periods) {
      const snapshot = dashboardByPeriod[period];
      expect(snapshot.comercial.length).toBeGreaterThan(0);
      expect(snapshot.atendimento.length).toBeGreaterThan(0);
      expect(snapshot.series.length).toBeGreaterThan(0);
    }
  });

  it("uses official plan names and autonomy labels", () => {
    const validPlans = new Set(["Essencial", "Profissional", "Gestão"]);
    const validAutonomy = new Set(["Assistido", "Supervisionado", "Autônomo limitado"]);

    for (const company of companies) {
      expect(validPlans.has(company.plan)).toBe(true);
    }
    for (const agent of agents) {
      expect(validAutonomy.has(agent.autonomy)).toBe(true);
    }
  });

  it("formats BRL currency consistently", () => {
    expect(brl(18400)).toContain("18.400");
    expect(brl(184.3, 2)).toContain("184,30");
  });
});
