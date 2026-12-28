import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Eye,
  EyeOff,
  FileText,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Smile,
  TrendingUp,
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
import { useAgencyOpsStage } from "@/lib/agency-os/operations/AgencyOpsStageContext";
import { useAgencyRelationship } from "@/lib/agency-os/relationship/AgencyRelationshipContext";
import {
  calculateNpsSummary,
  evaluateClientHealth,
  EXPANSION_STAGE_LABELS,
  RENEWAL_STATUS_LABELS,
  REQUEST_KIND_LABELS,
  REQUEST_STATUS_LABELS,
} from "@/lib/agency-os/relationship/store";
import type {
  ActionPlanStatus,
  ClientRequestItem,
  ClientRequestKind,
  ClientRequestPriority,
  ClientRequestStatus,
  ContractRenewalItem,
  ExpansionStage,
  MeetingStatus,
  RenewalStatus,
} from "@/lib/agency-os/relationship/types";
import { formatDateBr } from "@/lib/agency-os/store";
import { brl } from "@/lib/mock-data";

function clientInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 2 || p === name.trim().split(/\s+/)[0]);
  if (parts.length === 0) return "CL";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

function daysUntilRef(isoDate: string, referenceDate = "2026-12-27"): number | null {
  const target = new Date(`${isoDate}T12:00:00Z`).getTime();
  const ref = new Date(`${referenceDate}T12:00:00Z`).getTime();
  if (Number.isNaN(target) || Number.isNaN(ref)) return null;
  return Math.round((target - ref) / 86_400_000);
}

const PRIORITY_BADGE_STYLES: Record<ClientRequestPriority, { label: string; className: string }> = {
  urgente: { label: "Urgente", className: "bg-destructive/20 text-destructive" },
  alta: { label: "Alta", className: "bg-destructive/15 text-destructive" },
  media: { label: "Média", className: "bg-warning/15 text-warning" },
  baixa: { label: "Baixa", className: "bg-secondary text-muted-foreground" },
};

export function RetencaoAtencaoTab({
  onOpenPortal,
}: {
  onOpenPortal?: (clientName: string) => void;
}) {
  const {
    state,
    addMeeting,
    setMeetingStatus,
    addActionPlan,
    setActionPlanStatus,
    generateOperationalTaskForClient,
  } = useAgencyRelationship();
  const { state: commercial } = useAgencyCommercial();
  const { state: ops } = useAgencyOpsStage();
  const { state: finance } = useAgencyFinance();

  const [meetingOpen, setMeetingOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [healthFilter, setHealthFilter] = useState<"todos" | "critico" | "atencao" | "saudavel">(
    "todos",
  );

  const clientNames = useMemo(() => {
    const set = new Set<string>();
    for (const c of commercial.contracts) set.add(c.clientName);
    for (const m of state.meetings) set.add(m.clientName);
    for (const s of state.surveys) set.add(s.clientName);
    for (const r of state.renewals) set.add(r.clientName);
    return Array.from(set);
  }, [commercial.contracts, state.meetings, state.surveys, state.renewals]);

  const healthList = useMemo(
    () =>
      evaluateClientHealth({
        clientNames,
        referenceDate: "2026-12-27",
        relationship: state,
        tasks: ops.tasks,
        receivables: finance.receivables,
        contracts: commercial.contracts,
      }),
    [clientNames, state, ops.tasks, finance.receivables, commercial.contracts],
  );

  const healthCounts = useMemo(
    () => ({
      todos: healthList.length,
      critico: healthList.filter((h) => h.healthLevel === "critico").length,
      atencao: healthList.filter((h) => h.healthLevel === "atencao").length,
      saudavel: healthList.filter((h) => h.healthLevel === "saudavel").length,
    }),
    [healthList],
  );

  const filteredHealthList = useMemo(
    () =>
      healthFilter === "todos"
        ? healthList
        : healthList.filter((h) => h.healthLevel === healthFilter),
    [healthList, healthFilter],
  );

  return (
    <div className="space-y-6">
      {/* Motor de Atenção ao Vivo */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold">Indicadores de saúde e atenção por cliente</h3>
            <p className="text-xs text-muted-foreground">
              Monitora entregas atrasadas, reclamações abertas, pagamentos vencidos, vencimento de
              contrato, NPS detrator, ausência de reuniões e solicitações sem resposta.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 rounded-full border border-border bg-card/80 p-1">
            {(
              [
                { id: "todos", label: `Todos (${healthCounts.todos})` },
                { id: "critico", label: `Crítico (${healthCounts.critico})` },
                { id: "atencao", label: `Atenção (${healthCounts.atencao})` },
                { id: "saudavel", label: `Saudável (${healthCounts.saudavel})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setHealthFilter(opt.id)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  healthFilter === opt.id
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 lg:grid-cols-3">
          {filteredHealthList.map((h) => {
            const taskKey = `attention:${h.clientName}:2026-12`;
            const alreadyGenerated = state.generatedAttentionTaskKeys.includes(taskKey);
            const visibleSignals = h.signals.slice(0, 3);
            const hiddenSignalsCount = Math.max(0, h.signals.length - visibleSignals.length);
            const scoreBarColor =
              h.healthLevel === "critico"
                ? "bg-destructive"
                : h.healthLevel === "atencao"
                  ? "bg-warning"
                  : "bg-success";

            return (
              <div
                key={h.clientName}
                className="ocean-card flex flex-col justify-between space-y-3 rounded-2xl p-4 text-xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-secondary/70 text-[11px] font-bold text-foreground">
                        {clientInitials(h.clientName)}
                      </span>
                      <div className="min-w-0">
                        <h4 className="truncate text-sm font-semibold">{h.clientName}</h4>
                        <p className="text-[11px] text-muted-foreground">
                          NPS atual:{" "}
                          {h.latestNps !== undefined ? `${h.latestNps}/10` : "Sem resposta"}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                        h.healthLevel === "critico"
                          ? "bg-destructive/15 text-destructive"
                          : h.healthLevel === "atencao"
                            ? "bg-warning/15 text-warning"
                            : "bg-success/15 text-success"
                      }`}
                    >
                      Saúde {h.healthScore}%
                    </span>
                  </div>

                  {/* Barra de saúde */}
                  <div className="mt-3 space-y-1">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                      <div
                        className={`h-full rounded-full transition-all ${scoreBarColor}`}
                        style={{ width: `${Math.max(h.healthScore, 4)}%` }}
                      />
                    </div>
                  </div>

                  {h.signals.length === 0 ? (
                    <div className="mt-3 flex items-center gap-1.5 rounded-lg bg-success/10 p-2.5 text-[11px] text-success">
                      <CheckCircle2 className="size-3.5 shrink-0" />
                      <span>Operação saudável · nenhum sinal de risco detectado.</span>
                    </div>
                  ) : (
                    <div className="mt-3 space-y-1.5">
                      {visibleSignals.map((sig) => (
                        <div
                          key={sig.code}
                          className={`flex items-start gap-1.5 rounded-lg p-2 text-[11px] ${
                            sig.severity === "alta"
                              ? "bg-destructive/10 text-destructive"
                              : "bg-warning/10 text-warning"
                          }`}
                        >
                          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                          <div className="min-w-0">
                            <p className="font-semibold leading-tight">{sig.label}</p>
                            <p className="mt-0.5 leading-snug opacity-90">{sig.detail}</p>
                          </div>
                        </div>
                      ))}
                      {hiddenSignalsCount > 0 && (
                        <p className="px-1 text-[11px] font-medium text-muted-foreground">
                          +{hiddenSignalsCount} sinal(is) adicional(is):{" "}
                          {h.signals
                            .slice(3)
                            .map((s) => s.label)
                            .join(", ")}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  {onOpenPortal && (
                    <button
                      type="button"
                      onClick={() => onOpenPortal(h.clientName)}
                      className="inline-flex h-8 shrink-0 items-center justify-center gap-1 rounded-full border border-border bg-background/70 px-3 text-[11px] font-medium text-foreground transition-colors hover:bg-accent"
                    >
                      <ShieldCheck className="size-3.5 text-chart-1" />
                      Portal
                    </button>
                  )}
                  {h.signals.length > 0 && (
                    <button
                      type="button"
                      disabled={alreadyGenerated}
                      onClick={() =>
                        generateOperationalTaskForClient({
                          key: taskKey,
                          clientName: h.clientName,
                          title: `Ação de retenção · ${h.clientName}`,
                          description: `Sinais detectados: ${h.signals.map((s) => s.label).join(", ")}.`,
                          assigneeName: "Marina Costa",
                        })
                      }
                      className="flex h-8 flex-1 items-center justify-center gap-1.5 rounded-full border border-border bg-background/70 px-3 text-[11px] font-medium hover:bg-accent disabled:opacity-50"
                    >
                      <ClipboardList className="size-3.5 text-primary" />
                      {alreadyGenerated ? "Tarefa de retenção criada" : "Gerar tarefa de retenção"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {filteredHealthList.length === 0 && (
          <div className="ocean-card rounded-2xl p-6 text-center text-xs text-muted-foreground">
            Nenhum cliente encontrado para o filtro de saúde selecionado.
          </div>
        )}
      </div>

      {/* Reuniões + Planos de Ação */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="ocean-card space-y-3 rounded-2xl p-4 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <CalendarDays className="size-4 text-primary" />
              <h4 className="text-sm font-semibold">Reuniões ({state.meetings.length})</h4>
            </div>
            <button
              type="button"
              onClick={() => setMeetingOpen(true)}
              className="pill-primary inline-flex h-7 items-center gap-1 rounded-full bg-primary px-3 text-[11px] font-semibold text-primary-foreground"
            >
              <Plus className="size-3" />
              Registrar reunião
            </button>
          </div>
          <div className="divide-y divide-border">
            {state.meetings.map((m) => (
              <div key={m.id} className="space-y-1.5 py-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">
                      {m.clientName} · {m.title}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {formatDateBr(m.meetingDate)} · Resp.: {m.ownerName}
                    </p>
                  </div>
                  <select
                    aria-label={`Status reunião ${m.title}`}
                    value={m.status}
                    onChange={(e) => setMeetingStatus(m.id, e.target.value as MeetingStatus)}
                    className="h-7 rounded-full border border-border bg-background px-2 text-[11px]"
                  >
                    <option value="agendada">Agendada</option>
                    <option value="realizada">Realizada</option>
                    <option value="cancelada">Cancelada</option>
                  </select>
                </div>
                <p className="text-muted-foreground">{m.summary}</p>
                {m.nextSteps && (
                  <p className="text-[11px]">
                    <strong>Próximos passos:</strong> {m.nextSteps}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="ocean-card space-y-3 rounded-2xl p-4 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <ClipboardList className="size-4 text-primary" />
              <h4 className="text-sm font-semibold">
                Planos de ação de retenção ({state.actionPlans.length})
              </h4>
            </div>
            <button
              type="button"
              onClick={() => setPlanOpen(true)}
              className="pill-primary inline-flex h-7 items-center gap-1 rounded-full bg-primary px-3 text-[11px] font-semibold text-primary-foreground"
            >
              <Plus className="size-3" />
              Novo plano
            </button>
          </div>
          <div className="divide-y divide-border">
            {state.actionPlans.map((p) => (
              <div key={p.id} className="space-y-1.5 py-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{p.clientName}</p>
                    <p className="text-[11px] text-warning">{p.triggerReason}</p>
                  </div>
                  <select
                    aria-label={`Status plano ${p.clientName}`}
                    value={p.status}
                    onChange={(e) => setActionPlanStatus(p.id, e.target.value as ActionPlanStatus)}
                    className="h-7 rounded-full border border-border bg-background px-2 text-[11px]"
                  >
                    <option value="aberto">Aberto</option>
                    <option value="em_execucao">Em execução</option>
                    <option value="concluido">Concluído</option>
                  </select>
                </div>
                <p className="text-muted-foreground">{p.actionSummary}</p>
                <p className="text-[11px] text-muted-foreground">
                  Resp.: {p.ownerName} · Prazo: {formatDateBr(p.dueDate)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <NewMeetingDialog
        open={meetingOpen}
        onOpenChange={setMeetingOpen}
        clientNames={clientNames}
        onCreate={(payload) => {
          addMeeting(payload);
          setMeetingOpen(false);
        }}
      />

      <NewActionPlanDialog
        open={planOpen}
        onOpenChange={setPlanOpen}
        clientNames={clientNames}
        onCreate={(payload) => {
          addActionPlan(payload);
          setPlanOpen(false);
        }}
      />
    </div>
  );
}

export function SatisfacaoSolicitacoesTab() {
  const { state, addSurvey, addRequest, respondRequest } = useAgencyRelationship();
  const [surveyOpen, setSurveyOpen] = useState(false);
  const [reqOpen, setReqOpen] = useState(false);
  const [replyTarget, setReplyTarget] = useState<ClientRequestItem | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("todos");
  const [reqSearch, setReqSearch] = useState("");

  const nps = useMemo(() => calculateNpsSummary(state.surveys), [state.surveys]);
  const totalSurveys = state.surveys.length;
  const promoterPct = totalSurveys > 0 ? Math.round((nps.promoters / totalSurveys) * 100) : 0;
  const neutralPct = totalSurveys > 0 ? Math.round((nps.neutrals / totalSurveys) * 100) : 0;
  const detractorPct = totalSurveys > 0 ? Math.round((nps.detractors / totalSurveys) * 100) : 0;

  const clientNames = useMemo(
    () =>
      Array.from(
        new Set([
          "Clínica Vida Plena",
          "Construtora Alicerce",
          "Farmácia Bem Estar",
          ...state.surveys.map((s) => s.clientName),
        ]),
      ),
    [state.surveys],
  );

  const filteredRequests = state.requests.filter((r) => {
    if (statusFilter !== "todos" && r.status !== statusFilter) return false;
    if (reqSearch.trim()) {
      const q = reqSearch.trim().toLowerCase();
      return (
        r.clientName.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.assigneeName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Barra visual de distribuição NPS */}
      <div className="ocean-card rounded-2xl p-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold">Distribuição de Satisfação (NPS)</p>
            <p className="text-[11px] text-muted-foreground">
              Índice {nps.npsIndex} · Média {nps.avgScore}/10 em {totalSurveys} resposta(s)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] tabular-nums">
            <span className="inline-flex items-center gap-1.5 font-medium text-success">
              <span className="size-2 rounded-full bg-success" />
              Promotores (9–10): {nps.promoters} ({promoterPct}%)
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-muted-foreground">
              <span className="size-2 rounded-full bg-chart-1" />
              Neutros (7–8): {nps.neutrals} ({neutralPct}%)
            </span>
            <span className="inline-flex items-center gap-1.5 font-medium text-destructive">
              <span className="size-2 rounded-full bg-destructive" />
              Detratores (0–6): {nps.detractors} ({detractorPct}%)
            </span>
          </div>
        </div>
        <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-secondary">
          {promoterPct > 0 && (
            <div
              className="h-full bg-success transition-all"
              style={{ width: `${promoterPct}%` }}
            />
          )}
          {neutralPct > 0 && (
            <div className="h-full bg-chart-1 transition-all" style={{ width: `${neutralPct}%` }} />
          )}
          {detractorPct > 0 && (
            <div
              className="h-full bg-destructive transition-all"
              style={{ width: `${detractorPct}%` }}
            />
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Pesquisas NPS */}
        <div className="ocean-card space-y-3 rounded-2xl p-4 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Smile className="size-4 text-primary" />
              <h4 className="text-sm font-semibold">
                Pesquisas de satisfação ({state.surveys.length})
              </h4>
            </div>
            <button
              type="button"
              onClick={() => setSurveyOpen(true)}
              className="pill-primary inline-flex h-7 items-center gap-1 rounded-full bg-primary px-3 text-[11px] font-semibold text-primary-foreground"
            >
              <Plus className="size-3" />
              Registrar NPS
            </button>
          </div>
          <div className="divide-y divide-border">
            {state.surveys.map((s) => (
              <div key={s.id} className="space-y-1 py-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">{s.clientName}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {s.respondentName} · {formatDateBr(s.surveyDate)}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold tabular-nums ${
                      s.classification === "promotor"
                        ? "bg-success/15 text-success"
                        : s.classification === "detrator"
                          ? "bg-destructive/15 text-destructive"
                          : "bg-secondary text-foreground"
                    }`}
                  >
                    {s.npsScore}/10 · {s.classification}
                  </span>
                </div>
                <p className="text-muted-foreground">{s.comment}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Solicitações e Reclamações */}
        <div className="ocean-card space-y-3 rounded-2xl p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <MessageSquare className="size-4 text-primary" />
              <h4 className="text-sm font-semibold">
                Solicitações & Reclamações ({filteredRequests.length})
              </h4>
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label="Filtrar status solicitações"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-7 rounded-full border border-border bg-background px-2.5 text-[11px]"
              >
                <option value="todos">Todos</option>
                {(Object.keys(REQUEST_STATUS_LABELS) as ClientRequestStatus[]).map((st) => (
                  <option key={st} value={st}>
                    {REQUEST_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setReqOpen(true)}
                className="pill-primary inline-flex h-7 items-center gap-1 rounded-full bg-primary px-3 text-[11px] font-semibold text-primary-foreground"
              >
                <Plus className="size-3" />
                Nova
              </button>
            </div>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={reqSearch}
              onChange={(e) => setReqSearch(e.target.value)}
              placeholder="Buscar cliente, título ou responsável..."
              className="h-8 w-full rounded-full border border-border bg-background/70 pr-3 pl-8 text-[11px] placeholder:text-muted-foreground focus:border-primary/60 focus:outline-none"
            />
          </div>

          <div className="divide-y divide-border">
            {filteredRequests.map((req) => {
              const prio = PRIORITY_BADGE_STYLES[req.priority];
              return (
                <div key={req.id} className="space-y-1.5 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            req.kind === "reclamacao"
                              ? "bg-destructive/15 text-destructive"
                              : "bg-secondary text-foreground"
                          }`}
                        >
                          {REQUEST_KIND_LABELS[req.kind]}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${prio.className}`}
                        >
                          Prioridade {prio.label}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          via {req.openedFrom === "portal" ? "Portal do Cliente" : "Agência"}
                        </span>
                      </div>
                      <p className="mt-1 font-semibold">
                        {req.clientName} · {req.title}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium">
                      {REQUEST_STATUS_LABELS[req.status]}
                    </span>
                  </div>
                  <p className="text-muted-foreground">{req.description}</p>
                  {req.responseNote && (
                    <p className="rounded bg-secondary/50 p-2 text-[11px]">
                      <strong>Retorno:</strong> {req.responseNote}
                    </p>
                  )}
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[10px] text-muted-foreground">
                      Resp.: {req.assigneeName} · {formatDateBr(req.createdAt)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setReplyTarget(req)}
                      className="h-7 rounded-full border border-border px-2.5 text-[11px] font-medium hover:bg-accent"
                    >
                      Responder / Atualizar
                    </button>
                  </div>
                </div>
              );
            })}
            {filteredRequests.length === 0 && (
              <p className="py-6 text-center text-muted-foreground">
                Nenhuma solicitação encontrada para os filtros aplicados.
              </p>
            )}
          </div>
        </div>
      </div>

      <NewSurveyDialog
        open={surveyOpen}
        onOpenChange={setSurveyOpen}
        clientNames={clientNames}
        onCreate={(payload) => {
          const res = addSurvey(payload);
          if (res.ok) setSurveyOpen(false);
        }}
      />

      <NewRequestDialog
        open={reqOpen}
        onOpenChange={setReqOpen}
        clientNames={clientNames}
        openedFrom="agencia"
        onCreate={(payload) => {
          const res = addRequest(payload);
          if (res.ok) setReqOpen(false);
        }}
      />

      {replyTarget && (
        <RespondRequestDialog
          request={replyTarget}
          onClose={() => setReplyTarget(null)}
          onSubmit={(patch) => {
            respondRequest(replyTarget.id, patch);
            setReplyTarget(null);
          }}
        />
      )}
    </div>
  );
}

export function RenovacoesExpansaoTab() {
  const {
    state,
    setRenewalStatus,
    addExpansion,
    setExpansionStage,
    addSharedFile,
    toggleFileRelease,
    generateOperationalTaskForClient,
  } = useAgencyRelationship();
  const [cancelTarget, setCancelTarget] = useState<ContractRenewalItem | null>(null);
  const [expOpen, setExpOpen] = useState(false);
  const [fileOpen, setFileOpen] = useState(false);
  const [fileVisibilityFilter, setFileVisibilityFilter] = useState<
    "todos" | "liberados" | "internos"
  >("todos");

  const clientNames = ["Clínica Vida Plena", "Construtora Alicerce", "Farmácia Bem Estar"];

  const filteredFiles = useMemo(
    () =>
      state.files.filter((f) => {
        if (fileVisibilityFilter === "liberados") return f.releasedToClient;
        if (fileVisibilityFilter === "internos") return !f.releasedToClient;
        return true;
      }),
    [state.files, fileVisibilityFilter],
  );

  return (
    <div className="space-y-6">
      {/* Renovações */}
      <div className="ocean-card space-y-3 rounded-2xl p-4 text-xs">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="text-sm font-semibold">
              Renovações de contratos ({state.renewals.length})
            </h4>
            <p className="text-[11px] text-muted-foreground">
              Contratos próximos do fim podem gerar tarefa automática de renovação; cancelamentos
              exigem motivo registrado.
            </p>
          </div>
          <RefreshCw className="size-4 text-primary" />
        </div>

        <div className="divide-y divide-border">
          {state.renewals.map((ren) => {
            const taskKey = `renewal:${ren.contractNumber}`;
            const generated = state.generatedAttentionTaskKeys.includes(taskKey);
            const remainingDays = daysUntilRef(ren.endDate);
            const upsellPct =
              ren.currentMrrBrl > 0 && ren.proposedMrrBrl > ren.currentMrrBrl
                ? Math.round(((ren.proposedMrrBrl - ren.currentMrrBrl) / ren.currentMrrBrl) * 100)
                : 0;

            return (
              <div key={ren.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="font-semibold">
                      {ren.clientName} · {ren.contractNumber}
                    </p>
                    {remainingDays !== null &&
                      ren.status !== "renovado" &&
                      ren.status !== "cancelado" && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                            remainingDays <= 30
                              ? "bg-destructive/15 text-destructive"
                              : remainingDays <= 60
                                ? "bg-warning/15 text-warning"
                                : "bg-secondary text-muted-foreground"
                          }`}
                        >
                          {remainingDays < 0
                            ? `Vencido há ${Math.abs(remainingDays)}d`
                            : `Vence em ${remainingDays}d`}
                        </span>
                      )}
                    {upsellPct > 0 && (
                      <span className="rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-success">
                        +{upsellPct}% upsell
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Término: {formatDateBr(ren.endDate)} · Atual {brl(ren.currentMrrBrl)}/mês ·
                    Proposto {brl(ren.proposedMrrBrl)}/mês
                  </p>
                  {ren.cancellationReason && (
                    <p className="mt-0.5 text-[11px] text-destructive">
                      Motivo cancelamento: {ren.cancellationReason}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={generated}
                    onClick={() =>
                      generateOperationalTaskForClient({
                        key: taskKey,
                        clientName: ren.clientName,
                        title: `Renovação de contrato ${ren.contractNumber}`,
                        description: `Contrato vence em ${formatDateBr(ren.endDate)}. Preparar proposta de renovação.`,
                        assigneeName: ren.ownerName,
                      })
                    }
                    className="h-7 rounded-full border border-border px-2.5 text-[11px] font-medium hover:bg-accent disabled:opacity-50"
                  >
                    {generated ? "Tarefa criada" : "Gerar tarefa de renovação"}
                  </button>
                  <select
                    aria-label={`Status renovação ${ren.contractNumber}`}
                    value={ren.status}
                    onChange={(e) => {
                      const next = e.target.value as RenewalStatus;
                      if (next === "cancelado") {
                        setCancelTarget(ren);
                      } else {
                        setRenewalStatus(ren.id, next);
                      }
                    }}
                    className="h-7 rounded-full border border-border bg-background px-2.5 text-[11px]"
                  >
                    {(Object.keys(RENEWAL_STATUS_LABELS) as RenewalStatus[]).map((st) => (
                      <option key={st} value={st}>
                        {RENEWAL_STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Expansão + Arquivos do Portal */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="ocean-card space-y-3 rounded-2xl p-4 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <TrendingUp className="size-4 text-primary" />
              <h4 className="text-sm font-semibold">
                Oportunidades de expansão ({state.expansions.length})
              </h4>
            </div>
            <button
              type="button"
              onClick={() => setExpOpen(true)}
              className="pill-primary inline-flex h-7 items-center gap-1 rounded-full bg-primary px-3 text-[11px] font-semibold text-primary-foreground"
            >
              <Plus className="size-3" />
              Nova expansão
            </button>
          </div>
          <div className="divide-y divide-border">
            {state.expansions.map((exp) => (
              <div key={exp.id} className="space-y-1 py-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">
                      {exp.clientName} · {exp.serviceName}
                    </p>
                    <p className="text-[11px] font-medium text-success">
                      +{brl(exp.estimatedMrrBrl)}/mês · Resp.: {exp.ownerName}
                    </p>
                  </div>
                  <select
                    aria-label={`Etapa expansão ${exp.serviceName}`}
                    value={exp.stage}
                    onChange={(e) => setExpansionStage(exp.id, e.target.value as ExpansionStage)}
                    className="h-7 rounded-full border border-border bg-background px-2 text-[11px]"
                  >
                    {(Object.keys(EXPANSION_STAGE_LABELS) as ExpansionStage[]).map((st) => (
                      <option key={st} value={st}>
                        {EXPANSION_STAGE_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </div>
                <p className="text-muted-foreground">{exp.notes}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Arquivos e Controle de Liberação ao Portal */}
        <div className="ocean-card space-y-3 rounded-2xl p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <FileText className="size-4 text-primary" />
              <h4 className="text-sm font-semibold">
                Arquivos & Liberação ao Portal ({filteredFiles.length})
              </h4>
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label="Filtrar visibilidade dos arquivos"
                value={fileVisibilityFilter}
                onChange={(e) =>
                  setFileVisibilityFilter(e.target.value as "todos" | "liberados" | "internos")
                }
                className="h-7 rounded-full border border-border bg-background px-2.5 text-[11px]"
              >
                <option value="todos">Todos</option>
                <option value="liberados">Liberados no Portal</option>
                <option value="internos">Internos</option>
              </select>
              <button
                type="button"
                onClick={() => setFileOpen(true)}
                className="pill-primary inline-flex h-7 items-center gap-1 rounded-full bg-primary px-3 text-[11px] font-semibold text-primary-foreground"
              >
                <Plus className="size-3" />
                Adicionar arquivo
              </button>
            </div>
          </div>
          <div className="divide-y divide-border">
            {filteredFiles.map((f) => (
              <div key={f.id} className="flex items-center justify-between gap-2 py-2.5">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{f.fileName}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {f.clientName} · {f.category} · {formatDateBr(f.createdAt)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleFileRelease(f.id)}
                  className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold ${
                    f.releasedToClient
                      ? "bg-success/15 text-success"
                      : "bg-secondary text-muted-foreground"
                  }`}
                >
                  {f.releasedToClient ? (
                    <>
                      <Eye className="size-3" /> Liberado no Portal
                    </>
                  ) : (
                    <>
                      <EyeOff className="size-3" /> Interno
                    </>
                  )}
                </button>
              </div>
            ))}
            {filteredFiles.length === 0 && (
              <p className="py-6 text-center text-muted-foreground">
                Nenhum arquivo encontrado para o filtro selecionado.
              </p>
            )}
          </div>
        </div>
      </div>

      {cancelTarget && (
        <CancelRenewalDialog
          renewal={cancelTarget}
          onClose={() => setCancelTarget(null)}
          onConfirm={(reason) => {
            const res = setRenewalStatus(cancelTarget.id, "cancelado", reason);
            if (res.ok) setCancelTarget(null);
          }}
        />
      )}

      <NewExpansionDialog
        open={expOpen}
        onOpenChange={setExpOpen}
        clientNames={clientNames}
        onCreate={(payload) => {
          addExpansion(payload);
          setExpOpen(false);
        }}
      />

      <NewFileDialog
        open={fileOpen}
        onOpenChange={setFileOpen}
        clientNames={clientNames}
        onCreate={(payload) => {
          addSharedFile(payload);
          setFileOpen(false);
        }}
      />
    </div>
  );
}

/* ==================== Modais Auxiliares ==================== */

function NewMeetingDialog({
  open,
  onOpenChange,
  clientNames,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  clientNames: string[];
  onCreate: (input: {
    clientName: string;
    title: string;
    meetingDate: string;
    ownerName: string;
    participants: string;
    summary: string;
    nextSteps: string;
    status: MeetingStatus;
    visibleInPortal: boolean;
  }) => void;
}) {
  const [clientName, setClientName] = useState(clientNames[0] ?? "Clínica Vida Plena");
  const [title, setTitle] = useState("");
  const [meetingDate, setMeetingDate] = useState("2026-12-30");
  const [ownerName, setOwnerName] = useState("Marina Costa");
  const [participants, setParticipants] = useState("");
  const [summary, setSummary] = useState("");
  const [nextSteps, setNextSteps] = useState("");
  const [visibleInPortal, setVisibleInPortal] = useState(true);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Registrar reunião de relacionamento</DialogTitle>
          <DialogDescription>
            Atualiza o histórico do cliente e o indicador de contato.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim()) return;
            onCreate({
              clientName,
              title,
              meetingDate,
              ownerName,
              participants,
              summary,
              nextSteps,
              status: "agendada",
              visibleInPortal,
            });
            setTitle("");
            setSummary("");
            setNextSteps("");
          }}
          className="space-y-3 text-xs"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium">Cliente</label>
              <select
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              >
                {clientNames.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Data</label>
              <input
                type="date"
                value={meetingDate}
                onChange={(e) => setMeetingDate(e.target.value)}
                required
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block font-medium">Pauta / Título *</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="Ex.: Alinhamento mensal de resultados"
              className="h-9 w-full rounded-lg border border-border bg-background px-3"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium">Responsável</label>
              <input
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Participantes</label>
              <input
                value={participants}
                onChange={(e) => setParticipants(e.target.value)}
                placeholder="Ex.: Cliente + Gestor"
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block font-medium">Resumo / Ata</label>
            <textarea
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="w-full rounded-lg border border-border bg-background p-2.5"
            />
          </div>
          <div>
            <label className="mb-1 block font-medium">Próximos passos</label>
            <input
              value={nextSteps}
              onChange={(e) => setNextSteps(e.target.value)}
              className="h-9 w-full rounded-lg border border-border bg-background px-3"
            />
          </div>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={visibleInPortal}
              onChange={(e) => setVisibleInPortal(e.target.checked)}
            />
            <span>Exibir esta reunião no Portal do Cliente</span>
          </label>
          <DialogFooter>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-9 rounded-full border border-border px-4 text-xs"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="pill-primary h-9 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground"
            >
              Salvar reunião
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function NewActionPlanDialog({
  open,
  onOpenChange,
  clientNames,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  clientNames: string[];
  onCreate: (input: {
    clientName: string;
    triggerReason: string;
    actionSummary: string;
    ownerName: string;
    dueDate: string;
  }) => void;
}) {
  const [clientName, setClientName] = useState(clientNames[0] ?? "Farmácia Bem Estar");
  const [triggerReason, setTriggerReason] = useState("");
  const [actionSummary, setActionSummary] = useState("");
  const [ownerName, setOwnerName] = useState("Marina Costa");
  const [dueDate, setDueDate] = useState("2027-01-05");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Novo plano de ação de retenção</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!triggerReason.trim() || !actionSummary.trim()) return;
            onCreate({ clientName, triggerReason, actionSummary, ownerName, dueDate });
            setTriggerReason("");
            setActionSummary("");
          }}
          className="space-y-3 text-xs"
        >
          <div>
            <label className="mb-1 block font-medium">Cliente</label>
            <select
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              className="h-9 w-full rounded-lg border border-border bg-background px-3"
            >
              {clientNames.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-medium">Motivo / Gatilho *</label>
            <input
              value={triggerReason}
              onChange={(e) => setTriggerReason(e.target.value)}
              required
              placeholder="Ex.: Queda de conversão ou reclamação aberta"
              className="h-9 w-full rounded-lg border border-border bg-background px-3"
            />
          </div>
          <div>
            <label className="mb-1 block font-medium">Plano de ação *</label>
            <textarea
              rows={3}
              value={actionSummary}
              onChange={(e) => setActionSummary(e.target.value)}
              required
              className="w-full rounded-lg border border-border bg-background p-2.5"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium">Responsável</label>
              <input
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Prazo</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                required
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
          </div>
          <DialogFooter>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-9 rounded-full border border-border px-4 text-xs"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="pill-primary h-9 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground"
            >
              Criar plano
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function NewSurveyDialog({
  open,
  onOpenChange,
  clientNames,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  clientNames: string[];
  onCreate: (input: {
    clientName: string;
    respondentName: string;
    npsScore: number;
    comment: string;
    surveyDate: string;
  }) => void;
}) {
  const [clientName, setClientName] = useState(clientNames[0] ?? "Clínica Vida Plena");
  const [respondentName, setRespondentName] = useState("");
  const [npsScore, setNpsScore] = useState("9");
  const [comment, setComment] = useState("");
  const [surveyDate, setSurveyDate] = useState("2026-12-27");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Registrar pesquisa de satisfação (NPS)</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onCreate({
              clientName,
              respondentName,
              npsScore: Number(npsScore),
              comment,
              surveyDate,
            });
            setRespondentName("");
            setComment("");
          }}
          className="space-y-3 text-xs"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium">Cliente</label>
              <select
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              >
                {clientNames.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Nota NPS (0 a 10)</label>
              <input
                type="number"
                min={0}
                max={10}
                value={npsScore}
                onChange={(e) => setNpsScore(e.target.value)}
                required
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium">Respondido por</label>
              <input
                value={respondentName}
                onChange={(e) => setRespondentName(e.target.value)}
                placeholder="Nome do contato"
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Data</label>
              <input
                type="date"
                value={surveyDate}
                onChange={(e) => setSurveyDate(e.target.value)}
                required
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block font-medium">Comentário</label>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className="w-full rounded-lg border border-border bg-background p-2.5"
            />
          </div>
          <DialogFooter>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-9 rounded-full border border-border px-4 text-xs"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="pill-primary h-9 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground"
            >
              Registrar NPS
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function NewRequestDialog({
  open,
  onOpenChange,
  clientNames,
  fixedClientName,
  openedFrom,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  clientNames: string[];
  fixedClientName?: string;
  openedFrom: "portal" | "agencia";
  onCreate: (input: {
    clientName: string;
    kind: ClientRequestKind;
    title: string;
    description: string;
    priority: ClientRequestPriority;
    assigneeName: string;
    openedFrom: "portal" | "agencia";
  }) => void;
}) {
  const [clientName, setClientName] = useState(
    fixedClientName ?? clientNames[0] ?? "Clínica Vida Plena",
  );
  const [kind, setKind] = useState<ClientRequestKind>("solicitacao");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<ClientRequestPriority>("media");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {openedFrom === "portal"
              ? "Abrir solicitação à agência"
              : "Nova solicitação / reclamação"}
          </DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim()) {
              toast.error("Informe o título.");
              return;
            }
            onCreate({
              clientName: fixedClientName ?? clientName,
              kind,
              title,
              description,
              priority,
              assigneeName: "Marina Costa",
              openedFrom,
            });
            setTitle("");
            setDescription("");
          }}
          className="space-y-3 text-xs"
        >
          {!fixedClientName && (
            <div>
              <label className="mb-1 block font-medium">Cliente</label>
              <select
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              >
                {clientNames.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium">Tipo</label>
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as ClientRequestKind)}
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              >
                {(Object.keys(REQUEST_KIND_LABELS) as ClientRequestKind[]).map((k) => (
                  <option key={k} value={k}>
                    {REQUEST_KIND_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Prioridade</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as ClientRequestPriority)}
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              >
                <option value="baixa">Baixa</option>
                <option value="media">Média</option>
                <option value="alta">Alta</option>
                <option value="urgente">Urgente</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block font-medium">Assunto *</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="h-9 w-full rounded-lg border border-border bg-background px-3"
            />
          </div>
          <div>
            <label className="mb-1 block font-medium">Detalhes</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-border bg-background p-2.5"
            />
          </div>
          <DialogFooter>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-9 rounded-full border border-border px-4 text-xs"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="pill-primary h-9 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground"
            >
              Enviar solicitação
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function RespondRequestDialog({
  request,
  onClose,
  onSubmit,
}: {
  request: ClientRequestItem;
  onClose: () => void;
  onSubmit: (patch: { status: ClientRequestStatus; responseNote: string }) => void;
}) {
  const [status, setStatus] = useState<ClientRequestStatus>(
    request.status === "aberta" ? "em_andamento" : request.status,
  );
  const [responseNote, setResponseNote] = useState(request.responseNote ?? "");

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Responder solicitação</DialogTitle>
          <DialogDescription>
            {request.clientName} · {request.title}
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit({ status, responseNote });
          }}
          className="space-y-3 text-xs"
        >
          <div>
            <label className="mb-1 block font-medium">Novo status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ClientRequestStatus)}
              className="h-9 w-full rounded-lg border border-border bg-background px-3"
            >
              {(Object.keys(REQUEST_STATUS_LABELS) as ClientRequestStatus[]).map((st) => (
                <option key={st} value={st}>
                  {REQUEST_STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-medium">Resposta ao cliente</label>
            <textarea
              rows={3}
              value={responseNote}
              onChange={(e) => setResponseNote(e.target.value)}
              className="w-full rounded-lg border border-border bg-background p-2.5"
            />
          </div>
          <DialogFooter>
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-full border border-border px-4 text-xs"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="pill-primary h-9 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground"
            >
              Salvar retorno
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function CancelRenewalDialog({
  renewal,
  onClose,
  onConfirm,
}: {
  renewal: ContractRenewalItem;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Registrar cancelamento de contrato</DialogTitle>
          <DialogDescription>
            {renewal.clientName} ({renewal.contractNumber}) — informe o motivo do cancelamento.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onConfirm(reason);
          }}
          className="space-y-3 text-xs"
        >
          <textarea
            rows={3}
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Motivo detalhado do cancelamento..."
            className="w-full rounded-lg border border-border bg-background p-2.5"
          />
          <DialogFooter>
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-full border border-border px-4 text-xs"
            >
              Voltar
            </button>
            <button
              type="submit"
              className="h-9 rounded-full bg-destructive px-4 text-xs font-semibold text-destructive-foreground"
            >
              Confirmar cancelamento
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function NewExpansionDialog({
  open,
  onOpenChange,
  clientNames,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  clientNames: string[];
  onCreate: (input: {
    clientName: string;
    serviceName: string;
    estimatedMrrBrl: number;
    ownerName: string;
    notes: string;
  }) => void;
}) {
  const [clientName, setClientName] = useState(clientNames[0] ?? "Clínica Vida Plena");
  const [serviceName, setServiceName] = useState("");
  const [estimatedMrr, setEstimatedMrr] = useState("1500");
  const [ownerName, setOwnerName] = useState("Marina Costa");
  const [notes, setNotes] = useState("");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nova oportunidade de expansão</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!serviceName.trim()) return;
            onCreate({
              clientName,
              serviceName,
              estimatedMrrBrl: Number(estimatedMrr) || 0,
              ownerName,
              notes,
            });
            setServiceName("");
            setNotes("");
          }}
          className="space-y-3 text-xs"
        >
          <div>
            <label className="mb-1 block font-medium">Cliente</label>
            <select
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              className="h-9 w-full rounded-lg border border-border bg-background px-3"
            >
              {clientNames.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-medium">Serviço de expansão *</label>
            <input
              value={serviceName}
              onChange={(e) => setServiceName(e.target.value)}
              required
              placeholder="Ex.: Agente IA de Follow-up Comercial"
              className="h-9 w-full rounded-lg border border-border bg-background px-3"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium">MRR adicional estimado (R$)</label>
              <input
                type="number"
                min="0"
                value={estimatedMrr}
                onChange={(e) => setEstimatedMrr(e.target.value)}
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Responsável</label>
              <input
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block font-medium">Contexto</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-lg border border-border bg-background p-2.5"
            />
          </div>
          <DialogFooter>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-9 rounded-full border border-border px-4 text-xs"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="pill-primary h-9 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground"
            >
              Salvar expansão
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function NewFileDialog({
  open,
  onOpenChange,
  clientNames,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  clientNames: string[];
  onCreate: (input: {
    clientName: string;
    fileName: string;
    category: "Contrato" | "Relatório" | "Criativo" | "Briefing";
    uploadedBy: string;
    releasedToClient: boolean;
  }) => void;
}) {
  const [clientName, setClientName] = useState(clientNames[0] ?? "Clínica Vida Plena");
  const [fileName, setFileName] = useState("");
  const [category, setCategory] = useState<"Contrato" | "Relatório" | "Criativo" | "Briefing">(
    "Relatório",
  );
  const [releasedToClient, setReleasedToClient] = useState(true);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Adicionar arquivo do cliente</DialogTitle>
          <DialogDescription>
            Apenas arquivos marcados como liberados aparecem no Portal do Cliente.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!fileName.trim()) return;
            onCreate({
              clientName,
              fileName,
              category,
              uploadedBy: "Equipe Agência",
              releasedToClient,
            });
            setFileName("");
          }}
          className="space-y-3 text-xs"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium">Cliente</label>
              <select
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              >
                {clientNames.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium">Categoria</label>
              <select
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as "Contrato" | "Relatório" | "Criativo" | "Briefing")
                }
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              >
                <option value="Relatório">Relatório</option>
                <option value="Contrato">Contrato</option>
                <option value="Criativo">Criativo</option>
                <option value="Briefing">Briefing</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block font-medium">Nome do arquivo *</label>
            <input
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              required
              placeholder="Ex.: Relatorio-Jan2027.pdf"
              className="h-9 w-full rounded-lg border border-border bg-background px-3"
            />
          </div>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={releasedToClient}
              onChange={(e) => setReleasedToClient(e.target.checked)}
            />
            <span>Liberar imediatamente no Portal do Cliente</span>
          </label>
          <DialogFooter>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-9 rounded-full border border-border px-4 text-xs"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="pill-primary h-9 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground"
            >
              Salvar arquivo
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
