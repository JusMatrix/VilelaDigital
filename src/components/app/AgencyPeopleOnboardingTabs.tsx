import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  RefreshCw,
  CheckCircle2,
  Building2,
  Search,
  Circle,
  ShieldCheck,
  Wallet,
  FolderKanban,
  AlertTriangle,
} from "lucide-react";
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
import {
  EMPLOYEE_STATUS_LABELS,
  getEmployeeWorkload,
  getOnboardingProgress,
  ONBOARDING_TEMPLATES,
  OP_TASK_STATUS_LABELS,
  PROJECT_STATUS_LABELS,
} from "@/lib/agency-os/operations/store";
import type {
  EmployeeStatus,
  EmploymentType,
  OnboardingStepStatus,
} from "@/lib/agency-os/operations/types";
import { useAgencyRelationship } from "@/lib/agency-os/relationship/AgencyRelationshipContext";
import { evaluateClientHealth } from "@/lib/agency-os/relationship/store";
import { formatDateBr } from "@/lib/agency-os/store";
import { brl } from "@/lib/mock-data";

function empInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "EQ";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

export function OnboardingTab() {
  const { state, addOnboarding, updateOnboardingStep } = useAgencyOpsStage();
  const [search, setSearch] = useState("");
  const [newOpen, setNewOpen] = useState(false);
  const [clientName, setClientName] = useState("");
  const [contractNumber, setContractNumber] = useState("CTR-2026-004");
  const [serviceTemplate, setServiceTemplate] = useState(Object.keys(ONBOARDING_TEMPLATES)[0]!);
  const [ownerName, setOwnerName] = useState(state.employees[0]?.name ?? "Lucas Ferreira");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return state.onboardings;
    return state.onboardings.filter(
      (ob) =>
        ob.clientName.toLowerCase().includes(q) ||
        ob.serviceTemplate.toLowerCase().includes(q) ||
        ob.ownerName.toLowerCase().includes(q),
    );
  }, [state.onboardings, search]);

  return (
    <div className="space-y-4">
      <div className="ocean-card flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-border p-3">
        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente, modelo ou responsável…"
            className="h-8 w-full rounded-full border border-border bg-background pr-3 pl-8 text-xs outline-hidden focus:border-ring"
          />
        </div>
        <button
          type="button"
          onClick={() => setNewOpen(true)}
          className="pill-primary flex h-8 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-90"
        >
          <Plus className="size-3.5" />
          Novo onboarding
        </button>
      </div>

      <div className="space-y-4">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center text-xs text-muted-foreground">
            Nenhum onboarding encontrado.
          </div>
        ) : (
          filtered.map((ob) => {
            const pct = getOnboardingProgress(ob);
            const doneCount = ob.steps.filter((s) => s.status === "concluida").length;
            return (
              <div
                key={ob.id}
                className="ocean-card space-y-3.5 rounded-2xl border border-border p-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold">
                      {ob.clientName} · {ob.serviceTemplate}
                    </h3>
                    <p className="mt-0.5 text-muted-foreground">
                      Contrato {ob.contractNumber} · Responsável: {ob.ownerName} · Início{" "}
                      {formatDateBr(ob.startedAt)}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold tabular-nums ${
                      pct === 100 ? "bg-success/15 text-success" : "bg-chart-1/15 text-chart-1"
                    }`}
                  >
                    {pct}% ({doneCount}/{ob.steps.length} etapas)
                  </span>
                </div>

                <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className={`h-full rounded-full transition-all ${
                      pct === 100 ? "bg-success" : "bg-chart-1"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="divide-y divide-border/60 rounded-xl border border-border/60 bg-secondary/25">
                  {ob.steps.map((step) => {
                    const isDone = step.status === "concluida";
                    return (
                      <div
                        key={step.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
                      >
                        <div className="flex min-w-0 items-start gap-2.5">
                          <button
                            type="button"
                            aria-label={`Alternar conclusão de ${step.title}`}
                            onClick={() =>
                              updateOnboardingStep(
                                ob.id,
                                step.id,
                                isDone ? "em_andamento" : "concluida",
                              )
                            }
                            className="mt-0.5 shrink-0 text-muted-foreground hover:text-success"
                          >
                            {isDone ? (
                              <CheckCircle2 className="size-4 text-success" />
                            ) : (
                              <Circle className="size-4" />
                            )}
                          </button>
                          <div className="min-w-0">
                            <p
                              className={
                                isDone ? "text-muted-foreground line-through" : "font-medium"
                              }
                            >
                              {step.title}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {step.ownerName} · Prazo {formatDateBr(step.dueDate)}
                              {step.notes ? ` · ${step.notes}` : ""}
                            </p>
                          </div>
                        </div>
                        <select
                          aria-label={`Status de ${step.title}`}
                          value={step.status}
                          onChange={(e) =>
                            updateOnboardingStep(
                              ob.id,
                              step.id,
                              e.target.value as OnboardingStepStatus,
                            )
                          }
                          className="h-7 rounded-full border border-border bg-background px-2.5 text-[11px]"
                        >
                          <option value="pendente">Pendente</option>
                          <option value="em_andamento">Em andamento</option>
                          <option value="concluida">Concluída</option>
                        </select>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>

      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Iniciar onboarding de cliente</DialogTitle>
            <DialogDescription>
              Selecione o modelo de implantação para gerar automaticamente o checklist de etapas.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!clientName.trim()) return;
              addOnboarding({ clientName, contractNumber, serviceTemplate, ownerName });
              setClientName("");
              setNewOpen(false);
            }}
            className="space-y-3 text-xs"
          >
            <div>
              <label className="mb-1 block font-medium">Nome do cliente *</label>
              <input
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Ex.: Clínica Vida Plena"
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Modelo de serviço</label>
              <select
                value={serviceTemplate}
                onChange={(e) => setServiceTemplate(e.target.value)}
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              >
                {Object.keys(ONBOARDING_TEMPLATES).map((tpl) => (
                  <option key={tpl} value={tpl}>
                    {tpl}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-medium">Nº Contrato</label>
                <input
                  value={contractNumber}
                  onChange={(e) => setContractNumber(e.target.value)}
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
            <DialogFooter>
              <button
                type="button"
                onClick={() => setNewOpen(false)}
                className="h-9 rounded-full border border-border px-4 text-xs"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="pill-primary h-9 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground"
              >
                Criar onboarding
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function EntregasRecorrentesTab() {
  const { state, generateDeliverableCycle, advanceDeliverable } = useAgencyOpsStage();
  const [clientFilter, setClientFilter] = useState("todos");
  const [cycleOpen, setCycleOpen] = useState(false);
  const [clientName, setClientName] = useState("Clínica Vida Plena");
  const [contractNumber, setContractNumber] = useState("CTR-2026-001");
  const [competence, setCompetence] = useState("2027-01");

  const clients = useMemo(
    () => Array.from(new Set(state.deliverables.map((d) => d.clientName))).sort(),
    [state.deliverables],
  );
  const filtered = state.deliverables.filter(
    (d) => clientFilter === "todos" || d.clientName === clientFilter,
  );

  return (
    <div className="space-y-4">
      <div className="ocean-card flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-border p-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filtrar cliente entregas"
            value={clientFilter}
            onChange={(e) => setClientFilter(e.target.value)}
            className="h-8 rounded-full border border-border bg-background px-3 text-xs"
          >
            <option value="todos">Todos os clientes ({clients.length})</option>
            {clients.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <span className="text-[11px] text-muted-foreground">
            {filtered.length} ciclo(s) de entrega recorrente
          </span>
        </div>

        <button
          type="button"
          onClick={() => setCycleOpen(true)}
          className="pill-primary flex h-8 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-90"
        >
          <RefreshCw className="size-3.5" />
          Gerar ciclo mensal
        </button>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {filtered.map((d) => {
          const pending = Math.max(0, d.contractedQty - d.approvedQty);
          const approvedPct =
            d.contractedQty > 0
              ? Math.min(100, Math.round((d.approvedQty / d.contractedQty) * 100))
              : 0;
          const producedPct =
            d.contractedQty > 0
              ? Math.min(100, Math.round((d.producedQty / d.contractedQty) * 100))
              : 0;
          return (
            <div
              key={d.id}
              className="ocean-card space-y-3 rounded-2xl border border-border p-4 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold">
                      {d.competence}
                    </span>
                    <span className="text-[11px] text-muted-foreground">{d.contractNumber}</span>
                  </div>
                  <h4 className="mt-1 text-sm font-semibold">{d.itemLabel}</h4>
                  <p className="text-[11px] text-muted-foreground">{d.clientName}</p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                    pending === 0 ? "bg-success/15 text-success" : "bg-chart-1/15 text-chart-1"
                  }`}
                >
                  {approvedPct}% aprovado
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="relative h-2 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className="absolute inset-y-0 left-0 rounded-full bg-chart-1/45 transition-all"
                    style={{ width: `${producedPct}%` }}
                  />
                  <div
                    className="absolute inset-y-0 left-0 rounded-full bg-success transition-all"
                    style={{ width: `${approvedPct}%` }}
                  />
                </div>
                <div className="grid grid-cols-4 gap-2 text-center text-[11px] tabular-nums">
                  <div>
                    <p className="font-semibold">{d.contractedQty}</p>
                    <p className="text-[10px] text-muted-foreground">Contratadas</p>
                  </div>
                  <div>
                    <p className="font-semibold text-chart-1">{d.producedQty}</p>
                    <p className="text-[10px] text-muted-foreground">Produzidas</p>
                  </div>
                  <div>
                    <p className="font-semibold text-success">{d.approvedQty}</p>
                    <p className="text-[10px] text-muted-foreground">Aprovadas</p>
                  </div>
                  <div>
                    <p className={`font-semibold ${pending > 0 ? "text-warning" : "text-success"}`}>
                      {pending}
                    </p>
                    <p className="text-[10px] text-muted-foreground">Pendentes</p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-border/60 pt-2.5">
                <button
                  type="button"
                  disabled={d.producedQty >= d.contractedQty}
                  onClick={() => advanceDeliverable(d.id, "produced")}
                  className="h-7 rounded-full border border-border bg-background px-3 text-[11px] font-medium hover:bg-accent disabled:opacity-40"
                >
                  +1 Produzida
                </button>
                <button
                  type="button"
                  disabled={d.approvedQty >= d.contractedQty}
                  onClick={() => advanceDeliverable(d.id, "approved")}
                  className="pill-primary flex h-7 items-center gap-1 rounded-full bg-primary px-3 text-[11px] font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-40"
                >
                  <CheckCircle2 className="size-3" />
                  +1 Aprovada
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <Dialog open={cycleOpen} onOpenChange={setCycleOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Gerar ciclo mensal de entregas</DialogTitle>
            <DialogDescription>
              Cria os saldos mensais contratados (12 posts + 4 vídeos) sem duplicar competências já
              geradas.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              generateDeliverableCycle({
                clientName,
                contractNumber,
                competence,
                items: [
                  { itemLabel: "Posts Instagram (Feed/Carrossel)", contractedQty: 12 },
                  { itemLabel: "Vídeos Curtos (Reels)", contractedQty: 4 },
                ],
              });
              setCycleOpen(false);
            }}
            className="space-y-3 text-xs"
          >
            <div>
              <label className="mb-1 block font-medium">Cliente</label>
              <input
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                required
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-medium">Contrato</label>
                <input
                  value={contractNumber}
                  onChange={(e) => setContractNumber(e.target.value)}
                  className="h-9 w-full rounded-lg border border-border bg-background px-3"
                />
              </div>
              <div>
                <label className="mb-1 block font-medium">Competência</label>
                <input
                  type="month"
                  value={competence}
                  onChange={(e) => setCompetence(e.target.value)}
                  required
                  className="h-9 w-full rounded-lg border border-border bg-background px-3"
                />
              </div>
            </div>
            <DialogFooter>
              <button
                type="button"
                onClick={() => setCycleOpen(false)}
                className="h-9 rounded-full border border-border px-4 text-xs"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="pill-primary h-9 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground"
              >
                Gerar ciclo
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function PessoasTab() {
  const { state, addEmployee, changeEmployeeStatus } = useAgencyOpsStage();
  const [newOpen, setNewOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [deptFilter, setDeptFilter] = useState("todos");

  const departments = useMemo(
    () => Array.from(new Set(state.employees.map((e) => e.department).filter(Boolean))).sort(),
    [state.employees],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.employees.filter((e) => {
      if (deptFilter !== "todos" && e.department !== deptFilter) return false;
      if (
        q &&
        !e.name.toLowerCase().includes(q) &&
        !e.roleTitle.toLowerCase().includes(q) &&
        !e.department.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.employees, search, deptFilter]);

  return (
    <div className="space-y-4">
      <div className="ocean-card flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-border p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px]">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar colaborador, cargo ou área…"
              className="h-8 w-full rounded-full border border-border bg-background pr-3 pl-8 text-xs outline-hidden focus:border-ring"
            />
          </div>
          <select
            aria-label="Filtrar departamento colaboradores"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="h-8 rounded-full border border-border bg-background px-3 text-xs"
          >
            <option value="todos">Todos departamentos</option>
            {departments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => setNewOpen(true)}
          className="pill-primary flex h-8 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
        >
          <Plus className="size-3.5" />
          Novo colaborador
        </button>
      </div>

      <div className="grid gap-3.5 md:grid-cols-2">
        {filtered.map((emp) => {
          const w = getEmployeeWorkload(emp, state.tasks, state.timeEntries);
          const capPct = Math.min(100, w.utilizationPct);
          return (
            <div
              key={emp.id}
              className="ocean-card space-y-3 rounded-2xl border border-border p-4 text-xs transition-all hover:border-primary/35"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-xs font-bold text-foreground">
                    {empInitials(emp.name)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="truncate text-sm font-semibold">{emp.name}</h3>
                      <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                        {emp.employmentType}
                      </span>
                    </div>
                    <p className="mt-0.5 text-muted-foreground">
                      {emp.roleTitle} · {emp.department} · Desde {formatDateBr(emp.hiredAt)}
                    </p>
                  </div>
                </div>
                <select
                  aria-label={`Situação de ${emp.name}`}
                  value={emp.status}
                  onChange={(e) => changeEmployeeStatus(emp.id, e.target.value as EmployeeStatus)}
                  className="h-7 shrink-0 rounded-full border border-border bg-background px-2.5 text-[11px]"
                >
                  {(Object.keys(EMPLOYEE_STATUS_LABELS) as EmployeeStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {EMPLOYEE_STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
              </div>

              {/* Barra visual de capacidade semanal */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-muted-foreground">
                    Capacidade semanal ({w.allocatedHours}h / {emp.weeklyCapacityHours}h)
                  </span>
                  <span
                    className={`font-semibold tabular-nums ${
                      w.overloaded
                        ? "text-destructive"
                        : capPct >= 75
                          ? "text-warning"
                          : "text-success"
                    }`}
                  >
                    {w.utilizationPct}%{w.overloaded ? " · Sobrecarga" : ""}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className={`h-full rounded-full transition-all ${
                      w.overloaded ? "bg-destructive" : capPct >= 75 ? "bg-warning" : "bg-success"
                    }`}
                    style={{ width: `${capPct}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-xl border border-border/60 bg-secondary/30 p-2.5 text-center text-[11px]">
                <div>
                  <p className="font-semibold tabular-nums">{brl(emp.monthlyCostBrl)}</p>
                  <p className="text-[10px] text-muted-foreground">Custo mensal</p>
                </div>
                <div>
                  <p className="font-semibold tabular-nums">{brl(emp.hourlyCostBrl)}/h</p>
                  <p className="text-[10px] text-muted-foreground">Custo/hora</p>
                </div>
                <div>
                  <p className="font-semibold tabular-nums">
                    {w.loggedHours}h · {w.reworkTotal}×
                  </p>
                  <p className="text-[10px] text-muted-foreground">Apont. / Retrab.</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {emp.assignedClients.length === 0 ? (
                  <span className="text-[11px] text-muted-foreground">
                    Nenhum cliente atribuído
                  </span>
                ) : (
                  emp.assignedClients.map((cl) => (
                    <span
                      key={cl}
                      className="rounded-full border border-border/60 bg-background/70 px-2.5 py-0.5 text-[10px] font-medium text-foreground/85"
                    >
                      {cl}
                    </span>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      <CreateEmployeeDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        onSubmit={(input) => {
          addEmployee(input);
          setNewOpen(false);
        }}
      />
    </div>
  );
}

export function Ficha360ClienteTab({
  initialClientName,
}: {
  initialClientName?: string | undefined;
}) {
  const { state: ops } = useAgencyOpsStage();
  const { state: com } = useAgencyCommercial();
  const { state: finance } = useAgencyFinance();
  const { state: relationship } = useAgencyRelationship();

  const clientNames = useMemo(() => {
    const set = new Set<string>();
    for (const c of com.contracts) set.add(c.clientName);
    for (const p of ops.projects) set.add(p.clientName);
    for (const o of ops.onboardings) set.add(o.clientName);
    return Array.from(set);
  }, [com.contracts, ops.projects, ops.onboardings]);

  const [selectedClient, setSelectedClient] = useState(initialClientName ?? clientNames[0] ?? "");
  useEffect(() => {
    if (initialClientName) setSelectedClient(initialClientName);
  }, [initialClientName]);
  const activeName = clientNames.includes(selectedClient) ? selectedClient : (clientNames[0] ?? "");

  const clientContracts = com.contracts.filter((c) => c.clientName === activeName);
  const clientProjects = ops.projects.filter((p) => p.clientName === activeName);
  const clientTasks = ops.tasks.filter((t) => t.clientName === activeName);
  const clientEntries = ops.timeEntries.filter((e) => e.clientName === activeName);
  const clientDeliverables = ops.deliverables.filter((d) => d.clientName === activeName);
  const clientOnboardings = ops.onboardings.filter((o) => o.clientName === activeName);
  const clientOverdueBrl = finance.receivables
    .filter((r) => r.clientName === activeName && r.status === "vencido")
    .reduce((s, r) => s + Math.max(0, r.amountBrl - r.paidAmountBrl), 0);

  const clientHealth = useMemo(() => {
    if (!activeName) return null;
    return (
      evaluateClientHealth({
        clientNames: [activeName],
        referenceDate: "2026-12-27",
        relationship,
        tasks: ops.tasks,
        receivables: finance.receivables,
        contracts: com.contracts,
      })[0] ?? null
    );
  }, [activeName, relationship, ops.tasks, finance.receivables, com.contracts]);

  const mrr = clientContracts
    .filter((c) => c.status === "ativo")
    .reduce((s, c) => s + c.monthlyValueBrl, 0);
  const directHoursCost = clientEntries.reduce((sum, entry) => {
    const emp = ops.employees.find((e) => e.name === entry.employeeName);
    return sum + entry.hours * (emp?.hourlyCostBrl ?? 55);
  }, 0);
  const marginPct = mrr > 0 ? Math.round(((mrr - directHoursCost) / mrr) * 100) : 0;

  if (!activeName) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center text-xs text-muted-foreground">
        Nenhum cliente com contrato ou projeto cadastrado ainda.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="ocean-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border p-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Building2 className="size-4 text-primary" />
          <select
            aria-label="Selecionar cliente para Ficha 360"
            value={activeName}
            onChange={(e) => setSelectedClient(e.target.value)}
            className="h-9 rounded-full border border-border bg-background px-4 text-xs font-semibold"
          >
            {clientNames.map((name) => (
              <option key={name} value={name}>
                Ficha 360° · {name}
              </option>
            ))}
          </select>

          {clientHealth && (
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold tabular-nums ${
                clientHealth.healthLevel === "critico"
                  ? "bg-destructive/15 text-destructive"
                  : clientHealth.healthLevel === "atencao"
                    ? "bg-warning/15 text-warning"
                    : "bg-success/15 text-success"
              }`}
            >
              Saúde {clientHealth.healthScore}%
              {clientHealth.latestNps !== undefined ? ` · NPS ${clientHealth.latestNps}/10` : ""}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/financeiro"
            search={{ tab: "receber" }}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-background px-3 text-[11px] font-medium hover:bg-accent"
          >
            <Wallet className="size-3.5 text-primary" />
            Financeiro
          </Link>
          <Link
            to="/relacionamento"
            search={{ tab: "portal" }}
            className="pill-primary inline-flex h-8 items-center gap-1.5 rounded-full bg-primary px-3.5 text-[11px] font-semibold text-primary-foreground"
          >
            <ShieldCheck className="size-3.5" />
            Portal do Cliente
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="ocean-card rounded-2xl border border-border p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Mensalidade ativa
          </p>
          <p className="mt-1.5 text-xl font-bold tabular-nums">{brl(mrr)}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {clientOverdueBrl > 0 ? (
              <span className="font-semibold text-destructive">
                Inadimplência: {brl(clientOverdueBrl, 2)}
              </span>
            ) : (
              <span className="text-success">Adimplente</span>
            )}
          </p>
        </div>
        <div className="ocean-card rounded-2xl border border-border p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Custo direto (horas)
          </p>
          <p className="mt-1.5 text-xl font-bold tabular-nums">{brl(directHoursCost, 2)}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {clientEntries.reduce((s, e) => s + e.hours, 0)}h apontadas pela equipe
          </p>
        </div>
        <div className="ocean-card rounded-2xl border border-border p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Margem contribuição
          </p>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-success">{marginPct}%</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">Sobre receita própria</p>
        </div>
        <div className="ocean-card rounded-2xl border border-border p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Projetos / Tarefas
          </p>
          <p className="mt-1.5 text-xl font-bold tabular-nums">
            {clientProjects.length} / {clientTasks.length}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {clientOnboardings.length} onboarding(s)
          </p>
        </div>
      </div>

      {clientHealth && clientHealth.signals.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-warning/40 bg-warning/10 px-3.5 py-2.5 text-xs text-warning">
          <AlertTriangle className="size-4 shrink-0" />
          <span>
            <strong>Sinais de atenção ativos:</strong>{" "}
            {clientHealth.signals.map((s) => s.label).join(" · ")}
          </span>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3 text-xs">
        <div className="ocean-card space-y-2.5 rounded-2xl border border-border p-4">
          <h4 className="font-semibold">Contratos & Onboarding</h4>
          {clientContracts.length === 0 && clientOnboardings.length === 0 ? (
            <p className="text-muted-foreground">Sem contratos ou onboardings ativos.</p>
          ) : (
            <>
              {clientContracts.map((c) => (
                <div key={c.id} className="rounded-xl border border-border/60 bg-secondary/30 p-3">
                  <p className="font-medium">
                    {c.contractNumber} · {brl(c.monthlyValueBrl)}/mês ({c.status})
                  </p>
                  <p className="text-muted-foreground">
                    Vigência: {formatDateBr(c.startDate)} a {formatDateBr(c.endDate)}
                  </p>
                </div>
              ))}
              {clientOnboardings.map((o) => (
                <div key={o.id} className="rounded-xl border border-border/60 bg-secondary/30 p-3">
                  <p className="font-medium">
                    Onboarding: {o.serviceTemplate} · {getOnboardingProgress(o)}% concluído
                  </p>
                </div>
              ))}
            </>
          )}
        </div>

        <div className="ocean-card space-y-2.5 rounded-2xl border border-border p-4">
          <div className="flex items-center gap-1.5">
            <FolderKanban className="size-3.5 text-primary" />
            <h4 className="font-semibold">Projetos & Tarefas</h4>
          </div>
          {clientProjects.length === 0 && clientTasks.length === 0 ? (
            <p className="text-muted-foreground">Sem projetos ou tarefas em curso.</p>
          ) : (
            <div className="space-y-2">
              {clientProjects.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-border/60 bg-secondary/30 p-2.5"
                >
                  <p className="font-medium">{p.name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {PROJECT_STATUS_LABELS[p.status]} · Prazo {formatDateBr(p.dueDate)}
                  </p>
                </div>
              ))}
              {clientTasks.slice(0, 3).map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-background/60 px-2.5 py-1.5 text-[11px]"
                >
                  <span className="truncate">{t.title}</span>
                  <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[10px]">
                    {OP_TASK_STATUS_LABELS[t.status]}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="ocean-card space-y-2.5 rounded-2xl border border-border p-4">
          <h4 className="font-semibold">Entregas Recorrentes</h4>
          {clientDeliverables.length === 0 ? (
            <p className="text-muted-foreground">Sem saldo de entregas recorrentes registrado.</p>
          ) : (
            clientDeliverables.map((d) => {
              const pct =
                d.contractedQty > 0
                  ? Math.min(100, Math.round((d.approvedQty / d.contractedQty) * 100))
                  : 0;
              return (
                <div
                  key={d.id}
                  className="space-y-1.5 rounded-xl border border-border/60 bg-secondary/30 p-3"
                >
                  <div className="flex justify-between gap-2">
                    <span className="font-medium">
                      {d.competence} · {d.itemLabel}
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-success">
                      {d.approvedQty}/{d.contractedQty}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                    <div className="h-full rounded-full bg-success" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

function CreateEmployeeDialog({
  open,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSubmit: (input: Parameters<ReturnType<typeof useAgencyOpsStage>["addEmployee"]>[0]) => void;
}) {
  const [name, setName] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [department, setDepartment] = useState("Operacional");
  const [employmentType, setEmploymentType] = useState<EmploymentType>("PJ");
  const [weeklyCapacityHours, setWeeklyCapacityHours] = useState(40);
  const [monthlyCostBrl, setMonthlyCostBrl] = useState(6500);
  const [hourlyCostBrl, setHourlyCostBrl] = useState(45);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Cadastrar colaborador / prestador</DialogTitle>
          <DialogDescription>Informe vínculo, disponibilidade semanal e custo.</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit({
              name,
              roleTitle,
              department,
              employmentType,
              hiredAt: new Date().toISOString().slice(0, 10),
              weeklyCapacityHours,
              monthlyCostBrl,
              hourlyCostBrl,
              managerName: "Lucas Ferreira",
              assignedClients: [],
            });
            setName("");
            setRoleTitle("");
          }}
          className="grid gap-2.5 py-2 sm:grid-cols-2"
        >
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nome completo *"
            className="h-9 rounded-md border border-border bg-card px-3 text-xs sm:col-span-2"
          />
          <input
            required
            value={roleTitle}
            onChange={(e) => setRoleTitle(e.target.value)}
            placeholder="Cargo *"
            className="h-9 rounded-md border border-border bg-card px-3 text-xs"
          />
          <input
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            placeholder="Departamento"
            className="h-9 rounded-md border border-border bg-card px-3 text-xs"
          />
          <select
            value={employmentType}
            onChange={(e) => setEmploymentType(e.target.value as EmploymentType)}
            className="h-9 rounded-md border border-border bg-card px-2 text-xs"
          >
            <option value="CLT">CLT</option>
            <option value="PJ">PJ</option>
            <option value="Freelancer">Freelancer</option>
            <option value="Sócio">Sócio</option>
          </select>
          <input
            type="number"
            min={4}
            value={weeklyCapacityHours}
            onChange={(e) => setWeeklyCapacityHours(Number(e.target.value))}
            placeholder="Horas/semana"
            className="h-9 rounded-md border border-border bg-card px-3 text-xs"
          />
          <input
            type="number"
            min={0}
            value={monthlyCostBrl}
            onChange={(e) => setMonthlyCostBrl(Number(e.target.value))}
            placeholder="Custo mensal"
            className="h-9 rounded-md border border-border bg-card px-3 text-xs"
          />
          <input
            type="number"
            min={0}
            value={hourlyCostBrl}
            onChange={(e) => setHourlyCostBrl(Number(e.target.value))}
            placeholder="Custo/hora"
            className="h-9 rounded-md border border-border bg-card px-3 text-xs"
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
              Cadastrar
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
