import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Sparkles,
  CalendarDays,
  Palette,
  CheckCircle2,
  XCircle,
  CalendarClock,
  Building2,
  Megaphone,
  BarChart3,
  Pencil,
  Trash2,
  TrendingUp,
  Clock,
} from "lucide-react";
import { PageHeader, head } from "@/components/app/AppShell";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDateBr } from "@/lib/agency-os/store";
import { useExpansion } from "@/lib/expansion/ExpansionContext";
import { CONTENT_STATUS_LABELS, CONTENT_TYPE_LABELS } from "@/lib/expansion/store";
import type { ContentType, MarketingCampaign, MarketingContent } from "@/lib/expansion/types";
import { useTenant } from "@/lib/foundation/TenantContext";
import { brl } from "@/lib/mock-data";

export const Route = createFileRoute("/marketing")({
  head: head("Marketing", "Estúdio de conteúdo com IA, aprovação humana e calendário editorial."),
  component: MarketingPage,
});

function MarketingPage() {
  const { activeOrganization, can } = useTenant();
  const {
    brandProfile,
    contents,
    campaigns,
    updateBrand,
    generateContent,
    reviewContent,
    editContent,
    removeContent,
    addCampaign,
    setCampaignStatus,
    editCampaign,
    removeCampaign,
  } = useExpansion();

  const [activeTab, setActiveTab] = useState("estudio");
  const [title, setTitle] = useState("");
  const [contentType, setContentType] = useState<ContentType>("post_instagram");
  const [objective, setObjective] = useState("");
  const [scheduledFor, setScheduledFor] = useState("2027-01-10");

  const [cmpName, setCmpName] = useState("");
  const [cmpChannel, setCmpChannel] = useState("Instagram + WhatsApp");
  const [cmpBudget, setCmpBudget] = useState("3000");
  const [cmpBriefing, setCmpBriefing] = useState("");

  const [editingContent, setEditingContent] = useState<MarketingContent | null>(null);
  const [editingCampaign, setEditingCampaign] = useState<MarketingCampaign | null>(null);

  const [targetAudience, setTargetAudience] = useState(brandProfile?.targetAudience ?? "");
  const [toneOfVoice, setToneOfVoice] = useState(brandProfile?.toneOfVoice ?? "");
  const [valueProposition, setValueProposition] = useState(brandProfile?.valueProposition ?? "");
  const [productsSummary, setProductsSummary] = useState(brandProfile?.productsSummary ?? "");

  useEffect(() => {
    setTargetAudience(brandProfile?.targetAudience ?? "");
    setToneOfVoice(brandProfile?.toneOfVoice ?? "");
    setValueProposition(brandProfile?.valueProposition ?? "");
    setProductsSummary(brandProfile?.productsSummary ?? "");
  }, [brandProfile]);

  const canWrite = can("crm:write");

  if (!activeOrganization) {
    return (
      <div className="ocean-card mx-auto max-w-lg rounded-2xl p-8 text-center">
        <Building2 className="mx-auto size-10 text-muted-foreground" />
        <h1 className="mt-4 text-xl font-semibold">Selecione uma empresa</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          O estúdio de Marketing e o perfil de marca são isolados por empresa.
        </p>
      </div>
    );
  }

  const editorialItems = contents
    .filter((c) => c.status === "aprovado" || c.status === "agendado" || c.status === "publicado")
    .sort((a, b) => (a.scheduledFor ?? "9999").localeCompare(b.scheduledFor ?? "9999"));

  const pendingContents = contents.filter((c) => c.status === "aguardando_aprovacao").length;
  const activeCampaigns = campaigns.filter((c) => c.status === "ativa").length;
  const totalBudget = campaigns.reduce((s, c) => s + c.budgetBrl, 0);
  const totalReach = campaigns.reduce((s, c) => s + c.reach, 0);
  const totalLeads = campaigns.reduce((s, c) => s + c.leadsGenerated, 0);
  const totalConversions = campaigns.reduce((s, c) => s + c.conversions, 0);
  const cpl = totalLeads > 0 ? totalBudget / totalLeads : 0;

  return (
    <>
      <PageHeader
        title="Marketing"
        description={`Produção de conteúdo com Copywriter/Social Media IA e aprovação humana para ${activeOrganization.tradeName}.`}
      />

      {/* 4 KPIs clicáveis no padrão ocean-card */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveTab("estudio")}
          className={`ocean-card rounded-2xl p-4 text-left transition-colors ${
            activeTab === "estudio" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Peças no Estúdio
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <Sparkles className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{contents.length}</p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {editorialItems.length} aprovada(s) no calendário
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("estudio")}
          className={`ocean-card rounded-2xl p-4 text-left transition-colors ${
            pendingContents > 0 ? "hover:border-warning/60" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Aguardando Revisão
            </span>
            <span
              className={`flex size-7 items-center justify-center rounded-lg ${
                pendingContents > 0 ? "bg-warning/15 text-warning" : "bg-success/15 text-success"
              }`}
            >
              <Clock className="size-3.5" />
            </span>
          </div>
          <p
            className={`mt-2 text-2xl font-bold tracking-tight tabular-nums ${
              pendingContents > 0 ? "text-warning" : "text-success"
            }`}
          >
            {pendingContents}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {pendingContents > 0 ? "Prontas para aprovação humana" : "Fila de aprovação zerada"}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("campanhas")}
          className={`ocean-card rounded-2xl p-4 text-left transition-colors ${
            activeTab === "campanhas" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Campanhas Ativas
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-chart-1/15 text-chart-1">
              <Megaphone className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
            {activeCampaigns}/{campaigns.length}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            Verba total: {brl(totalBudget)}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("relatorios")}
          className={`ocean-card rounded-2xl p-4 text-left transition-colors ${
            activeTab === "relatorios" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Leads & Conversões
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-success/15 text-success">
              <TrendingUp className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums text-success">
            {totalConversions}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {totalLeads} leads · CPL {totalLeads > 0 ? brl(cpl, 2) : "—"}
          </p>
        </button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-5">
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="estudio" className="gap-1.5">
            <Sparkles className="size-3.5" />
            Estúdio & Aprovação ({contents.length})
          </TabsTrigger>
          <TabsTrigger value="calendario" className="gap-1.5">
            <CalendarDays className="size-3.5" />
            Calendário Editorial ({editorialItems.length})
          </TabsTrigger>
          <TabsTrigger value="campanhas" className="gap-1.5">
            <Megaphone className="size-3.5" />
            Campanhas & Briefings ({campaigns.length})
          </TabsTrigger>
          <TabsTrigger value="relatorios" className="gap-1.5">
            <BarChart3 className="size-3.5" />
            Relatórios
          </TabsTrigger>
          <TabsTrigger value="marca" className="gap-1.5">
            <Palette className="size-3.5" />
            Perfil da Marca
          </TabsTrigger>
        </TabsList>

        <TabsContent value="estudio" className="space-y-5">
          {canWrite && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!title.trim() || !objective.trim()) return;
                generateContent({ title, contentType, objective, scheduledFor });
                setTitle("");
                setObjective("");
              }}
              className="ocean-card grid gap-3 rounded-2xl p-5 sm:grid-cols-2 lg:grid-cols-4"
            >
              <label className="block space-y-1 sm:col-span-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Tema / Título da peça *
                </span>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex.: Agendamento rápido pelo WhatsApp aos sábados"
                  className="h-9 w-full rounded-xl border border-border bg-background px-3 text-sm outline-hidden focus:border-ring"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-muted-foreground">Tipo de conteúdo</span>
                <select
                  value={contentType}
                  onChange={(e) => setContentType(e.target.value as ContentType)}
                  className="h-9 w-full rounded-xl border border-border bg-background px-2.5 text-xs outline-hidden focus:border-ring"
                >
                  {(Object.keys(CONTENT_TYPE_LABELS) as ContentType[]).map((t) => (
                    <option key={t} value={t}>
                      {CONTENT_TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-muted-foreground">Data sugerida</span>
                <input
                  type="date"
                  value={scheduledFor}
                  onChange={(e) => setScheduledFor(e.target.value)}
                  className="h-9 w-full rounded-xl border border-border bg-background px-2.5 text-xs outline-hidden focus:border-ring"
                />
              </label>
              <label className="block space-y-1 sm:col-span-2 lg:col-span-3">
                <span className="text-xs font-medium text-muted-foreground">
                  Objetivo e contexto *
                </span>
                <input
                  required
                  value={objective}
                  onChange={(e) => setObjective(e.target.value)}
                  placeholder="Ex.: Atrair leads qualificados da região para consulta preventiva"
                  className="h-9 w-full rounded-xl border border-border bg-background px-3 text-sm outline-hidden focus:border-ring"
                />
              </label>
              <div className="flex items-end">
                <button
                  type="submit"
                  className="pill-primary flex h-9 w-full items-center justify-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-90"
                >
                  <Sparkles className="size-3.5" />
                  Gerar com IA
                </button>
              </div>
            </form>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            {contents.length === 0 ? (
              <p className="ocean-card rounded-2xl border-dashed p-8 text-center text-sm text-muted-foreground lg:col-span-2">
                Nenhum conteúdo gerado ainda. Use o formulário acima para criar a primeira peça.
              </p>
            ) : (
              contents.map((item) => (
                <div
                  key={item.id}
                  className="ocean-card flex flex-col space-y-3 rounded-2xl p-5 transition-colors hover:border-primary/40"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold">{item.title}</h3>
                      <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                        {item.channel} · {item.generatedByAgent}
                        {item.scheduledFor ? ` · Data: ${formatDateBr(item.scheduledFor)}` : ""}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                        item.status === "aguardando_aprovacao"
                          ? "bg-warning/15 text-warning"
                          : item.status === "rejeitado"
                            ? "bg-destructive/15 text-destructive"
                            : "bg-success/15 text-success"
                      }`}
                    >
                      {CONTENT_STATUS_LABELS[item.status]}
                    </span>
                  </div>
                  <p className="flex-1 whitespace-pre-line rounded-xl border border-border/60 bg-sidebar p-3.5 text-xs leading-relaxed">
                    {item.copyText}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 border-t border-border/80 pt-3">
                    {item.status === "aguardando_aprovacao" && canWrite && (
                      <>
                        <button
                          type="button"
                          onClick={() => reviewContent(item.id, "aprovado")}
                          className="pill-primary flex h-8 items-center gap-1 rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground hover:opacity-90"
                        >
                          <CheckCircle2 className="size-3.5" />
                          Aprovar
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            reviewContent(item.id, "agendado", {
                              scheduledFor: item.scheduledFor ?? "2027-01-12",
                            })
                          }
                          className="flex h-8 items-center gap-1 rounded-full border border-border px-3 text-xs font-medium hover:bg-accent"
                        >
                          <CalendarClock className="size-3.5" />
                          Agendar
                        </button>
                        <button
                          type="button"
                          onClick={() => reviewContent(item.id, "rejeitado")}
                          className="flex h-8 items-center gap-1 rounded-full border border-destructive/30 px-2.5 text-xs font-medium text-destructive hover:bg-destructive/10"
                        >
                          <XCircle className="size-3.5" />
                          Rejeitar
                        </button>
                      </>
                    )}
                    {canWrite && (
                      <div className="ml-auto flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={`Editar peça ${item.title}`}
                          onClick={() => setEditingContent(item)}
                          className="inline-flex h-7 items-center gap-1 rounded-full border border-border px-2.5 text-[11px] font-medium hover:border-primary/40 hover:text-primary"
                        >
                          <Pencil className="size-3" />
                          Editar
                        </button>
                        <button
                          type="button"
                          aria-label={`Remover peça ${item.title}`}
                          onClick={() => removeContent(item.id)}
                          className="inline-flex h-7 items-center justify-center rounded-full border border-destructive/30 px-2 text-destructive hover:bg-destructive/10"
                        >
                          <Trash2 className="size-3" />
                        </button>
                      </div>
                    )}
                  </div>
                  {item.reviewedBy && (
                    <p className="text-[11px] text-muted-foreground">
                      Revisado por {item.reviewedBy}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </TabsContent>

        <TabsContent value="calendario">
          <div className="ocean-card overflow-hidden rounded-2xl">
            {editorialItems.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground">
                Nenhum conteúdo aprovado ou agendado no calendário editorial ainda.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {editorialItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col gap-2 px-5 py-4 transition-colors hover:bg-accent/15 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{item.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.channel} · {CONTENT_TYPE_LABELS[item.contentType]} · Revisado por{" "}
                        {item.reviewedBy ?? "Equipe"}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 text-xs">
                      <span className="rounded-full bg-secondary px-2.5 py-0.5 tabular-nums">
                        {item.scheduledFor ? formatDateBr(item.scheduledFor) : "Sem data"}
                      </span>
                      <span className="rounded-full bg-success/15 px-2.5 py-0.5 font-semibold text-success">
                        {CONTENT_STATUS_LABELS[item.status]}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="campanhas" className="space-y-5">
          {canWrite && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!cmpName.trim() || !cmpBriefing.trim()) return;
                addCampaign({
                  name: cmpName,
                  channel: cmpChannel,
                  budgetBrl: Number(cmpBudget) || 0,
                  briefing: cmpBriefing,
                });
                setCmpName("");
                setCmpBriefing("");
              }}
              className="ocean-card grid gap-3 rounded-2xl p-5 sm:grid-cols-3"
            >
              <label className="block space-y-1">
                <span className="text-xs font-medium text-muted-foreground">
                  Nome da campanha *
                </span>
                <input
                  required
                  value={cmpName}
                  onChange={(e) => setCmpName(e.target.value)}
                  placeholder="Ex.: Captação Q1 · Diagnóstico IA"
                  className="h-9 w-full rounded-xl border border-border bg-background px-3 text-sm outline-hidden focus:border-ring"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-muted-foreground">Canal principal</span>
                <input
                  value={cmpChannel}
                  onChange={(e) => setCmpChannel(e.target.value)}
                  className="h-9 w-full rounded-xl border border-border bg-background px-3 text-sm outline-hidden focus:border-ring"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-muted-foreground">Orçamento (BRL)</span>
                <input
                  type="number"
                  min={0}
                  value={cmpBudget}
                  onChange={(e) => setCmpBudget(e.target.value)}
                  className="h-9 w-full rounded-xl border border-border bg-background px-3 text-sm outline-hidden focus:border-ring"
                />
              </label>
              <label className="block space-y-1 sm:col-span-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Briefing da campanha *
                </span>
                <input
                  required
                  value={cmpBriefing}
                  onChange={(e) => setCmpBriefing(e.target.value)}
                  placeholder="Público, oferta principal, CTA e meta de leads"
                  className="h-9 w-full rounded-xl border border-border bg-background px-3 text-sm outline-hidden focus:border-ring"
                />
              </label>
              <div className="flex items-end">
                <button
                  type="submit"
                  className="pill-primary h-9 w-full rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-90"
                >
                  Criar campanha
                </button>
              </div>
            </form>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            {campaigns.length === 0 ? (
              <p className="ocean-card rounded-2xl border-dashed p-8 text-center text-sm text-muted-foreground md:col-span-2">
                Nenhuma campanha cadastrada ainda.
              </p>
            ) : (
              campaigns.map((cmp) => (
                <div
                  key={cmp.id}
                  className="ocean-card flex flex-col space-y-3 rounded-2xl p-5 transition-colors hover:border-primary/40"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold">{cmp.name}</h3>
                      <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                        {cmp.channel} · Orçamento {brl(cmp.budgetBrl)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <select
                        disabled={!canWrite}
                        aria-label={`Status da campanha ${cmp.name}`}
                        value={cmp.status}
                        onChange={(e) =>
                          setCampaignStatus(cmp.id, e.target.value as MarketingCampaign["status"])
                        }
                        className="h-7 rounded-full border border-border bg-background px-2.5 text-xs"
                      >
                        <option value="planejada">Planejada</option>
                        <option value="ativa">Ativa</option>
                        <option value="concluida">Concluída</option>
                      </select>
                      {canWrite && (
                        <>
                          <button
                            type="button"
                            aria-label={`Editar campanha ${cmp.name}`}
                            onClick={() => setEditingCampaign(cmp)}
                            className="inline-flex size-7 items-center justify-center rounded-full border border-border hover:border-primary/40 hover:text-primary"
                          >
                            <Pencil className="size-3" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Remover campanha ${cmp.name}`}
                            onClick={() => removeCampaign(cmp.id)}
                            className="inline-flex size-7 items-center justify-center rounded-full border border-destructive/30 text-destructive hover:bg-destructive/10"
                          >
                            <Trash2 className="size-3" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  <p className="rounded-xl border border-border/60 bg-sidebar p-3 text-xs leading-relaxed text-muted-foreground">
                    {cmp.briefing}
                  </p>
                  <div className="grid grid-cols-3 gap-2 border-t border-border/80 pt-3 text-center text-xs">
                    <div>
                      <p className="font-semibold tabular-nums">
                        {cmp.reach.toLocaleString("pt-BR")}
                      </p>
                      <p className="text-[11px] text-muted-foreground">Alcance</p>
                    </div>
                    <div>
                      <p className="font-semibold tabular-nums">{cmp.leadsGenerated}</p>
                      <p className="text-[11px] text-muted-foreground">Leads</p>
                    </div>
                    <div>
                      <p className="font-semibold tabular-nums text-success">{cmp.conversions}</p>
                      <p className="text-[11px] text-muted-foreground">Conversões</p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </TabsContent>

        <TabsContent value="relatorios" className="space-y-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="ocean-card rounded-2xl p-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Alcance acumulado
              </p>
              <p className="mt-2 text-2xl font-bold tabular-nums">
                {totalReach.toLocaleString("pt-BR")}
              </p>
            </div>
            <div className="ocean-card rounded-2xl p-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Leads gerados
              </p>
              <p className="mt-2 text-2xl font-bold tabular-nums">{totalLeads}</p>
            </div>
            <div className="ocean-card rounded-2xl p-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Conversões
              </p>
              <p className="mt-2 text-2xl font-bold tabular-nums text-success">
                {totalConversions}
              </p>
              {totalLeads > 0 && (
                <p className="mt-1 text-xs text-success tabular-nums">
                  {Math.round((totalConversions / totalLeads) * 100)}% taxa de conversão
                </p>
              )}
            </div>
            <div className="ocean-card rounded-2xl p-4">
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                CPL médio
              </p>
              <p className="mt-2 text-2xl font-bold tabular-nums">
                {totalLeads > 0 ? brl(cpl, 2) : "—"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                Investido: {brl(totalBudget)}
              </p>
            </div>
          </div>

          <div className="ocean-card overflow-hidden rounded-2xl">
            <div className="border-b border-border px-5 py-3 text-xs font-semibold">
              Desempenho por campanha
            </div>
            <div className="divide-y divide-border text-xs">
              {campaigns.map((c) => (
                <div
                  key={c.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto_auto_auto] items-center gap-4 px-5 py-3.5 transition-colors hover:bg-accent/15"
                >
                  <div>
                    <p className="font-semibold">{c.name}</p>
                    <p className="text-muted-foreground">{c.channel}</p>
                  </div>
                  <span className="tabular-nums">{c.reach.toLocaleString("pt-BR")} alc.</span>
                  <span className="tabular-nums">{c.leadsGenerated} leads</span>
                  <span className="font-semibold tabular-nums text-success">
                    {c.conversions} conv.
                  </span>
                </div>
              ))}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="marca">
          <div className="grid gap-5 lg:grid-cols-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateBrand({
                  targetAudience,
                  toneOfVoice,
                  valueProposition,
                  productsSummary,
                });
              }}
              className="ocean-card space-y-4 rounded-2xl p-6 lg:col-span-2"
            >
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground">Público-alvo</span>
                <input
                  value={targetAudience}
                  onChange={(e) => setTargetAudience(e.target.value)}
                  className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm outline-hidden focus:border-ring"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground">Tom de voz</span>
                <input
                  value={toneOfVoice}
                  onChange={(e) => setToneOfVoice(e.target.value)}
                  className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm outline-hidden focus:border-ring"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground">Proposta de valor</span>
                <textarea
                  rows={2}
                  value={valueProposition}
                  onChange={(e) => setValueProposition(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background p-3 text-sm outline-hidden focus:border-ring"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Produtos e serviços principais
                </span>
                <textarea
                  rows={2}
                  value={productsSummary}
                  onChange={(e) => setProductsSummary(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background p-3 text-sm outline-hidden focus:border-ring"
                />
              </label>
              {canWrite && (
                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    className="pill-primary h-9 rounded-full bg-primary px-5 text-xs font-semibold text-primary-foreground hover:opacity-90"
                  >
                    Salvar perfil da marca
                  </button>
                </div>
              )}
            </form>

            <div className="ocean-card space-y-3 rounded-2xl p-6">
              <div className="flex items-center gap-2">
                <Palette className="size-4 text-primary" />
                <h3 className="text-sm font-semibold">Contexto para Agentes IA</h3>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Os agentes <strong>Copywriter IA</strong> e <strong>Social Media IA</strong>{" "}
                utilizam automaticamente estas diretrizes ao gerar legendas, roteiros e campanhas
                para <strong className="text-foreground">{activeOrganization.tradeName}</strong>.
              </p>
              <div className="space-y-2 rounded-xl border border-border/60 bg-sidebar p-4 text-xs">
                <p className="font-semibold text-primary">Tom configurado</p>
                <p className="text-muted-foreground">{toneOfVoice || "Não definido"}</p>
                <p className="pt-2 font-semibold text-primary">Público-alvo</p>
                <p className="text-muted-foreground">{targetAudience || "Não definido"}</p>
              </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {editingContent && (
        <EditContentDialog
          item={editingContent}
          onClose={() => setEditingContent(null)}
          onSave={(patch) => {
            editContent(editingContent.id, patch);
            setEditingContent(null);
          }}
        />
      )}

      {editingCampaign && (
        <EditCampaignDialog
          campaign={editingCampaign}
          onClose={() => setEditingCampaign(null)}
          onSave={(patch) => {
            editCampaign(editingCampaign.id, patch);
            setEditingCampaign(null);
          }}
        />
      )}
    </>
  );
}

function EditContentDialog({
  item,
  onClose,
  onSave,
}: {
  item: MarketingContent;
  onClose: () => void;
  onSave: (patch: { title: string; copyText: string; scheduledFor: string }) => void;
}) {
  const [title, setTitle] = useState(item.title);
  const [copyText, setCopyText] = useState(item.copyText);
  const [scheduledFor, setScheduledFor] = useState(item.scheduledFor ?? "2027-01-12");

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Editar peça de conteúdo</DialogTitle>
          <DialogDescription>Ajuste título, data prevista ou texto da peça.</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSave({ title, copyText, scheduledFor });
          }}
          className="space-y-3 py-2"
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block space-y-1 sm:col-span-2">
              <span className="text-xs font-medium text-muted-foreground">Título *</span>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Data prevista</span>
              <input
                type="date"
                value={scheduledFor}
                onChange={(e) => setScheduledFor(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-card px-2.5 text-xs"
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-muted-foreground">Texto / Copy *</span>
            <textarea
              required
              rows={5}
              value={copyText}
              onChange={(e) => setCopyText(e.target.value)}
              className="w-full rounded-md border border-border bg-card p-3 text-sm"
            />
          </label>
          <DialogFooter>
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-full border border-border px-4 text-sm hover:bg-accent"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="pill-primary h-9 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              Salvar peça
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditCampaignDialog({
  campaign,
  onClose,
  onSave,
}: {
  campaign: MarketingCampaign;
  onClose: () => void;
  onSave: (patch: { name: string; channel: string; budgetBrl: number; briefing: string }) => void;
}) {
  const [name, setName] = useState(campaign.name);
  const [channel, setChannel] = useState(campaign.channel);
  const [budgetBrl, setBudgetBrl] = useState(String(campaign.budgetBrl));
  const [briefing, setBriefing] = useState(campaign.briefing);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Editar campanha</DialogTitle>
          <DialogDescription>Atualize nome, canal, orçamento e briefing.</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSave({ name, channel, budgetBrl: Number(budgetBrl) || 0, briefing });
          }}
          className="space-y-3 py-2"
        >
          <label className="block space-y-1">
            <span className="text-xs font-medium text-muted-foreground">Nome *</span>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Canal</span>
              <input
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Orçamento (BRL)</span>
              <input
                type="number"
                min={0}
                value={budgetBrl}
                onChange={(e) => setBudgetBrl(e.target.value)}
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-muted-foreground">Briefing *</span>
            <textarea
              required
              rows={3}
              value={briefing}
              onChange={(e) => setBriefing(e.target.value)}
              className="w-full rounded-md border border-border bg-card p-3 text-sm"
            />
          </label>
          <DialogFooter>
            <button
              type="button"
              onClick={onClose}
              className="h-9 rounded-full border border-border px-4 text-sm hover:bg-accent"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="pill-primary h-9 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              Salvar campanha
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
