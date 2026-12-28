import { useMemo, useState } from "react";
import {
  Plus,
  Search,
  Upload,
  Download,
  Sparkles,
  ArrowRight,
  Archive,
  Kanban,
  List,
  CalendarDays,
  AlertTriangle,
  ChevronRight,
  XCircle,
  Copy,
  FileSearch,
  LayoutGrid,
  Table2,
  User,
  Phone,
  CalendarClock,
  RotateCcw,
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
import { useAgencyOs } from "@/lib/agency-os/AgencyOsContext";
import { useAgencyCommercial } from "@/lib/agency-os/commercial/AgencyCommercialContext";
import {
  DIAGNOSTIC_CATEGORIES,
  DIGITAL_PRESENCE_LABELS,
  generateOutreachDraft,
} from "@/lib/agency-os/commercial/store";
import type {
  AgencyOpportunity,
  DigitalPresenceStatus,
  LeadDiagnostic,
  LeadPriority,
  ProspectLead,
} from "@/lib/agency-os/commercial/types";
import { formatDateBr } from "@/lib/agency-os/store";
import { exportRowsToCsv } from "@/lib/automation/store";
import { brl } from "@/lib/mock-data";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "LD";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

function getScoreBadgeClasses(priority: LeadPriority): {
  pill: string;
  bar: string;
  label: string;
} {
  if (priority === "alta") {
    return {
      pill: "bg-success/15 text-success",
      bar: "bg-success",
      label: "Alta aderência",
    };
  }
  if (priority === "media") {
    return {
      pill: "bg-warning/15 text-warning",
      bar: "bg-warning",
      label: "Média aderência",
    };
  }
  return {
    pill: "bg-secondary text-muted-foreground",
    bar: "bg-muted-foreground",
    label: "Baixa aderência",
  };
}

export function ProspeccaoTab({ onOpenCrm }: { onOpenCrm?: () => void }) {
  const { state: agencyOs } = useAgencyOs();
  const { state, addLead, addDiagnostic, importLeadsCsv, archiveLead, convertLead } =
    useAgencyCommercial();

  const [viewMode, setViewMode] = useState<"cards" | "tabela">("cards");
  const [query, setQuery] = useState("");
  const [ufFilter, setUfFilter] = useState("todos");
  const [segmentFilter, setSegmentFilter] = useState("todos");
  const [presenceFilter, setPresenceFilter] = useState<"todos" | DigitalPresenceStatus>("todos");
  const [priorityFilter, setPriorityFilter] = useState<"todos" | LeadPriority>("todos");

  const [newOpen, setNewOpen] = useState(false);
  const [csvOpen, setCsvOpen] = useState(false);
  const [diagLead, setDiagLead] = useState<ProspectLead | null>(null);
  const [draftLead, setDraftLead] = useState<ProspectLead | null>(null);

  const hasActiveFilters =
    Boolean(query.trim()) ||
    ufFilter !== "todos" ||
    segmentFilter !== "todos" ||
    presenceFilter !== "todos" ||
    priorityFilter !== "todos";

  const clearFilters = () => {
    setQuery("");
    setUfFilter("todos");
    setSegmentFilter("todos");
    setPresenceFilter("todos");
    setPriorityFilter("todos");
  };

  const ufs = useMemo(
    () => Array.from(new Set(state.leads.map((l) => l.stateUf).filter(Boolean))).sort(),
    [state.leads],
  );
  const segments = useMemo(
    () => Array.from(new Set(state.leads.map((l) => l.segment).filter(Boolean))).sort(),
    [state.leads],
  );
  const owners = useMemo(
    () => agencyOs.users.filter((u) => u.status === "ativo").map((u) => u.name),
    [agencyOs.users],
  );

  const filteredLeads = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.leads
      .filter((l) => {
        if (l.status === "arquivado") return false;
        if (ufFilter !== "todos" && l.stateUf !== ufFilter) return false;
        if (segmentFilter !== "todos" && l.segment !== segmentFilter) return false;
        if (presenceFilter !== "todos" && l.digitalPresence !== presenceFilter) return false;
        if (priorityFilter !== "todos" && l.priority !== priorityFilter) return false;
        if (!q) return true;
        return (
          l.companyName.toLowerCase().includes(q) ||
          l.tradeName.toLowerCase().includes(q) ||
          l.city.toLowerCase().includes(q) ||
          l.segment.toLowerCase().includes(q) ||
          l.contactName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.score - a.score);
  }, [state.leads, query, ufFilter, segmentFilter, presenceFilter, priorityFilter]);

  const handleExportCsv = () => {
    const csv = exportRowsToCsv(
      [
        "Empresa",
        "Segmento",
        "Cidade",
        "UF",
        "Presença Digital",
        "Contato",
        "WhatsApp",
        "E-mail",
        "Score",
        "Prioridade",
        "Próximo Retorno",
        "Status",
      ],
      filteredLeads.map((l) => [
        l.tradeName,
        l.segment,
        l.city,
        l.stateUf,
        DIGITAL_PRESENCE_LABELS[l.digitalPresence],
        l.contactName || "Não verificado",
        l.whatsapp || "Não verificado",
        l.email || "Não verificado",
        l.score,
        l.priority,
        formatDateBr(l.followUpDate),
        l.status === "convertido" ? "No CRM" : "Prospecção",
      ]),
    );
    if (typeof window !== "undefined") {
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "leads-prospeccao.csv";
      a.click();
      window.URL.revokeObjectURL(url);
    }
    toast.success(`${filteredLeads.length} lead(s) exportado(s) em CSV`);
  };

  return (
    <div className="space-y-4">
      {/* Toolbar unificada: Busca + Filtros + Visão + Ações */}
      <div className="ocean-card space-y-2.5 rounded-2xl border border-border p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar empresa, cidade, segmento ou contato…"
              className="h-8 w-full rounded-full border border-border bg-background pr-3 pl-8 text-xs outline-hidden focus:border-ring"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-full border border-border bg-sidebar p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  viewMode === "cards"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <LayoutGrid className="size-3" />
                Cards
              </button>
              <button
                type="button"
                onClick={() => setViewMode("tabela")}
                className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  viewMode === "tabela"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Table2 className="size-3" />
                Tabela
              </button>
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="flex h-8 items-center gap-1.5 rounded-full border border-border bg-background px-3 text-xs font-medium hover:bg-accent"
            >
              <Download className="size-3.5" />
              Exportar
            </button>
            <button
              type="button"
              onClick={() => setCsvOpen(true)}
              className="flex h-8 items-center gap-1.5 rounded-full border border-border bg-background px-3 text-xs font-medium hover:bg-accent"
            >
              <Upload className="size-3.5" />
              Importar CSV
            </button>
            <button
              type="button"
              onClick={() => setNewOpen(true)}
              className="pill-primary flex h-8 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
            >
              <Plus className="size-3.5" />
              Novo lead
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-2.5">
          <select
            aria-label="Filtrar UF"
            value={ufFilter}
            onChange={(e) => setUfFilter(e.target.value)}
            className="h-7 rounded-full border border-border bg-background px-2.5 text-[11px]"
          >
            <option value="todos">Todos os estados</option>
            {ufs.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
          <select
            aria-label="Filtrar segmento"
            value={segmentFilter}
            onChange={(e) => setSegmentFilter(e.target.value)}
            className="h-7 rounded-full border border-border bg-background px-2.5 text-[11px]"
          >
            <option value="todos">Todos os segmentos</option>
            {segments.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            aria-label="Filtrar presença digital"
            value={presenceFilter}
            onChange={(e) => setPresenceFilter(e.target.value as "todos" | DigitalPresenceStatus)}
            className="h-7 rounded-full border border-border bg-background px-2.5 text-[11px]"
          >
            <option value="todos">Presença digital</option>
            {(Object.keys(DIGITAL_PRESENCE_LABELS) as DigitalPresenceStatus[]).map((k) => (
              <option key={k} value={k}>
                {DIGITAL_PRESENCE_LABELS[k]}
              </option>
            ))}
          </select>
          <select
            aria-label="Filtrar prioridade"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as "todos" | LeadPriority)}
            className="h-7 rounded-full border border-border bg-background px-2.5 text-[11px]"
          >
            <option value="todos">Todas prioridades</option>
            <option value="alta">Alta aderência</option>
            <option value="media">Média aderência</option>
            <option value="baixa">Baixa aderência</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-medium text-primary hover:bg-primary/10"
            >
              <RotateCcw className="size-3" />
              Limpar filtros
            </button>
          )}

          <span className="ml-auto text-[11px] text-muted-foreground">
            {filteredLeads.length} lead(s) ordenado(s) por pontuação
          </span>
        </div>
      </div>

      {/* Visão em Cards */}
      {viewMode === "cards" && (
        <div className="grid gap-3.5 lg:grid-cols-2">
          {filteredLeads.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-border bg-card p-8 text-center text-xs text-muted-foreground lg:col-span-2">
              Nenhum lead ativo encontrado para os filtros selecionados.
            </p>
          ) : (
            filteredLeads.map((lead) => {
              const scoreUi = getScoreBadgeClasses(lead.priority);
              return (
                <div
                  key={lead.id}
                  className="ocean-card flex flex-col space-y-3 rounded-2xl border border-border p-4 transition-all hover:border-primary/35"
                >
                  {/* Cabeçalho do Card */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-xs font-bold text-foreground">
                        {getInitials(lead.tradeName)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="truncate text-sm font-semibold">{lead.tradeName}</h3>
                          {lead.status === "convertido" && (
                            <span className="rounded-full bg-chart-1/15 px-2 py-0.5 text-[10px] font-semibold text-chart-1">
                              No CRM
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {lead.segment} · {lead.city || "Cidade não informada"}
                          {lead.stateUf ? `/${lead.stateUf}` : ""} ·{" "}
                          {DIGITAL_PRESENCE_LABELS[lead.digitalPresence]}
                        </p>
                      </div>
                    </div>

                    {/* Score comercial semântico */}
                    <div className="shrink-0 text-right">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold tabular-nums ${scoreUi.pill}`}
                      >
                        Score {lead.score}/100
                      </span>
                      <div className="mt-1.5 h-1 w-20 overflow-hidden rounded-full bg-secondary">
                        <div
                          className={`h-full rounded-full ${scoreUi.bar}`}
                          style={{ width: `${Math.min(100, lead.score)}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Bloco de Contato & Próxima Ação */}
                  <div className="grid grid-cols-1 gap-2 rounded-xl border border-border/60 bg-secondary/30 p-3 text-[11px] sm:grid-cols-2">
                    <div className="flex items-center gap-1.5">
                      <User className="size-3.5 shrink-0 text-muted-foreground" />
                      <span className="truncate">
                        <span className="text-muted-foreground">Contato: </span>
                        <strong className="font-medium text-foreground">
                          {lead.contactName || "Não verificado"}
                        </strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Phone className="size-3.5 shrink-0 text-muted-foreground" />
                      <span className="truncate">
                        <span className="text-muted-foreground">WhatsApp: </span>
                        <strong className="font-medium text-foreground">
                          {lead.whatsapp || "Não verificado"}
                        </strong>
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-border/50 pt-2 sm:col-span-2">
                      <span className="truncate">
                        <span className="text-muted-foreground">Próxima ação: </span>
                        <span className="text-foreground">
                          {lead.nextAction || "Definir próxima ação"}
                        </span>
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 text-[10px] text-muted-foreground tabular-nums">
                        <CalendarClock className="size-3" />
                        {formatDateBr(lead.followUpDate)}
                      </span>
                    </div>
                  </div>

                  {/* Diagnósticos Evidenciados */}
                  {lead.diagnostics.length > 0 && (
                    <div className="space-y-1.5">
                      {lead.diagnostics.slice(0, 2).map((d) => (
                        <div
                          key={d.id}
                          className="rounded-lg border border-border/60 border-l-2 border-l-primary/70 bg-background/50 px-3 py-2 text-[11px]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-foreground">{d.category}</span>
                            <span className="shrink-0 text-[10px] text-muted-foreground">
                              {d.source} · {formatDateBr(d.analyzedAt)}
                            </span>
                          </div>
                          <p className="mt-0.5 text-muted-foreground">{d.evidence}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Serviços sugeridos */}
                  {lead.suggestedServices.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {lead.suggestedServices.map((srv) => (
                        <span
                          key={srv}
                          className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
                        >
                          {srv}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Rodapé de Ações */}
                  <div className="mt-auto flex flex-wrap items-center gap-1.5 border-t border-border/70 pt-3">
                    <button
                      type="button"
                      onClick={() => setDiagLead(lead)}
                      className="flex h-7 items-center gap-1 rounded-full border border-border bg-background px-2.5 text-[11px] font-medium hover:bg-accent"
                    >
                      <FileSearch className="size-3 text-muted-foreground" />
                      Diagnóstico
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraftLead(lead)}
                      className="flex h-7 items-center gap-1 rounded-full border border-border bg-background px-2.5 text-[11px] font-medium hover:bg-accent"
                    >
                      <Sparkles className="size-3 text-primary" />
                      Abordagem
                    </button>
                    {lead.status !== "convertido" ? (
                      <button
                        type="button"
                        onClick={() => convertLead(lead.id)}
                        className="pill-primary flex h-7 items-center gap-1 rounded-full bg-primary px-3 text-[11px] font-semibold text-primary-foreground hover:opacity-90"
                      >
                        Converter p/ CRM
                        <ArrowRight className="size-3" />
                      </button>
                    ) : (
                      onOpenCrm && (
                        <button
                          type="button"
                          onClick={onOpenCrm}
                          className="flex h-7 items-center gap-1 rounded-full border border-chart-1/40 bg-chart-1/10 px-3 text-[11px] font-semibold text-chart-1 hover:bg-chart-1/20"
                        >
                          Abrir no CRM
                          <ArrowRight className="size-3" />
                        </button>
                      )
                    )}
                    <button
                      type="button"
                      aria-label={`Arquivar ${lead.tradeName}`}
                      title="Arquivar lead"
                      onClick={() => archiveLead(lead.id)}
                      className="ml-auto flex h-7 items-center gap-1 rounded-full border border-border px-2 text-[11px] text-muted-foreground hover:border-destructive/40 hover:text-destructive"
                    >
                      <Archive className="size-3" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Visão em Tabela Compacta */}
      {viewMode === "tabela" && (
        <div className="ocean-card overflow-x-auto rounded-2xl border border-border">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-secondary/40 text-[11px] text-muted-foreground">
              <tr>
                <th className="px-3.5 py-2.5 font-semibold">Empresa / Segmento</th>
                <th className="px-3.5 py-2.5 font-semibold">Cidade / UF</th>
                <th className="px-3.5 py-2.5 font-semibold">Contato</th>
                <th className="px-3.5 py-2.5 font-semibold">Presença Digital</th>
                <th className="px-3.5 py-2.5 font-semibold">Score</th>
                <th className="px-3.5 py-2.5 font-semibold">Retorno</th>
                <th className="px-3.5 py-2.5 text-right font-semibold">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {filteredLeads.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                    Nenhum lead ativo encontrado para os filtros selecionados.
                  </td>
                </tr>
              ) : (
                filteredLeads.map((lead) => {
                  const scoreUi = getScoreBadgeClasses(lead.priority);
                  return (
                    <tr key={lead.id} className="hover:bg-accent/25">
                      <td className="px-3.5 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold">{lead.tradeName}</span>
                          {lead.status === "convertido" && (
                            <span className="rounded-full bg-chart-1/15 px-1.5 py-0.5 text-[10px] font-semibold text-chart-1">
                              CRM
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-muted-foreground">{lead.segment}</p>
                      </td>
                      <td className="px-3.5 py-3 text-muted-foreground">
                        {lead.city || "—"}
                        {lead.stateUf ? `/${lead.stateUf}` : ""}
                      </td>
                      <td className="px-3.5 py-3">
                        <p className="font-medium">{lead.contactName || "Não verificado"}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {lead.whatsapp || lead.email || "Sem contato"}
                        </p>
                      </td>
                      <td className="px-3.5 py-3 text-muted-foreground">
                        {DIGITAL_PRESENCE_LABELS[lead.digitalPresence]}
                      </td>
                      <td className="px-3.5 py-3">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${scoreUi.pill}`}
                        >
                          {lead.score}/100
                        </span>
                      </td>
                      <td className="px-3.5 py-3 tabular-nums text-muted-foreground">
                        {formatDateBr(lead.followUpDate)}
                      </td>
                      <td className="px-3.5 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDraftLead(lead)}
                            className="h-7 rounded-full border border-border px-2.5 text-[11px] hover:bg-accent"
                          >
                            Abordagem
                          </button>
                          {lead.status !== "convertido" ? (
                            <button
                              type="button"
                              onClick={() => convertLead(lead.id)}
                              className="h-7 rounded-full bg-primary px-2.5 text-[11px] font-semibold text-primary-foreground"
                            >
                              Converter
                            </button>
                          ) : (
                            onOpenCrm && (
                              <button
                                type="button"
                                onClick={onOpenCrm}
                                className="h-7 rounded-full border border-chart-1/40 px-2.5 text-[11px] font-medium text-chart-1"
                              >
                                CRM
                              </button>
                            )
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      <CreateProspectDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        owners={owners}
        services={state.services.map((s) => s.name)}
        onSubmit={(input) => {
          const res = addLead(input);
          if (res.ok) setNewOpen(false);
        }}
      />

      <ImportProspectsCsvDialog
        open={csvOpen}
        onOpenChange={setCsvOpen}
        onImport={(csv) => {
          importLeadsCsv(csv);
          setCsvOpen(false);
        }}
      />

      {diagLead && (
        <AddDiagnosticDialog
          lead={diagLead}
          onClose={() => setDiagLead(null)}
          onSubmit={(diag) => {
            addDiagnostic(diagLead.id, diag);
            setDiagLead(null);
          }}
        />
      )}

      {draftLead && (
        <Dialog open onOpenChange={(v) => !v && setDraftLead(null)}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Rascunho de abordagem · {draftLead.tradeName}</DialogTitle>
              <DialogDescription>
                Gerado com base nos diagnósticos registrados. Revise e copie antes de enviar.
              </DialogDescription>
            </DialogHeader>
            <textarea
              readOnly
              rows={7}
              value={generateOutreachDraft(draftLead)}
              className="w-full rounded-lg border border-border bg-sidebar p-3 text-xs leading-relaxed"
            />
            <DialogFooter>
              <button
                type="button"
                onClick={() => {
                  if (typeof navigator !== "undefined" && navigator.clipboard) {
                    void navigator.clipboard.writeText(generateOutreachDraft(draftLead));
                  }
                  toast.success("Rascunho copiado para a área de transferência");
                }}
                className="flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground"
              >
                <Copy className="size-3.5" />
                Copiar rascunho
              </button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

export function CrmComercialTab() {
  const { state, moveOpportunity, addOpportunityNote } = useAgencyCommercial();
  const [view, setView] = useState<"kanban" | "lista" | "calendario">("kanban");
  const [query, setQuery] = useState("");
  const [ownerFilter, setOwnerFilter] = useState("todos");
  const [hideEmptyCols, setHideEmptyCols] = useState(false);
  const [draggedOppId, setDraggedOppId] = useState<string | null>(null);
  const [dragOverStageId, setDragOverStageId] = useState<string | null>(null);
  const [selectedOpp, setSelectedOpp] = useState<AgencyOpportunity | null>(null);
  const [losingOpp, setLosingOpp] = useState<AgencyOpportunity | null>(null);
  const [lossReason, setLossReason] = useState("");

  const enabledStages = useMemo(
    () => state.stages.filter((s) => s.enabled).sort((a, b) => a.position - b.position),
    [state.stages],
  );
  const lostStage = useMemo(
    () => state.stages.find((s) => s.kind === "lost") ?? null,
    [state.stages],
  );
  const sellers = useMemo(
    () => Array.from(new Set(state.opportunities.map((o) => o.ownerName).filter(Boolean))).sort(),
    [state.opportunities],
  );

  const filteredOpps = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.opportunities.filter((o) => {
      if (ownerFilter !== "todos" && o.ownerName !== ownerFilter) return false;
      if (!q) return true;
      return (
        o.companyName.toLowerCase().includes(q) ||
        o.contactName.toLowerCase().includes(q) ||
        o.ownerName.toLowerCase().includes(q)
      );
    });
  }, [state.opportunities, query, ownerFilter]);

  const visibleStages = useMemo(() => {
    if (!hideEmptyCols) return enabledStages;
    const populated = enabledStages.filter((st) => filteredOpps.some((o) => o.stageId === st.id));
    return populated.length > 0 ? populated : enabledStages;
  }, [enabledStages, filteredOpps, hideEmptyCols]);

  const weightedForecast = useMemo(
    () =>
      filteredOpps.reduce(
        (sum, o) => sum + ((o.setupValueBrl + o.recurringValueBrl) * o.probability) / 100,
        0,
      ),
    [filteredOpps],
  );

  const advance = (opp: AgencyOpportunity) => {
    const prog = enabledStages.filter((s) => s.kind !== "lost");
    const idx = prog.findIndex((s) => s.id === opp.stageId);
    const next = idx >= 0 ? prog[idx + 1] : undefined;
    if (next) moveOpportunity(opp.id, next.id);
  };

  const handleStageSelect = (opp: AgencyOpportunity, targetStageId: string) => {
    if (targetStageId === opp.stageId) return;
    if (lostStage && targetStageId === lostStage.id) {
      setLosingOpp(opp);
      return;
    }
    moveOpportunity(opp.id, targetStageId);
  };

  return (
    <div className="space-y-4">
      <div className="ocean-card flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-border p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-full border border-border bg-sidebar p-0.5 text-xs">
            {(
              [
                ["kanban", "Kanban", Kanban],
                ["lista", "Lista", List],
                ["calendario", "Calendário", CalendarDays],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setView(id)}
                className={`flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium ${
                  view === id
                    ? "pill-primary bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon className="size-3.5" />
                {label}
              </button>
            ))}
          </div>

          <span className="rounded-full border border-border/70 bg-secondary/40 px-3 py-1 text-[11px] text-muted-foreground">
            Previsão ponderada:{" "}
            <strong className="font-semibold text-success tabular-nums">
              {brl(weightedForecast)}
            </strong>
          </span>

          {view === "kanban" && (
            <button
              type="button"
              onClick={() => setHideEmptyCols((v) => !v)}
              className={`h-7 rounded-full border px-3 text-[11px] font-medium transition-colors ${
                hideEmptyCols
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-border bg-background text-muted-foreground hover:text-foreground"
              }`}
            >
              {hideEmptyCols ? "Mostrar todas etapas" : "Ocultar etapas vazias"}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filtrar vendedor"
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(e.target.value)}
            className="h-8 rounded-full border border-border bg-background px-3 text-xs"
          >
            <option value="todos">Todos vendedores</option>
            {sellers.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <div className="relative min-w-[240px]">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar empresa, contato ou vendedor…"
              className="h-8 w-full rounded-full border border-border bg-background pr-3 pl-8 text-xs outline-hidden focus:border-ring"
            />
          </div>
        </div>
      </div>

      {view === "kanban" && (
        <div className="overflow-x-auto pb-3">
          <div
            className="grid gap-3"
            style={{
              minWidth: `${Math.max(visibleStages.length * 255, 760)}px`,
              gridTemplateColumns: `repeat(${visibleStages.length}, minmax(0, 1fr))`,
            }}
          >
            {visibleStages.map((stage) => {
              const items = filteredOpps.filter((o) => o.stageId === stage.id);
              const colMrr = items.reduce((s, o) => s + o.recurringValueBrl, 0);
              const isDropTarget = dragOverStageId === stage.id;
              return (
                <div
                  key={stage.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverStageId !== stage.id) setDragOverStageId(stage.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverStageId === stage.id) setDragOverStageId(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const oppId = draggedOppId || e.dataTransfer.getData("text/plain");
                    setDraggedOppId(null);
                    setDragOverStageId(null);
                    const opp = state.opportunities.find((x) => x.id === oppId);
                    if (opp) handleStageSelect(opp, stage.id);
                  }}
                  className={`rounded-2xl border p-3 transition-colors ${
                    isDropTarget ? "border-primary bg-primary/10" : "border-border bg-sidebar/70"
                  }`}
                >
                  <div className="mb-2.5 border-b border-border/60 pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="truncate text-xs font-semibold">{stage.name}</h3>
                      <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold tabular-nums">
                        {items.length}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[10px] tabular-nums text-muted-foreground">
                      {colMrr > 0 ? `${brl(colMrr)}/mês` : "Sem MRR na etapa"}
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    {items.map((o) => (
                      <div
                        key={o.id}
                        draggable
                        onDragStart={(e) => {
                          setDraggedOppId(o.id);
                          e.dataTransfer.setData("text/plain", o.id);
                        }}
                        onDragEnd={() => {
                          setDraggedOppId(null);
                          setDragOverStageId(null);
                        }}
                        className="ocean-card cursor-grab space-y-2 rounded-xl border border-border p-3 text-xs transition-all hover:border-primary/40 active:cursor-grabbing"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedOpp(o)}
                            className="text-left font-semibold leading-snug hover:text-primary"
                          >
                            {o.companyName}
                          </button>
                          <span className="shrink-0 rounded-full bg-secondary px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-muted-foreground">
                            {o.probability}%
                          </span>
                        </div>

                        <p className="text-[11px] text-muted-foreground">
                          {o.contactName} · {o.ownerName}
                        </p>

                        <div className="rounded-lg bg-secondary/35 px-2.5 py-1.5 text-[11px]">
                          <p className="font-semibold tabular-nums text-foreground">
                            {brl(o.recurringValueBrl)}/mês
                            {o.setupValueBrl > 0 && (
                              <span className="font-normal text-muted-foreground">
                                {" "}
                                + {brl(o.setupValueBrl)} imp.
                              </span>
                            )}
                          </p>
                          <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-secondary">
                            <div
                              className="h-full rounded-full bg-chart-1"
                              style={{ width: `${Math.min(100, o.probability)}%` }}
                            />
                          </div>
                        </div>

                        {o.nextAction.trim() ? (
                          <p className="truncate text-[10px] text-muted-foreground">
                            Próx.: <span className="text-foreground">{o.nextAction}</span>
                          </p>
                        ) : (
                          stage.kind === "open" && (
                            <p className="flex items-center gap-1 rounded bg-warning/15 px-1.5 py-0.5 text-[10px] text-warning">
                              <AlertTriangle className="size-3" />
                              Sem próxima ação
                            </p>
                          )
                        )}

                        <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                          <span>Prev. {formatDateBr(o.expectedCloseDate)}</span>
                          <select
                            aria-label={`Mover etapa de ${o.companyName}`}
                            value={o.stageId}
                            onChange={(e) => handleStageSelect(o, e.target.value)}
                            className="h-6 max-w-[115px] rounded-full border border-border bg-background px-2 text-[10px] text-foreground"
                          >
                            {enabledStages.map((st) => (
                              <option key={st.id} value={st.id}>
                                {st.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        {stage.kind === "open" && (
                          <div className="flex items-center justify-between border-t border-border/60 pt-2">
                            {lostStage && (
                              <button
                                type="button"
                                aria-label="Marcar venda perdida"
                                title="Marcar venda perdida"
                                onClick={() => setLosingOpp(o)}
                                className="text-muted-foreground hover:text-destructive"
                              >
                                <XCircle className="size-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => advance(o)}
                              className="ml-auto flex items-center gap-0.5 text-[11px] font-semibold text-primary hover:underline"
                            >
                              Avançar
                              <ChevronRight className="size-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                    {items.length === 0 && (
                      <p className="rounded-xl border border-dashed border-border/70 p-4 text-center text-[11px] text-muted-foreground">
                        Arraste um card para cá
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {view === "lista" && (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="divide-y divide-border text-xs">
            {filteredOpps.map((o) => {
              const st = state.stages.find((s) => s.id === o.stageId);
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => setSelectedOpp(o)}
                  className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 text-left hover:bg-accent md:grid-cols-[minmax(0,1.4fr)_150px_130px_150px_90px]"
                >
                  <div>
                    <p className="font-semibold">{o.companyName}</p>
                    <p className="text-muted-foreground">
                      {o.contactName} · {o.ownerName}
                    </p>
                  </div>
                  <span className="hidden rounded-full bg-secondary px-2 py-0.5 text-center md:inline-block">
                    {st?.name ?? "—"}
                  </span>
                  <span className="hidden tabular-nums md:block">
                    Prev. {formatDateBr(o.expectedCloseDate)}
                  </span>
                  <span className="text-right font-semibold tabular-nums">
                    {brl(o.recurringValueBrl)}/mês
                  </span>
                  <span className="hidden text-right text-success md:block">{o.probability}%</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {view === "calendario" && (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="border-b border-border px-4 py-2.5 text-xs font-semibold">
            Agenda de fechamentos e próximas ações (ordem cronológica)
          </div>
          <div className="divide-y divide-border text-xs">
            {[...filteredOpps]
              .sort((a, b) => a.expectedCloseDate.localeCompare(b.expectedCloseDate))
              .map((o) => (
                <div
                  key={o.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
                >
                  <div>
                    <p className="font-semibold">
                      {formatDateBr(o.expectedCloseDate)} · {o.companyName}
                    </p>
                    <p className="text-muted-foreground">
                      Próxima ação: {o.nextAction || "Não definida"} · Resp.: {o.ownerName}
                    </p>
                  </div>
                  <span className="font-semibold tabular-nums text-primary">
                    {brl(o.setupValueBrl)} + {brl(o.recurringValueBrl)}/mês
                  </span>
                </div>
              ))}
          </div>
        </div>
      )}

      {selectedOpp && (
        <OpportunityDetailDialog
          opp={state.opportunities.find((o) => o.id === selectedOpp.id) ?? selectedOpp}
          activities={state.activities.filter((a) => a.opportunityId === selectedOpp.id)}
          onClose={() => setSelectedOpp(null)}
          onAddNote={(content, nextAction) =>
            addOpportunityNote(selectedOpp.id, content, nextAction)
          }
        />
      )}

      {losingOpp && lostStage && (
        <Dialog open onOpenChange={(v) => !v && setLosingOpp(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Registrar venda perdida · {losingOpp.companyName}</DialogTitle>
              <DialogDescription>
                Informe o motivo obrigatório de perda para análise comercial (Seção 8).
              </DialogDescription>
            </DialogHeader>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const res = moveOpportunity(losingOpp.id, lostStage.id, lossReason);
                if (res.ok) {
                  setLossReason("");
                  setLosingOpp(null);
                }
              }}
              className="space-y-3 py-2"
            >
              <input
                required
                value={lossReason}
                onChange={(e) => setLossReason(e.target.value)}
                placeholder="Ex.: Orçamento fora do momento, fechou com concorrente…"
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
              />
              <DialogFooter>
                <button
                  type="button"
                  onClick={() => setLosingOpp(null)}
                  className="h-9 rounded-lg border border-border px-4 text-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-destructive px-4 text-sm font-medium text-destructive-foreground"
                >
                  Confirmar perda
                </button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function OpportunityDetailDialog({
  opp,
  activities,
  onClose,
  onAddNote,
}: {
  opp: AgencyOpportunity;
  activities: { id: string; actorName: string; content: string; createdAt: string }[];
  onClose: () => void;
  onAddNote: (content: string, nextAction?: string) => void;
}) {
  const [note, setNote] = useState("");
  const [nextAction, setNextAction] = useState(opp.nextAction);

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{opp.companyName}</DialogTitle>
          <DialogDescription>
            {opp.contactName} · Resp.: {opp.ownerName} · Previsão{" "}
            {formatDateBr(opp.expectedCloseDate)}
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!note.trim()) return;
            onAddNote(note, nextAction);
            setNote("");
          }}
          className="space-y-2.5"
        >
          <input
            value={nextAction}
            onChange={(e) => setNextAction(e.target.value)}
            placeholder="Próxima ação combinada"
            className="h-9 w-full rounded-md border border-border bg-card px-3 text-xs"
          />
          <div className="flex gap-2">
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Registrar contato, reunião ou nota…"
              className="h-9 flex-1 rounded-md border border-border bg-card px-3 text-xs"
            />
            <button
              type="submit"
              className="h-9 rounded-md bg-primary px-3 text-xs font-semibold text-primary-foreground"
            >
              Salvar
            </button>
          </div>
        </form>
        <div className="space-y-2 pt-2">
          {activities.map((a) => (
            <div key={a.id} className="rounded-lg border border-border bg-sidebar p-3 text-xs">
              <p>{a.content}</p>
              <p className="mt-1 text-[10px] text-muted-foreground">
                {a.actorName} · {formatDateBr(a.createdAt, true)}
              </p>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CreateProspectDialog({
  open,
  onOpenChange,
  owners,
  services,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  owners: string[];
  services: string[];
  onSubmit: (input: Parameters<ReturnType<typeof useAgencyCommercial>["addLead"]>[0]) => void;
}) {
  const [companyName, setCompanyName] = useState("");
  const [segment, setSegment] = useState("Clínicas e Saúde");
  const [city, setCity] = useState("São Paulo");
  const [stateUf, setStateUf] = useState("SP");
  const [contactName, setContactName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");
  const [digitalPresence, setDigitalPresence] = useState<DigitalPresenceStatus>("sem_site");
  const [ownerName, setOwnerName] = useState(owners[0] ?? "Marina Costa");
  const [suggestedService, setSuggestedService] = useState(services[0] ?? "");
  const [nextAction, setNextAction] = useState("Enviar diagnóstico inicial");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Cadastrar lead de prospecção</DialogTitle>
          <DialogDescription>
            Verificação automática de duplicidade e cálculo de pontuação (0–100).
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit({
              companyName,
              tradeName: companyName,
              legalName: "",
              cnpj: "",
              segment,
              city,
              stateUf,
              address: "",
              phone: "",
              whatsapp,
              email,
              website: "",
              instagram: "",
              googleProfile: "Não verificado",
              contactName,
              source: "Cadastro manual",
              ownerName,
              digitalPresence,
              suggestedServices: suggestedService ? [suggestedService] : [],
              nextAction,
              followUpDate: new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10),
              notes: "",
            });
            setCompanyName("");
            setContactName("");
            setWhatsapp("");
            setEmail("");
          }}
          className="grid gap-2.5 py-2 sm:grid-cols-2"
        >
          <input
            required
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            placeholder="Nome da empresa *"
            className="h-9 rounded-md border border-border bg-card px-3 text-xs sm:col-span-2"
          />
          <input
            value={segment}
            onChange={(e) => setSegment(e.target.value)}
            placeholder="Segmento"
            className="h-9 rounded-md border border-border bg-card px-3 text-xs"
          />
          <div className="grid grid-cols-[1fr_64px] gap-1.5">
            <input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Cidade"
              className="h-9 rounded-md border border-border bg-card px-3 text-xs"
            />
            <input
              maxLength={2}
              value={stateUf}
              onChange={(e) => setStateUf(e.target.value.toUpperCase())}
              placeholder="UF"
              className="h-9 rounded-md border border-border bg-card px-2 text-center text-xs"
            />
          </div>
          <input
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            placeholder="Contato comercial"
            className="h-9 rounded-md border border-border bg-card px-3 text-xs"
          />
          <input
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
            placeholder="WhatsApp comercial"
            className="h-9 rounded-md border border-border bg-card px-3 text-xs"
          />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="E-mail comercial"
            className="h-9 rounded-md border border-border bg-card px-3 text-xs"
          />
          <select
            value={digitalPresence}
            onChange={(e) => setDigitalPresence(e.target.value as DigitalPresenceStatus)}
            className="h-9 rounded-md border border-border bg-card px-2 text-xs"
          >
            {(Object.keys(DIGITAL_PRESENCE_LABELS) as DigitalPresenceStatus[]).map((k) => (
              <option key={k} value={k}>
                {DIGITAL_PRESENCE_LABELS[k]}
              </option>
            ))}
          </select>
          <select
            value={ownerName}
            onChange={(e) => setOwnerName(e.target.value)}
            className="h-9 rounded-md border border-border bg-card px-2 text-xs"
          >
            {owners.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
          <select
            value={suggestedService}
            onChange={(e) => setSuggestedService(e.target.value)}
            className="h-9 rounded-md border border-border bg-card px-2 text-xs"
          >
            {services.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <input
            value={nextAction}
            onChange={(e) => setNextAction(e.target.value)}
            placeholder="Próxima ação"
            className="h-9 rounded-md border border-border bg-card px-3 text-xs sm:col-span-2"
          />
          <DialogFooter className="sm:col-span-2">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-9 rounded-lg border border-border px-4 text-xs"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="h-9 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground"
            >
              Cadastrar lead
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ImportProspectsCsvDialog({
  open,
  onOpenChange,
  onImport,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onImport: (csv: string) => void;
}) {
  const [csv, setCsv] = useState(
    "empresa,segmento,cidade,uf,contato,whatsapp,email\nClínica Bem Viver,Saúde,Campinas,SP,Dr. Ricardo,19991112233,contato@bemviver.com.br",
  );
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Importar leads via CSV</DialogTitle>
          <DialogDescription>
            Colunas: <code>empresa,segmento,cidade,uf,contato,whatsapp,email</code>
          </DialogDescription>
        </DialogHeader>
        <textarea
          rows={5}
          value={csv}
          onChange={(e) => setCsv(e.target.value)}
          className="w-full rounded-md border border-border bg-card p-3 font-mono text-xs"
        />
        <DialogFooter>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="h-9 rounded-lg border border-border px-4 text-xs"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => onImport(csv)}
            className="h-9 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground"
          >
            Importar
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AddDiagnosticDialog({
  lead,
  onClose,
  onSubmit,
}: {
  lead: ProspectLead;
  onClose: () => void;
  onSubmit: (diag: Omit<LeadDiagnostic, "id">) => void;
}) {
  const [category, setCategory] = useState<LeadDiagnostic["category"]>("Ausência de site");
  const [evidence, setEvidence] = useState("");
  const [source, setSource] = useState("Google Business Profile");

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Diagnóstico comercial · {lead.tradeName}</DialogTitle>
          <DialogDescription>
            Registre evidência verificável e fonte consultada (atualiza a pontuação do lead).
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit({
              category,
              evidence,
              source,
              analyzedAt: new Date().toISOString().slice(0, 10),
            });
          }}
          className="space-y-3 py-2"
        >
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as LeadDiagnostic["category"])}
            className="h-9 w-full rounded-md border border-border bg-card px-2.5 text-xs"
          >
            {DIAGNOSTIC_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            required
            value={source}
            onChange={(e) => setSource(e.target.value)}
            placeholder="Fonte consultada *"
            className="h-9 w-full rounded-md border border-border bg-card px-3 text-xs"
          />
          <textarea
            required
            rows={3}
            value={evidence}
            onChange={(e) => setEvidence(e.target.value)}
            placeholder="Evidência observada *"
            className="w-full rounded-md border border-border bg-card p-3 text-xs"
          />
          <DialogFooter>
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-lg border border-border px-4 text-xs"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="h-9 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground"
            >
              Registrar diagnóstico
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
