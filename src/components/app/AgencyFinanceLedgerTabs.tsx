import { useMemo, useState } from "react";
import {
  Plus,
  RefreshCw,
  Search,
  Download,
  CheckCircle2,
  RotateCcw,
  Lock,
  AlertTriangle,
  Wallet,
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
import { useAgencyCommercial } from "@/lib/agency-os/commercial/AgencyCommercialContext";
import { useAgencyFinance } from "@/lib/agency-os/finance/AgencyFinanceContext";
import {
  FINANCIAL_STATUS_LABELS,
  isCompetenceClosed,
  PAYABLE_CATEGORIES,
  RECEIVABLE_KIND_LABELS,
} from "@/lib/agency-os/finance/store";
import type {
  CostNature,
  FinancialStatus,
  ReceivableEntry,
  ReceivableKind,
} from "@/lib/agency-os/finance/types";
import { formatDateBr } from "@/lib/agency-os/store";
import { exportRowsToCsv } from "@/lib/automation/store";
import { brl } from "@/lib/mock-data";

const COMPETENCES = ["2026-12", "2027-01", "2027-02"] as const;

const COMPETENCE_SHORT_MONTHS = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];

function formatCompetenceLabel(comp: string): string {
  const [year, monthStr] = comp.split("-");
  const monthIdx = Number(monthStr) - 1;
  const label = COMPETENCE_SHORT_MONTHS[monthIdx];
  if (!year || !label) return comp;
  return `${label}/${year.slice(-2)}`;
}

const PAYMENT_METHODS = [
  "Pix",
  "Boleto",
  "Cartão Corporativo",
  "Transferência",
  "Boleto/Pix",
] as const;

const COST_NATURE_LABELS: Record<CostNature, string> = {
  custo_direto: "Custo direto",
  despesa_indireta: "Despesa indireta",
  imposto: "Imposto",
};

function statusBadgeClass(status: FinancialStatus): string {
  switch (status) {
    case "liquidado":
      return "bg-success/15 text-success";
    case "parcial":
      return "bg-primary/15 text-primary";
    case "vencido":
      return "bg-destructive/15 text-destructive";
    case "cancelado":
      return "bg-secondary text-muted-foreground";
    default:
      return "bg-warning/15 text-warning";
  }
}

function downloadCsvFile(filename: string, csv: string) {
  if (typeof window === "undefined") return;
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  window.URL.revokeObjectURL(url);
}

export function RecebiveisTab() {
  const { state, addReceivable, payReceivable, generateMonthlyRecurrences } = useAgencyFinance();
  const { state: commercial } = useAgencyCommercial();

  const [competence, setCompetence] = useState<string>("2026-12");
  const [statusFilter, setStatusFilter] = useState<string>("todos");
  const [search, setSearch] = useState("");
  const [newOpen, setNewOpen] = useState(false);
  const [paymentTarget, setPaymentTarget] = useState<ReceivableEntry | null>(null);

  const closed = isCompetenceClosed(state, competence);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.receivables.filter((r) => {
      if (competence !== "todas" && r.competence !== competence) return false;
      if (statusFilter !== "todos" && r.status !== statusFilter) return false;
      if (
        q &&
        !r.clientName.toLowerCase().includes(q) &&
        !r.description.toLowerCase().includes(q) &&
        !r.contractNumber.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.receivables, competence, statusFilter, search]);

  const totals = useMemo(() => {
    const ownPlanned = filtered
      .filter((r) => !r.isMediaPassThrough && r.status !== "cancelado")
      .reduce((s, r) => s + r.amountBrl, 0);
    const ownPaid = filtered
      .filter((r) => !r.isMediaPassThrough && r.status !== "cancelado")
      .reduce((s, r) => s + r.paidAmountBrl, 0);
    const mediaPass = filtered
      .filter((r) => r.isMediaPassThrough && r.status !== "cancelado")
      .reduce((s, r) => s + r.amountBrl, 0);
    const overdue = filtered
      .filter((r) => r.status === "vencido")
      .reduce((s, r) => s + (r.amountBrl - r.paidAmountBrl), 0);
    return { ownPlanned, ownPaid, mediaPass, overdue };
  }, [filtered]);

  const handleExport = () => {
    const csv = exportRowsToCsv(
      [
        "Cliente",
        "Contrato",
        "Tipo",
        "Descrição",
        "Competência",
        "Vencimento",
        "Valor (BRL)",
        "Liquidado (BRL)",
        "Repasse Mídia",
        "Status",
      ],
      filtered.map((r) => [
        r.clientName,
        r.contractNumber,
        RECEIVABLE_KIND_LABELS[r.kind],
        r.description,
        r.competence,
        formatDateBr(r.dueDate),
        r.amountBrl.toFixed(2),
        r.paidAmountBrl.toFixed(2),
        r.isMediaPassThrough ? "Sim" : "Não",
        FINANCIAL_STATUS_LABELS[r.status],
      ]),
    );
    downloadCsvFile(`contas-a-receber-${competence}.csv`, csv);
    toast.success("Contas a receber exportadas em CSV");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar cliente, contrato ou descrição..."
              className="h-8 w-56 rounded-full border border-border bg-card pr-3 pl-8 text-xs outline-hidden focus:border-ring"
            />
          </div>
          <select
            aria-label="Filtrar competência recebíveis"
            value={competence}
            onChange={(e) => setCompetence(e.target.value)}
            className="h-8 rounded-full border border-border bg-card px-3 text-xs outline-hidden focus:border-ring"
          >
            <option value="todas">Todas competências</option>
            {COMPETENCES.map((c) => (
              <option key={c} value={c}>
                Competência {c}
              </option>
            ))}
          </select>
          <select
            aria-label="Filtrar status recebíveis"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-8 rounded-full border border-border bg-card px-3 text-xs outline-hidden focus:border-ring"
          >
            <option value="todos">Todos os status</option>
            {(Object.keys(FINANCIAL_STATUS_LABELS) as FinancialStatus[]).map((st) => (
              <option key={st} value={st}>
                {FINANCIAL_STATUS_LABELS[st]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {competence !== "todas" && (
            <button
              type="button"
              disabled={closed}
              onClick={() => generateMonthlyRecurrences(competence)}
              className="flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium hover:bg-accent disabled:opacity-50"
            >
              <RefreshCw className="size-3.5 text-primary" />
              Gerar recorrências ({competence})
            </button>
          )}
          <button
            type="button"
            onClick={handleExport}
            className="flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium hover:bg-accent"
          >
            <Download className="size-3.5" />
            CSV
          </button>
          <button
            type="button"
            disabled={closed && competence !== "todas"}
            onClick={() => setNewOpen(true)}
            className="pill-primary flex h-8 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            <Plus className="size-3.5" />
            Novo recebível
          </button>
        </div>
      </div>

      {closed && competence !== "todas" && (
        <div className="flex items-center gap-2 rounded-xl border border-warning/40 bg-warning/10 px-3.5 py-2.5 text-xs text-warning">
          <Lock className="size-4 shrink-0" />
          <span>
            Competência <strong>{competence}</strong> fechada. Novos lançamentos e baixas
            retroativas estão bloqueados.
          </span>
        </div>
      )}

      {/* Barra de taxa de recebimento + atalhos de filtro */}
      <div className="ocean-card rounded-2xl p-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold">
              Taxa de Recebimento{" "}
              <span className="text-success tabular-nums">
                {totals.ownPlanned > 0
                  ? `${Math.round((totals.ownPaid / totals.ownPlanned) * 100)}%`
                  : "0%"}
              </span>
            </p>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              Recebido {brl(totals.ownPaid, 2)} de {brl(totals.ownPlanned, 2)} (receita própria) ·{" "}
              <span className="text-chart-1">Repasse mídia: {brl(totals.mediaPass, 2)}</span> ·{" "}
              <span className={totals.overdue > 0 ? "text-destructive" : "text-success"}>
                Vencido: {brl(totals.overdue, 2)}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 rounded-full border border-border bg-background/60 p-1">
            {(
              [
                { id: "todos", label: "Todos" },
                { id: "vencido", label: "Vencidos" },
                { id: "parcial", label: "Parciais" },
                { id: "liquidado", label: "Liquidados" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  statusFilter === opt.id
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-secondary">
          <div
            className="h-full rounded-full bg-success transition-all"
            style={{
              width: `${
                totals.ownPlanned > 0
                  ? Math.min(100, Math.round((totals.ownPaid / totals.ownPlanned) * 100))
                  : 0
              }%`,
            }}
          />
        </div>
      </div>

      <div className="ocean-card overflow-x-auto rounded-2xl">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-secondary/40 text-[11px] text-muted-foreground">
            <tr>
              <th className="px-3.5 py-2.5 font-semibold">Cliente / Contrato</th>
              <th className="px-3.5 py-2.5 font-semibold">Descrição & Tipo</th>
              <th className="px-3.5 py-2.5 font-semibold">Competência</th>
              <th className="px-3.5 py-2.5 font-semibold">Vencimento</th>
              <th className="px-3.5 py-2.5 text-right font-semibold">Valor</th>
              <th className="px-3.5 py-2.5 text-right font-semibold">Liquidado</th>
              <th className="px-3.5 py-2.5 font-semibold">Status</th>
              <th className="px-3.5 py-2.5 text-right font-semibold">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-muted-foreground">
                  Nenhum recebível encontrado para os filtros aplicados.
                </td>
              </tr>
            ) : (
              filtered.map((rec) => {
                const isCompLocked = isCompetenceClosed(state, rec.competence);
                const balance = Math.max(0, Number((rec.amountBrl - rec.paidAmountBrl).toFixed(2)));
                return (
                  <tr key={rec.id} className="hover:bg-accent/30">
                    <td className="px-3.5 py-3">
                      <p className="font-semibold">{rec.clientName}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {rec.contractNumber || "Avulso"} · {rec.costCenter}
                      </p>
                    </td>
                    <td className="px-3.5 py-3">
                      <p className="font-medium">{rec.description}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground">
                          {RECEIVABLE_KIND_LABELS[rec.kind]}
                        </span>
                        {rec.isMediaPassThrough && (
                          <span className="rounded-full bg-chart-1/15 px-2 py-0.5 text-[10px] font-semibold text-chart-1">
                            Repasse mídia · fora do DRE
                          </span>
                        )}
                        {rec.payments.length > 0 && (
                          <span className="text-[10px] text-muted-foreground">
                            {rec.payments.length} movimentação(ões)
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3.5 py-3 tabular-nums">
                      {formatCompetenceLabel(rec.competence)}
                    </td>
                    <td className="px-3.5 py-3 tabular-nums">{formatDateBr(rec.dueDate)}</td>
                    <td className="px-3.5 py-3 text-right font-semibold tabular-nums">
                      {brl(rec.amountBrl, 2)}
                    </td>
                    <td className="px-3.5 py-3 text-right tabular-nums">
                      <span className="font-medium text-success">{brl(rec.paidAmountBrl, 2)}</span>
                      {balance > 0 && (
                        <p className="text-[10px] text-muted-foreground">Resta {brl(balance, 2)}</p>
                      )}
                    </td>
                    <td className="px-3.5 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusBadgeClass(rec.status)}`}
                      >
                        {FINANCIAL_STATUS_LABELS[rec.status]}
                      </span>
                    </td>
                    <td className="px-3.5 py-3 text-right">
                      <button
                        type="button"
                        disabled={isCompLocked}
                        onClick={() => setPaymentTarget(rec)}
                        className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-full border border-border bg-card px-2.5 text-[11px] font-medium hover:bg-accent disabled:opacity-50"
                      >
                        <Wallet className="size-3 text-primary" />
                        Baixa / Estorno
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <NewReceivableDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        defaultCompetence={competence === "todas" ? "2026-12" : competence}
        costCenters={state.costCenters}
        contracts={commercial.contracts}
        onCreate={(payload) => {
          const res = addReceivable(payload);
          if (res.ok) setNewOpen(false);
        }}
      />

      {paymentTarget && (
        <ReceivablePaymentDialog
          receivable={paymentTarget}
          onClose={() => setPaymentTarget(null)}
          onSubmit={(payload) => {
            payReceivable(paymentTarget.id, payload);
            setPaymentTarget(null);
          }}
        />
      )}
    </div>
  );
}

function NewReceivableDialog({
  open,
  onOpenChange,
  defaultCompetence,
  costCenters,
  contracts,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  defaultCompetence: string;
  costCenters: string[];
  contracts: { contractNumber: string; clientName: string }[];
  onCreate: (input: {
    clientName: string;
    contractNumber: string;
    kind: ReceivableKind;
    description: string;
    category: string;
    costCenter: string;
    competence: string;
    dueDate: string;
    amountBrl: number;
    paymentMethod: string;
  }) => void;
}) {
  const [clientName, setClientName] = useState(contracts[0]?.clientName ?? "Clínica Vida Plena");
  const [contractNumber, setContractNumber] = useState(
    contracts[0]?.contractNumber ?? "CTR-2026-001",
  );
  const [kind, setKind] = useState<ReceivableKind>("mensalidade");
  const [description, setDescription] = useState("");
  const [costCenter, setCostCenter] = useState(costCenters[0] ?? "Operacional");
  const [competence, setCompetence] = useState(defaultCompetence);
  const [dueDate, setDueDate] = useState(`${defaultCompetence}-15`);
  const [amount, setAmount] = useState("2500");
  const [paymentMethod, setPaymentMethod] = useState<string>("Pix");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!clientName.trim() || !description.trim() || Number.isNaN(numeric) || numeric <= 0) {
      toast.error("Informe cliente, descrição e valor válido.");
      return;
    }
    onCreate({
      clientName,
      contractNumber,
      kind,
      description,
      category: kind === "repasse_midia" ? "Repasse de Mídia" : RECEIVABLE_KIND_LABELS[kind],
      costCenter,
      competence,
      dueDate,
      amountBrl: numeric,
      paymentMethod,
    });
    setDescription("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Nova conta a receber</DialogTitle>
          <DialogDescription>
            Separe verba de mídia de clientes (repasse) da receita própria da agência.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium">Cliente</label>
              <input
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                required
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Contrato</label>
              <input
                value={contractNumber}
                onChange={(e) => setContractNumber(e.target.value)}
                placeholder="CTR-2026-001"
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium">Tipo de lançamento</label>
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as ReceivableKind)}
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              >
                {(Object.keys(RECEIVABLE_KIND_LABELS) as ReceivableKind[]).map((k) => (
                  <option key={k} value={k}>
                    {RECEIVABLE_KIND_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Centro de custo</label>
              <select
                value={costCenter}
                onChange={(e) => setCostCenter(e.target.value)}
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              >
                {costCenters.map((cc) => (
                  <option key={cc} value={cc}>
                    {cc}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block font-medium">Descrição</label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex.: Mensalidade Jan/2027 · Gestão + IA"
              required
              className="h-9 w-full rounded-lg border border-border bg-background px-3"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-medium">Competência (AAAA-MM)</label>
              <input
                value={competence}
                onChange={(e) => setCompetence(e.target.value)}
                placeholder="2026-12"
                required
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Vencimento</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                required
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Valor (R$)</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-medium">Forma de pagamento</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="h-9 w-full rounded-lg border border-border bg-background px-3"
            >
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>
                  {pm}
                </option>
              ))}
            </select>
          </div>

          <DialogFooter>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-9 rounded-full border border-border px-4 text-xs font-medium hover:bg-accent"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="pill-primary h-9 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground"
            >
              Salvar recebível
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ReceivablePaymentDialog({
  receivable,
  onClose,
  onSubmit,
}: {
  receivable: ReceivableEntry;
  onClose: () => void;
  onSubmit: (input: {
    amountBrl: number;
    paidAt: string;
    method: string;
    isReversal?: boolean;
    notes?: string;
  }) => void;
}) {
  const remaining = Math.max(
    0,
    Number((receivable.amountBrl - receivable.paidAmountBrl).toFixed(2)),
  );
  const [isReversal, setIsReversal] = useState(false);
  const [amount, setAmount] = useState(
    String(remaining > 0 ? remaining : receivable.paidAmountBrl),
  );
  const [paidAt, setPaidAt] = useState(new Date().toISOString().slice(0, 10));
  const [method, setMethod] = useState(receivable.paymentMethod || "Pix");
  const [notes, setNotes] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (Number.isNaN(numeric) || numeric <= 0) {
      toast.error("Informe um valor maior que zero.");
      return;
    }
    onSubmit({
      amountBrl: numeric,
      paidAt,
      method,
      isReversal,
      notes,
    });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Baixa parcial, liquidação ou estorno</DialogTitle>
          <DialogDescription>
            {receivable.clientName} · {receivable.description}
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-3 gap-2 rounded-xl border border-border bg-secondary/40 p-3 text-xs">
          <div>
            <p className="text-[10px] text-muted-foreground">Valor total</p>
            <p className="font-semibold tabular-nums">{brl(receivable.amountBrl, 2)}</p>
          </div>
          <div>
            <p className="text-[10px] text-muted-foreground">Já liquidado</p>
            <p className="font-semibold tabular-nums text-success">
              {brl(receivable.paidAmountBrl, 2)}
            </p>
          </div>
          <div>
            <p className="text-[10px] text-muted-foreground">Saldo em aberto</p>
            <p className="font-semibold tabular-nums text-warning">{brl(remaining, 2)}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setIsReversal(false);
                if (remaining > 0) setAmount(String(remaining));
              }}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border py-2 font-medium ${
                !isReversal
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-border text-muted-foreground"
              }`}
            >
              <CheckCircle2 className="size-3.5" />
              Recebimento / Parcial
            </button>
            <button
              type="button"
              disabled={receivable.paidAmountBrl <= 0}
              onClick={() => {
                setIsReversal(true);
                setAmount(String(receivable.paidAmountBrl));
              }}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border py-2 font-medium disabled:opacity-40 ${
                isReversal
                  ? "border-destructive bg-destructive/15 text-destructive"
                  : "border-border text-muted-foreground"
              }`}
            >
              <RotateCcw className="size-3.5" />
              Estorno / Ajuste
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-medium">Valor (R$)</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Data caixa</label>
              <input
                type="date"
                value={paidAt}
                onChange={(e) => setPaidAt(e.target.value)}
                required
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Forma</label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block font-medium">Observação / comprovante</label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex.: Parcela 2/2 recebida via Pix"
              className="h-9 w-full rounded-lg border border-border bg-background px-3"
            />
          </div>

          {receivable.payments.length > 0 && (
            <div className="space-y-1.5 rounded-lg border border-border p-2.5">
              <p className="text-[11px] font-semibold text-muted-foreground">
                Histórico de baixas ({receivable.payments.length})
              </p>
              <div className="max-h-28 space-y-1 overflow-y-auto">
                {receivable.payments.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="truncate text-muted-foreground">
                      {formatDateBr(p.paidAt)} · {p.method} · {p.notes}
                    </span>
                    <span
                      className={`shrink-0 font-semibold tabular-nums ${
                        p.isReversal ? "text-destructive" : "text-success"
                      }`}
                    >
                      {p.isReversal ? "-" : "+"}
                      {brl(Math.abs(p.amountBrl), 2)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <DialogFooter>
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-full border border-border px-4 text-xs font-medium hover:bg-accent"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className={`h-9 rounded-full px-4 text-xs font-semibold ${
                isReversal
                  ? "bg-destructive text-destructive-foreground"
                  : "pill-primary bg-primary text-primary-foreground"
              }`}
            >
              {isReversal ? "Confirmar estorno" : "Registrar recebimento"}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function PagaveisTab() {
  const { state, addPayable, payPayable } = useAgencyFinance();

  const [competence, setCompetence] = useState<string>("2026-12");
  const [costCenterFilter, setCostCenterFilter] = useState<string>("todos");
  const [natureFilter, setNatureFilter] = useState<string>("todas");
  const [search, setSearch] = useState("");
  const [newOpen, setNewOpen] = useState(false);

  const closed = isCompetenceClosed(state, competence);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.payables.filter((p) => {
      if (competence !== "todas" && p.competence !== competence) return false;
      if (costCenterFilter !== "todos" && p.costCenter !== costCenterFilter) return false;
      if (natureFilter !== "todas" && p.costNature !== natureFilter) return false;
      if (
        q &&
        !p.supplierName.toLowerCase().includes(q) &&
        !p.description.toLowerCase().includes(q) &&
        !p.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.payables, competence, costCenterFilter, natureFilter, search]);

  const totals = useMemo(() => {
    const totalPlanned = filtered.reduce((s, p) => s + p.amountBrl, 0);
    const totalPaid = filtered.reduce((s, p) => s + p.paidAmountBrl, 0);
    const openAmount = Math.max(0, Number((totalPlanned - totalPaid).toFixed(2)));
    const openCount = filtered.filter((p) => p.status !== "liquidado").length;
    const direct = filtered
      .filter((p) => p.costNature === "custo_direto")
      .reduce((s, p) => s + p.amountBrl, 0);
    const indirect = filtered
      .filter((p) => p.costNature === "despesa_indireta")
      .reduce((s, p) => s + p.amountBrl, 0);
    return { totalPlanned, totalPaid, openAmount, openCount, direct, indirect };
  }, [filtered]);

  const handleExportPayables = () => {
    const csv = exportRowsToCsv(
      [
        "Fornecedor",
        "Descrição",
        "Categoria",
        "Natureza",
        "Centro de Custo",
        "Competência",
        "Vencimento",
        "Valor (BRL)",
        "Status",
      ],
      filtered.map((p) => [
        p.supplierName,
        p.description,
        p.category,
        COST_NATURE_LABELS[p.costNature],
        p.costCenter,
        p.competence,
        formatDateBr(p.dueDate),
        p.amountBrl.toFixed(2),
        FINANCIAL_STATUS_LABELS[p.status],
      ]),
    );
    downloadCsvFile(`contas-a-pagar-${competence}.csv`, csv);
    toast.success("Contas a pagar exportadas em CSV");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar fornecedor, categoria ou despesa..."
              className="h-8 w-56 rounded-full border border-border bg-card pr-3 pl-8 text-xs outline-hidden focus:border-ring"
            />
          </div>
          <select
            aria-label="Filtrar competência pagáveis"
            value={competence}
            onChange={(e) => setCompetence(e.target.value)}
            className="h-8 rounded-full border border-border bg-card px-3 text-xs outline-hidden focus:border-ring"
          >
            <option value="todas">Todas competências</option>
            {COMPETENCES.map((c) => (
              <option key={c} value={c}>
                Competência {formatCompetenceLabel(c)}
              </option>
            ))}
          </select>
          <select
            aria-label="Filtrar centro de custo"
            value={costCenterFilter}
            onChange={(e) => setCostCenterFilter(e.target.value)}
            className="h-8 rounded-full border border-border bg-card px-3 text-xs outline-hidden focus:border-ring"
          >
            <option value="todos">Todos centros de custo</option>
            {state.costCenters.map((cc) => (
              <option key={cc} value={cc}>
                {cc}
              </option>
            ))}
          </select>
          <select
            aria-label="Filtrar natureza da despesa"
            value={natureFilter}
            onChange={(e) => setNatureFilter(e.target.value)}
            className="h-8 rounded-full border border-border bg-card px-3 text-xs outline-hidden focus:border-ring"
          >
            <option value="todas">Todas naturezas</option>
            <option value="custo_direto">Custo direto</option>
            <option value="despesa_indireta">Despesa indireta</option>
            <option value="imposto">Imposto</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportPayables}
            className="flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium hover:bg-accent"
          >
            <Download className="size-3.5" />
            CSV
          </button>
          <button
            type="button"
            disabled={closed && competence !== "todas"}
            onClick={() => setNewOpen(true)}
            className="pill-primary flex h-8 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            <Plus className="size-3.5" />
            Nova despesa
          </button>
        </div>
      </div>

      {closed && competence !== "todas" && (
        <div className="flex items-center gap-2 rounded-xl border border-warning/40 bg-warning/10 px-3.5 py-2.5 text-xs text-warning">
          <AlertTriangle className="size-4 shrink-0" />
          <span>
            Competência {formatCompetenceLabel(competence)} fechada. Novos lançamentos bloqueados.
          </span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="ocean-card rounded-2xl p-3.5">
          <p className="text-[11px] font-medium text-muted-foreground">Total competência</p>
          <p className="mt-1 text-base font-bold tabular-nums">{brl(totals.totalPlanned, 2)}</p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">
            {filtered.length} lançamento(s)
          </p>
        </div>
        <div className="ocean-card rounded-2xl p-3.5">
          <p className="text-[11px] font-medium text-muted-foreground">Liquidado no caixa</p>
          <p className="mt-1 text-base font-bold tabular-nums text-success">
            {brl(totals.totalPaid, 2)}
          </p>
          <p className="mt-0.5 text-[10px] text-muted-foreground tabular-nums">
            {totals.totalPlanned > 0
              ? `${Math.round((totals.totalPaid / totals.totalPlanned) * 100)}% pago`
              : "0% pago"}
          </p>
        </div>
        <div className="ocean-card rounded-2xl p-3.5">
          <p className="text-[11px] font-medium text-muted-foreground">Em aberto a pagar</p>
          <p
            className={`mt-1 text-base font-bold tabular-nums ${
              totals.openAmount > 0 ? "text-warning" : "text-success"
            }`}
          >
            {brl(totals.openAmount, 2)}
          </p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">
            {totals.openCount > 0
              ? `${totals.openCount} guia(s) pendente(s)`
              : "Tudo quitado no período"}
          </p>
        </div>
        <div className="ocean-card rounded-2xl p-3.5">
          <p className="text-[11px] font-medium text-muted-foreground">Diretos × Indiretos</p>
          <p className="mt-1 text-base font-bold tabular-nums">{brl(totals.indirect, 2)}</p>
          <p className="mt-0.5 text-[10px] text-muted-foreground tabular-nums">
            Custos diretos: {brl(totals.direct, 2)}
          </p>
        </div>
      </div>

      <div className="ocean-card overflow-x-auto rounded-2xl">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-secondary/40 text-[11px] text-muted-foreground">
            <tr>
              <th className="px-3.5 py-2.5 font-semibold">Fornecedor / Descrição</th>
              <th className="px-3.5 py-2.5 font-semibold">Categoria & Natureza</th>
              <th className="px-3.5 py-2.5 font-semibold">Centro de Custo</th>
              <th className="px-3.5 py-2.5 font-semibold">Competência / Venc.</th>
              <th className="px-3.5 py-2.5 text-right font-semibold">Valor</th>
              <th className="px-3.5 py-2.5 font-semibold">Status</th>
              <th className="px-3.5 py-2.5 text-right font-semibold">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                  Nenhuma conta a pagar encontrada para os filtros selecionados.
                </td>
              </tr>
            ) : (
              filtered.map((p) => {
                const locked = isCompetenceClosed(state, p.competence);
                return (
                  <tr key={p.id} className="hover:bg-accent/30">
                    <td className="px-3.5 py-3">
                      <p className="font-semibold">{p.supplierName}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {p.description}
                        {p.clientName ? ` · Cliente: ${p.clientName}` : ""}
                      </p>
                    </td>
                    <td className="px-3.5 py-3">
                      <p className="font-medium">{p.category}</p>
                      <span className="mt-0.5 inline-flex rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground">
                        {COST_NATURE_LABELS[p.costNature]}
                      </span>
                    </td>
                    <td className="px-3.5 py-3">{p.costCenter}</td>
                    <td className="px-3.5 py-3 tabular-nums">
                      <p>{formatCompetenceLabel(p.competence)}</p>
                      <p className="text-[11px] text-muted-foreground">
                        Venc. {formatDateBr(p.dueDate)}
                      </p>
                    </td>
                    <td className="px-3.5 py-3 text-right font-semibold tabular-nums">
                      {brl(p.amountBrl, 2)}
                    </td>
                    <td className="px-3.5 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusBadgeClass(p.status)}`}
                      >
                        {FINANCIAL_STATUS_LABELS[p.status]}
                      </span>
                    </td>
                    <td className="px-3.5 py-3 text-right">
                      {p.status !== "liquidado" ? (
                        <button
                          type="button"
                          disabled={locked}
                          onClick={() => payPayable(p.id)}
                          className="inline-flex h-7 items-center gap-1 whitespace-nowrap rounded-full border border-border bg-card px-2.5 text-[11px] font-medium hover:bg-accent disabled:opacity-50"
                        >
                          <CheckCircle2 className="size-3 text-success" />
                          Liquidar
                        </button>
                      ) : (
                        <span className="whitespace-nowrap text-[11px] text-muted-foreground">
                          Pago {p.paidAt ? formatDateBr(p.paidAt) : ""}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <NewPayableDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        defaultCompetence={competence === "todas" ? "2026-12" : competence}
        costCenters={state.costCenters}
        onCreate={(payload) => {
          const res = addPayable(payload);
          if (res.ok) setNewOpen(false);
        }}
      />
    </div>
  );
}

function NewPayableDialog({
  open,
  onOpenChange,
  defaultCompetence,
  costCenters,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  defaultCompetence: string;
  costCenters: string[];
  onCreate: (input: {
    supplierName: string;
    clientName?: string | undefined;
    description: string;
    category: string;
    costCenter: string;
    costNature: CostNature;
    competence: string;
    dueDate: string;
    amountBrl: number;
    paymentMethod: string;
  }) => void;
}) {
  const [supplierName, setSupplierName] = useState("");
  const [clientName, setClientName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<string>(PAYABLE_CATEGORIES[2]);
  const [costCenter, setCostCenter] = useState(costCenters[0] ?? "Operacional");
  const [costNature, setCostNature] = useState<CostNature>("despesa_indireta");
  const [competence, setCompetence] = useState(defaultCompetence);
  const [dueDate, setDueDate] = useState(`${defaultCompetence}-25`);
  const [amount, setAmount] = useState("650");
  const [paymentMethod, setPaymentMethod] = useState<string>("Pix");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!supplierName.trim() || !description.trim() || Number.isNaN(numeric) || numeric <= 0) {
      toast.error("Preencha fornecedor, descrição e valor válido.");
      return;
    }
    onCreate({
      supplierName,
      clientName: clientName.trim() || undefined,
      description,
      category,
      costCenter,
      costNature,
      competence,
      dueDate,
      amountBrl: numeric,
      paymentMethod,
    });
    setSupplierName("");
    setDescription("");
    setClientName("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Nova conta a pagar</DialogTitle>
          <DialogDescription>
            Classifique por categoria, centro de custo e natureza (custo direto, indireto ou
            imposto) para alimentar DRE e rentabilidade.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium">Fornecedor / Beneficiário</label>
              <input
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                required
                placeholder="Ex.: OpenAI / Designer Freelancer"
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Cliente vinculado (opcional)</label>
              <input
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Para custos diretos de um cliente"
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-medium">Descrição</label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              placeholder="Ex.: Edição de 4 vídeos mensais"
              className="h-9 w-full rounded-lg border border-border bg-background px-3"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-medium">Categoria</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              >
                {PAYABLE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Natureza</label>
              <select
                value={costNature}
                onChange={(e) => setCostNature(e.target.value as CostNature)}
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              >
                <option value="custo_direto">Custo direto</option>
                <option value="despesa_indireta">Despesa indireta</option>
                <option value="imposto">Imposto</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Centro de custo</label>
              <select
                value={costCenter}
                onChange={(e) => setCostCenter(e.target.value)}
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              >
                {costCenters.map((cc) => (
                  <option key={cc} value={cc}>
                    {cc}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-medium">Competência</label>
              <input
                value={competence}
                onChange={(e) => setCompetence(e.target.value)}
                required
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Vencimento</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                required
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Valor (R$)</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-medium">Forma de pagamento</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="h-9 w-full rounded-lg border border-border bg-background px-3"
            >
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>
                  {pm}
                </option>
              ))}
            </select>
          </div>

          <DialogFooter>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-9 rounded-full border border-border px-4 text-xs font-medium hover:bg-accent"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="pill-primary h-9 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground"
            >
              Salvar despesa
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
