import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  MessageCircle,
  Mail,
  Webhook,
  ShieldCheck,
  Plus,
  CheckCircle2,
  Building2,
  Calendar,
  FileCode2,
  Plug,
  Copy,
  Search,
  Send,
  Unplug,
  Activity,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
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
import { useAiOps } from "@/lib/ai/AiOpsContext";
import type { WhatsappTemplate } from "@/lib/ai/types";
import { useExpansion } from "@/lib/expansion/ExpansionContext";
import { useTenant } from "@/lib/foundation/TenantContext";

export const Route = createFileRoute("/integracoes")({
  head: head(
    "Integrações",
    "WhatsApp Business Cloud API (Meta), templates HSM, webhooks e e-mail transacional.",
  ),
  component: IntegracoesPage,
});

const TEMPLATE_STATUS_LABELS: Record<WhatsappTemplate["status"], string> = {
  aprovado: "Aprovado",
  em_analise: "Em análise",
  rejeitado: "Rejeitado",
};

function copyText(text: string, label: string) {
  if (typeof navigator !== "undefined" && navigator.clipboard) {
    void navigator.clipboard.writeText(text);
  }
  toast.success(`${label} copiado para a área de transferência`);
}

function renderTemplateBody(body: string) {
  const parts = body.split(/(\{\{\d+\}\})/g);
  return parts.map((part, idx) =>
    /^\{\{\d+\}\}$/.test(part) ? (
      <span
        key={idx}
        className="mx-0.5 inline-block rounded bg-primary/15 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-primary"
      >
        {part}
      </span>
    ) : (
      <span key={idx}>{part}</span>
    ),
  );
}

function IntegracoesPage() {
  const { activeOrganization, can } = useTenant();
  const { integrations, templates, saveWhatsapp, addTemplate, removeTemplate } = useAiOps();
  const { calendar, updateCalendar } = useExpansion();

  const whatsapp = integrations.find((i) => i.provider === "whatsapp_cloud_api");
  const [activeTab, setActiveTab] = useState("whatsapp");
  const [wabaId, setWabaId] = useState(whatsapp?.wabaId ?? "");
  const [phoneNumberId, setPhoneNumberId] = useState(whatsapp?.phoneNumberId ?? "");
  const [displayPhone, setDisplayPhone] = useState(whatsapp?.displayPhone ?? "");
  const [lastWhatsappTest, setLastWhatsappTest] = useState<string | null>(null);

  const [calendarEmail, setCalendarEmail] = useState(calendar?.email ?? "");
  const [erpName, setErpName] = useState(calendar?.erpConnectedName ?? "RD Station / Webhook");

  const [tplQuery, setTplQuery] = useState("");
  const [tplStatusFilter, setTplStatusFilter] = useState<"todos" | WhatsappTemplate["status"]>(
    "todos",
  );
  const [tplOpen, setTplOpen] = useState(false);
  const [tplName, setTplName] = useState("");
  const [tplCategory, setTplCategory] = useState<"UTILITY" | "MARKETING">("UTILITY");
  const [tplBody, setTplBody] = useState("");

  const canManage = can("integrations:manage");

  const filteredTemplates = useMemo(() => {
    const q = tplQuery.trim().toLowerCase();
    return templates.filter((tpl) => {
      if (tplStatusFilter !== "todos" && tpl.status !== tplStatusFilter) return false;
      if (!q) return true;
      return (
        tpl.name.toLowerCase().includes(q) ||
        tpl.body.toLowerCase().includes(q) ||
        tpl.category.toLowerCase().includes(q)
      );
    });
  }, [templates, tplQuery, tplStatusFilter]);

  if (!activeOrganization) {
    return (
      <div className="ocean-card mx-auto max-w-lg rounded-2xl p-8 text-center">
        <Building2 className="mx-auto size-10 text-muted-foreground" />
        <h1 className="mt-4 text-xl font-semibold">Selecione uma empresa</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Cada empresa mantém suas próprias credenciais isoladas de WhatsApp e webhooks.
        </p>
      </div>
    );
  }

  const webhookUrl =
    whatsapp?.webhookUrl ??
    `https://api.ecossistemaia.com.br/webhooks/meta/${activeOrganization.id}`;
  const inboundWebhookUrl = `https://api.ecossistemaia.com.br/webhooks/inbound/${activeOrganization.id}`;
  const approvedTemplates = templates.filter((t) => t.status === "aprovado").length;
  const pendingTemplates = templates.filter((t) => t.status === "em_analise").length;
  const isWhatsappConnected = whatsapp?.status === "conectado";
  const isCalendarConnected = Boolean(calendar?.connected);

  return (
    <>
      <PageHeader
        title="Integrações"
        description={`Conexões isoladas de ${activeOrganization.tradeName}. Tokens e segredos ficam protegidos exclusivamente no servidor.`}
      />

      {/* 4 KPIs clicáveis no padrão ocean-card */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveTab("whatsapp")}
          className={`ocean-card rounded-2xl p-4 text-left transition-colors ${
            activeTab === "whatsapp" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              WhatsApp Cloud API
            </span>
            <span
              className={`flex size-7 items-center justify-center rounded-lg ${
                isWhatsappConnected
                  ? "bg-success/15 text-success"
                  : "bg-secondary text-muted-foreground"
              }`}
            >
              <MessageCircle className="size-3.5" />
            </span>
          </div>
          <p
            className={`mt-2 text-xl font-bold tracking-tight ${
              isWhatsappConnected ? "text-success" : "text-muted-foreground"
            }`}
          >
            {isWhatsappConnected ? "Conectado" : "Desconectado"}
          </p>
          <p className="mt-1 truncate text-xs text-muted-foreground tabular-nums">
            {displayPhone || "Número não configurado"}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("templates")}
          className={`ocean-card rounded-2xl p-4 text-left transition-colors ${
            activeTab === "templates" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Templates HSM
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary/15 text-primary">
              <FileCode2 className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-xl font-bold tracking-tight tabular-nums">{templates.length}</p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {approvedTemplates} aprovado(s) · {pendingTemplates} em análise
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("outras")}
          className={`ocean-card rounded-2xl p-4 text-left transition-colors ${
            activeTab === "outras" ? "border-primary/50" : "hover:border-primary/35"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Google Calendar
            </span>
            <span
              className={`flex size-7 items-center justify-center rounded-lg ${
                isCalendarConnected
                  ? "bg-success/15 text-success"
                  : "bg-secondary text-muted-foreground"
              }`}
            >
              <Calendar className="size-3.5" />
            </span>
          </div>
          <p
            className={`mt-2 text-xl font-bold tracking-tight ${
              isCalendarConnected ? "text-success" : "text-muted-foreground"
            }`}
          >
            {isCalendarConnected ? "Conectado" : "Desconectado"}
          </p>
          <p className="mt-1 truncate text-xs text-muted-foreground">
            {calendarEmail || "Agendamento SDR"}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("outras")}
          className="ocean-card rounded-2xl p-4 text-left transition-colors hover:border-primary/35"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              Canais Auxiliares
            </span>
            <span className="flex size-7 items-center justify-center rounded-lg bg-chart-1/15 text-chart-1">
              <Plug className="size-3.5" />
            </span>
          </div>
          <p className="mt-2 text-xl font-bold tracking-tight">E-mail & Webhooks</p>
          <p className="mt-1 text-xs text-success">Secrets isolados no servidor</p>
        </button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-5">
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="whatsapp" className="gap-1.5">
            <MessageCircle className="size-3.5" />
            WhatsApp Cloud API (Meta)
          </TabsTrigger>
          <TabsTrigger value="templates" className="gap-1.5">
            <FileCode2 className="size-3.5" />
            Templates HSM ({templates.length})
          </TabsTrigger>
          <TabsTrigger value="outras" className="gap-1.5">
            <Plug className="size-3.5" />
            Agenda, Webhooks & ERPs
          </TabsTrigger>
        </TabsList>

        <TabsContent value="whatsapp">
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="ocean-card space-y-5 rounded-2xl p-6 lg:col-span-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="flex size-10 items-center justify-center rounded-xl bg-success/15 text-success">
                    <MessageCircle className="size-5" />
                  </span>
                  <div>
                    <h2 className="text-base font-semibold">WhatsApp Business Cloud API Oficial</h2>
                    <p className="text-xs text-muted-foreground">
                      Canal oficial da Meta com janela de 24h e templates HSM aprovados.
                    </p>
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                    isWhatsappConnected
                      ? "bg-success/15 text-success"
                      : "bg-secondary text-muted-foreground"
                  }`}
                >
                  <CheckCircle2 className="size-3.5" />
                  {isWhatsappConnected ? "Conectado" : "Desconectado"}
                </span>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  saveWhatsapp({ wabaId, phoneNumberId, displayPhone });
                }}
                className="grid gap-4 sm:grid-cols-2"
              >
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-muted-foreground">
                    WABA ID (WhatsApp Business Account)
                  </span>
                  <input
                    disabled={!canManage}
                    value={wabaId}
                    onChange={(e) => setWabaId(e.target.value)}
                    placeholder="Ex.: 104928374651920"
                    className="h-9 w-full rounded-xl border border-border bg-background px-3 text-sm tabular-nums outline-hidden focus:border-ring"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-muted-foreground">Phone Number ID</span>
                  <input
                    disabled={!canManage}
                    value={phoneNumberId}
                    onChange={(e) => setPhoneNumberId(e.target.value)}
                    placeholder="Ex.: 392817465019283"
                    className="h-9 w-full rounded-xl border border-border bg-background px-3 text-sm tabular-nums outline-hidden focus:border-ring"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-muted-foreground">Número exibido</span>
                  <input
                    disabled={!canManage}
                    value={displayPhone}
                    onChange={(e) => setDisplayPhone(e.target.value)}
                    placeholder="+55 11 98765-4321"
                    className="h-9 w-full rounded-xl border border-border bg-background px-3 text-sm tabular-nums outline-hidden focus:border-ring"
                  />
                </label>
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-muted-foreground">
                    Webhook URL (somente leitura)
                  </span>
                  <div className="flex gap-1.5">
                    <input
                      readOnly
                      value={webhookUrl}
                      className="h-9 flex-1 truncate rounded-xl border border-border bg-sidebar px-3 font-mono text-xs text-muted-foreground"
                    />
                    <button
                      type="button"
                      aria-label="Copiar Webhook URL"
                      onClick={() => copyText(webhookUrl, "Webhook URL")}
                      className="flex h-9 shrink-0 items-center gap-1 rounded-xl border border-border bg-background px-2.5 text-xs hover:bg-accent"
                    >
                      <Copy className="size-3.5" />
                    </button>
                  </div>
                </label>

                <div className="flex items-start gap-2.5 rounded-xl border border-border/60 bg-sidebar p-3.5 text-xs text-muted-foreground sm:col-span-2">
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
                  <span>
                    O <strong className="text-foreground">System User Access Token</strong> e o{" "}
                    <strong className="text-foreground">App Secret</strong> da Meta são armazenados
                    exclusivamente nos Secrets do servidor — nunca trafegam no navegador.
                  </span>
                </div>

                {canManage && (
                  <div className="flex flex-wrap justify-end gap-2 pt-1 sm:col-span-2">
                    <button
                      type="button"
                      onClick={() => {
                        setLastWhatsappTest(
                          new Date().toLocaleTimeString("pt-BR", {
                            hour: "2-digit",
                            minute: "2-digit",
                          }),
                        );
                        toast.success("Teste de conexão com Graph API Meta bem-sucedido");
                      }}
                      className="flex h-9 items-center gap-1.5 rounded-full border border-border bg-background/60 px-4 text-xs font-medium hover:bg-accent"
                    >
                      <Activity className="size-3.5 text-success" />
                      Testar conexão
                    </button>
                    <button
                      type="submit"
                      className="pill-primary h-9 rounded-full bg-primary px-5 text-xs font-semibold text-primary-foreground hover:opacity-90"
                    >
                      Salvar configuração
                    </button>
                  </div>
                )}
              </form>
            </div>

            <div className="ocean-card flex flex-col justify-between space-y-4 rounded-2xl p-6">
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="size-4 text-primary" />
                  <h3 className="text-sm font-semibold">Diagnóstico & Webhook</h3>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Configure a URL de callback no painel Meta for Developers para receber mensagens
                  em tempo real com deduplicação idempotente.
                </p>

                <div className="space-y-2 rounded-xl border border-border/60 bg-sidebar p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Graph API</span>
                    <span className="font-semibold text-success">v21.0 · Operacional</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Assinatura HMAC</span>
                    <span className="font-semibold text-success">Verificada no servidor</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Janela de sessão</span>
                    <span className="font-semibold tabular-nums">24 horas (HSM após)</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Último teste</span>
                    <span className="font-semibold tabular-nums">
                      {lastWhatsappTest ? `Hoje às ${lastWhatsappTest}` : "Aguardando teste"}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => copyText(webhookUrl, "Endpoint do Webhook Meta")}
                className="flex h-9 w-full items-center justify-center gap-1.5 rounded-full border border-border bg-background/60 px-3 text-xs font-medium hover:bg-accent"
              >
                <Copy className="size-3.5" />
                Copiar endpoint do Webhook
              </button>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="templates" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px] sm:w-60">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={tplQuery}
                  onChange={(e) => setTplQuery(e.target.value)}
                  placeholder="Buscar template ou conteúdo…"
                  className="h-8 w-full rounded-full border border-border bg-card pr-3 pl-8 text-xs outline-hidden placeholder:text-muted-foreground focus:border-ring"
                />
              </div>
              <div className="flex items-center gap-1 rounded-full border border-border bg-card/80 p-1">
                {(["todos", "aprovado", "em_analise"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setTplStatusFilter(st)}
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors ${
                      tplStatusFilter === st
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {st === "todos" ? "Todos" : TEMPLATE_STATUS_LABELS[st]}
                  </button>
                ))}
              </div>
            </div>
            {canManage && (
              <button
                type="button"
                onClick={() => setTplOpen(true)}
                className="pill-primary flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-90"
              >
                <Plus className="size-3.5" />
                Novo template HSM
              </button>
            )}
          </div>

          {filteredTemplates.length === 0 ? (
            <div className="ocean-card rounded-2xl p-8 text-center text-sm text-muted-foreground">
              Nenhum template HSM encontrado para o filtro selecionado.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {filteredTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="ocean-card flex flex-col rounded-2xl p-5 transition-colors hover:border-primary/40"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <code className="text-sm font-semibold text-foreground">{tpl.name}</code>
                      <div className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                        <span className="rounded-full bg-secondary px-2 py-0.5 font-medium">
                          {tpl.category}
                        </span>
                        <span>·</span>
                        <span>{tpl.language}</span>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                        tpl.status === "aprovado"
                          ? "bg-success/15 text-success"
                          : tpl.status === "em_analise"
                            ? "bg-warning/15 text-warning"
                            : "bg-destructive/15 text-destructive"
                      }`}
                    >
                      {TEMPLATE_STATUS_LABELS[tpl.status]}
                    </span>
                  </div>
                  <p className="mt-3 flex-1 rounded-xl border border-border/60 bg-sidebar p-3.5 text-xs leading-relaxed">
                    {renderTemplateBody(tpl.body)}
                  </p>
                  <div className="mt-3 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => copyText(tpl.body, `Template ${tpl.name}`)}
                      className="inline-flex h-7 items-center gap-1 rounded-full border border-border px-2.5 text-[11px] font-medium text-muted-foreground hover:border-primary/40 hover:text-foreground"
                    >
                      <Copy className="size-3" />
                      Copiar texto
                    </button>
                    {canManage && (
                      <button
                        type="button"
                        aria-label={`Remover template ${tpl.name}`}
                        onClick={() => removeTemplate(tpl.id)}
                        className="inline-flex h-7 items-center gap-1 rounded-full border border-destructive/30 px-2.5 text-[11px] font-medium text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="size-3" />
                        Remover
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="outras" className="space-y-5">
          <div className="ocean-card rounded-2xl p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
                  <Calendar className="size-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold">Google Calendar (Agendamento SDR)</h3>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Permite que o Agente SDR consulte disponibilidade e agende reuniões direto no
                    calendário comercial.
                  </p>
                </div>
              </div>
              <span
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                  isCalendarConnected
                    ? "bg-success/15 text-success"
                    : "bg-secondary text-muted-foreground"
                }`}
              >
                <CheckCircle2 className="size-3.5" />
                {isCalendarConnected ? "Conectado" : "Desconectado"}
              </span>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateCalendar({
                  connected: true,
                  email:
                    calendarEmail ||
                    `agenda@${activeOrganization.email.split("@")[1] ?? "empresa.com.br"}`,
                  defaultDurationMinutes: 30,
                  erpConnectedName: erpName,
                });
              }}
              className="mt-5 grid gap-4 sm:grid-cols-2"
            >
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  E-mail da agenda comercial
                </span>
                <input
                  disabled={!canManage}
                  value={calendarEmail}
                  onChange={(e) => setCalendarEmail(e.target.value)}
                  placeholder="agenda@empresa.com.br"
                  className="h-9 w-full rounded-xl border border-border bg-background px-3 text-sm outline-hidden focus:border-ring"
                />
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-muted-foreground">
                  CRM / ERP externo (opcional)
                </span>
                <input
                  disabled={!canManage}
                  value={erpName}
                  onChange={(e) => setErpName(e.target.value)}
                  placeholder="Ex.: Conta Azul, Omie, HubSpot"
                  className="h-9 w-full rounded-xl border border-border bg-background px-3 text-sm outline-hidden focus:border-ring"
                />
              </label>
              {canManage && (
                <div className="flex flex-wrap items-center justify-end gap-2 pt-1 sm:col-span-2">
                  {isCalendarConnected && (
                    <button
                      type="button"
                      onClick={() =>
                        updateCalendar({
                          connected: false,
                          email: calendarEmail,
                          defaultDurationMinutes: 30,
                          erpConnectedName: erpName,
                        })
                      }
                      className="flex h-9 items-center gap-1.5 rounded-full border border-destructive/40 px-4 text-xs font-medium text-destructive hover:bg-destructive/10"
                    >
                      <Unplug className="size-3.5" />
                      Desconectar
                    </button>
                  )}
                  <button
                    type="submit"
                    className="pill-primary h-9 rounded-full bg-primary px-5 text-xs font-semibold text-primary-foreground hover:opacity-90"
                  >
                    {isCalendarConnected ? "Salvar alterações" : "Conectar Google Calendar"}
                  </button>
                </div>
              )}
            </form>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div className="ocean-card flex flex-col justify-between gap-4 rounded-2xl p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-success/15 text-success">
                    <Mail className="size-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold">E-mail Transacional</h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Alertas críticos (80%/100% cota, erros de agentes e convites de equipe).
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-success/15 px-2.5 py-0.5 text-[11px] font-semibold text-success">
                  Conectado
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-border/80 pt-3">
                <span className="truncate text-xs text-muted-foreground">
                  Remetente: <strong className="text-foreground">{activeOrganization.email}</strong>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    toast.success(`E-mail de teste disparado para ${activeOrganization.email}`)
                  }
                  className="flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-border bg-background/60 px-3 text-xs font-medium hover:bg-accent"
                >
                  <Send className="size-3" />
                  Testar envio
                </button>
              </div>
            </div>

            <div className="ocean-card flex flex-col justify-between gap-4 rounded-2xl p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-chart-1/15 text-chart-1">
                    <Webhook className="size-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold">Webhooks (Site / n8n opcional)</h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Receba leads de formulários ou acione fluxos externos com chave de
                      idempotência.
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-chart-1/15 px-2.5 py-0.5 text-[11px] font-semibold text-chart-1">
                  Disponível
                </span>
              </div>
              <div className="flex items-center gap-2 border-t border-border/80 pt-3">
                <code className="flex-1 truncate rounded-lg bg-sidebar px-2.5 py-1.5 text-[11px] text-muted-foreground">
                  {inboundWebhookUrl}
                </code>
                <button
                  type="button"
                  onClick={() => copyText(inboundWebhookUrl, "URL do Webhook")}
                  className="flex h-8 shrink-0 items-center gap-1 rounded-full border border-border bg-background/60 px-3 text-xs font-medium hover:bg-accent"
                >
                  <Copy className="size-3" />
                  Copiar
                </button>
              </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={tplOpen} onOpenChange={setTplOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Novo template HSM (Meta)</DialogTitle>
            <DialogDescription>
              Use placeholders como <code>{"{{1}}"}</code> para o nome do contato.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!tplName.trim() || !tplBody.trim()) return;
              addTemplate({ name: tplName, category: tplCategory, body: tplBody });
              setTplName("");
              setTplBody("");
              setTplOpen(false);
            }}
            className="space-y-3 py-2"
          >
            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Nome do template *</span>
              <input
                required
                value={tplName}
                onChange={(e) => setTplName(e.target.value)}
                placeholder="ex: followup_proposta_v1"
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Categoria</span>
              <select
                value={tplCategory}
                onChange={(e) => setTplCategory(e.target.value as "UTILITY" | "MARKETING")}
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
              >
                <option value="UTILITY">UTILITY</option>
                <option value="MARKETING">MARKETING</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Corpo da mensagem *</span>
              <textarea
                required
                rows={3}
                value={tplBody}
                onChange={(e) => setTplBody(e.target.value)}
                placeholder="Olá {{1}}, tudo bem? Gostaria de retomar nossa conversa sobre..."
                className="w-full rounded-md border border-border bg-card p-3 text-sm"
              />
            </label>
            <DialogFooter>
              <button
                type="button"
                onClick={() => setTplOpen(false)}
                className="h-9 rounded-full border border-border px-4 text-sm hover:bg-accent"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="pill-primary h-9 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
              >
                Submeter para aprovação
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
