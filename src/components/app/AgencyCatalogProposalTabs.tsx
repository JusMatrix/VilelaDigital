import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Plus,
  Copy,
  GitBranch,
  Printer,
  CheckCircle2,
  XCircle,
  Play,
  Package,
  FileSignature,
  Search,
  ArrowUpRight,
  Clock,
  Wallet,
  FolderKanban,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { useAgencyCommercial } from "@/lib/agency-os/commercial/AgencyCommercialContext";
import {
  calculatePackageTotals,
  calculateProposalTotals,
  CONTRACT_STATUS_LABELS,
  INITIAL_SERVICE_CATEGORIES,
  PROPOSAL_STATUS_LABELS,
} from "@/lib/agency-os/commercial/store";
import type {
  ContractStatus,
  ProposalLineItem,
  ProposalStatus,
  ServicePackageItem,
} from "@/lib/agency-os/commercial/types";
import { formatDateBr } from "@/lib/agency-os/store";
import { brl } from "@/lib/mock-data";

export function CatalogoServicosTab({ onOpenProposals }: { onOpenProposals?: () => void }) {
  const { state, addService, toggleServiceActive, addPackage } = useAgencyCommercial();
  const [newServiceOpen, setNewServiceOpen] = useState(false);
  const [newPkgOpen, setNewPkgOpen] = useState(false);
  const [catFilter, setCatFilter] = useState("todas");
  const [search, setSearch] = useState("");

  const q = search.trim().toLowerCase();
  const visiblePackages = state.packages.filter(
    (p) => !q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q),
  );
  const visibleServices = state.services.filter((s) => {
    if (catFilter !== "todas" && s.category !== catFilter) return false;
    if (
      q &&
      !s.name.toLowerCase().includes(q) &&
      !s.category.toLowerCase().includes(q) &&
      !s.description.toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="ocean-card flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-border p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px]">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar pacote ou serviço…"
              className="h-8 w-full rounded-full border border-border bg-background pr-3 pl-8 text-xs outline-hidden focus:border-ring"
            />
          </div>
          <select
            aria-label="Filtrar categoria de serviço"
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="h-8 rounded-full border border-border bg-background px-3 text-xs"
          >
            <option value="todas">Todas as categorias ({INITIAL_SERVICE_CATEGORIES.length})</option>
            {INITIAL_SERVICE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setNewPkgOpen(true)}
            className="flex h-8 items-center gap-1.5 rounded-full border border-border bg-background px-3.5 text-xs font-medium hover:bg-accent"
          >
            <Package className="size-3.5 text-primary" />
            Novo pacote
          </button>
          <button
            type="button"
            onClick={() => setNewServiceOpen(true)}
            className="pill-primary flex h-8 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
          >
            <Plus className="size-3.5" />
            Novo serviço
          </button>
        </div>
      </div>

      <div>
        <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
          Pacotes comerciais ({visiblePackages.length})
        </h3>
        <div className="grid gap-3.5 md:grid-cols-2">
          {visiblePackages.map((pkg) => {
            const totals = calculatePackageTotals(pkg, state.services);
            const includedNames = pkg.items
              .map((it) => {
                const srv = state.services.find((s) => s.id === it.serviceId);
                return srv ? `${it.quantity > 1 ? `${it.quantity}× ` : ""}${srv.name}` : null;
              })
              .filter(Boolean) as string[];
            return (
              <div
                key={pkg.id}
                className="ocean-card flex flex-col justify-between space-y-3 rounded-2xl border border-border p-4 text-xs transition-all hover:border-primary/35"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-semibold">{pkg.name}</h4>
                      <p className="mt-0.5 text-muted-foreground">{pkg.description}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-success/15 px-2.5 py-0.5 text-[10px] font-semibold text-success tabular-nums">
                      Margem {totals.marginPct}%
                    </span>
                  </div>

                  {includedNames.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {includedNames.map((name) => (
                        <span
                          key={name}
                          className="rounded-full bg-secondary px-2.5 py-0.5 text-[10px] font-medium text-foreground/85"
                        >
                          {name}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-border/60 bg-secondary/30 p-2.5 text-center">
                    <div>
                      <p className="font-bold tabular-nums">{brl(totals.setupBrl)}</p>
                      <p className="text-[10px] text-muted-foreground">Implantação</p>
                    </div>
                    <div>
                      <p className="font-bold tabular-nums text-success">
                        {brl(totals.monthlyBrl)}/mês
                      </p>
                      <p className="text-[10px] text-muted-foreground">Mensalidade</p>
                    </div>
                    <div>
                      <p className="font-semibold tabular-nums text-muted-foreground">
                        {brl(totals.costBrl)}
                      </p>
                      <p className="text-[10px] text-muted-foreground">Custo est.</p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5">
                  <span className="text-[11px] text-muted-foreground">{pkg.commercialTerms}</span>
                  {onOpenProposals && (
                    <button
                      type="button"
                      onClick={onOpenProposals}
                      className="inline-flex h-7 items-center gap-1 rounded-full border border-border bg-background px-3 text-[11px] font-medium hover:border-primary/40 hover:bg-accent"
                    >
                      Usar em proposta
                      <ArrowUpRight className="size-3 text-primary" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <h3 className="mb-3 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
          Serviços individuais ({visibleServices.length})
        </h3>
        <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {visibleServices.map((s) => {
            const basePrice = s.monthlyPriceBrl > 0 ? s.monthlyPriceBrl : s.setupPriceBrl;
            const marginPct =
              basePrice > 0
                ? Math.max(0, Math.round(((basePrice - s.estimatedCostBrl) / basePrice) * 100))
                : 0;
            return (
              <div
                key={s.id}
                className={`ocean-card flex flex-col rounded-2xl border border-border p-4 text-xs transition-all hover:border-primary/35 ${
                  s.active ? "" : "opacity-65"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                      {s.category}
                    </span>
                    <h4 className="mt-1.5 text-sm font-semibold">{s.name}</h4>
                  </div>
                  <Switch
                    aria-label={`Ativar serviço ${s.name}`}
                    checked={s.active}
                    onCheckedChange={() => toggleServiceActive(s.id)}
                  />
                </div>
                <p className="mt-2 flex-1 text-muted-foreground">{s.description}</p>

                <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-border/60 bg-secondary/30 p-2 text-center text-[11px]">
                  <div>
                    <p className="font-semibold tabular-nums">{brl(s.setupPriceBrl)}</p>
                    <p className="text-[10px] text-muted-foreground">Implant.</p>
                  </div>
                  <div>
                    <p className="font-semibold tabular-nums text-success">
                      {brl(s.monthlyPriceBrl)}
                    </p>
                    <p className="text-[10px] text-muted-foreground">Mensal</p>
                  </div>
                  <div>
                    <p className="font-semibold tabular-nums">{marginPct}%</p>
                    <p className="text-[10px] text-muted-foreground">Margem</p>
                  </div>
                </div>

                <div className="mt-2.5 space-y-1 text-[11px] text-muted-foreground">
                  <p>
                    {s.estimatedHours}h estimadas · Prazo {s.deliveryDays}d · Até {s.revisionLimit}{" "}
                    revisões
                  </p>
                  <p className="truncate">
                    <strong className="text-foreground/85">{s.department}:</strong> {s.deliverables}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <CreateServiceDialog
        open={newServiceOpen}
        onOpenChange={setNewServiceOpen}
        onSubmit={(input) => {
          addService(input);
          setNewServiceOpen(false);
        }}
      />

      <CreatePackageDialog
        open={newPkgOpen}
        onOpenChange={setNewPkgOpen}
        services={state.services}
        onSubmit={(input) => {
          addPackage(input);
          setNewPkgOpen(false);
        }}
      />
    </div>
  );
}

export function PropostasTab() {
  const { state, addProposal, cloneProposal, changeProposalStatus } = useAgencyCommercial();
  const [builderOpen, setBuilderOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"todos" | ProposalStatus>("todos");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.proposals.filter((p) => {
      if (statusFilter !== "todos" && p.status !== statusFilter) return false;
      if (
        q &&
        !p.title.toLowerCase().includes(q) &&
        !p.clientName.toLowerCase().includes(q) &&
        !p.code.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.proposals, search, statusFilter]);

  return (
    <div className="space-y-4">
      <div className="ocean-card flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-border p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px]">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar proposta, código ou cliente…"
              className="h-8 w-full rounded-full border border-border bg-background pr-3 pl-8 text-xs outline-hidden focus:border-ring"
            />
          </div>
          <select
            aria-label="Filtrar status de propostas"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "todos" | ProposalStatus)}
            className="h-8 rounded-full border border-border bg-background px-3 text-xs"
          >
            <option value="todos">Todos os status</option>
            {(Object.keys(PROPOSAL_STATUS_LABELS) as ProposalStatus[]).map((st) => (
              <option key={st} value={st}>
                {PROPOSAL_STATUS_LABELS[st]}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => setBuilderOpen(true)}
          className="pill-primary flex h-8 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-90"
        >
          <Plus className="size-3.5" />
          Nova proposta
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center text-xs text-muted-foreground">
          Nenhuma proposta encontrada para os filtros aplicados.
        </div>
      ) : (
        <div className="grid gap-3.5 lg:grid-cols-2">
          {filtered.map((prop) => {
            const daysLeft = Math.ceil(
              (new Date(`${prop.validUntil}T12:00:00Z`).getTime() -
                new Date("2026-12-27T12:00:00Z").getTime()) /
                86_400_000,
            );
            return (
              <div
                key={prop.id}
                className="ocean-card flex flex-col space-y-3 rounded-2xl border border-border p-4 text-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <code className="rounded bg-secondary px-1.5 py-0.5 text-[11px] font-semibold text-foreground">
                        {prop.code} · v{prop.version}
                      </code>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          prop.status === "aceita"
                            ? "bg-success/15 text-success"
                            : prop.status === "recusada" || prop.status === "expirada"
                              ? "bg-destructive/15 text-destructive"
                              : "bg-chart-1/15 text-chart-1"
                        }`}
                      >
                        {PROPOSAL_STATUS_LABELS[prop.status]}
                      </span>
                    </div>
                    <h4 className="mt-1.5 text-sm font-semibold">{prop.title}</h4>
                    <p className="mt-0.5 flex flex-wrap items-center gap-2 text-muted-foreground">
                      <span>{prop.clientName}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="size-3" />
                        Válida até {formatDateBr(prop.validUntil)}
                        {!Number.isNaN(daysLeft) && daysLeft > 0 && prop.status !== "aceita"
                          ? ` (${daysLeft}d)`
                          : ""}
                      </span>
                    </p>
                  </div>

                  <div className="shrink-0 text-right tabular-nums">
                    <p className="text-base font-bold text-success">
                      {brl(prop.monthlyTotalBrl)}
                      <span className="text-[11px] font-medium">/mês</span>
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      + {brl(prop.setupTotalBrl)} implantação
                    </p>
                    {prop.discountPct > 0 && (
                      <p className="text-[10px] font-medium text-warning">
                        Desconto {prop.discountPct}%
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5 rounded-xl border border-border/60 bg-secondary/30 p-3 text-[11px]">
                  {prop.items.map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-2">
                      <span className="font-medium text-foreground">
                        {item.quantity}× {item.label}
                      </span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        {brl(item.setupUnitBrl * item.quantity)} +{" "}
                        <strong className="text-foreground">
                          {brl(item.monthlyUnitBrl * item.quantity)}/mês
                        </strong>
                      </span>
                    </div>
                  ))}
                </div>

                <p className="text-[11px] text-muted-foreground">
                  <strong className="text-foreground/85">Condições:</strong> {prop.paymentTerms} ·
                  Prazo: {prop.executionDeadline}
                </p>

                <div className="mt-auto flex flex-wrap items-center gap-1.5 border-t border-border/70 pt-3">
                  <button
                    type="button"
                    onClick={() => cloneProposal(prop.id, "new_version")}
                    className="flex h-7 items-center gap-1 rounded-full border border-border bg-background px-2.5 text-[11px] font-medium hover:bg-accent"
                  >
                    <GitBranch className="size-3" />
                    Nova versão
                  </button>
                  <button
                    type="button"
                    onClick={() => cloneProposal(prop.id, "duplicate")}
                    className="flex h-7 items-center gap-1 rounded-full border border-border bg-background px-2.5 text-[11px] font-medium hover:bg-accent"
                  >
                    <Copy className="size-3" />
                    Duplicar
                  </button>
                  <button
                    type="button"
                    onClick={() => typeof window !== "undefined" && window.print()}
                    className="flex h-7 items-center gap-1 rounded-full border border-border bg-background px-2.5 text-[11px] font-medium hover:bg-accent"
                  >
                    <Printer className="size-3" />
                    PDF
                  </button>
                  {prop.status !== "aceita" && (
                    <div className="ml-auto flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => changeProposalStatus(prop.id, "aceita")}
                        className="pill-primary flex h-7 items-center gap-1 rounded-full bg-primary px-3 text-[11px] font-semibold text-primary-foreground hover:opacity-90"
                      >
                        <CheckCircle2 className="size-3" />
                        Aceitar e gerar contrato
                      </button>
                      <button
                        type="button"
                        onClick={() => changeProposalStatus(prop.id, "recusada")}
                        className="flex h-7 items-center gap-1 rounded-full border border-destructive/40 px-2.5 text-[11px] font-medium text-destructive hover:bg-destructive/10"
                      >
                        <XCircle className="size-3" />
                        Recusar
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ProposalBuilderDialog
        open={builderOpen}
        onOpenChange={setBuilderOpen}
        opportunities={state.opportunities}
        services={state.services.filter((s) => s.active)}
        packages={state.packages.filter((p) => p.active)}
        onSubmit={(input) => {
          addProposal(input);
          setBuilderOpen(false);
        }}
      />
    </div>
  );
}

export function ContratosTab() {
  const { state, activateContract, changeContractStatus } = useAgencyCommercial();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"todos" | ContractStatus>("todos");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.contracts.filter((c) => {
      if (statusFilter !== "todos" && c.status !== statusFilter) return false;
      if (
        q &&
        !c.clientName.toLowerCase().includes(q) &&
        !c.contractNumber.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.contracts, search, statusFilter]);

  return (
    <div className="space-y-4">
      <div className="ocean-card flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-border p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px]">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar contrato ou cliente…"
              className="h-8 w-full rounded-full border border-border bg-background pr-3 pl-8 text-xs outline-hidden focus:border-ring"
            />
          </div>
          <select
            aria-label="Filtrar status de contratos"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "todos" | ContractStatus)}
            className="h-8 rounded-full border border-border bg-background px-3 text-xs"
          >
            <option value="todos">Todos os status</option>
            {(Object.keys(CONTRACT_STATUS_LABELS) as ContractStatus[]).map((st) => (
              <option key={st} value={st}>
                {CONTRACT_STATUS_LABELS[st]}
              </option>
            ))}
          </select>
        </div>
        <span className="text-[11px] text-muted-foreground">
          {filtered.length} contrato(s) · Ativação sincroniza onboarding, projetos e recebíveis
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center text-xs text-muted-foreground">
          Nenhum contrato encontrado para os filtros aplicados.
        </div>
      ) : (
        <div className="space-y-3.5">
          {filtered.map((ctr) => {
            const startMs = new Date(`${ctr.startDate}T12:00:00Z`).getTime();
            const endMs = new Date(`${ctr.endDate}T12:00:00Z`).getTime();
            const nowMs = new Date("2026-12-27T12:00:00Z").getTime();
            const totalDuration = Math.max(1, endMs - startMs);
            const elapsedPct = Math.min(
              100,
              Math.max(0, Math.round(((nowMs - startMs) / totalDuration) * 100)),
            );
            const remainingDays = Math.max(0, Math.ceil((endMs - nowMs) / 86_400_000));

            return (
              <div
                key={ctr.id}
                className="ocean-card space-y-3.5 rounded-2xl border border-border p-4 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded bg-secondary px-2 py-0.5 font-semibold text-foreground">
                        <FileSignature className="size-3.5 text-primary" />
                        {ctr.contractNumber}
                      </span>
                      <h4 className="text-sm font-semibold">{ctr.clientName}</h4>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          ctr.status === "ativo"
                            ? "bg-success/15 text-success"
                            : ctr.status === "suspenso" || ctr.status === "cancelado"
                              ? "bg-destructive/15 text-destructive"
                              : "bg-warning/15 text-warning"
                        }`}
                      >
                        {CONTRACT_STATUS_LABELS[ctr.status]}
                      </span>
                    </div>
                    <p className="mt-1 text-muted-foreground">
                      Vencimento dia {ctr.billingDay} ({ctr.periodicity}) · Reajuste:{" "}
                      {ctr.adjustmentIndex} · Resp.: {ctr.ownerName}
                    </p>
                  </div>

                  <div className="text-right tabular-nums">
                    <p className="text-base font-bold text-success">
                      {brl(ctr.monthlyValueBrl)}
                      <span className="text-[11px] font-medium">/mês</span>
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Implantação: {brl(ctr.setupValueBrl)}
                    </p>
                  </div>
                </div>

                {/* Vigência com barra de progresso */}
                <div className="rounded-xl border border-border/60 bg-secondary/25 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="text-muted-foreground">
                      Vigência:{" "}
                      <strong className="text-foreground">
                        {formatDateBr(ctr.startDate)} → {formatDateBr(ctr.endDate)}
                      </strong>
                    </span>
                    <span className="tabular-nums text-muted-foreground">
                      {elapsedPct}% decorrido ·{" "}
                      <strong className="text-foreground">{remainingDays} dias restantes</strong>
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full bg-chart-1 transition-all"
                      style={{ width: `${elapsedPct}%` }}
                    />
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    {ctr.services.map((srv) => (
                      <span
                        key={srv}
                        className="rounded-full bg-background/80 px-2.5 py-0.5 text-[10px] font-medium text-foreground/90 border border-border/60"
                      >
                        {srv}
                      </span>
                    ))}
                  </div>
                </div>

                {ctr.activation && (
                  <div className="rounded-xl border border-success/30 bg-success/10 px-3 py-2 text-[11px] text-success">
                    <strong>Ativado em {formatDateBr(ctr.activation.executedAt, true)}:</strong>{" "}
                    Cliente sincronizado · Onboarding criado ·{" "}
                    {ctr.activation.projectsGenerated.length} projeto(s) ·{" "}
                    {ctr.activation.initialTasksCount} tarefas iniciais ·{" "}
                    {ctr.activation.receivablesScheduled} recebíveis programados.
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to="/financeiro"
                      search={{ tab: "receber" }}
                      className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-background px-3 text-[11px] font-medium hover:bg-accent"
                    >
                      <Wallet className="size-3.5 text-primary" />
                      Ver recebíveis
                    </Link>
                    <Link
                      to="/operacional"
                      search={{ tab: "projetos" }}
                      className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-background px-3 text-[11px] font-medium hover:bg-accent"
                    >
                      <FolderKanban className="size-3.5 text-primary" />
                      Ver projetos
                    </Link>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Status do contrato ${ctr.contractNumber}`}
                      value={ctr.status}
                      onChange={(e) =>
                        changeContractStatus(ctr.id, e.target.value as ContractStatus)
                      }
                      className="h-8 rounded-full border border-border bg-background px-3 text-xs font-medium"
                    >
                      {(Object.keys(CONTRACT_STATUS_LABELS) as ContractStatus[]).map((st) => (
                        <option key={st} value={st}>
                          {CONTRACT_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                    {ctr.status !== "ativo" && (
                      <button
                        type="button"
                        onClick={() => activateContract(ctr.id)}
                        className="pill-primary flex h-8 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-90"
                      >
                        <Play className="size-3.5" />
                        Ativar contrato
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function CreateServiceDialog({
  open,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onSubmit: (input: Parameters<ReturnType<typeof useAgencyCommercial>["addService"]>[0]) => void;
}) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>(INITIAL_SERVICE_CATEGORIES[0]);
  const [description, setDescription] = useState("");
  const [setupPriceBrl, setSetupPriceBrl] = useState(1500);
  const [monthlyPriceBrl, setMonthlyPriceBrl] = useState(2000);
  const [estimatedCostBrl, setEstimatedCostBrl] = useState(700);
  const [estimatedHours, setEstimatedHours] = useState(16);
  const [deliveryDays, setDeliveryDays] = useState(15);
  const [deliverables, setDeliverables] = useState("");
  const [department, setDepartment] = useState("Marketing");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Cadastrar serviço no catálogo</DialogTitle>
          <DialogDescription>
            Defina precificação, custo estimado, horas e entregáveis.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit({
              name,
              category,
              description,
              setupPriceBrl,
              monthlyPriceBrl,
              estimatedCostBrl,
              estimatedHours,
              deliveryDays,
              deliverables: deliverables || "Entregável padrão do serviço",
              deliverablesQty: 1,
              frequency: monthlyPriceBrl > 0 ? "mensal" : "unico",
              revisionLimit: 2,
              department,
              projectTemplate: `Modelo · ${name}`,
            });
            setName("");
            setDescription("");
          }}
          className="grid gap-2.5 py-2 sm:grid-cols-2"
        >
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nome do serviço *"
            className="h-9 rounded-md border border-border bg-card px-3 text-xs sm:col-span-2"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-9 rounded-md border border-border bg-card px-2 text-xs"
          >
            {INITIAL_SERVICE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            placeholder="Departamento"
            className="h-9 rounded-md border border-border bg-card px-3 text-xs"
          />
          <input
            type="number"
            min={0}
            value={setupPriceBrl}
            onChange={(e) => setSetupPriceBrl(Number(e.target.value))}
            placeholder="Implantação (BRL)"
            className="h-9 rounded-md border border-border bg-card px-3 text-xs"
          />
          <input
            type="number"
            min={0}
            value={monthlyPriceBrl}
            onChange={(e) => setMonthlyPriceBrl(Number(e.target.value))}
            placeholder="Mensalidade (BRL)"
            className="h-9 rounded-md border border-border bg-card px-3 text-xs"
          />
          <input
            type="number"
            min={0}
            value={estimatedCostBrl}
            onChange={(e) => setEstimatedCostBrl(Number(e.target.value))}
            placeholder="Custo estimado"
            className="h-9 rounded-md border border-border bg-card px-3 text-xs"
          />
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="number"
              min={1}
              value={estimatedHours}
              onChange={(e) => setEstimatedHours(Number(e.target.value))}
              placeholder="Horas"
              className="h-9 rounded-md border border-border bg-card px-2 text-xs"
            />
            <input
              type="number"
              min={1}
              value={deliveryDays}
              onChange={(e) => setDeliveryDays(Number(e.target.value))}
              placeholder="Prazo (d)"
              className="h-9 rounded-md border border-border bg-card px-2 text-xs"
            />
          </div>
          <input
            value={deliverables}
            onChange={(e) => setDeliverables(e.target.value)}
            placeholder="Entregáveis principais"
            className="h-9 rounded-md border border-border bg-card px-3 text-xs sm:col-span-2"
          />
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Descrição do escopo"
            className="rounded-md border border-border bg-card p-2.5 text-xs sm:col-span-2"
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
              Salvar serviço
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function CreatePackageDialog({
  open,
  onOpenChange,
  services,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  services: { id: string; name: string }[];
  onSubmit: (input: {
    name: string;
    description: string;
    items: ServicePackageItem[];
    commercialTerms: string;
  }) => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>(services.slice(0, 2).map((s) => s.id));
  const [commercialTerms, setCommercialTerms] = useState("Contrato de 6 meses · Pagamento dia 10.");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Criar pacote comercial</DialogTitle>
          <DialogDescription>
            Combine serviços do catálogo; margem calculada automaticamente.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim() || selectedIds.length === 0) return;
            onSubmit({
              name,
              description,
              items: selectedIds.map((serviceId) => ({ serviceId, quantity: 1 })),
              commercialTerms,
            });
            setName("");
            setDescription("");
          }}
          className="space-y-3 py-2"
        >
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nome do pacote *"
            className="h-9 w-full rounded-md border border-border bg-card px-3 text-xs"
          />
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Descrição comercial"
            className="h-9 w-full rounded-md border border-border bg-card px-3 text-xs"
          />
          <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-lg border border-border bg-sidebar p-2.5 text-xs">
            {services.map((s) => (
              <label key={s.id} className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(s.id)}
                  onChange={() =>
                    setSelectedIds((prev) =>
                      prev.includes(s.id) ? prev.filter((x) => x !== s.id) : [...prev, s.id],
                    )
                  }
                />
                <span>{s.name}</span>
              </label>
            ))}
          </div>
          <input
            value={commercialTerms}
            onChange={(e) => setCommercialTerms(e.target.value)}
            placeholder="Condições comerciais"
            className="h-9 w-full rounded-md border border-border bg-card px-3 text-xs"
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
              type="submit"
              className="h-9 rounded-lg bg-primary px-4 text-xs font-semibold text-primary-foreground"
            >
              Criar pacote
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ProposalBuilderDialog({
  open,
  onOpenChange,
  opportunities,
  services,
  packages,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  opportunities: { id: string; companyName: string }[];
  services: {
    id: string;
    name: string;
    setupPriceBrl: number;
    monthlyPriceBrl: number;
    deliverables: string;
  }[];
  packages: { id: string; name: string; items: ServicePackageItem[] }[];
  onSubmit: (input: {
    opportunityId: string;
    title: string;
    items: ProposalLineItem[];
    discountPct: number;
    paymentTerms: string;
    validUntil: string;
    executionDeadline: string;
  }) => void;
}) {
  const [opportunityId, setOpportunityId] = useState(opportunities[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>(
    services[0] ? [services[0].id] : [],
  );
  const [discountPct, setDiscountPct] = useState(0);
  const [paymentTerms, setPaymentTerms] = useState("Implantação em 2x + mensalidade dia 10");
  const [validUntil, setValidUntil] = useState(
    new Date(Date.now() + 15 * 86_400_000).toISOString().slice(0, 10),
  );
  const [executionDeadline, setExecutionDeadline] = useState("15 dias úteis");

  const lineItems: ProposalLineItem[] = selectedServiceIds
    .map((id) => services.find((s) => s.id === id))
    .filter((s): s is NonNullable<typeof s> => Boolean(s))
    .map((s) => ({
      id: `pli-${s.id}`,
      label: s.name,
      quantity: 1,
      setupUnitBrl: s.setupPriceBrl,
      monthlyUnitBrl: s.monthlyPriceBrl,
      scopeNotes: s.deliverables,
    }));

  const totals = calculateProposalTotals(lineItems, discountPct);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Construtor de Proposta Comercial</DialogTitle>
          <DialogDescription>
            Selecione a oportunidade e serviços/pacotes do catálogo.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!opportunityId || lineItems.length === 0) return;
            onSubmit({
              opportunityId,
              title: title.trim() || "Proposta Comercial Personalizada",
              items: lineItems,
              discountPct,
              paymentTerms,
              validUntil,
              executionDeadline,
            });
            setTitle("");
          }}
          className="space-y-3 py-2 text-xs"
        >
          <select
            required
            value={opportunityId}
            onChange={(e) => setOpportunityId(e.target.value)}
            className="h-9 w-full rounded-md border border-border bg-card px-2.5"
          >
            {opportunities.map((o) => (
              <option key={o.id} value={o.id}>
                Oportunidade: {o.companyName}
              </option>
            ))}
          </select>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Título da proposta *"
            className="h-9 w-full rounded-md border border-border bg-card px-3"
          />
          {packages.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {packages.map((pkg) => (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() => setSelectedServiceIds(pkg.items.map((i) => i.serviceId))}
                  className="rounded-full border border-primary/40 bg-primary/10 px-2.5 py-0.5 text-[11px] text-primary hover:bg-primary/20"
                >
                  + Aplicar {pkg.name}
                </button>
              ))}
            </div>
          )}
          <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-lg border border-border bg-sidebar p-2.5">
            {services.map((s) => (
              <label key={s.id} className="flex cursor-pointer items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selectedServiceIds.includes(s.id)}
                    onChange={() =>
                      setSelectedServiceIds((prev) =>
                        prev.includes(s.id) ? prev.filter((x) => x !== s.id) : [...prev, s.id],
                      )
                    }
                  />
                  {s.name}
                </span>
                <span className="tabular-nums text-muted-foreground">
                  {brl(s.monthlyPriceBrl)}/m
                </span>
              </label>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input
              type="number"
              min={0}
              max={50}
              value={discountPct}
              onChange={(e) => setDiscountPct(Number(e.target.value))}
              placeholder="Desc. (%)"
              className="h-9 rounded-md border border-border bg-card px-2.5"
            />
            <input
              type="date"
              value={validUntil}
              onChange={(e) => setValidUntil(e.target.value)}
              className="h-9 rounded-md border border-border bg-card px-2"
            />
            <input
              value={executionDeadline}
              onChange={(e) => setExecutionDeadline(e.target.value)}
              placeholder="Prazo"
              className="h-9 rounded-md border border-border bg-card px-2.5"
            />
          </div>
          <input
            value={paymentTerms}
            onChange={(e) => setPaymentTerms(e.target.value)}
            placeholder="Condições de pagamento"
            className="h-9 w-full rounded-md border border-border bg-card px-3"
          />
          <div className="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 font-semibold tabular-nums">
            Total da Proposta: {brl(totals.setupTotalBrl)} implantação +{" "}
            {brl(totals.monthlyTotalBrl)}
            /mês
          </div>
          <DialogFooter>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="h-9 rounded-lg border border-border px-4"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="h-9 rounded-lg bg-primary px-4 font-semibold text-primary-foreground"
            >
              Salvar proposta
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
