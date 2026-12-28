import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  Download,
  ArrowRight,
  CheckCircle2,
  RotateCcw,
  Send,
  CalendarDays,
  History,
  MessageSquareWarning,
  LayoutGrid,
  List,
  ChevronLeft,
  ChevronRight,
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
import { useAgencyMarketing } from "@/lib/agency-os/marketing/AgencyMarketingContext";
import {
  CONTENT_FORMATS,
  CONTENT_STATUS_FLOW,
  CONTENT_STATUS_LABELS,
  MARKETING_CHANNELS,
} from "@/lib/agency-os/marketing/store";
import type {
  AgencyContentItem,
  ContentFormat,
  ContentStatus,
  MarketingScope,
} from "@/lib/agency-os/marketing/types";
import { formatDateBr } from "@/lib/agency-os/store";
import { exportRowsToCsv } from "@/lib/automation/store";

function contentStatusBadge(status: ContentStatus): string {
  switch (status) {
    case "publicado":
      return "bg-success/15 text-success";
    case "aprovado":
      return "bg-chart-1/15 text-chart-1";
    case "aprovacao_cliente":
      return "bg-warning/15 text-warning";
    case "revisao_interna":
      return "bg-primary/15 text-primary";
    default:
      return "bg-secondary text-muted-foreground";
  }
}

const WEEKDAY_NAMES_PT = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
];

const WEEKDAY_SHORT_PT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

const MONTH_NAMES_PT = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

function weekdayLabel(isoDate: string): string {
  const dt = new Date(`${isoDate}T12:00:00Z`);
  if (Number.isNaN(dt.getTime())) return "";
  return WEEKDAY_NAMES_PT[dt.getUTCDay()] ?? "";
}

export function ConteudosAprovacoesTab({
  onlyPendingApprovals = false,
  initialSearch = "",
}: {
  onlyPendingApprovals?: boolean;
  initialSearch?: string;
}) {
  const { state, addContent, advanceContent, approveContent, requestRevision, publishContent } =
    useAgencyMarketing();

  const [scopeFilter, setScopeFilter] = useState<"todos" | MarketingScope>("todos");
  const [statusFilter, setStatusFilter] = useState<string>("todos");
  const [approvalQueueMode, setApprovalQueueMode] = useState<"pendentes" | "prontos">("pendentes");
  const [search, setSearch] = useState(initialSearch);
  const [newOpen, setNewOpen] = useState(false);
  const [revisionTarget, setRevisionTarget] = useState<AgencyContentItem | null>(null);
  const [historyTarget, setHistoryTarget] = useState<AgencyContentItem | null>(null);

  useEffect(() => {
    if (initialSearch) setSearch(initialSearch);
  }, [initialSearch]);

  const clientNames = useMemo(
    () => Array.from(new Set(state.clientProfiles.map((p) => p.clientName))),
    [state.clientProfiles],
  );

  const pendingCounts = useMemo(
    () => ({
      revisaoInterna: state.contents.filter((c) => c.status === "revisao_interna").length,
      aprovacaoCliente: state.contents.filter((c) => c.status === "aprovacao_cliente").length,
      prontosPublicar: state.contents.filter((c) => c.status === "aprovado").length,
    }),
    [state.contents],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.contents.filter((item) => {
      if (onlyPendingApprovals) {
        if (
          approvalQueueMode === "pendentes" &&
          item.status !== "revisao_interna" &&
          item.status !== "aprovacao_cliente"
        ) {
          return false;
        }
        if (approvalQueueMode === "prontos" && item.status !== "aprovado") {
          return false;
        }
      }
      if (scopeFilter !== "todos" && item.scope !== scopeFilter) return false;
      if (!onlyPendingApprovals && statusFilter !== "todos" && item.status !== statusFilter) {
        return false;
      }
      if (
        q &&
        !item.title.toLowerCase().includes(q) &&
        !(item.clientName ?? "agência").toLowerCase().includes(q) &&
        !item.channel.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.contents, onlyPendingApprovals, approvalQueueMode, scopeFilter, statusFilter, search]);

  const handleExport = () => {
    const csv = exportRowsToCsv(
      [
        "Escopo",
        "Cliente",
        "Título",
        "Formato",
        "Canal",
        "Responsável",
        "Publicação",
        "Status",
        "Versão",
      ],
      filtered.map((c) => [
        c.scope === "agencia" ? "Agência" : "Cliente",
        c.clientName ?? "Própria Agência",
        c.title,
        c.format,
        c.channel,
        c.assigneeName,
        formatDateBr(c.publishDate),
        CONTENT_STATUS_LABELS[c.status],
        `v${c.version}`,
      ]),
    );
    if (typeof window !== "undefined") {
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "conteudos-marketing.csv";
      a.click();
      window.URL.revokeObjectURL(url);
    }
    toast.success("Lista de conteúdos exportada em CSV");
  };

  const totalPendingDecision = pendingCounts.revisaoInterna + pendingCounts.aprovacaoCliente;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {onlyPendingApprovals && (
            <div className="flex items-center gap-1 rounded-full border border-border bg-card/80 p-1">
              <button
                type="button"
                onClick={() => setApprovalQueueMode("pendentes")}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                  approvalQueueMode === "pendentes"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Pendentes de aprovação ({totalPendingDecision})
              </button>
              <button
                type="button"
                onClick={() => setApprovalQueueMode("prontos")}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                  approvalQueueMode === "prontos"
                    ? "bg-chart-1 text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Prontos para publicar ({pendingCounts.prontosPublicar})
              </button>
            </div>
          )}

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar título, cliente ou canal..."
              className="h-8 w-56 rounded-full border border-border bg-card pr-3 pl-8 text-xs outline-hidden focus:border-ring"
            />
          </div>
          <select
            aria-label="Filtrar escopo conteúdos"
            value={scopeFilter}
            onChange={(e) => setScopeFilter(e.target.value as "todos" | MarketingScope)}
            className="h-8 rounded-full border border-border bg-card px-3 text-xs outline-hidden focus:border-ring"
          >
            <option value="todos">Agência + Clientes</option>
            <option value="agencia">Somente Agência</option>
            <option value="cliente">Somente Clientes</option>
          </select>
          {!onlyPendingApprovals && (
            <select
              aria-label="Filtrar status conteúdos"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-8 rounded-full border border-border bg-card px-3 text-xs outline-hidden focus:border-ring"
            >
              <option value="todos">Todos os estágios</option>
              {CONTENT_STATUS_FLOW.map((st) => (
                <option key={st} value={st}>
                  {CONTENT_STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExport}
            className="flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium hover:bg-accent"
          >
            <Download className="size-3.5" />
            CSV
          </button>
          {!onlyPendingApprovals && (
            <button
              type="button"
              onClick={() => setNewOpen(true)}
              className="pill-primary flex h-8 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
            >
              <Plus className="size-3.5" />
              Novo conteúdo
            </button>
          )}
        </div>
      </div>

      {/* Em Aprovações: faixa focada em decisão; em Conteúdos: 6 estágios clicáveis como filtro */}
      {onlyPendingApprovals ? (
        <div className="ocean-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs">
          <div>
            <p className="font-semibold">Fila de decisão editorial</p>
            <p className="text-[11px] text-muted-foreground">
              Aprove peças para liberar publicação ou solicite ajustes devolvendo automaticamente
              para Produção.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] tabular-nums">
            <span className="rounded-full bg-primary/15 px-2.5 py-1 font-semibold text-primary">
              Revisão interna: {pendingCounts.revisaoInterna}
            </span>
            <span className="rounded-full bg-warning/15 px-2.5 py-1 font-semibold text-warning">
              Aprovação do cliente: {pendingCounts.aprovacaoCliente}
            </span>
            <span className="rounded-full bg-chart-1/15 px-2.5 py-1 font-semibold text-chart-1">
              Prontos p/ publicar: {pendingCounts.prontosPublicar}
            </span>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {CONTENT_STATUS_FLOW.map((st) => {
            const count = state.contents.filter((c) => c.status === st).length;
            const active = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter((prev) => (prev === st ? "todos" : st))}
                className={`ocean-card rounded-xl px-3 py-2 text-left text-xs transition-colors ${
                  active ? "border-primary/60 bg-primary/10" : "hover:border-primary/35"
                }`}
              >
                <p className="truncate text-[10px] font-medium text-muted-foreground">
                  {CONTENT_STATUS_LABELS[st]}
                </p>
                <p className="mt-0.5 text-base font-bold tabular-nums">{count}</p>
              </button>
            );
          })}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="ocean-card rounded-2xl border-dashed p-8 text-center text-xs text-muted-foreground">
          Nenhum conteúdo encontrado para os filtros selecionados.
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {filtered.map((item) => {
            const idx = CONTENT_STATUS_FLOW.indexOf(item.status);
            const nextStatus = CONTENT_STATUS_FLOW[idx + 1];
            return (
              <div
                key={item.id}
                className="ocean-card flex flex-col justify-between space-y-3 rounded-2xl p-4 text-xs"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            item.scope === "agencia"
                              ? "bg-primary/15 text-primary"
                              : "bg-secondary text-foreground"
                          }`}
                        >
                          {item.scope === "agencia"
                            ? "Marketing da Agência"
                            : (item.clientName ?? "Cliente")}
                        </span>
                        <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground">
                          {item.format} · {item.channel}
                        </span>
                        <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold tabular-nums">
                          v{item.version}
                        </span>
                      </div>
                      <h4 className="mt-1.5 text-sm font-semibold">{item.title}</h4>
                      <p className="text-[11px] text-muted-foreground">
                        Resp.: {item.assigneeName} · Publicação: {formatDateBr(item.publishDate)}
                        {item.assetName ? ` · Arquivo: ${item.assetName}` : ""}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${contentStatusBadge(item.status)}`}
                    >
                      {CONTENT_STATUS_LABELS[item.status]}
                    </span>
                  </div>

                  <p className="rounded-lg bg-secondary/40 p-2.5 text-xs leading-relaxed">
                    {item.caption || item.objective}
                  </p>

                  {item.lastFeedback && (
                    <div className="flex items-start gap-1.5 rounded-lg border border-warning/40 bg-warning/10 p-2 text-[11px] text-warning">
                      <MessageSquareWarning className="mt-0.5 size-3.5 shrink-0" />
                      <span>
                        <strong>Último ajuste solicitado:</strong> {item.lastFeedback}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-border pt-2.5">
                  {nextStatus && item.status !== "aprovado" && (
                    <button
                      type="button"
                      onClick={() => advanceContent(item.id)}
                      className="inline-flex h-7 items-center gap-1 rounded-full border border-border bg-background px-2.5 text-[11px] font-medium hover:bg-accent"
                    >
                      <ArrowRight className="size-3 text-primary" />
                      Avançar → {CONTENT_STATUS_LABELS[nextStatus]}
                    </button>
                  )}

                  {(item.status === "revisao_interna" || item.status === "aprovacao_cliente") && (
                    <>
                      <button
                        type="button"
                        onClick={() => approveContent(item.id)}
                        className="pill-primary inline-flex h-7 items-center gap-1 rounded-full bg-primary px-3 text-[11px] font-semibold text-primary-foreground"
                      >
                        <CheckCircle2 className="size-3" />
                        Aprovar
                      </button>
                      <button
                        type="button"
                        onClick={() => setRevisionTarget(item)}
                        className="inline-flex h-7 items-center gap-1 rounded-full border border-destructive/40 px-2.5 text-[11px] font-medium text-destructive hover:bg-destructive/10"
                      >
                        <RotateCcw className="size-3" />
                        Solicitar alteração
                      </button>
                    </>
                  )}

                  {item.status === "aprovado" && (
                    <button
                      type="button"
                      onClick={() => publishContent(item.id)}
                      className="inline-flex h-7 items-center gap-1 rounded-full bg-success px-3 text-[11px] font-semibold text-primary-foreground hover:opacity-90"
                    >
                      <Send className="size-3" />
                      Publicar (autorizado)
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setHistoryTarget(item)}
                    className="ml-auto inline-flex h-7 items-center gap-1 rounded-full border border-border px-2.5 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground"
                  >
                    <History className="size-3" />
                    Histórico ({item.approvals.length})
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <NewContentDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        clientNames={clientNames}
        onCreate={(payload) => {
          const res = addContent(payload);
          if (res.ok) setNewOpen(false);
        }}
      />

      {revisionTarget && (
        <RequestRevisionDialog
          content={revisionTarget}
          onClose={() => setRevisionTarget(null)}
          onSubmit={(comment) => {
            const res = requestRevision(revisionTarget.id, comment);
            if (res.ok) setRevisionTarget(null);
          }}
        />
      )}

      {historyTarget && (
        <Dialog open onOpenChange={(o) => !o && setHistoryTarget(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Histórico de aprovações · v{historyTarget.version}</DialogTitle>
              <DialogDescription>{historyTarget.title}</DialogDescription>
            </DialogHeader>
            {historyTarget.approvals.length === 0 ? (
              <p className="py-4 text-xs text-muted-foreground">
                Nenhuma movimentação de revisão ou aprovação registrada ainda.
              </p>
            ) : (
              <div className="max-h-72 space-y-2 overflow-y-auto text-xs">
                {historyTarget.approvals.map((ap) => (
                  <div key={ap.id} className="rounded-lg border border-border p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">
                        v{ap.version} · {CONTENT_STATUS_LABELS[ap.fromStatus]} →{" "}
                        {CONTENT_STATUS_LABELS[ap.toStatus]}
                      </span>
                      <span className="text-[10px] text-muted-foreground">
                        {formatDateBr(ap.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-muted-foreground">{ap.comment}</p>
                    <p className="mt-1 text-[10px] text-muted-foreground">Por {ap.actorName}</p>
                  </div>
                ))}
              </div>
            )}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

export function CalendarioEditorialTab() {
  const { state, addContent, approveContent, publishContent } = useAgencyMarketing();
  const [scopeFilter, setScopeFilter] = useState<"todos" | MarketingScope>("todos");
  const [viewMode, setViewMode] = useState<"grade" | "timeline">("grade");
  const [newOpen, setNewOpen] = useState(false);

  // Mês inicial baseado na primeira peça futura ou Dez/2026
  const [monthCursor, setMonthCursor] = useState<{ year: number; month: number }>({
    year: 2026,
    month: 11, // 0-indexed -> Dezembro
  });

  const clientNames = useMemo(
    () => Array.from(new Set(state.clientProfiles.map((p) => p.clientName))),
    [state.clientProfiles],
  );

  const filteredItems = useMemo(
    () =>
      state.contents
        .filter((c) => (scopeFilter === "todos" ? true : c.scope === scopeFilter))
        .sort((a, b) => a.publishDate.localeCompare(b.publishDate)),
    [state.contents, scopeFilter],
  );

  const groupedByDate = useMemo(() => {
    const map = new Map<string, AgencyContentItem[]>();
    for (const item of filteredItems) {
      const list = map.get(item.publishDate) ?? [];
      list.push(item);
      map.set(item.publishDate, list);
    }
    return Array.from(map.entries());
  }, [filteredItems]);

  const itemsByDateMap = useMemo(() => new Map(groupedByDate), [groupedByDate]);

  const calendarCells = useMemo(() => {
    const { year, month } = monthCursor;
    const firstWeekday = new Date(Date.UTC(year, month, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const cells: Array<{ iso: string; day: number } | null> = [];
    for (let i = 0; i < firstWeekday; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(month + 1).padStart(2, "0");
      const dd = String(d).padStart(2, "0");
      cells.push({ iso: `${year}-${mm}-${dd}`, day: d });
    }
    return cells;
  }, [monthCursor]);

  const shiftMonth = (delta: number) => {
    setMonthCursor((prev) => {
      const dt = new Date(Date.UTC(prev.year, prev.month + delta, 1));
      return { year: dt.getUTCFullYear(), month: dt.getUTCMonth() };
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-full border border-border bg-card/80 p-1">
            <button
              type="button"
              onClick={() => setViewMode("grade")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                viewMode === "grade"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <LayoutGrid className="size-3" />
              Grade Mensal
            </button>
            <button
              type="button"
              onClick={() => setViewMode("timeline")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                viewMode === "timeline"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <List className="size-3" />
              Linha do Tempo
            </button>
          </div>
          <span className="hidden items-center gap-1.5 text-xs text-muted-foreground sm:inline-flex">
            <CalendarDays className="size-3.5 text-primary" />
            {filteredItems.length} peça(s) agendada(s)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filtrar escopo calendário"
            value={scopeFilter}
            onChange={(e) => setScopeFilter(e.target.value as "todos" | MarketingScope)}
            className="h-8 rounded-full border border-border bg-card px-3 text-xs outline-hidden focus:border-ring"
          >
            <option value="todos">Agência + Clientes</option>
            <option value="agencia">Somente Agência</option>
            <option value="cliente">Somente Clientes</option>
          </select>
          <button
            type="button"
            onClick={() => setNewOpen(true)}
            className="pill-primary flex h-8 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
          >
            <Plus className="size-3.5" />
            Novo conteúdo
          </button>
        </div>
      </div>

      {viewMode === "grade" ? (
        <div className="ocean-card rounded-2xl p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Mês anterior"
                onClick={() => shiftMonth(-1)}
                className="flex size-7 items-center justify-center rounded-full border border-border hover:bg-accent"
              >
                <ChevronLeft className="size-3.5" />
              </button>
              <h4 className="min-w-36 text-center text-sm font-semibold">
                {MONTH_NAMES_PT[monthCursor.month]} {monthCursor.year}
              </h4>
              <button
                type="button"
                aria-label="Próximo mês"
                onClick={() => shiftMonth(1)}
                className="flex size-7 items-center justify-center rounded-full border border-border hover:bg-accent"
              >
                <ChevronRight className="size-3.5" />
              </button>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-primary" />
                Agência
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-chart-1" />
                Clientes
              </span>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-muted-foreground">
            {WEEKDAY_SHORT_PT.map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-1.5">
            {calendarCells.map((cell, idx) => {
              if (!cell) {
                return (
                  <div key={`empty-${idx}`} className="min-h-24 rounded-xl bg-background/25" />
                );
              }
              const dayItems = itemsByDateMap.get(cell.iso) ?? [];
              const isToday = cell.iso === "2026-12-27";
              return (
                <div
                  key={cell.iso}
                  className={`flex min-h-24 flex-col rounded-xl border p-2 text-left transition-colors ${
                    isToday
                      ? "border-primary/60 bg-primary/5"
                      : dayItems.length > 0
                        ? "border-border bg-card/80"
                        : "border-border/50 bg-background/35"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-[11px] font-semibold tabular-nums ${
                        isToday ? "text-primary" : "text-muted-foreground"
                      }`}
                    >
                      {cell.day}
                    </span>
                    {dayItems.length > 0 && (
                      <span className="rounded-full bg-secondary px-1.5 text-[9px] font-semibold tabular-nums text-muted-foreground">
                        {dayItems.length}
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 space-y-1">
                    {dayItems.map((item) => (
                      <div
                        key={item.id}
                        title={`${item.scope === "agencia" ? "Agência" : item.clientName} · ${item.title} (${CONTENT_STATUS_LABELS[item.status]})`}
                        className={`rounded-md border px-1.5 py-1 text-[10px] leading-tight ${
                          item.scope === "agencia"
                            ? "border-primary/35 bg-primary/10 text-foreground"
                            : "border-chart-1/35 bg-chart-1/10 text-foreground"
                        }`}
                      >
                        <p className="truncate font-semibold">{item.title}</p>
                        <div className="mt-0.5 flex items-center justify-between gap-1 text-[9px] text-muted-foreground">
                          <span className="truncate">
                            {item.scope === "agencia" ? "Agência" : item.clientName}
                          </span>
                          <span
                            className={`shrink-0 rounded px-1 py-0.2 font-semibold ${contentStatusBadge(item.status)}`}
                          >
                            {CONTENT_STATUS_LABELS[item.status]}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : groupedByDate.length === 0 ? (
        <div className="ocean-card rounded-2xl border-dashed p-8 text-center text-xs text-muted-foreground">
          Nenhum item agendado no calendário editorial.
        </div>
      ) : (
        <div className="space-y-3">
          {groupedByDate.map(([date, items]) => (
            <div key={date} className="ocean-card rounded-2xl p-4">
              <div className="mb-3 flex items-center justify-between border-b border-border pb-2">
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-semibold tabular-nums">{formatDateBr(date)}</h4>
                  <span className="text-xs text-muted-foreground">{weekdayLabel(date)}</span>
                </div>
                <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] text-muted-foreground">
                  {items.length} peça(s)
                </span>
              </div>
              <div className="divide-y divide-border text-xs">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            item.scope === "agencia"
                              ? "bg-primary/15 text-primary"
                              : "bg-chart-1/15 text-chart-1"
                          }`}
                        >
                          {item.scope === "agencia" ? "Agência" : item.clientName}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          {item.channel} · {item.format} · v{item.version}
                        </span>
                      </div>
                      <p className="mt-1 font-medium">{item.title}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${contentStatusBadge(item.status)}`}
                      >
                        {CONTENT_STATUS_LABELS[item.status]}
                      </span>
                      {item.status === "aprovacao_cliente" && (
                        <button
                          type="button"
                          onClick={() => approveContent(item.id)}
                          className="h-7 rounded-full bg-primary px-2.5 text-[11px] font-semibold text-primary-foreground"
                        >
                          Aprovar
                        </button>
                      )}
                      {item.status === "aprovado" && (
                        <button
                          type="button"
                          onClick={() => publishContent(item.id)}
                          className="h-7 rounded-full bg-success px-2.5 text-[11px] font-semibold text-primary-foreground"
                        >
                          Publicar
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <NewContentDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        clientNames={clientNames}
        onCreate={(payload) => {
          const res = addContent(payload);
          if (res.ok) setNewOpen(false);
        }}
      />
    </div>
  );
}

function NewContentDialog({
  open,
  onOpenChange,
  clientNames,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  clientNames: string[];
  onCreate: (input: {
    scope: MarketingScope;
    clientName?: string | undefined;
    title: string;
    format: ContentFormat;
    channel: string;
    objective: string;
    caption: string;
    assetName?: string | undefined;
    assigneeName: string;
    publishDate: string;
  }) => void;
}) {
  const [scope, setScope] = useState<MarketingScope>("cliente");
  const [clientName, setClientName] = useState(clientNames[0] ?? "Clínica Vida Plena");
  const [title, setTitle] = useState("");
  const [format, setFormat] = useState<ContentFormat>("Reels");
  const [channel, setChannel] = useState<string>(MARKETING_CHANNELS[0]);
  const [objective, setObjective] = useState("");
  const [caption, setCaption] = useState("");
  const [assetName, setAssetName] = useState("");
  const [assigneeName, setAssigneeName] = useState("Carla Mendes");
  const [publishDate, setPublishDate] = useState("2027-01-08");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Informe o título do conteúdo.");
      return;
    }
    onCreate({
      scope,
      clientName: scope === "cliente" ? clientName : undefined,
      title,
      format,
      channel,
      objective,
      caption,
      assetName: assetName.trim() || undefined,
      assigneeName,
      publishDate,
    });
    setTitle("");
    setObjective("");
    setCaption("");
    setAssetName("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Novo conteúdo no calendário editorial</DialogTitle>
          <DialogDescription>
            Inicia em &ldquo;Planejado&rdquo; (v1) e percorre todo o fluxo de revisão e aprovação.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium">Escopo</label>
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value as MarketingScope)}
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              >
                <option value="cliente">Marketing de Cliente</option>
                <option value="agencia">Marketing da Própria Agência</option>
              </select>
            </div>
            {scope === "cliente" && (
              <div>
                <label className="mb-1 block font-medium">Cliente</label>
                <select
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  className="h-9 w-full rounded-lg border border-border bg-background px-3"
                >
                  {clientNames.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block font-medium">Título da peça *</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="Ex.: Carrossel: 5 erros no atendimento comercial"
              className="h-9 w-full rounded-lg border border-border bg-background px-3"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-medium">Formato</label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as ContentFormat)}
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              >
                {CONTENT_FORMATS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Canal</label>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              >
                {MARKETING_CHANNELS.map((ch) => (
                  <option key={ch} value={ch}>
                    {ch}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Data publicação</label>
              <input
                type="date"
                value={publishDate}
                onChange={(e) => setPublishDate(e.target.value)}
                required
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium">Responsável</label>
              <input
                value={assigneeName}
                onChange={(e) => setAssigneeName(e.target.value)}
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Arquivo / Referência (opc.)</label>
              <input
                value={assetName}
                onChange={(e) => setAssetName(e.target.value)}
                placeholder="arte-v1.mp4"
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-medium">Objetivo</label>
            <input
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              placeholder="Ex.: Educar audiência e direcionar para WhatsApp"
              className="h-9 w-full rounded-lg border border-border bg-background px-3"
            />
          </div>

          <div>
            <label className="mb-1 block font-medium">Legenda / Copy</label>
            <textarea
              rows={3}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Texto principal da publicação..."
              className="w-full rounded-lg border border-border bg-background p-2.5"
            />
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
              Adicionar conteúdo
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function RequestRevisionDialog({
  content,
  onClose,
  onSubmit,
}: {
  content: AgencyContentItem;
  onClose: () => void;
  onSubmit: (comment: string) => void;
}) {
  const [comment, setComment] = useState("");

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Solicitar alteração (retorno à Produção)</DialogTitle>
          <DialogDescription>
            O comentário será registrado no histórico, a peça passará para a{" "}
            <strong>v{content.version + 1}</strong> e retornará automaticamente para{" "}
            <strong>Produção</strong>.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit(comment);
          }}
          className="space-y-3 text-xs"
        >
          <div>
            <label className="mb-1 block font-medium">Comentário do ajuste solicitado *</label>
            <textarea
              rows={3}
              required
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Descreva exatamente o que precisa ser ajustado na peça ou legenda..."
              className="w-full rounded-lg border border-border bg-background p-2.5"
            />
          </div>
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
              className="h-9 rounded-full bg-destructive px-4 text-xs font-semibold text-destructive-foreground"
            >
              Devolver para Produção (v{content.version + 1})
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
