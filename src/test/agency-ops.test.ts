import { describe, expect, it } from "vitest";

import {
  addTicketComment,
  assignSupportTicket,
  calculateClientMargins,
  createInitialAgencyOpsState,
  createInvoice,
  createSupportTicket,
  getTicketSlaState,
  getVisibleTickets,
  markInvoiceStatus,
  updateTicketStatus,
} from "@/lib/agency/store";
import { createInitialFoundationState } from "@/lib/foundation/store";

describe("Phase 5 — Unit economics, margin & billing delinquency sync", () => {
  it("calculates per-client gross margin from MRR and AI/WhatsApp/infra costs", () => {
    const foundation = createInitialFoundationState();
    const agency = createInitialAgencyOpsState();

    const rows = calculateClientMargins(foundation.organizations, foundation.plans, agency);
    const vidaPlena = rows.find((r) => r.organizationId === "org-vida-plena")!;
    expect(vidaPlena.mrrBrl).toBe(2190);
    expect(vidaPlena.totalCostBrl).toBe(775.8);
    expect(vidaPlena.marginBrl).toBe(1414.2);
    expect(vidaPlena.marginPct).toBe(65);
    expect(vidaPlena.healthy).toBe(true);

    // Suspended org reports MRR 0
    const forma = rows.find((r) => r.organizationId === "org-forma")!;
    expect(forma.mrrBrl).toBe(0);
  });

  it("syncs subscription delinquency when overdue invoices are paid or newly marked overdue", () => {
    const initial = createInitialAgencyOpsState();
    expect(initial.subscriptions.find((s) => s.organizationId === "org-bem-estar")?.status).toBe(
      "inadimplente",
    );

    // Paying the overdue invoice restores subscription to ativa
    const paid = markInvoiceStatus(initial, "inv-2", "paga");
    expect(paid.subscriptions.find((s) => s.organizationId === "org-bem-estar")?.status).toBe(
      "ativa",
    );
    expect(paid.invoices.find((i) => i.id === "inv-2")?.paidAt).toBeDefined();

    // Emitting and marking a new invoice overdue switches org-vida-plena to inadimplente
    const { state: withNew, invoice } = createInvoice(paid, {
      organizationId: "org-vida-plena",
      kind: "pacote_ia",
      description: "Pacote extra +2.000",
      amountBrl: 290,
      dueDate: "2026-12-20",
    });
    const overdue = markInvoiceStatus(withNew, invoice.id, "atrasada");
    expect(overdue.subscriptions.find((s) => s.organizationId === "org-vida-plena")?.status).toBe(
      "inadimplente",
    );
  });
});

describe("Phase 5 — Support tickets SLA, isolation & internal agency notes", () => {
  it("assigns SLA by priority, tracks first response/resolution, and hides internal notes from clients", () => {
    const initial = createInitialAgencyOpsState();
    const { state: created, ticket } = createSupportTicket(initial, {
      organizationId: "org-vida-plena",
      subject: "Erro na sincronização de webhook",
      description: "Webhook retornando 500.",
      category: "tecnico",
      priority: "critica",
      requesterName: "Ana Ribeiro",
    });

    expect(ticket.slaHours).toBe(2);

    const withInternal = addTicketComment(created, ticket.id, {
      authorName: "Rodrigo Vasconcelos",
      authorRole: "superadmin",
      body: "Nota interna: verificar token no cofre.",
      isInternal: true,
    });
    const withPublic = addTicketComment(withInternal, ticket.id, {
      authorName: "Rodrigo Vasconcelos",
      authorRole: "superadmin",
      body: "Já estamos analisando e retornaremos em breve.",
      isInternal: false,
    });
    const resolved = updateTicketStatus(withPublic, ticket.id, "resolvido", "Rodrigo Vasconcelos");

    // Client (org_admin) of org-vida-plena sees ONLY org-vida-plena tickets and NO internal notes
    const clientTickets = getVisibleTickets(
      resolved,
      "organization",
      "org-vida-plena",
      "org_admin",
    );
    expect(clientTickets.every((t) => t.organizationId === "org-vida-plena")).toBe(true);
    const clientTicket = clientTickets.find((t) => t.id === ticket.id)!;
    expect(clientTicket.comments.every((c) => !c.isInternal)).toBe(true);
    expect(clientTicket.comments).toHaveLength(1);
    expect(clientTicket.resolvedAt).toBeDefined();

    // Superadmin in agency mode sees ALL organizations and internal notes
    const agencyTickets = getVisibleTickets(resolved, "agency", null, "superadmin");
    expect(agencyTickets.length).toBeGreaterThan(clientTickets.length);
    expect(agencyTickets.find((t) => t.id === ticket.id)!.comments).toHaveLength(2);

    const assigned = assignSupportTicket(resolved, ticket.id, "Engenharia IA");
    const assignedTicket = assigned.tickets.find((t) => t.id === ticket.id)!;
    expect(assignedTicket.assigneeName).toBe("Engenharia IA");
    expect(getTicketSlaState(assignedTicket).breached).toBe(false);
  });
});
