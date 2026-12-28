import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  Send,
  UserRound,
  Bot,
  ArrowLeft,
  RotateCcw,
  Search,
  StickyNote,
  Clock,
  Sparkles,
  AlertTriangle,
  Building2,
  CheckCheck,
  Paperclip,
  PanelRight,
  Phone,
  MessageSquare,
  ArrowUpRight,
  Plus,
  Trash2,
} from "lucide-react";
import { head } from "@/components/app/AppShell";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAiOps } from "@/lib/ai/AiOpsContext";
import { CONVERSATION_STATUSES, isWhatsappWindowOpen } from "@/lib/ai/store";
import type { ConversationChannel, ConversationStatus } from "@/lib/ai/types";
import { useTenant } from "@/lib/foundation/TenantContext";

export const Route = createFileRoute("/atendimento")({
  head: head(
    "Atendimento",
    "Caixa de entrada unificada com WhatsApp Cloud API, janela 24h, templates HSM e handoff humano/IA.",
  ),
  component: InboxPage,
});

const statusStyle: Record<ConversationStatus, string> = {
  Nova: "bg-chart-1/15 text-chart-1",
  "Em atendimento IA": "bg-chart-1/15 text-chart-1",
  "Aguardando cliente": "bg-secondary text-muted-foreground",
  "Aguardando humano": "bg-warning/15 text-warning",
  "Em atendimento humano": "bg-success/15 text-success",
  Resolvida: "bg-secondary text-muted-foreground",
  Encerrada: "bg-secondary text-muted-foreground",
};

type QuickQueueFilter = "todas" | "ia" | "humano" | "resolvidas";

function contactInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return "CT";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

function InboxPage() {
  const { activeOrganization, activeOrgMembers, can } = useTenant();
  const {
    conversations,
    templates,
    agents,
    quotaBlocked,
    sendReply,
    addNote,
    assumeConv,
    transferConv,
    returnConvToAi,
    updateConvStatus,
    markRead,
    startConversation,
    removeConversation,
    runAgent,
  } = useAiOps();

  const [query, setQuery] = useState("");
  const [quickQueue, setQuickQueue] = useState<QuickQueueFilter>("todas");
  const [statusFilter, setStatusFilter] = useState<"todos" | ConversationStatus>("todos");
  const [channelFilter, setChannelFilter] = useState<"todos" | ConversationChannel>("todos");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("todos");
  const [activeId, setActiveId] = useState<string | null>(conversations[0]?.id ?? null);
  const [composerMode, setComposerMode] = useState<"reply" | "note">("reply");
  const [text, setText] = useState("");
  const [attachmentName, setAttachmentName] = useState<string | undefined>(undefined);
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [transferTarget, setTransferTarget] = useState("");
  const [detailsOpen, setDetailsOpen] = useState(true);
  const [newConvOpen, setNewConvOpen] = useState(false);
  const [newConvName, setNewConvName] = useState("");
  const [newConvPhone, setNewConvPhone] = useState("");
  const [newConvChannel, setNewConvChannel] = useState<ConversationChannel>("WhatsApp");
  const [newConvMsg, setNewConvMsg] = useState("");

  const canReply = can("inbox:reply");
  const approvedTemplates = useMemo(
    () => templates.filter((t) => t.status === "aprovado"),
    [templates],
  );
  const assigneeOptions = useMemo(() => {
    const set = new Set<string>();
    for (const c of conversations) set.add(c.assigneeName);
    for (const m of activeOrgMembers) {
      if (m.status !== "revoked") set.add(m.name);
    }
    return Array.from(set);
  }, [conversations, activeOrgMembers]);

  const humanMembers = useMemo(
    () => activeOrgMembers.filter((m) => m.status !== "revoked").map((m) => m.name),
    [activeOrgMembers],
  );

  const queueCounts = useMemo(
    () => ({
      todas: conversations.length,
      ia: conversations.filter((c) => c.status === "Em atendimento IA" || c.status === "Nova")
        .length,
      humano: conversations.filter(
        (c) => c.status === "Aguardando humano" || c.status === "Em atendimento humano",
      ).length,
      resolvidas: conversations.filter((c) => c.status === "Resolvida" || c.status === "Encerrada")
        .length,
    }),
    [conversations],
  );

  const filteredConversations = useMemo(() => {
    const q = query.trim().toLowerCase();
    return conversations.filter((c) => {
      if (quickQueue === "ia" && c.status !== "Em atendimento IA" && c.status !== "Nova") {
        return false;
      }
      if (
        quickQueue === "humano" &&
        c.status !== "Aguardando humano" &&
        c.status !== "Em atendimento humano"
      ) {
        return false;
      }
      if (quickQueue === "resolvidas" && c.status !== "Resolvida" && c.status !== "Encerrada") {
        return false;
      }
      if (statusFilter !== "todos" && c.status !== statusFilter) return false;
      if (channelFilter !== "todos" && c.channel !== channelFilter) return false;
      if (assigneeFilter !== "todos" && c.assigneeName !== assigneeFilter) return false;
      if (!q) return true;
      return (
        c.contactName.toLowerCase().includes(q) ||
        c.contactPhoneE164.includes(q) ||
        c.preview.toLowerCase().includes(q)
      );
    });
  }, [conversations, query, quickQueue, statusFilter, channelFilter, assigneeFilter]);

  useEffect(() => {
    if (activeId && conversations.some((c) => c.id === activeId)) return;
    setActiveId(conversations[0]?.id ?? null);
  }, [conversations, activeId]);

  if (!activeOrganization) {
    return (
      <div className="ocean-card mx-auto max-w-lg rounded-2xl p-8 text-center">
        <Building2 className="mx-auto size-10 text-muted-foreground" />
        <h1 className="mt-4 text-xl font-semibold">Selecione uma empresa</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          A caixa de entrada é isolada por empresa. Selecione uma organização no seletor lateral.
        </p>
      </div>
    );
  }

  const active = conversations.find((c) => c.id === activeId) ?? null;
  const windowOpen = active ? isWhatsappWindowOpen(active) : true;
  const isClosed = active?.status === "Resolvida" || active?.status === "Encerrada";
  const defaultAgent = agents.find((a) => a.active) ?? agents[0] ?? null;

  const activeTemplate =
    approvedTemplates.find((t) => t.id === selectedTemplateId) ?? approvedTemplates[0] ?? null;
  const templatePreviewText =
    active && activeTemplate
      ? activeTemplate.body.replace("{{1}}", active.contactName.split(" ")[0] ?? active.contactName)
      : "";

  const internalNotesCount = active
    ? active.messages.filter((m) => m.sender === "nota_interna").length
    : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || !canReply) return;

    if (composerMode === "note") {
      if (!text.trim()) return;
      addNote(active.id, text);
      setText("");
      return;
    }

    if (!windowOpen) {
      if (!activeTemplate) return;
      const res = sendReply(active.id, templatePreviewText, activeTemplate.name);
      if (res.ok) setSelectedTemplateId("");
      return;
    }

    if (!text.trim() && !attachmentName) return;
    const res = sendReply(active.id, text, undefined, attachmentName);
    if (res.ok) {
      setText("");
      setAttachmentName(undefined);
    }
  };

  const handleSimulateAi = () => {
    if (!active || !defaultAgent) return;
    const lastClientMsg = [...active.messages].reverse().find((m) => m.sender === "cliente");
    runAgent({
      agentId: defaultAgent.id,
      prompt: lastClientMsg?.text ?? active.preview,
      trigger: "whatsapp",
      conversationId: active.id,
    });
  };

  return (
    <div
      className={`ocean-card grid h-[calc(100dvh-7.5rem)] overflow-hidden rounded-2xl sm:h-[calc(100dvh-8.5rem)] ${
        detailsOpen && active
          ? "md:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)_270px]"
          : "md:grid-cols-[320px_minmax(0,1fr)]"
      }`}
    >
      {/* Coluna 1: Fila de Conversas */}
      <aside
        className={`flex-col border-r border-border bg-sidebar/80 ${active ? "hidden md:flex" : "flex"}`}
      >
        <div className="space-y-2.5 border-b border-border p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h1 className="text-base font-bold tracking-tight">Atendimento</h1>
              <p className="text-[11px] text-muted-foreground">
                {
                  conversations.filter((c) => c.status !== "Resolvida" && c.status !== "Encerrada")
                    .length
                }{" "}
                conversa(s) aberta(s)
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {quotaBlocked && (
                <span className="rounded-full bg-destructive/15 px-2 py-0.5 text-[10px] font-semibold text-destructive">
                  IA pausada (100%)
                </span>
              )}
              {canReply && (
                <button
                  type="button"
                  onClick={() => setNewConvOpen(true)}
                  className="pill-primary flex h-7 items-center gap-1 rounded-full bg-primary px-2.5 text-[11px] font-semibold text-primary-foreground hover:opacity-90"
                >
                  <Plus className="size-3" />
                  Nova
                </button>
              )}
            </div>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar contato ou mensagem…"
              className="h-8 w-full rounded-full border border-border bg-card/80 pr-3 pl-8 text-xs outline-hidden focus:border-ring"
            />
          </div>

          {/* Chips rápidos de fila */}
          <div className="flex flex-wrap gap-1">
            {(
              [
                { id: "todas", label: `Todas (${queueCounts.todas})` },
                { id: "ia", label: `IA (${queueCounts.ia})` },
                { id: "humano", label: `Humano (${queueCounts.humano})` },
                { id: "resolvidas", label: `Resolv. (${queueCounts.resolvidas})` },
              ] as const
            ).map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setQuickQueue(chip.id)}
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold transition-colors ${
                  quickQueue === chip.id
                    ? "bg-primary text-primary-foreground"
                    : "bg-card/80 text-muted-foreground hover:text-foreground"
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <select
              aria-label="Filtrar status da conversa"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "todos" | ConversationStatus)}
              className="h-7 rounded-full border border-border bg-card/80 px-2 text-[11px]"
            >
              <option value="todos">Status</option>
              {CONVERSATION_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            <select
              aria-label="Filtrar canal"
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value as "todos" | ConversationChannel)}
              className="h-7 rounded-full border border-border bg-card/80 px-2 text-[11px]"
            >
              <option value="todos">Canais</option>
              <option value="WhatsApp">WhatsApp</option>
              <option value="Instagram">Instagram</option>
              <option value="Site">Site</option>
              <option value="E-mail">E-mail</option>
              <option value="Formulário">Formulário</option>
            </select>
            <select
              aria-label="Filtrar atendente"
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}
              className="h-7 rounded-full border border-border bg-card/80 px-2 text-[11px]"
            >
              <option value="todos">Atendente</option>
              {assigneeOptions.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {filteredConversations.length === 0 ? (
            <p className="p-6 text-center text-xs text-muted-foreground">
              Nenhuma conversa encontrada.
            </p>
          ) : (
            filteredConversations.map((c) => {
              const expired = !isWhatsappWindowOpen(c);
              const selected = c.id === activeId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setActiveId(c.id);
                    markRead(c.id);
                  }}
                  className={`flex w-full items-start gap-2.5 border-b border-border p-3.5 text-left transition-colors hover:bg-accent/50 ${
                    selected ? "border-l-2 border-l-primary bg-accent/60" : ""
                  }`}
                >
                  <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-secondary/70 text-[11px] font-bold">
                    {contactInitials(c.contactName)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold">{c.contactName}</p>
                      <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                        {c.time}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">{c.preview}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusStyle[c.status]}`}
                      >
                        {c.status}
                      </span>
                      <span className="text-[10px] text-muted-foreground">{c.channel}</span>
                      {expired && (
                        <span className="rounded-full bg-warning/15 px-1.5 py-0.5 text-[10px] font-medium text-warning">
                          24h exp.
                        </span>
                      )}
                      {c.unread > 0 && (
                        <span className="ml-auto grid size-4.5 place-items-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
                          {c.unread}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Coluna 2: Chat Ativo */}
      {active ? (
        <section className="flex min-w-0 flex-col bg-background/60">
          {/* Cabeçalho da Conversa */}
          <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3">
            <button
              type="button"
              aria-label="Voltar"
              onClick={() => setActiveId(null)}
              className="rounded-full p-1.5 hover:bg-accent md:hidden"
            >
              <ArrowLeft className="size-4" />
            </button>
            <span className="hidden size-9 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-secondary/70 text-xs font-bold sm:flex">
              {contactInitials(active.contactName)}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <p className="truncate text-sm font-semibold">{active.contactName}</p>
                <span
                  className={`hidden rounded-full px-2 py-0.5 text-[10px] font-semibold sm:inline-block ${statusStyle[active.status]}`}
                >
                  {active.status}
                </span>
              </div>
              <p className="truncate text-xs text-muted-foreground">
                {active.channel} · {active.contactPhoneE164} · Resp.: {active.assigneeName}
              </p>
            </div>

            {canReply && !isClosed && (
              <div className="flex flex-wrap items-center gap-1.5">
                {!active.aiPaused && defaultAgent && (
                  <button
                    type="button"
                    onClick={handleSimulateAi}
                    className="flex h-8 items-center gap-1.5 rounded-full border border-chart-1/40 bg-chart-1/12 px-3 text-xs font-semibold text-chart-1 hover:bg-chart-1/20"
                  >
                    <Sparkles className="size-3.5" />
                    Acionar IA
                  </button>
                )}
                {active.aiPaused ? (
                  <button
                    type="button"
                    onClick={() => returnConvToAi(active.id)}
                    className="h-8 rounded-full border border-border px-3 text-xs font-medium hover:bg-accent"
                  >
                    Devolver à IA
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => assumeConv(active.id)}
                    className="h-8 rounded-full border border-border px-3 text-xs font-medium hover:bg-accent"
                  >
                    Assumir
                  </button>
                )}
                {humanMembers.length > 0 && (
                  <select
                    aria-label="Transferir para atendente"
                    value={transferTarget}
                    onChange={(e) => {
                      const target = e.target.value;
                      setTransferTarget("");
                      if (!target) return;
                      transferConv(active.id, target, "Transferência manual pela caixa de entrada");
                    }}
                    className="h-8 rounded-full border border-border bg-card px-3 text-xs outline-hidden focus:border-ring"
                  >
                    <option value="">Transferir…</option>
                    {humanMembers.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={() => updateConvStatus(active.id, "Resolvida")}
                  className="pill-primary h-8 rounded-full bg-primary px-3.5 text-xs font-semibold text-primary-foreground hover:opacity-90"
                >
                  Resolver
                </button>
              </div>
            )}

            {canReply && isClosed && (
              <button
                type="button"
                onClick={() => updateConvStatus(active.id, "Em atendimento humano")}
                className="flex h-8 items-center gap-1.5 rounded-full border border-border px-3 text-xs font-medium hover:bg-accent"
              >
                <RotateCcw className="size-3.5" />
                Reabrir
              </button>
            )}

            {canReply && (
              <button
                type="button"
                aria-label={`Remover conversa com ${active.contactName}`}
                onClick={() => {
                  removeConversation(active.id);
                  setActiveId(null);
                }}
                className="inline-flex size-8 items-center justify-center rounded-full border border-destructive/30 text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="size-3.5" />
              </button>
            )}

            <button
              type="button"
              aria-label={
                detailsOpen ? "Ocultar detalhes do contato" : "Exibir detalhes do contato"
              }
              onClick={() => setDetailsOpen((v) => !v)}
              className={`hidden size-8 items-center justify-center rounded-full border transition-colors xl:inline-flex ${
                detailsOpen
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-border text-muted-foreground hover:bg-accent hover:text-foreground"
              }`}
            >
              <PanelRight className="size-4" />
            </button>
          </div>

          {active.handoffSummary && (
            <div className="border-b border-warning/30 bg-warning/10 px-4 py-2.5 text-xs">
              <p className="font-semibold text-warning">
                Resumo de transferência ({active.previousAgentName ?? "IA"}) · Motivo:{" "}
                {active.handoffReason}
              </p>
              <p className="mt-0.5 text-foreground/90">{active.handoffSummary}</p>
            </div>
          )}

          {active.channel === "WhatsApp" && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-sidebar/50 px-4 py-2 text-[11px]">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-medium ${
                  windowOpen ? "bg-success/15 text-success" : "bg-warning/15 text-warning"
                }`}
              >
                <Clock className="size-3" />
                {windowOpen
                  ? "Janela 24h aberta — envio livre habilitado"
                  : "Janela 24h expirada — envie um template HSM aprovado"}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 font-semibold ${
                  active.aiPaused
                    ? "bg-secondary text-muted-foreground"
                    : "bg-chart-1/15 text-chart-1"
                }`}
              >
                {active.aiPaused ? "Controle humano" : "IA ativa"}
              </span>
            </div>
          )}

          {/* Lista de Mensagens */}
          <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
            {active.messages.map((m) => {
              if (m.sender === "nota_interna") {
                return (
                  <div
                    key={m.id}
                    className="mx-auto max-w-xl rounded-xl border border-warning/35 bg-warning/10 px-4 py-2.5 text-xs"
                  >
                    <p className="flex items-center gap-1.5 font-semibold text-warning">
                      <StickyNote className="size-3.5" />
                      Nota interna · {m.senderName} · {m.time}
                    </p>
                    <p className="mt-1 text-foreground">{m.text}</p>
                  </div>
                );
              }
              const isClient = m.sender === "cliente";
              const isAgent = m.sender === "agente";
              return (
                <div key={m.id} className={`flex gap-2.5 ${isClient ? "" : "flex-row-reverse"}`}>
                  <div
                    className={`grid size-8 shrink-0 place-items-center rounded-xl text-[10px] font-bold ${
                      isClient
                        ? "border border-border bg-secondary/80 text-foreground"
                        : isAgent
                          ? "border border-chart-1/40 bg-chart-1/15 text-chart-1"
                          : "border border-primary/40 bg-primary/15 text-primary"
                    }`}
                  >
                    {isClient ? (
                      contactInitials(active.contactName)
                    ) : isAgent ? (
                      <Bot className="size-4" />
                    ) : (
                      <UserRound className="size-4" />
                    )}
                  </div>
                  <div
                    className={`max-w-[78%] rounded-2xl border px-4 py-2.5 text-sm leading-relaxed ${
                      isClient
                        ? "border-border bg-card/90"
                        : isAgent
                          ? "border-chart-1/35 bg-chart-1/12"
                          : "border-primary/35 bg-primary/15"
                    }`}
                  >
                    {m.templateName && (
                      <span className="mb-1.5 inline-block rounded-full bg-background/70 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                        Template HSM: {m.templateName}
                      </span>
                    )}
                    {m.attachmentName && (
                      <span className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-background/70 px-2 py-0.5 text-[11px] font-medium text-primary">
                        <Paperclip className="size-3" />
                        {m.attachmentName}
                      </span>
                    )}
                    <p>{m.text}</p>
                    <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      {isAgent && (
                        <span className="rounded bg-chart-1/20 px-1.5 py-0.2 text-[9px] font-bold text-chart-1">
                          IA
                        </span>
                      )}
                      <span>
                        {isAgent || m.sender === "humano" ? `${m.senderName} · ` : ""}
                        {m.time}
                      </span>
                      {!isClient && <CheckCheck className="size-3 text-chart-1" />}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Composer */}
          <form
            onSubmit={handleSubmit}
            className="space-y-2.5 border-t border-border bg-sidebar/40 p-4"
          >
            {canReply && !isClosed && (
              <div className="flex items-center gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => setComposerMode("reply")}
                  className={`rounded-full px-3 py-1 font-medium transition-colors ${
                    composerMode === "reply"
                      ? "bg-secondary text-foreground"
                      : "text-muted-foreground hover:bg-accent"
                  }`}
                >
                  Responder cliente
                </button>
                <button
                  type="button"
                  onClick={() => setComposerMode("note")}
                  className={`flex items-center gap-1 rounded-full px-3 py-1 font-medium transition-colors ${
                    composerMode === "note"
                      ? "bg-warning/15 text-warning"
                      : "text-muted-foreground hover:bg-accent"
                  }`}
                >
                  <StickyNote className="size-3" />
                  Nota interna
                </button>
              </div>
            )}

            {composerMode === "reply" && !windowOpen && !isClosed ? (
              <div className="space-y-2">
                {templatePreviewText && (
                  <div className="rounded-xl border border-chart-1/30 bg-chart-1/8 px-3.5 py-2 text-xs">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-chart-1">
                      Prévia personalizada para {active.contactName.split(" ")[0]}
                    </p>
                    <p className="mt-0.5 text-foreground/95">{templatePreviewText}</p>
                  </div>
                )}
                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="flex flex-1 items-center gap-2 rounded-full border border-warning/40 bg-warning/10 px-3.5 py-2 text-xs text-warning">
                    <AlertTriangle className="size-4 shrink-0" />
                    <select
                      aria-label="Selecionar template HSM"
                      value={selectedTemplateId || approvedTemplates[0]?.id || ""}
                      onChange={(e) => setSelectedTemplateId(e.target.value)}
                      className="w-full bg-transparent text-foreground outline-hidden"
                    >
                      {approvedTemplates.map((t) => (
                        <option key={t.id} value={t.id} className="bg-popover text-foreground">
                          [HSM] {t.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={!canReply || approvedTemplates.length === 0}
                    className="pill-primary h-10 shrink-0 rounded-full bg-primary px-5 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
                  >
                    Enviar template HSM
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                {attachmentName && (
                  <div className="flex items-center justify-between rounded-full border border-primary/30 bg-primary/10 px-3.5 py-1 text-xs text-primary">
                    <span className="flex items-center gap-1.5">
                      <Paperclip className="size-3.5" />
                      Anexo pronto: {attachmentName}
                    </span>
                    <button
                      type="button"
                      onClick={() => setAttachmentName(undefined)}
                      className="text-[11px] underline"
                    >
                      Remover
                    </button>
                  </div>
                )}
                <div className="flex gap-2">
                  {composerMode === "reply" && canReply && !isClosed && (
                    <label
                      aria-label="Anexar arquivo ou mídia"
                      className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full border border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground"
                    >
                      <Paperclip className="size-4" />
                      <input
                        type="file"
                        className="hidden"
                        onChange={(e) => setAttachmentName(e.target.files?.[0]?.name)}
                      />
                    </label>
                  )}
                  <input
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    disabled={!canReply || isClosed}
                    placeholder={
                      !canReply
                        ? "Modo somente leitura — seu papel não permite responder"
                        : isClosed
                          ? "Conversa encerrada — reabra para enviar novas mensagens"
                          : composerMode === "note"
                            ? "Escreva uma nota interna visível apenas para a equipe…"
                            : "Escreva uma resposta (pausa a IA automaticamente)…"
                    }
                    className="h-10 flex-1 rounded-full border border-border bg-card px-4 text-sm outline-hidden focus:border-ring disabled:cursor-not-allowed disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    aria-label="Enviar"
                    disabled={!canReply || isClosed || (!text.trim() && !attachmentName)}
                    className="pill-primary grid size-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Send className="size-4" />
                  </button>
                </div>
              </div>
            )}
          </form>
        </section>
      ) : (
        <div className="hidden place-items-center text-sm text-muted-foreground md:grid">
          Selecione uma conversa
        </div>
      )}

      {/* Coluna 3: Contexto do Contato (recolhível no desktop xl) */}
      {active && detailsOpen && (
        <aside className="hidden flex-col justify-between border-l border-border bg-sidebar/60 p-4 text-xs xl:flex">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-secondary/80 text-xs font-bold">
                {contactInitials(active.contactName)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{active.contactName}</p>
                <p className="truncate text-[11px] text-muted-foreground">{active.channel}</p>
              </div>
            </div>

            <dl className="divide-y divide-border rounded-xl border border-border/80 bg-card/60 px-3">
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="flex items-center gap-1.5 text-muted-foreground">
                  <Phone className="size-3" /> Telefone
                </dt>
                <dd className="truncate font-medium tabular-nums">{active.contactPhoneE164}</dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-muted-foreground">Status</dt>
                <dd>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusStyle[active.status]}`}
                  >
                    {active.status}
                  </span>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-muted-foreground">Responsável</dt>
                <dd className="truncate font-medium">{active.assigneeName}</dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-muted-foreground">Janela 24h</dt>
                <dd
                  className={
                    windowOpen ? "font-semibold text-success" : "font-semibold text-warning"
                  }
                >
                  {windowOpen ? "Aberta" : "Expirada"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="flex items-center gap-1.5 text-muted-foreground">
                  <MessageSquare className="size-3" /> Mensagens
                </dt>
                <dd className="font-medium tabular-nums">
                  {active.messages.length} ({internalNotesCount} nota
                  {internalNotesCount === 1 ? "" : "s"})
                </dd>
              </div>
            </dl>

            {active.handoffSummary && (
              <div className="rounded-xl border border-warning/30 bg-warning/10 p-3">
                <p className="font-semibold text-warning">Última transferência</p>
                <p className="mt-1 text-[11px] text-foreground/90">{active.handoffSummary}</p>
              </div>
            )}
          </div>

          <div className="space-y-1.5 border-t border-border pt-3">
            <Link
              to="/crm"
              className="flex h-8 w-full items-center justify-between rounded-full border border-border bg-card/70 px-3 text-[11px] font-medium hover:bg-accent"
            >
              <span>Abrir funil no CRM</span>
              <ArrowUpRight className="size-3.5 text-primary" />
            </Link>
            <Link
              to="/agentes"
              className="flex h-8 w-full items-center justify-between rounded-full border border-border bg-card/70 px-3 text-[11px] font-medium hover:bg-accent"
            >
              <span>Configurar agentes IA</span>
              <ArrowUpRight className="size-3.5 text-chart-1" />
            </Link>
          </div>
        </aside>
      )}

      <Dialog open={newConvOpen} onOpenChange={setNewConvOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Nova conversa</DialogTitle>
            <DialogDescription>
              Inicie um atendimento manual na caixa de entrada de {activeOrganization.tradeName}.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newConvName.trim()) return;
              const created = startConversation({
                contactName: newConvName,
                contactPhoneE164: newConvPhone,
                channel: newConvChannel,
                initialMessage: newConvMsg,
              });
              if (created) setActiveId(created.id);
              setNewConvName("");
              setNewConvPhone("");
              setNewConvMsg("");
              setNewConvOpen(false);
            }}
            className="space-y-3 py-2"
          >
            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Nome do contato *</span>
              <input
                required
                value={newConvName}
                onChange={(e) => setNewConvName(e.target.value)}
                placeholder="Ex.: Fernanda Lima"
                className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-muted-foreground">
                  Telefone / WhatsApp
                </span>
                <input
                  value={newConvPhone}
                  onChange={(e) => setNewConvPhone(e.target.value)}
                  placeholder="+5511999998888"
                  className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-muted-foreground">Canal</span>
                <select
                  value={newConvChannel}
                  onChange={(e) => setNewConvChannel(e.target.value as ConversationChannel)}
                  className="h-9 w-full rounded-md border border-border bg-card px-2.5 text-sm"
                >
                  <option value="WhatsApp">WhatsApp</option>
                  <option value="Instagram">Instagram</option>
                  <option value="Site">Site</option>
                  <option value="E-mail">E-mail</option>
                  <option value="Formulário">Formulário</option>
                </select>
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Mensagem inicial *</span>
              <textarea
                required
                rows={3}
                value={newConvMsg}
                onChange={(e) => setNewConvMsg(e.target.value)}
                placeholder="Olá! Como podemos ajudar você hoje?"
                className="w-full rounded-md border border-border bg-card p-3 text-sm"
              />
            </label>
            <DialogFooter>
              <button
                type="button"
                onClick={() => setNewConvOpen(false)}
                className="h-9 rounded-full border border-border px-4 text-sm hover:bg-accent"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="pill-primary h-9 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
              >
                Iniciar conversa
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
