import { useEffect, useMemo, useState } from "react";
import {
  ShieldCheck,
  CheckCircle2,
  RotateCcw,
  FolderKanban,
  FileText,
  Wallet,
  CalendarDays,
  MessageSquarePlus,
  Smile,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { NewRequestDialog } from "@/components/app/AgencyRelationshipTabs";
import { useAgencyCommercial } from "@/lib/agency-os/commercial/AgencyCommercialContext";
import { useAgencyFinance } from "@/lib/agency-os/finance/AgencyFinanceContext";
import { FINANCIAL_STATUS_LABELS } from "@/lib/agency-os/finance/store";
import { useAgencyMarketing } from "@/lib/agency-os/marketing/AgencyMarketingContext";
import { CONTENT_STATUS_LABELS } from "@/lib/agency-os/marketing/store";
import type { AgencyContentItem } from "@/lib/agency-os/marketing/types";
import { useAgencyOpsStage } from "@/lib/agency-os/operations/AgencyOpsStageContext";
import { PROJECT_STATUS_LABELS } from "@/lib/agency-os/operations/store";
import { useAgencyRelationship } from "@/lib/agency-os/relationship/AgencyRelationshipContext";
import {
  filterPortalDataForClient,
  REQUEST_STATUS_LABELS,
} from "@/lib/agency-os/relationship/store";
import { formatDateBr } from "@/lib/agency-os/store";
import { brl } from "@/lib/mock-data";

export function PortalClienteTab({
  initialClientName,
}: {
  initialClientName?: string | undefined;
}) {
  const { state: relationship, addRequest, addSurvey } = useAgencyRelationship();
  const { state: commercial } = useAgencyCommercial();
  const { state: ops } = useAgencyOpsStage();
  const { state: finance } = useAgencyFinance();
  const { state: marketing, approveContent, requestRevision } = useAgencyMarketing();

  const clientNames = useMemo(() => {
    const set = new Set<string>([
      "Clínica Vida Plena",
      "Construtora Alicerce",
      "Farmácia Bem Estar",
    ]);
    for (const c of commercial.contracts) set.add(c.clientName);
    return Array.from(set);
  }, [commercial.contracts]);

  const [selectedClient, setSelectedClient] = useState<string>(
    initialClientName ?? clientNames[0] ?? "Clínica Vida Plena",
  );
  useEffect(() => {
    if (initialClientName) setSelectedClient(initialClientName);
  }, [initialClientName]);

  const [reqOpen, setReqOpen] = useState(false);
  const [npsOpen, setNpsOpen] = useState(false);
  const [npsScore, setNpsScore] = useState("10");
  const [npsComment, setNpsComment] = useState("");
  const [revisionItem, setRevisionItem] = useState<AgencyContentItem | null>(null);
  const [revisionComment, setRevisionComment] = useState("");

  const portal = useMemo(
    () =>
      filterPortalDataForClient({
        clientName: selectedClient,
        projects: ops.projects,
        deliverables: ops.deliverables,
        contents: marketing.contents,
        contracts: commercial.contracts,
        receivables: finance.receivables,
        relationship,
      }),
    [
      selectedClient,
      ops.projects,
      ops.deliverables,
      marketing.contents,
      commercial.contracts,
      finance.receivables,
      relationship,
    ],
  );

  const pendingApprovals = portal.contents.filter((c) => c.status === "aprovacao_cliente");
  const openReceivablesBrl = portal.receivables
    .filter((r) => r.status !== "liquidado" && r.status !== "cancelado")
    .reduce((s, r) => s + Math.max(0, r.amountBrl - r.paidAmountBrl), 0);

  return (
    <div className="space-y-5">
      {/* Cabeçalho confiável do Portal */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-chart-1/35 bg-chart-1/10 p-4">
        <div className="flex items-start gap-3">
          <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-chart-1/20 text-chart-1">
            <ShieldCheck className="size-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold">Portal Exclusivo · {selectedClient}</h3>
            <p className="text-xs text-muted-foreground">
              Ambiente seguro exibindo apenas projetos, entregas, aprovações, cobranças, reuniões e
              arquivos liberados para <strong>{selectedClient}</strong>.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Selecionar cliente no Portal"
            value={selectedClient}
            onChange={(e) => setSelectedClient(e.target.value)}
            className="h-8 rounded-full border border-border bg-card px-3 text-xs font-medium outline-hidden focus:border-ring"
          >
            {clientNames.map((name) => (
              <option key={name} value={name}>
                Acessar como: {name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setNpsOpen(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium hover:bg-accent"
          >
            <Smile className="size-3.5 text-success" />
            Avaliar atendimento
          </button>
          <button
            type="button"
            onClick={() => setReqOpen(true)}
            className="pill-primary inline-flex h-8 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-semibold text-primary-foreground"
          >
            <MessageSquarePlus className="size-3.5" />
            Abrir solicitação
          </button>
        </div>
      </div>

      {/* 4 KPIs internos do cliente */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="ocean-card rounded-2xl border border-border p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Meus projetos
            </span>
            <FolderKanban className="size-4 text-chart-1" />
          </div>
          <p className="mt-1.5 text-xl font-bold tabular-nums">{portal.projects.length}</p>
        </div>
        <div className="ocean-card rounded-2xl border border-border p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Para aprovar
            </span>
            <CheckCircle2 className="size-4 text-warning" />
          </div>
          <p className="mt-1.5 text-xl font-bold tabular-nums text-warning">
            {pendingApprovals.length}
          </p>
        </div>
        <div className="ocean-card rounded-2xl border border-border p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Em aberto
            </span>
            <Wallet className="size-4 text-success" />
          </div>
          <p className="mt-1.5 text-xl font-bold tabular-nums">{brl(openReceivablesBrl, 2)}</p>
        </div>
        <div className="ocean-card rounded-2xl border border-border p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Arquivos
            </span>
            <FileText className="size-4 text-primary" />
          </div>
          <p className="mt-1.5 text-xl font-bold tabular-nums">{portal.files.length}</p>
        </div>
      </div>

      {/* Aprovação de Materiais */}
      <div className="ocean-card space-y-3 rounded-2xl border border-border p-4 text-xs">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="text-sm font-semibold">
              Aprovação de materiais ({portal.contents.length})
            </h4>
            <p className="text-[11px] text-muted-foreground">
              Aprove peças prontas ou solicite alterações com feedback direto para a equipe de
              produção.
            </p>
          </div>
          <CheckCircle2 className="size-4 text-primary" />
        </div>

        {portal.contents.length === 0 ? (
          <p className="py-4 text-center text-muted-foreground">
            Nenhum material disponível para validação neste momento.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {portal.contents.map((item) => (
              <div
                key={item.id}
                className="space-y-2.5 rounded-xl border border-border/70 bg-secondary/20 p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{item.title}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {item.channel} · {item.format} · v{item.version} · Previsto{" "}
                      {formatDateBr(item.publishDate)}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold">
                    {CONTENT_STATUS_LABELS[item.status]}
                  </span>
                </div>
                <p className="rounded-lg bg-background/60 p-2.5 text-muted-foreground">
                  {item.caption}
                </p>
                {item.status === "aprovacao_cliente" && (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        approveContent(item.id, `Aprovado no Portal por ${selectedClient}`)
                      }
                      className="pill-primary inline-flex h-7 items-center gap-1 rounded-full bg-primary px-3 text-[11px] font-semibold text-primary-foreground"
                    >
                      <CheckCircle2 className="size-3" />
                      Aprovar material
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRevisionItem(item);
                        setRevisionComment("");
                      }}
                      className="inline-flex h-7 items-center gap-1 rounded-full border border-destructive/40 px-2.5 text-[11px] font-medium text-destructive hover:bg-destructive/10"
                    >
                      <RotateCcw className="size-3" />
                      Solicitar alteração
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Projetos & Entregas + Contratos & Cobranças */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="ocean-card space-y-3 rounded-2xl border border-border p-4 text-xs">
          <div className="flex items-center gap-1.5">
            <FolderKanban className="size-4 text-primary" />
            <h4 className="text-sm font-semibold">Projetos & Entregas</h4>
          </div>
          {portal.projects.length === 0 && portal.deliverables.length === 0 ? (
            <p className="py-4 text-center text-muted-foreground">
              Nenhum projeto ou ciclo de entrega registrado para este cliente.
            </p>
          ) : (
            <div className="space-y-2.5">
              {portal.projects.map((p) => (
                <div key={p.id} className="rounded-xl border border-border/60 bg-secondary/25 p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{p.name}</span>
                    <span className="rounded-full bg-chart-1/15 px-2 py-0.5 text-[10px] font-semibold text-chart-1">
                      {PROJECT_STATUS_LABELS[p.status]}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    Gestor: {p.managerName} · Prazo: {formatDateBr(p.dueDate)}
                  </p>
                </div>
              ))}
              {portal.deliverables.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between rounded-xl bg-secondary/35 px-3 py-2"
                >
                  <span>
                    {d.itemLabel} ({d.competence})
                  </span>
                  <span className="font-semibold tabular-nums text-success">
                    {d.approvedQty}/{d.contractedQty} aprovadas
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="ocean-card space-y-3 rounded-2xl border border-border p-4 text-xs">
          <div className="flex items-center gap-1.5">
            <Wallet className="size-4 text-primary" />
            <h4 className="text-sm font-semibold">Contratos & Cobranças</h4>
          </div>
          <div className="divide-y divide-border/70">
            {portal.receivables.length === 0 ? (
              <p className="py-4 text-center text-muted-foreground">Nenhuma cobrança registrada.</p>
            ) : (
              portal.receivables.map((rec) => (
                <div key={rec.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div>
                    <p className="font-medium">{rec.description}</p>
                    <p className="text-[11px] text-muted-foreground">
                      Vencimento: {formatDateBr(rec.dueDate)} · {rec.paymentMethod}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold tabular-nums">{brl(rec.amountBrl, 2)}</p>
                    <span className="text-[10px] text-muted-foreground">
                      {FINANCIAL_STATUS_LABELS[rec.status]}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Arquivos liberados + Reuniões + Minhas Solicitações */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="ocean-card space-y-2 rounded-2xl border border-border p-4 text-xs">
          <div className="flex items-center gap-1.5">
            <FileText className="size-4 text-primary" />
            <h4 className="text-sm font-semibold">Arquivos liberados</h4>
          </div>
          {portal.files.length === 0 ? (
            <p className="py-3 text-muted-foreground">Nenhum arquivo liberado ainda.</p>
          ) : (
            <div className="divide-y divide-border/70">
              {portal.files.map((f) => (
                <div key={f.id} className="py-2">
                  <p className="font-medium">{f.fileName}</p>
                  <p className="text-[10px] text-muted-foreground">
                    {f.category} · {formatDateBr(f.createdAt)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="ocean-card space-y-2 rounded-2xl border border-border p-4 text-xs">
          <div className="flex items-center gap-1.5">
            <CalendarDays className="size-4 text-primary" />
            <h4 className="text-sm font-semibold">Reuniões</h4>
          </div>
          {portal.meetings.length === 0 ? (
            <p className="py-3 text-muted-foreground">Nenhuma reunião registrada.</p>
          ) : (
            <div className="divide-y divide-border/70">
              {portal.meetings.map((m) => (
                <div key={m.id} className="py-2">
                  <p className="font-medium">{m.title}</p>
                  <p className="text-[10px] text-muted-foreground">
                    {formatDateBr(m.meetingDate)} · {m.status}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="ocean-card space-y-2 rounded-2xl border border-border p-4 text-xs">
          <h4 className="text-sm font-semibold">Minhas solicitações ({portal.requests.length})</h4>
          {portal.requests.length === 0 ? (
            <p className="py-3 text-muted-foreground">Nenhuma solicitação aberta.</p>
          ) : (
            <div className="divide-y divide-border/70">
              {portal.requests.map((r) => (
                <div key={r.id} className="py-2">
                  <p className="font-medium">{r.title}</p>
                  <p className="text-[10px] text-muted-foreground">
                    {REQUEST_STATUS_LABELS[r.status]} · {formatDateBr(r.createdAt)}
                  </p>
                  {r.responseNote && (
                    <p className="mt-1 text-[11px] text-foreground">{r.responseNote}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <NewRequestDialog
        open={reqOpen}
        onOpenChange={setReqOpen}
        clientNames={clientNames}
        fixedClientName={selectedClient}
        openedFrom="portal"
        onCreate={(payload) => {
          const res = addRequest(payload);
          if (res.ok) setReqOpen(false);
        }}
      />

      <Dialog open={npsOpen} onOpenChange={setNpsOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Avaliar atendimento · {selectedClient}</DialogTitle>
            <DialogDescription>
              De 0 a 10, o quanto você recomendaria nossa agência?
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const res = addSurvey({
                clientName: selectedClient,
                respondentName: `${selectedClient} (Portal)`,
                npsScore: Number(npsScore),
                comment: npsComment || "Avaliação enviada pelo Portal do Cliente.",
                surveyDate: new Date().toISOString().slice(0, 10),
              });
              if (res.ok) {
                setNpsComment("");
                setNpsOpen(false);
              }
            }}
            className="space-y-3 text-xs"
          >
            <div>
              <label className="mb-1 block font-medium">Nota (0 a 10)</label>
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
            <div>
              <label className="mb-1 block font-medium">Comentário (opcional)</label>
              <textarea
                rows={3}
                value={npsComment}
                onChange={(e) => setNpsComment(e.target.value)}
                placeholder="Conte o que estamos fazendo bem ou o que podemos melhorar..."
                className="w-full rounded-lg border border-border bg-background p-2.5"
              />
            </div>
            <DialogFooter>
              <button
                type="button"
                onClick={() => setNpsOpen(false)}
                className="h-9 rounded-full border border-border px-4 text-xs"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="pill-primary h-9 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground"
              >
                Enviar avaliação
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {revisionItem && (
        <Dialog open onOpenChange={(o) => !o && setRevisionItem(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Solicitar alteração no material</DialogTitle>
              <DialogDescription>
                {revisionItem.title} — seu comentário retornará a peça para Produção (v
                {revisionItem.version + 1}).
              </DialogDescription>
            </DialogHeader>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const res = requestRevision(revisionItem.id, revisionComment);
                if (res.ok) setRevisionItem(null);
              }}
              className="space-y-3 text-xs"
            >
              <textarea
                rows={3}
                required
                value={revisionComment}
                onChange={(e) => setRevisionComment(e.target.value)}
                placeholder="Informe o ajuste desejado..."
                className="w-full rounded-lg border border-border bg-background p-2.5"
              />
              <DialogFooter>
                <button
                  type="button"
                  onClick={() => setRevisionItem(null)}
                  className="h-9 rounded-full border border-border px-4 text-xs"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-full bg-destructive px-4 text-xs font-semibold text-destructive-foreground"
                >
                  Enviar pedido de ajuste
                </button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
