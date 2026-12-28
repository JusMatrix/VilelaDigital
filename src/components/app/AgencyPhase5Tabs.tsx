import { useState } from "react";
import {
  Download,
  Plus,
  CheckCircle2,
  AlertTriangle,
  LifeBuoy,
  Send,
  Lock,
  Search,
  Wallet,
  Cpu,
  TrendingUp,
  Clock,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAgencyOps } from "@/lib/agency/AgencyOpsContext";
import {
  BILLING_STATUS_LABELS,
  GATEWAY_LABELS,
  getTicketResponseMetrics,
  getTicketSlaState,
  INVOICE_KIND_LABELS,
  INVOICE_STATUS_LABELS,
  TICKET_CATEGORY_LABELS,
  TICKET_PRIORITY_LABELS,
  TICKET_PRIORITY_STYLES,
  TICKET_STATUS_LABELS,
} from "@/lib/agency/store";
import type {
  InvoiceKind,
  PaymentGateway,
  SupportTicket,
  TicketCategory,
  TicketPriority,
  TicketStatus,
} from "@/lib/agency/types";
import { formatDateBr } from "@/lib/agency-os/store";
import { exportRowsToCsv } from "@/lib/automation/store";
import { useTenant } from "@/lib/foundation/TenantContext";
import { brl } from "@/lib/mock-data";

export function AgencyFinanceTab() {
  const { state } = useTenant();
  const {
    allInvoices,
    allSubscriptions,
    marginRows,
    emitInvoice,
    setInvoiceStatus,
    changeGateway,
  } = useAgencyOps();

  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [orgId, setOrgId] = useState(state.organizations[0]?.id ?? "");
  const [kind, setKind] = useState<InvoiceKind>("pacote_ia");
  const [description, setDescription] = useState("Pacote extra +2.000 execuções IA");
  const [amountBrl, setAmountBrl] = useState("290");
  const [dueDate, setDueDate] = useState("2027-01-05");

  const totalMrr = marginRows.reduce((s, r) => s + r.mrrBrl, 0);
  const totalCost = marginRows.reduce((s, r) => s + r.totalCostBrl, 0);
  const totalMargin = totalMrr - totalCost;
  const avgMarginPct = totalMrr > 0 ? Math.round((totalMargin / totalMrr) * 100) : 0;
  const overdueTotal = allInvoices
    .filter((i) => i.status === "atrasada")
    .reduce((s, i) => s + i.amountBrl, 0);

  const handleExportFinanceCsv = () => {
    const csv = exportRowsToCsv(
      [
        "Empresa",
        "Plano",
        "Status Cobrança",
        "MRR (BRL)",
        "Custo IA",
        "Outros Custos",
        "Margem (BRL)",
        "Margem (%)",
      ],
      marginRows.map((r) => [
        r.tradeName,
        r.planName,
        BILLING_STATUS_LABELS[r.billingStatus],
        r.mrrBrl,
        r.aiCostBrl,
        r.otherCostBrl,
        r.marginBrl,
        r.marginPct,
      ]),
    );
    if (typeof window !== "undefined") {
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "financeiro-margem-agencia.csv";
      a.click();
      window.URL.revokeObjectURL(url);
    }
    toast.success("Relatório de margem por cliente exportado em CSV");
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryBox label="MRR ativo" value={brl(totalMrr)} icon={Wallet} />
        <SummaryBox
          label="Custo IA + Infra/WA"
          value={brl(totalCost, 2)}
          sub="Custos variáveis da carteira"
          icon={Cpu}
        />
        <SummaryBox
          label="Margem bruta carteira"
          value={`${avgMarginPct}%`}
          sub={brl(totalMargin, 2)}
          tone={avgMarginPct >= 60 ? "success" : "warning"}
          icon={TrendingUp}
        />
        <SummaryBox
          label="Inadimplência"
          value={brl(overdueTotal)}
          sub={overdueTotal > 0 ? "Faturas em atraso" : "Carteira 100% adimplente"}
          tone={overdueTotal > 0 ? "destructive" : "success"}
          icon={AlertTriangle}
        />
      </div>

      <div className="ocean-card overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3.5">
          <div>
            <h3 className="text-sm font-semibold">Unit Economics — Margem por empresa</h3>
            <p className="text-xs text-muted-foreground">
              Visão consolidada de MRR contratado, custos de IA/infraestrutura e margem bruta por
              cliente.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportFinanceCsv}
            className="flex h-8 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-medium hover:bg-accent"
          >
            <Download className="size-3.5" />
            Exportar CSV
          </button>
        </div>

        {/* Cabeçalho explícito das colunas */}
        <div className="hidden grid-cols-[minmax(0,1.4fr)_180px_100px_100px_110px_90px] items-center gap-4 border-b border-border bg-secondary/40 px-5 py-2.5 text-[11px] font-semibold text-muted-foreground lg:grid">
          <span>Empresa / Plano</span>
          <span>Gateway de Cobrança</span>
          <span className="text-right">MRR</span>
          <span className="text-right">Custo Total</span>
          <span className="text-right">Margem (R$)</span>
          <span className="text-right">Margem %</span>
        </div>

        <div className="divide-y divide-border">
          {marginRows.map((row) => {
            const sub = allSubscriptions.find((s) => s.organizationId === row.organizationId);
            return (
              <div
                key={row.organizationId}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-5 py-3.5 text-sm hover:bg-accent/25 lg:grid-cols-[minmax(0,1.4fr)_180px_100px_100px_110px_90px]"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold">{row.tradeName}</p>
                  <p className="text-xs text-muted-foreground">
                    Plano {row.planName} · {BILLING_STATUS_LABELS[row.billingStatus]}
                  </p>
                </div>
                <select
                  aria-label={`Gateway de ${row.tradeName}`}
                  value={sub?.gateway ?? "manual"}
                  onChange={(e) =>
                    changeGateway(row.organizationId, e.target.value as PaymentGateway)
                  }
                  className="hidden h-8 rounded-full border border-border bg-background px-2.5 text-xs lg:block"
                >
                  {(Object.keys(GATEWAY_LABELS) as PaymentGateway[]).map((gw) => (
                    <option key={gw} value={gw}>
                      {GATEWAY_LABELS[gw]}
                    </option>
                  ))}
                </select>
                <span className="hidden text-right tabular-nums lg:block">{brl(row.mrrBrl)}</span>
                <span className="hidden text-right tabular-nums text-muted-foreground lg:block">
                  {brl(row.totalCostBrl, 2)}
                </span>
                <span className="text-right font-semibold tabular-nums">
                  {brl(row.marginBrl, 2)}
                </span>
                <span
                  className={`hidden text-right text-xs font-bold tabular-nums lg:block ${
                    row.healthy ? "text-success" : "text-warning"
                  }`}
                >
                  {row.marginPct}%
                </span>
              </div>
            );
          })}
        </div>

        {/* Rodapé consolidado */}
        {marginRows.length > 0 && (
          <div className="hidden grid-cols-[minmax(0,1.4fr)_180px_100px_100px_110px_90px] items-center gap-4 border-t-2 border-border bg-secondary/35 px-5 py-3 text-xs font-semibold lg:grid">
            <span>Total Consolidado ({marginRows.length} empresas)</span>
            <span className="text-muted-foreground">—</span>
            <span className="text-right tabular-nums">{brl(totalMrr)}</span>
            <span className="text-right tabular-nums text-muted-foreground">
              {brl(totalCost, 2)}
            </span>
            <span className="text-right tabular-nums text-success">{brl(totalMargin, 2)}</span>
            <span className="text-right tabular-nums text-success">{avgMarginPct}%</span>
          </div>
        )}
      </div>

      <div className="ocean-card overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-3.5">
          <h3 className="text-sm font-semibold">Faturas e Cobranças ({allInvoices.length})</h3>
          <button
            type="button"
            onClick={() => setInvoiceOpen(true)}
            className="pill-primary flex h-8 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
          >
            <Plus className="size-3.5" />
            Emitir fatura
          </button>
        </div>
        <div className="divide-y divide-border">
          {allInvoices.map((inv) => {
            const orgName =
              state.organizations.find((o) => o.id === inv.organizationId)?.tradeName ??
              inv.organizationId;
            return (
              <div
                key={inv.id}
                className="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-semibold">{inv.description}</p>
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground">
                      {INVOICE_KIND_LABELS[inv.kind]}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        inv.status === "paga"
                          ? "bg-success/15 text-success"
                          : inv.status === "atrasada"
                            ? "bg-destructive/15 text-destructive"
                            : "bg-warning/15 text-warning"
                      }`}
                    >
                      {INVOICE_STATUS_LABELS[inv.status]}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {orgName} · Vencimento {formatDateBr(inv.dueDate)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-sm font-semibold tabular-nums">{brl(inv.amountBrl)}</span>
                  {inv.status !== "paga" && (
                    <button
                      type="button"
                      onClick={() => setInvoiceStatus(inv.id, "paga")}
                      className="flex h-7 items-center gap-1 rounded-full border border-success/40 px-2.5 text-xs font-medium text-success hover:bg-success/10"
                    >
                      <CheckCircle2 className="size-3" />
                      Confirmar pago
                    </button>
                  )}
                  {inv.status === "aberta" && (
                    <button
                      type="button"
                      onClick={() => setInvoiceStatus(inv.id, "atrasada")}
                      className="flex h-7 items-center gap-1 rounded-full border border-destructive/40 px-2.5 text-xs font-medium text-destructive hover:bg-destructive/10"
                    >
                      <AlertTriangle className="size-3" />
                      Atrasada
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <Dialog open={invoiceOpen} onOpenChange={setInvoiceOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Emitir fatura</DialogTitle>
            <DialogDescription>
              Gere cobrança avulsa de mensalidade, implantação ou pacote extra de IA.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!orgId || !description.trim()) return;
              emitInvoice({
                organizationId: orgId,
                kind,
                description,
                amountBrl: Number(amountBrl) || 0,
                dueDate,
              });
              setInvoiceOpen(false);
            }}
            className="space-y-3 py-2"
          >
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">Empresa</span>
              <select
                value={orgId}
                onChange={(e) => setOrgId(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
              >
                {state.organizations.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.tradeName}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1">
                <span className="text-xs text-muted-foreground">Tipo</span>
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value as InvoiceKind)}
                  className="h-9 w-full rounded-md border border-border bg-card px-2 text-xs"
                >
                  {(["mensalidade", "implantacao", "pacote_ia"] as InvoiceKind[]).map((k) => (
                    <option key={k} value={k}>
                      {INVOICE_KIND_LABELS[k]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-muted-foreground">Valor (BRL)</span>
                <input
                  type="number"
                  min={1}
                  required
                  value={amountBrl}
                  onChange={(e) => setAmountBrl(e.target.value)}
                  className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
                />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">Descrição *</span>
              <input
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">Vencimento</span>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
              />
            </label>
            <DialogFooter>
              <button
                type="button"
                onClick={() => setInvoiceOpen(false)}
                className="h-9 rounded-lg border border-border px-4 text-sm hover:bg-accent"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="h-9 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90"
              >
                Emitir
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

const AGENCY_ASSIGNEES = [
  "Rodrigo Vasconcelos",
  "Equipe Ecossistema IA",
  "Suporte N1",
  "Engenharia IA",
] as const;

export function AgencySupportTab() {
  const { state } = useTenant();
  const { allTickets, setTicketStatus, assignTicket, replyTicket, openTicket } = useAgencyOps();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [orgFilter, setOrgFilter] = useState("todas");
  const [statusFilter, setStatusFilter] = useState<"todos" | TicketStatus>("todos");
  const [priorityFilter, setPriorityFilter] = useState<"todos" | TicketPriority>("todos");
  const [categoryFilter, setCategoryFilter] = useState<"todas" | TicketCategory>("todas");

  const filteredTickets = allTickets.filter((t) => {
    if (orgFilter !== "todas" && t.organizationId !== orgFilter) return false;
    if (statusFilter !== "todos" && t.status !== statusFilter) return false;
    if (priorityFilter !== "todos" && t.priority !== priorityFilter) return false;
    if (categoryFilter !== "todas" && t.category !== categoryFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      t.subject.toLowerCase().includes(q) ||
      t.requesterName.toLowerCase().includes(q) ||
      t.assigneeName.toLowerCase().includes(q)
    );
  });

  const selected = selectedId ? (allTickets.find((t) => t.id === selectedId) ?? null) : null;

  const openTicketsCount = allTickets.filter(
    (t) => t.status !== "resolvido" && t.status !== "encerrado",
  ).length;
  const breachedTicketsCount = allTickets.filter((t) => getTicketSlaState(t).breached).length;
  const resolvedOnTimeCount = allTickets.filter(
    (t) => (t.status === "resolvido" || t.status === "encerrado") && !getTicketSlaState(t).breached,
  ).length;

  return (
    <div className="space-y-4">
      {/* Resumo de SLA */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryBox
          label="Chamados abertos"
          value={String(openTicketsCount)}
          sub="Em aberto ou análise"
          icon={Clock}
        />
        <SummaryBox
          label="SLA estourado"
          value={String(breachedTicketsCount)}
          sub={breachedTicketsCount > 0 ? "Prioridade imediata" : "Nenhum atraso"}
          tone={breachedTicketsCount > 0 ? "destructive" : "success"}
          icon={AlertTriangle}
        />
        <SummaryBox
          label="Resolvidos no prazo"
          value={String(resolvedOnTimeCount)}
          sub="Dentro da meta de SLA"
          tone="success"
          icon={CheckCircle2}
        />
        <SummaryBox
          label="Total na fila"
          value={String(allTickets.length)}
          sub="Todas as empresas"
          icon={LifeBuoy}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Fila global de suporte da agência com filtros, atribuição, controle de SLA e notas
          internas ocultas para clientes.
        </p>
        <button
          type="button"
          onClick={() => setNewOpen(true)}
          className="pill-primary flex h-8 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
        >
          <Plus className="size-3.5" />
          Novo chamado
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar assunto, solicitante ou responsável…"
            className="h-8 w-full rounded-full border border-border bg-card pr-3 pl-8 text-xs outline-hidden focus:border-ring"
          />
        </div>
        <select
          aria-label="Filtrar empresa"
          value={orgFilter}
          onChange={(e) => setOrgFilter(e.target.value)}
          className="h-8 rounded-full border border-border bg-card px-3 text-xs"
        >
          <option value="todas">Todas empresas</option>
          {state.organizations.map((o) => (
            <option key={o.id} value={o.id}>
              {o.tradeName}
            </option>
          ))}
        </select>
        <select
          aria-label="Filtrar status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as "todos" | TicketStatus)}
          className="h-8 rounded-full border border-border bg-card px-3 text-xs"
        >
          <option value="todos">Todos status</option>
          {(Object.keys(TICKET_STATUS_LABELS) as TicketStatus[]).map((st) => (
            <option key={st} value={st}>
              {TICKET_STATUS_LABELS[st]}
            </option>
          ))}
        </select>
        <select
          aria-label="Filtrar prioridade"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value as "todos" | TicketPriority)}
          className="h-8 rounded-full border border-border bg-card px-3 text-xs"
        >
          <option value="todos">Todas prioridades</option>
          {(Object.keys(TICKET_PRIORITY_LABELS) as TicketPriority[]).map((p) => (
            <option key={p} value={p}>
              {TICKET_PRIORITY_LABELS[p]}
            </option>
          ))}
        </select>
        <select
          aria-label="Filtrar categoria"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as "todas" | TicketCategory)}
          className="h-8 rounded-full border border-border bg-card px-3 text-xs"
        >
          <option value="todas">Todas categorias</option>
          {(Object.keys(TICKET_CATEGORY_LABELS) as TicketCategory[]).map((c) => (
            <option key={c} value={c}>
              {TICKET_CATEGORY_LABELS[c]}
            </option>
          ))}
        </select>
      </div>

      <div className="ocean-card overflow-hidden rounded-2xl">
        {filteredTickets.length === 0 ? (
          <p className="p-8 text-center text-xs text-muted-foreground">
            Nenhum chamado encontrado para os filtros aplicados.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {filteredTickets.map((t) => {
              const orgName =
                state.organizations.find((o) => o.id === t.organizationId)?.tradeName ??
                t.organizationId;
              const sla = getTicketSlaState(t);
              return (
                <div
                  key={t.id}
                  className={`flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-center lg:justify-between ${
                    sla.breached ? "border-l-2 border-l-destructive bg-destructive/5" : ""
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedId(t.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-semibold hover:text-primary">
                        {t.subject}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${TICKET_PRIORITY_STYLES[t.priority]}`}
                      >
                        {TICKET_PRIORITY_LABELS[t.priority]} · SLA {t.slaHours}h
                      </span>
                      <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground">
                        {TICKET_CATEGORY_LABELS[t.category]}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          sla.breached
                            ? "bg-destructive/15 text-destructive"
                            : "bg-success/15 text-success"
                        }`}
                      >
                        {sla.label}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {orgName} · Solicitante: {t.requesterName} · {t.comments.length} msg(s)
                    </p>
                  </button>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <select
                      aria-label={`Responsável do chamado ${t.subject}`}
                      value={t.assigneeName}
                      onChange={(e) => assignTicket(t.id, e.target.value)}
                      className="h-8 rounded-full border border-border bg-background px-2.5 text-xs"
                    >
                      {AGENCY_ASSIGNEES.map((a) => (
                        <option key={a} value={a}>
                          {a}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label={`Status do chamado ${t.subject}`}
                      value={t.status}
                      onChange={(e) => setTicketStatus(t.id, e.target.value as TicketStatus)}
                      className="h-8 rounded-full border border-border bg-background px-2.5 text-xs"
                    >
                      {(Object.keys(TICKET_STATUS_LABELS) as TicketStatus[]).map((st) => (
                        <option key={st} value={st}>
                          {TICKET_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {selected && (
        <TicketDetailDialog
          ticket={selected}
          orgName={
            state.organizations.find((o) => o.id === selected.organizationId)?.tradeName ?? ""
          }
          allowInternalNote
          onClose={() => setSelectedId(null)}
          onReply={(body, isInternal) => replyTicket(selected.id, body, isInternal)}
        />
      )}

      <OpenTicketDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        organizations={state.organizations}
        onSubmit={(input) => {
          openTicket(input);
          setNewOpen(false);
        }}
      />
    </div>
  );
}

export function TicketDetailDialog({
  ticket,
  orgName,
  allowInternalNote,
  onClose,
  onReply,
}: {
  ticket: SupportTicket;
  orgName: string;
  allowInternalNote: boolean;
  onClose: () => void;
  onReply: (body: string, isInternal: boolean) => void;
}) {
  const [body, setBody] = useState("");
  const [isInternal, setIsInternal] = useState(false);
  const metrics = getTicketResponseMetrics(ticket);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <LifeBuoy className="size-4 text-primary" />
            {ticket.subject}
          </DialogTitle>
          <DialogDescription>
            {orgName} · {TICKET_CATEGORY_LABELS[ticket.category]} · SLA {ticket.slaHours}h ·{" "}
            {TICKET_STATUS_LABELS[ticket.status]}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-sidebar p-2.5 text-xs">
            <div>
              <span className="text-muted-foreground">1ª resposta: </span>
              <strong>{metrics.firstResponseLabel}</strong>
            </div>
            <div>
              <span className="text-muted-foreground">Resolução: </span>
              <strong>{metrics.resolutionLabel}</strong>
            </div>
          </div>
          <p className="rounded-lg bg-sidebar p-3.5 text-sm">{ticket.description}</p>
          {ticket.attachments && ticket.attachments.length > 0 && (
            <div className="flex flex-wrap gap-1.5 text-xs">
              {ticket.attachments.map((att) => (
                <span
                  key={att}
                  className="rounded-full border border-border bg-secondary px-2.5 py-0.5 text-[11px]"
                >
                  📎 {att}
                </span>
              ))}
            </div>
          )}
          <div className="space-y-2">
            {ticket.comments.map((c) => (
              <div
                key={c.id}
                className={`rounded-lg border p-3 text-sm ${
                  c.isInternal ? "border-warning/40 bg-warning/10" : "border-border bg-card"
                }`}
              >
                <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  {c.isInternal && <Lock className="size-3 text-warning" />}
                  <span>{c.authorName}</span>
                  {c.isInternal && <span className="text-warning">(Nota interna agência)</span>}
                </p>
                <p className="mt-1">{c.body}</p>
              </div>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!body.trim()) return;
              onReply(body, allowInternalNote && isInternal);
              setBody("");
            }}
            className="space-y-2 border-t border-border pt-3"
          >
            {allowInternalNote && (
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={isInternal}
                  onChange={(e) => setIsInternal(e.target.checked)}
                />
                Nota interna (oculta para a empresa cliente)
              </label>
            )}
            <div className="flex gap-2">
              <input
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Escreva uma resposta…"
                className="h-9 flex-1 rounded-lg border border-border bg-card px-3 text-sm"
              />
              <button
                type="submit"
                aria-label="Enviar resposta"
                className="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground hover:opacity-90"
              >
                <Send className="size-4" />
              </button>
            </div>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function OpenTicketDialog({
  open,
  onOpenChange,
  organizations,
  fixedOrgId,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  organizations?: { id: string; tradeName: string }[];
  fixedOrgId?: string;
  onSubmit: (input: {
    organizationId: string;
    subject: string;
    description: string;
    category: TicketCategory;
    priority: TicketPriority;
    attachments?: string[] | undefined;
  }) => void;
}) {
  const [organizationId, setOrganizationId] = useState(fixedOrgId ?? organizations?.[0]?.id ?? "");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<TicketCategory>("tecnico");
  const [priority, setPriority] = useState<TicketPriority>("media");
  const [attachments, setAttachments] = useState<string[]>([]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Abrir chamado de suporte</DialogTitle>
          <DialogDescription>
            O SLA de resposta é definido automaticamente conforme a prioridade.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const targetOrg = fixedOrgId ?? organizationId;
            if (!targetOrg || !subject.trim()) return;
            onSubmit({
              organizationId: targetOrg,
              subject,
              description,
              category,
              priority,
              attachments: attachments.length > 0 ? attachments : undefined,
            });
            setSubject("");
            setDescription("");
            setAttachments([]);
          }}
          className="space-y-3 py-2"
        >
          {!fixedOrgId && organizations && (
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">Empresa</span>
              <select
                value={organizationId}
                onChange={(e) => setOrganizationId(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
              >
                {organizations.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.tradeName}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="block space-y-1">
            <span className="text-xs text-muted-foreground">Assunto *</span>
            <input
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Ex.: Dúvida sobre template HSM ou cota extra"
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">Categoria</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as TicketCategory)}
                className="h-9 w-full rounded-md border border-border bg-card px-2 text-xs"
              >
                {(Object.keys(TICKET_CATEGORY_LABELS) as TicketCategory[]).map((c) => (
                  <option key={c} value={c}>
                    {TICKET_CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-muted-foreground">Prioridade</span>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TicketPriority)}
                className="h-9 w-full rounded-md border border-border bg-card px-2 text-xs"
              >
                {(Object.keys(TICKET_PRIORITY_LABELS) as TicketPriority[]).map((p) => (
                  <option key={p} value={p}>
                    {TICKET_PRIORITY_LABELS[p]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-xs text-muted-foreground">Descrição *</span>
            <textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-md border border-border bg-card p-3 text-sm"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-muted-foreground">Anexos (prints, logs, PDF)</span>
            <input
              type="file"
              multiple
              onChange={(e) => {
                const files = Array.from(e.target.files ?? []).map((f) => f.name);
                if (files.length > 0) setAttachments((prev) => [...prev, ...files]);
              }}
              className="block w-full text-xs text-muted-foreground file:mr-2 file:rounded-md file:border file:border-border file:bg-secondary file:px-2.5 file:py-1 file:text-xs file:text-foreground"
            />
            {attachments.length > 0 && (
              <p className="text-[11px] text-primary">Anexados: {attachments.join(", ")}</p>
            )}
          </label>
          <DialogFooter>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-9 rounded-lg border border-border px-4 text-sm hover:bg-accent"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="h-9 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90"
            >
              Abrir chamado
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function SummaryBox({
  label,
  value,
  sub,
  tone,
  icon: Icon,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "success" | "warning" | "destructive";
  icon?: LucideIcon;
}) {
  return (
    <div className="ocean-card rounded-2xl p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-medium text-muted-foreground">{label}</p>
        {Icon && (
          <Icon
            className={`size-3.5 ${
              tone === "success"
                ? "text-success"
                : tone === "destructive"
                  ? "text-destructive"
                  : tone === "warning"
                    ? "text-warning"
                    : "text-chart-1"
            }`}
          />
        )}
      </div>
      <p
        className={`mt-1.5 text-xl font-bold tabular-nums ${
          tone === "destructive" ? "text-destructive" : ""
        }`}
      >
        {value}
      </p>
      {sub && (
        <p
          className={`mt-0.5 text-[11px] ${
            tone === "success"
              ? "text-success"
              : tone === "destructive"
                ? "text-destructive"
                : tone === "warning"
                  ? "text-warning"
                  : "text-muted-foreground"
          }`}
        >
          {sub}
        </p>
      )}
    </div>
  );
}
