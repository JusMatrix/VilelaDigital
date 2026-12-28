import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  Plus,
  UserPlus,
  TrendingUp,
  Building2,
  Save,
  Megaphone,
  Target,
  Wallet,
  Eye,
  FileText,
  DollarSign,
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
import { useAgencyMarketing } from "@/lib/agency-os/marketing/AgencyMarketingContext";
import {
  calculateAgencyMarketingMetrics,
  calculateChannelPerformance,
  CAMPAIGN_STATUS_LABELS,
  CHANNEL_TYPE_LABELS,
  MARKETING_CHANNELS,
} from "@/lib/agency-os/marketing/store";
import type {
  AgencyMarketingCampaign,
  CampaignChannelType,
  CampaignStatus,
  MarketingScope,
} from "@/lib/agency-os/marketing/types";
import { formatDateBr } from "@/lib/agency-os/store";
import { brl } from "@/lib/mock-data";

const tooltipStyle = {
  background: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: 12,
  fontSize: 12,
};

function clientInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 2 || p === name.trim().split(/\s+/)[0]);
  if (parts.length === 0) return "CL";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

function formatAxisBrl(value: number): string {
  if (value >= 1000) {
    const k = value / 1000;
    return `R$ ${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return `R$ ${value}`;
}

export function MarketingAgenciaTab() {
  const { state, addCampaign, patchCampaign, captureLeadToCrm } = useAgencyMarketing();
  const [newOpen, setNewOpen] = useState(false);
  const [leadTargetCampaign, setLeadTargetCampaign] = useState<AgencyMarketingCampaign | null>(
    null,
  );

  const agencyCampaigns = useMemo(
    () => state.campaigns.filter((c) => c.scope === "agencia"),
    [state.campaigns],
  );
  const metrics = useMemo(
    () => calculateAgencyMarketingMetrics(state.campaigns),
    [state.campaigns],
  );
  const channels = useMemo(() => calculateChannelPerformance(state.campaigns), [state.campaigns]);

  const budgetPct =
    state.acquisitionGoal.targetInvestmentBrl > 0
      ? Math.min(
          100,
          Math.round(
            (metrics.totalInvestmentBrl / state.acquisitionGoal.targetInvestmentBrl) * 100,
          ),
        )
      : 0;
  const leadsPct =
    state.acquisitionGoal.targetLeads > 0
      ? Math.min(100, Math.round((metrics.totalLeads / state.acquisitionGoal.targetLeads) * 100))
      : 0;
  const contractsPct =
    state.acquisitionGoal.targetContracts > 0
      ? Math.min(
          100,
          Math.round((metrics.totalContracts / state.acquisitionGoal.targetContracts) * 100),
        )
      : 0;
  const cacPct =
    state.acquisitionGoal.targetMaxCacBrl > 0
      ? Math.min(100, Math.round((metrics.cacBrl / state.acquisitionGoal.targetMaxCacBrl) * 100))
      : 0;
  const cacHealthy = metrics.cacBrl <= state.acquisitionGoal.targetMaxCacBrl;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold">
            Crescimento da Própria Agência (isolado das campanhas de clientes)
          </h3>
          <p className="text-xs text-muted-foreground">
            Controle de investimento, CPL, CAC, ROI por canal e atribuição direta de leads ao CRM
            Comercial.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setNewOpen(true)}
          className="pill-primary flex h-8 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
        >
          <Plus className="size-3.5" />
          Nova campanha da agência
        </button>
      </div>

      {/* Faixa de Metas de Aquisição com barras de progresso */}
      <div className="ocean-card rounded-2xl p-4 text-xs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold">Acompanhamento das Metas de Aquisição</h4>
            <p className="text-[11px] text-muted-foreground">
              Receita atribuída de{" "}
              <strong className="text-success">{brl(metrics.totalAttributedRevenueBrl)}</strong> ·{" "}
              {metrics.totalMeetings} reuniões agendadas · conversão lead→contrato de{" "}
              <strong className="text-foreground">{metrics.leadToContractPct}%</strong>.
            </p>
          </div>
          <span className="rounded-full bg-success/15 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-success">
            ROI consolidado {metrics.roiPct}%
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-muted-foreground">Orçamento utilizado</span>
              <span className="font-semibold tabular-nums">{budgetPct}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full rounded-full bg-chart-1 transition-all"
                style={{ width: `${budgetPct}%` }}
              />
            </div>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              {brl(metrics.totalInvestmentBrl)} de {brl(state.acquisitionGoal.targetInvestmentBrl)}
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-muted-foreground">Meta de Leads</span>
              <span className="font-semibold tabular-nums text-success">{leadsPct}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full rounded-full bg-success transition-all"
                style={{ width: `${leadsPct}%` }}
              />
            </div>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              {metrics.totalLeads} de {state.acquisitionGoal.targetLeads} · CPL{" "}
              {brl(metrics.cplBrl, 2)}
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-muted-foreground">Meta de Contratos</span>
              <span className="font-semibold tabular-nums text-success">{contractsPct}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${contractsPct}%` }}
              />
            </div>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              {metrics.totalContracts} de {state.acquisitionGoal.targetContracts} fechados
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-muted-foreground">CAC vs. Teto</span>
              <span
                className={`font-semibold tabular-nums ${
                  cacHealthy ? "text-success" : "text-warning"
                }`}
              >
                {cacHealthy ? "Dentro do teto" : "Acima do teto"}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className={`h-full rounded-full transition-all ${
                  cacHealthy ? "bg-success" : "bg-warning"
                }`}
                style={{ width: `${cacPct}%` }}
              />
            </div>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              {brl(metrics.cacBrl, 2)} / máx. {brl(state.acquisitionGoal.targetMaxCacBrl)}
            </p>
          </div>
        </div>
      </div>

      {/* Gráfico + Tabela por canal */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="ocean-card rounded-2xl p-4">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h4 className="text-sm font-semibold">Investimento × Receita Atribuída por Canal</h4>
              <p className="text-[11px] text-muted-foreground">
                Somente campanhas de aquisição da própria agência.
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-chart-2" />
                Investimento
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-chart-1" />
                Receita
              </span>
              <TrendingUp className="size-4 text-primary" />
            </div>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={channels} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="channel" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={formatAxisBrl} width={58} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  cursor={false}
                  formatter={(value: unknown, name: unknown) => [
                    brl(Number(value) || 0),
                    String(name ?? ""),
                  ]}
                />
                <Bar
                  dataKey="investmentBrl"
                  name="Investimento"
                  fill="var(--chart-2)"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="attributedRevenueBrl"
                  name="Receita Atribuída"
                  fill="var(--chart-1)"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="ocean-card overflow-x-auto rounded-2xl p-4">
          <div className="mb-3 flex items-center justify-between">
            <h4 className="text-sm font-semibold">Indicadores por canal (Agência)</h4>
            <Target className="size-4 text-primary" />
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border text-[11px] text-muted-foreground">
              <tr>
                <th className="py-2 font-semibold">Canal</th>
                <th className="py-2 text-right font-semibold">Invest.</th>
                <th className="py-2 text-right font-semibold">Leads</th>
                <th className="py-2 text-right font-semibold">CPL</th>
                <th className="py-2 text-right font-semibold">CAC</th>
                <th className="py-2 text-right font-semibold">ROI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {channels.map((ch) => (
                <tr key={ch.channel}>
                  <td className="py-2.5 font-medium">{ch.channel}</td>
                  <td className="py-2.5 text-right tabular-nums">{brl(ch.investmentBrl)}</td>
                  <td className="py-2.5 text-right tabular-nums">{ch.leads}</td>
                  <td className="py-2.5 text-right tabular-nums">{brl(ch.cplBrl, 2)}</td>
                  <td className="py-2.5 text-right tabular-nums">{brl(ch.cacBrl, 2)}</td>
                  <td className="py-2.5 text-right font-semibold tabular-nums text-success">
                    {ch.roiPct}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Lista de Campanhas da Agência */}
      <div className="grid gap-3 lg:grid-cols-2">
        {agencyCampaigns.map((cmp) => {
          const cpl = cmp.leadsGenerated > 0 ? cmp.investmentBrl / cmp.leadsGenerated : 0;
          const roi =
            cmp.investmentBrl > 0
              ? Math.round(
                  ((cmp.attributedRevenueBrl - cmp.investmentBrl) / cmp.investmentBrl) * 100,
                )
              : 0;
          return (
            <div
              key={cmp.id}
              className="ocean-card flex flex-col justify-between space-y-3 rounded-2xl p-4 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary">
                      Agência
                    </span>
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground">
                      {CHANNEL_TYPE_LABELS[cmp.channelType]}
                    </span>
                  </div>
                  <h4 className="mt-1.5 text-sm font-semibold">{cmp.name}</h4>
                  <p className="mt-0.5 text-muted-foreground">
                    {cmp.channel} · Início {formatDateBr(cmp.startDate)}
                  </p>
                </div>
                <select
                  aria-label={`Status campanha ${cmp.name}`}
                  value={cmp.status}
                  onChange={(e) =>
                    patchCampaign(cmp.id, { status: e.target.value as CampaignStatus })
                  }
                  className="h-7 rounded-full border border-border bg-background px-2.5 text-[11px]"
                >
                  {(Object.keys(CAMPAIGN_STATUS_LABELS) as CampaignStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {CAMPAIGN_STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
              </div>

              <p className="text-muted-foreground">{cmp.objective}</p>

              <div className="grid grid-cols-4 gap-2 rounded-lg bg-secondary/40 p-2.5 text-center">
                <div>
                  <p className="font-semibold tabular-nums">{brl(cmp.investmentBrl)}</p>
                  <p className="text-[10px] text-muted-foreground">Investido</p>
                </div>
                <div>
                  <p className="font-semibold tabular-nums">{cmp.leadsGenerated}</p>
                  <p className="text-[10px] text-muted-foreground">CPL {brl(cpl, 2)}</p>
                </div>
                <div>
                  <p className="font-semibold tabular-nums">
                    {cmp.meetingsScheduled} / {cmp.contractsClosed}
                  </p>
                  <p className="text-[10px] text-muted-foreground">Reun. / Fech.</p>
                </div>
                <div>
                  <p className="font-semibold tabular-nums text-success">{roi}%</p>
                  <p className="text-[10px] text-muted-foreground">ROI</p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5">
                <span className="text-[11px] text-muted-foreground">
                  Receita atribuída: <strong>{brl(cmp.attributedRevenueBrl)}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setLeadTargetCampaign(cmp)}
                  className="inline-flex h-7 items-center gap-1 rounded-full border border-border bg-background px-3 text-[11px] font-medium hover:bg-accent"
                >
                  <UserPlus className="size-3 text-primary" />
                  Captar lead → CRM
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <NewCampaignDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        scope="agencia"
        onCreate={(payload) => {
          const res = addCampaign(payload);
          if (res.ok) setNewOpen(false);
        }}
      />

      {leadTargetCampaign && (
        <CaptureLeadToCrmDialog
          campaign={leadTargetCampaign}
          onClose={() => setLeadTargetCampaign(null)}
          onCapture={(payload) => {
            const res = captureLeadToCrm(payload);
            if (res.ok) setLeadTargetCampaign(null);
          }}
        />
      )}
    </div>
  );
}

export function MarketingClientesTab({
  onOpenClientContents,
}: {
  onOpenClientContents?: (clientName: string) => void;
}) {
  const { state, saveClientProfile, addCampaign, patchCampaign } = useAgencyMarketing();
  const { state: commercial } = useAgencyCommercial();

  const clientNames = useMemo(() => {
    const set = new Set<string>();
    for (const p of state.clientProfiles) set.add(p.clientName);
    for (const c of commercial.contracts) set.add(c.clientName);
    for (const cmp of state.campaigns) {
      if (cmp.scope === "cliente" && cmp.clientName) set.add(cmp.clientName);
    }
    return Array.from(set);
  }, [state.clientProfiles, state.campaigns, commercial.contracts]);

  const [selectedClient, setSelectedClient] = useState<string>(
    clientNames[0] ?? "Clínica Vida Plena",
  );
  const [newCampaignOpen, setNewCampaignOpen] = useState(false);

  const profile = state.clientProfiles.find((p) => p.clientName === selectedClient);
  const [positioning, setPositioning] = useState(profile?.positioning ?? "");
  const [targetAudience, setTargetAudience] = useState(profile?.targetAudience ?? "");
  const [toneOfVoice, setToneOfVoice] = useState(profile?.toneOfVoice ?? "");
  const [visualIdentity, setVisualIdentity] = useState(profile?.visualIdentity ?? "");
  const [strategicPlan, setStrategicPlan] = useState(profile?.strategicPlan ?? "");
  const [monthlyGoals, setMonthlyGoals] = useState(profile?.monthlyGoals ?? "");

  useEffect(() => {
    setPositioning(profile?.positioning ?? "");
    setTargetAudience(profile?.targetAudience ?? "");
    setToneOfVoice(profile?.toneOfVoice ?? "");
    setVisualIdentity(profile?.visualIdentity ?? "");
    setStrategicPlan(profile?.strategicPlan ?? "");
    setMonthlyGoals(profile?.monthlyGoals ?? "");
  }, [profile, selectedClient]);

  const clientCampaigns = useMemo(
    () => state.campaigns.filter((c) => c.scope === "cliente" && c.clientName === selectedClient),
    [state.campaigns, selectedClient],
  );
  const clientContentsCount = useMemo(
    () =>
      state.contents.filter((c) => c.scope === "cliente" && c.clientName === selectedClient).length,
    [state.contents, selectedClient],
  );

  const totalInvestment = clientCampaigns.reduce((s, c) => s + c.investmentBrl, 0);
  const totalLeads = clientCampaigns.reduce((s, c) => s + c.leadsGenerated, 0);
  const totalConversions = clientCampaigns.reduce((s, c) => s + c.contractsClosed, 0);
  const totalReach = clientCampaigns.reduce((s, c) => s + c.reach, 0);
  const totalRevenue = clientCampaigns.reduce((s, c) => s + c.attributedRevenueBrl, 0);
  const clientCpl = totalLeads > 0 ? totalInvestment / totalLeads : 0;
  const conversionRate = totalLeads > 0 ? Math.round((totalConversions / totalLeads) * 100) : 0;
  const roas = totalInvestment > 0 ? totalRevenue / totalInvestment : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-xl border border-border bg-secondary/70 text-[11px] font-bold">
            {clientInitials(selectedClient)}
          </span>
          <Building2 className="size-4 text-primary" />
          <span className="text-xs font-semibold">Cliente selecionado:</span>
          <select
            aria-label="Selecionar cliente marketing"
            value={selectedClient}
            onChange={(e) => setSelectedClient(e.target.value)}
            className="h-8 rounded-full border border-border bg-card px-3 text-xs font-medium outline-hidden focus:border-ring"
          >
            {clientNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenClientContents && (
            <button
              type="button"
              onClick={() => onOpenClientContents(selectedClient)}
              className="flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium hover:bg-accent"
            >
              <FileText className="size-3.5 text-chart-1" />
              Ver conteúdos ({clientContentsCount})
            </button>
          )}
          <button
            type="button"
            onClick={() => setNewCampaignOpen(true)}
            className="pill-primary flex h-8 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
          >
            <Plus className="size-3.5" />
            Nova campanha para {selectedClient}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="ocean-card rounded-2xl p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-medium text-muted-foreground">Verba de mídia</p>
            <Wallet className="size-3.5 text-chart-1" />
          </div>
          <p className="mt-1.5 text-lg font-bold tabular-nums">{brl(totalInvestment, 2)}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
            {totalLeads > 0 ? `CPL médio ${brl(clientCpl, 2)}` : "Sem leads registrados"}
          </p>
        </div>

        <div className="ocean-card rounded-2xl p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-medium text-muted-foreground">Alcance & Leads</p>
            <Eye className="size-3.5 text-primary" />
          </div>
          <p className="mt-1.5 text-lg font-bold tabular-nums">
            {totalReach.toLocaleString("pt-BR")}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
            {totalLeads} leads · {totalConversions} conv. ({conversionRate}%)
          </p>
        </div>

        <div className="ocean-card rounded-2xl p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-medium text-muted-foreground">Receita estimada</p>
            <DollarSign className="size-3.5 text-success" />
          </div>
          <p className="mt-1.5 text-lg font-bold tabular-nums text-success">{brl(totalRevenue)}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
            {roas > 0 ? `ROAS ${roas.toFixed(1)}x sobre mídia` : "Sem retorno atribuído"}
          </p>
        </div>

        <div className="ocean-card rounded-2xl p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-medium text-muted-foreground">Peças no calendário</p>
            <FileText className="size-3.5 text-chart-1" />
          </div>
          <p className="mt-1.5 text-lg font-bold tabular-nums">{clientContentsCount}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {clientCampaigns.length} campanha(s) ativa(s)
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Briefing & Estratégia Individual */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveClientProfile({
              clientName: selectedClient,
              positioning,
              targetAudience,
              toneOfVoice,
              visualIdentity,
              strategicPlan,
              monthlyGoals,
            });
          }}
          className="ocean-card space-y-3 rounded-2xl p-4 text-xs"
        >
          <div className="flex items-center justify-between">
            <div>
              <h4 className="text-sm font-semibold">Briefing & Estratégia · {selectedClient}</h4>
              <p className="text-[11px] text-muted-foreground">
                Posicionamento, público-alvo, tom de voz e identidade visual exclusivos.
              </p>
            </div>
            <button
              type="submit"
              className="pill-primary inline-flex h-8 items-center gap-1.5 rounded-full bg-primary px-3.5 text-xs font-semibold text-primary-foreground"
            >
              <Save className="size-3.5" />
              Salvar
            </button>
          </div>

          <div>
            <label className="mb-1 block font-medium">Posicionamento</label>
            <textarea
              rows={2}
              value={positioning}
              onChange={(e) => setPositioning(e.target.value)}
              className="w-full rounded-lg border border-border bg-background p-2.5 leading-relaxed"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium">Público-alvo</label>
              <textarea
                rows={2}
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                className="w-full rounded-lg border border-border bg-background p-2.5 leading-relaxed"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Tom de voz</label>
              <textarea
                rows={2}
                value={toneOfVoice}
                onChange={(e) => setToneOfVoice(e.target.value)}
                className="w-full rounded-lg border border-border bg-background p-2.5 leading-relaxed"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block font-medium">Identidade visual</label>
            <textarea
              rows={2}
              value={visualIdentity}
              onChange={(e) => setVisualIdentity(e.target.value)}
              className="w-full rounded-lg border border-border bg-background p-2.5 leading-relaxed"
            />
          </div>
          <div>
            <label className="mb-1 block font-medium">Planejamento estratégico</label>
            <textarea
              rows={2}
              value={strategicPlan}
              onChange={(e) => setStrategicPlan(e.target.value)}
              className="w-full rounded-lg border border-border bg-background p-2.5 leading-relaxed"
            />
          </div>
          <div>
            <label className="mb-1 block font-medium">Metas mensais</label>
            <textarea
              rows={2}
              value={monthlyGoals}
              onChange={(e) => setMonthlyGoals(e.target.value)}
              className="w-full rounded-lg border border-border bg-background p-2.5 leading-relaxed"
            />
          </div>
        </form>

        {/* Campanhas do Cliente */}
        <div className="ocean-card space-y-3 rounded-2xl p-4 text-xs">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold">
              Campanhas de {selectedClient} ({clientCampaigns.length})
            </h4>
            <Megaphone className="size-4 text-primary" />
          </div>

          {clientCampaigns.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-6 text-center text-muted-foreground">
              Nenhuma campanha cadastrada para {selectedClient}.
            </p>
          ) : (
            <div className="space-y-3">
              {clientCampaigns.map((cmp) => (
                <div key={cmp.id} className="space-y-2 rounded-lg border border-border p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">{cmp.name}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {cmp.channel} · Início {formatDateBr(cmp.startDate)}
                      </p>
                    </div>
                    <select
                      aria-label={`Status campanha cliente ${cmp.name}`}
                      value={cmp.status}
                      onChange={(e) =>
                        patchCampaign(cmp.id, { status: e.target.value as CampaignStatus })
                      }
                      className="h-7 rounded-full border border-border bg-background px-2 text-[11px]"
                    >
                      {(Object.keys(CAMPAIGN_STATUS_LABELS) as CampaignStatus[]).map((st) => (
                        <option key={st} value={st}>
                          {CAMPAIGN_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <p className="text-muted-foreground">{cmp.objective}</p>
                  <div className="grid grid-cols-3 gap-2 rounded bg-secondary/40 p-2 text-center">
                    <div>
                      <p className="font-semibold tabular-nums">{brl(cmp.investmentBrl)}</p>
                      <p className="text-[10px] text-muted-foreground">Verba mídia</p>
                    </div>
                    <div>
                      <p className="font-semibold tabular-nums">{cmp.leadsGenerated}</p>
                      <p className="text-[10px] text-muted-foreground">Leads</p>
                    </div>
                    <div>
                      <p className="font-semibold tabular-nums text-success">
                        {cmp.contractsClosed}
                      </p>
                      <p className="text-[10px] text-muted-foreground">Conversões</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <NewCampaignDialog
        open={newCampaignOpen}
        onOpenChange={setNewCampaignOpen}
        scope="cliente"
        clientName={selectedClient}
        onCreate={(payload) => {
          const res = addCampaign(payload);
          if (res.ok) setNewCampaignOpen(false);
        }}
      />
    </div>
  );
}

function NewCampaignDialog({
  open,
  onOpenChange,
  scope,
  clientName,
  onCreate,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  scope: MarketingScope;
  clientName?: string;
  onCreate: (input: {
    scope: MarketingScope;
    clientName?: string | undefined;
    name: string;
    channel: string;
    channelType: CampaignChannelType;
    objective: string;
    landingPageUrl?: string | undefined;
    startDate: string;
    investmentBrl: number;
  }) => void;
}) {
  const [name, setName] = useState("");
  const [channel, setChannel] = useState<string>(MARKETING_CHANNELS[1]);
  const [channelType, setChannelType] = useState<CampaignChannelType>("trafego_pago");
  const [objective, setObjective] = useState("");
  const [landingPageUrl, setLandingPageUrl] = useState("");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [investment, setInvestment] = useState("2000");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !objective.trim()) {
      toast.error("Informe nome e objetivo da campanha.");
      return;
    }
    onCreate({
      scope,
      clientName: scope === "cliente" ? clientName : undefined,
      name,
      channel,
      channelType,
      objective,
      landingPageUrl: landingPageUrl.trim() || undefined,
      startDate,
      investmentBrl: Number(investment) || 0,
    });
    setName("");
    setObjective("");
    setLandingPageUrl("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {scope === "agencia"
              ? "Nova campanha da própria agência"
              : `Nova campanha para ${clientName}`}
          </DialogTitle>
          <DialogDescription>
            Campanhas da agência e campanhas dos clientes permanecem estritamente separadas nos
            indicadores.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium">Nome da campanha</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="Ex.: Captação Q1 · Diagnóstico IA"
              className="h-9 w-full rounded-lg border border-border bg-background px-3"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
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
              <label className="mb-1 block font-medium">Frente de aquisição</label>
              <select
                value={channelType}
                onChange={(e) => setChannelType(e.target.value as CampaignChannelType)}
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              >
                {(Object.keys(CHANNEL_TYPE_LABELS) as CampaignChannelType[]).map((t) => (
                  <option key={t} value={t}>
                    {CHANNEL_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block font-medium">Objetivo</label>
            <input
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              required
              placeholder="Ex.: Gerar 40 leads qualificados no mês"
              className="h-9 w-full rounded-lg border border-border bg-background px-3"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-medium">Data início</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Investimento (R$)</label>
              <input
                type="number"
                min="0"
                step="50"
                value={investment}
                onChange={(e) => setInvestment(e.target.value)}
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Landing Page (opc.)</label>
              <input
                value={landingPageUrl}
                onChange={(e) => setLandingPageUrl(e.target.value)}
                placeholder="https://..."
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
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
              Criar campanha
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function CaptureLeadToCrmDialog({
  campaign,
  onClose,
  onCapture,
}: {
  campaign: AgencyMarketingCampaign;
  onClose: () => void;
  onCapture: (input: {
    campaignId: string;
    companyName: string;
    contactName: string;
    segment: string;
    city: string;
    stateUf: string;
    whatsapp: string;
    email: string;
    notes?: string | undefined;
  }) => void;
}) {
  const [companyName, setCompanyName] = useState("");
  const [contactName, setContactName] = useState("");
  const [segment, setSegment] = useState("Clínicas e Saúde");
  const [city, setCity] = useState("São Paulo");
  const [stateUf, setStateUf] = useState("SP");
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !contactName.trim()) {
      toast.error("Informe empresa e contato comercial.");
      return;
    }
    onCapture({
      campaignId: campaign.id,
      companyName,
      contactName,
      segment,
      city,
      stateUf,
      whatsapp,
      email,
      notes: notes.trim() || undefined,
    });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Captar lead da campanha para o CRM Comercial</DialogTitle>
          <DialogDescription>
            Origem atribuída automaticamente: <strong>{campaign.name}</strong> ({campaign.channel}).
            Passa automaticamente pela verificação de duplicidade do CRM.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium">Empresa *</label>
              <input
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                required
                placeholder="Ex.: Clínica Aurora"
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Contato comercial *</label>
              <input
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                required
                placeholder="Ex.: Dr. Marcos"
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-medium">Segmento</label>
              <input
                value={segment}
                onChange={(e) => setSegment(e.target.value)}
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Cidade</label>
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">UF</label>
              <input
                value={stateUf}
                onChange={(e) => setStateUf(e.target.value)}
                maxLength={2}
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium">WhatsApp comercial</label>
              <input
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="(11) 99999-0000"
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">E-mail comercial</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="contato@empresa.com.br"
                className="h-9 w-full rounded-lg border border-border bg-background px-3"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block font-medium">Observações</label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Interesse manifestado no formulário/anúncio"
              className="h-9 w-full rounded-lg border border-border bg-background px-3"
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
              className="pill-primary h-9 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground"
            >
              Enviar para CRM Comercial
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
