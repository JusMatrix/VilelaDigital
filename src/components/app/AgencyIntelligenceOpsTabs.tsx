import { useMemo, useState } from "react";
import {
  Play,
  Plug,
  ShieldCheck,
  Unplug,
  Workflow,
  Search,
  MessageSquare,
  Wallet,
  CalendarDays,
  Megaphone,
  Cpu,
  Mail,
  Globe,
  type LucideIcon,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAgencyIntelligence } from "@/lib/agency-os/intelligence/AgencyIntelligenceContext";
import type { AgencyExternalIntegration } from "@/lib/agency-os/intelligence/types";
import { formatDateBr } from "@/lib/agency-os/store";

function integrationCategoryIcon(category: string): LucideIcon {
  const norm = category.toLowerCase();
  if (norm.includes("mensag")) return MessageSquare;
  if (norm.includes("financ") || norm.includes("cobr")) return Wallet;
  if (norm.includes("agenda")) return CalendarDays;
  if (norm.includes("mídia") || norm.includes("midia") || norm.includes("market")) return Megaphone;
  if (norm.includes("ia") || norm.includes("intelig")) return Cpu;
  if (norm.includes("mail")) return Mail;
  return Globe;
}

export function AutomacoesAgenciaTab() {
  const { state, toggleRule, runRuleNow } = useAgencyIntelligence();
  const [moduleFilter, setModuleFilter] = useState<string>("todos");
  const [statusFilter, setStatusFilter] = useState<"todas" | "ativas" | "pausadas" | "aprovacao">(
    "todas",
  );
  const [search, setSearch] = useState("");

  const runsByRuleCode = useMemo(() => {
    const map = new Map<string, number>();
    for (const run of state.automationRuns) {
      map.set(run.ruleCode, (map.get(run.ruleCode) ?? 0) + 1);
    }
    return map;
  }, [state.automationRuns]);

  const filteredRules = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.automationRules.filter((r) => {
      if (moduleFilter !== "todos" && r.moduleScope !== moduleFilter) return false;
      if (statusFilter === "ativas" && !r.enabled) return false;
      if (statusFilter === "pausadas" && r.enabled) return false;
      if (statusFilter === "aprovacao" && !r.requiresApproval) return false;
      if (
        q &&
        !r.name.toLowerCase().includes(q) &&
        !r.triggerLabel.toLowerCase().includes(q) &&
        !r.actionLabel.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.automationRules, moduleFilter, statusFilter, search]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">
            Catálogo das {state.automationRules.length} Automações com Prevenção de Duplicidade
          </h3>
          <p className="text-xs text-muted-foreground">
            Cada execução registra chave idempotente, data, responsável e resultado real integrado
            aos módulos da agência.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar automação ou gatilho..."
              className="h-8 w-52 rounded-full border border-border bg-card pr-3 pl-8 text-xs outline-hidden focus:border-ring"
            />
          </div>
          <select
            aria-label="Filtrar módulo automações"
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            className="h-8 rounded-full border border-border bg-card px-3 text-xs outline-hidden focus:border-ring"
          >
            <option value="todos">Todos os módulos</option>
            <option value="Comercial">Comercial</option>
            <option value="Operacional">Operacional</option>
            <option value="Financeiro">Financeiro</option>
            <option value="Marketing">Marketing</option>
            <option value="Relacionamento">Relacionamento</option>
          </select>
        </div>
      </div>

      {/* Chips de status */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(
          [
            { id: "todas", label: `Todas (${state.automationRules.length})` },
            {
              id: "ativas",
              label: `Ativas (${state.automationRules.filter((r) => r.enabled).length})`,
            },
            {
              id: "pausadas",
              label: `Pausadas (${state.automationRules.filter((r) => !r.enabled).length})`,
            },
            {
              id: "aprovacao",
              label: `Exigem aprovação (${state.automationRules.filter((r) => r.requiresApproval).length})`,
            },
          ] as const
        ).map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => setStatusFilter(opt.id)}
            className={`rounded-full border px-3 py-1 text-[11px] font-medium transition-colors ${
              statusFilter === opt.id
                ? "border-primary/60 bg-primary/15 text-primary"
                : "border-border bg-card/70 text-muted-foreground hover:text-foreground"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {filteredRules.length === 0 ? (
        <div className="ocean-card rounded-2xl border-dashed p-8 text-center text-xs text-muted-foreground">
          Nenhuma automação encontrada para os filtros aplicados.
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {filteredRules.map((rule) => {
            const runCount = runsByRuleCode.get(rule.code) ?? 0;
            return (
              <div
                key={rule.code}
                className="ocean-card flex flex-col justify-between space-y-2.5 rounded-2xl p-4 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-medium">
                        {rule.moduleScope}
                      </span>
                      {rule.requiresApproval && (
                        <span className="rounded-full bg-warning/15 px-2 py-0.5 text-[10px] font-semibold text-warning">
                          Exige aprovação
                        </span>
                      )}
                      {runCount > 0 && (
                        <span className="rounded-full bg-chart-1/15 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-chart-1">
                          {runCount} execução(ões)
                        </span>
                      )}
                    </div>
                    <h4 className="mt-1.5 text-sm font-semibold">{rule.name}</h4>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      <strong>Gatilho:</strong> {rule.triggerLabel}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      <strong>Ação:</strong> {rule.actionLabel}
                    </p>
                  </div>

                  {/* Switch visual claro para Ativar/Pausar */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={rule.enabled}
                    aria-label={`${rule.enabled ? "Pausar" : "Ativar"} automação ${rule.name}`}
                    onClick={() => toggleRule(rule.code)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold transition-colors ${
                      rule.enabled
                        ? "border-success/40 bg-success/15 text-success"
                        : "border-border bg-secondary text-muted-foreground"
                    }`}
                  >
                    <span
                      className={`size-2 rounded-full ${
                        rule.enabled ? "bg-success" : "bg-muted-foreground/50"
                      }`}
                    />
                    {rule.enabled ? "Ativa" : "Pausada"}
                  </button>
                </div>

                <div className="flex items-center justify-between border-t border-border pt-2.5">
                  <span className="text-[10px] text-muted-foreground">
                    {rule.enabled ? "Monitoramento idempotente ativo" : "Regra pausada"}
                  </span>
                  <button
                    type="button"
                    disabled={!rule.enabled}
                    onClick={() => runRuleNow(rule.code)}
                    className="inline-flex h-7 items-center gap-1 rounded-full border border-border bg-background/70 px-3 text-[11px] font-medium hover:bg-accent disabled:opacity-40"
                  >
                    <Play className="size-3 text-primary" />
                    Executar verificação agora
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Histórico de Execuções */}
      <div className="ocean-card rounded-2xl p-4 text-xs">
        <div className="mb-3 flex items-center gap-1.5">
          <Workflow className="size-4 text-primary" />
          <h4 className="text-sm font-semibold">
            Histórico de execuções de automação ({state.automationRuns.length})
          </h4>
        </div>
        {state.automationRuns.length === 0 ? (
          <p className="py-4 text-center text-muted-foreground">
            Nenhuma execução disparada ainda. Clique em &ldquo;Executar verificação agora&rdquo; em
            qualquer regra acima para auditar a execução e testar a prevenção de duplicidade.
          </p>
        ) : (
          <div className="divide-y divide-border">
            {state.automationRuns.map((run) => (
              <div
                key={run.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5"
              >
                <div>
                  <p className="font-semibold">{run.ruleName}</p>
                  <p className="text-muted-foreground">{run.summary}</p>
                  <p className="text-[10px] text-muted-foreground">
                    Chave: <code>{run.idempotencyKey}</code> · Por {run.executedBy} em{" "}
                    {formatDateBr(run.executedAt)}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                    run.status === "sucesso"
                      ? "bg-success/15 text-success"
                      : run.status === "duplicidade_evitada"
                        ? "bg-warning/15 text-warning"
                        : run.status === "erro"
                          ? "bg-destructive/15 text-destructive"
                          : "bg-secondary text-muted-foreground"
                  }`}
                >
                  {run.status === "sucesso"
                    ? `Sucesso (${run.affectedCount})`
                    : run.status === "duplicidade_evitada"
                      ? "Duplicidade evitada"
                      : run.status === "sem_ocorrencias"
                        ? "Sem ocorrências"
                        : "Erro"}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function IntegracoesAgenciaTab() {
  const { state, configureIntegration, disconnectIntegration } = useAgencyIntelligence();
  const [configTarget, setConfigTarget] = useState<AgencyExternalIntegration | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>("todas");
  const [search, setSearch] = useState("");

  const categories = useMemo(
    () => Array.from(new Set(state.integrations.map((i) => i.category))),
    [state.integrations],
  );

  const filteredIntegrations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.integrations.filter((intg) => {
      if (categoryFilter !== "todas" && intg.category !== categoryFilter) return false;
      if (
        q &&
        !intg.displayName.toLowerCase().includes(q) &&
        !intg.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.integrations, categoryFilter, search]);

  const connectedCount = state.integrations.filter((i) => i.status === "conectada").length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-chart-1/30 bg-chart-1/10 px-4 py-3 text-xs">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-chart-1" />
          <div>
            <p className="font-semibold text-foreground">Política de Integrações Verificadas</p>
            <p className="mt-0.5 text-muted-foreground">
              Nenhuma integração é exibida como conectada sem credenciais validadas. Chaves de API
              permanecem isoladas no servidor e nenhum envio ou cobrança externa ocorre sem
              autorização.
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded-full bg-background/70 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-chart-1">
          {connectedCount} de {state.integrations.length} conectada(s)
        </span>
      </div>

      {/* Filtros de categoria e busca */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter("todas")}
            className={`rounded-full border px-3 py-1 text-[11px] font-medium transition-colors ${
              categoryFilter === "todas"
                ? "border-primary/60 bg-primary/15 text-primary"
                : "border-border bg-card/70 text-muted-foreground hover:text-foreground"
            }`}
          >
            Todas ({state.integrations.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-full border px-3 py-1 text-[11px] font-medium transition-colors ${
                categoryFilter === cat
                  ? "border-primary/60 bg-primary/15 text-primary"
                  : "border-border bg-card/70 text-muted-foreground hover:text-foreground"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar integração..."
            className="h-8 w-48 rounded-full border border-border bg-card pr-3 pl-8 text-xs outline-hidden focus:border-ring"
          />
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {filteredIntegrations.map((intg) => {
          const CatIcon = integrationCategoryIcon(intg.category);
          return (
            <div
              key={intg.id}
              className="ocean-card flex flex-col justify-between space-y-3 rounded-2xl p-4 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <span
                    className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl ${
                      intg.status === "conectada"
                        ? "bg-success/15 text-success"
                        : "bg-secondary text-muted-foreground"
                    }`}
                  >
                    <CatIcon className="size-4" />
                  </span>
                  <div>
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground">
                      {intg.category}
                    </span>
                    <h4 className="mt-1 text-sm font-semibold">{intg.displayName}</h4>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {intg.endpointOrAccount
                        ? `Conta/Endpoint: ${intg.endpointOrAccount}`
                        : "Ainda não configurada"}
                    </p>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                    intg.status === "conectada"
                      ? "bg-success/15 text-success"
                      : intg.status === "configurada"
                        ? "bg-warning/15 text-warning"
                        : "bg-secondary text-muted-foreground"
                  }`}
                >
                  {intg.status === "conectada"
                    ? "Conectada"
                    : intg.status === "configurada"
                      ? "Configurada (sem credencial)"
                      : "Não configurada"}
                </span>
              </div>

              <p className="rounded-xl bg-secondary/40 p-2.5 text-[11px] text-muted-foreground">
                {intg.lastEvent}
              </p>

              <div className="flex items-center justify-between border-t border-border pt-2.5">
                <span className="text-[10px] text-muted-foreground">
                  {intg.lastCheckedAt
                    ? `Verificado em ${formatDateBr(intg.lastCheckedAt)}`
                    : "Nunca verificada"}
                </span>
                <div className="flex items-center gap-2">
                  {intg.status !== "nao_configurada" && (
                    <button
                      type="button"
                      onClick={() => disconnectIntegration(intg.id)}
                      className="inline-flex h-7 items-center gap-1 rounded-full border border-destructive/40 px-2.5 text-[11px] text-destructive hover:bg-destructive/10"
                    >
                      <Unplug className="size-3" />
                      Desconectar
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setConfigTarget(intg)}
                    className="pill-primary inline-flex h-7 items-center gap-1 rounded-full bg-primary px-3 text-[11px] font-semibold text-primary-foreground"
                  >
                    <Plug className="size-3" />
                    {intg.status === "nao_configurada" ? "Configurar" : "Editar"}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {configTarget && (
        <ConfigureIntegrationDialog
          integration={configTarget}
          onClose={() => setConfigTarget(null)}
          onSave={(payload) => {
            const res = configureIntegration(configTarget.id, payload);
            if (res.ok) setConfigTarget(null);
          }}
        />
      )}
    </div>
  );
}

function ConfigureIntegrationDialog({
  integration,
  onClose,
  onSave,
}: {
  integration: AgencyExternalIntegration;
  onClose: () => void;
  onSave: (input: { endpointOrAccount: string; credentialsProvided: boolean }) => void;
}) {
  const [endpointOrAccount, setEndpointOrAccount] = useState(integration.endpointOrAccount);
  const [credentialsProvided, setCredentialsProvided] = useState(integration.hasCredentials);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Configurar {integration.displayName}</DialogTitle>
          <DialogDescription>
            Informe o identificador da conta/endpoint. Credenciais secretas são armazenadas apenas
            no cofre do backend (nunca no navegador).
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSave({ endpointOrAccount, credentialsProvided });
          }}
          className="space-y-3 text-xs"
        >
          <div>
            <label className="mb-1 block font-medium">Conta / Domínio / Endpoint *</label>
            <input
              value={endpointOrAccount}
              onChange={(e) => setEndpointOrAccount(e.target.value)}
              required
              placeholder="Ex.: conta-agencia-prod ou https://api.provedor.com"
              className="h-9 w-full rounded-lg border border-border bg-background px-3"
            />
          </div>
          <label className="flex items-start gap-2 rounded-lg border border-border p-2.5">
            <input
              type="checkbox"
              checked={credentialsProvided}
              onChange={(e) => setCredentialsProvided(e.target.checked)}
              className="mt-0.5"
            />
            <span>
              <strong className="inline-flex items-center gap-1">
                <ShieldCheck className="size-3.5 text-success" />
                Credencial/Token já cadastrado nos Secrets do servidor
              </strong>
              <span className="block text-[11px] text-muted-foreground">
                Desmarque para salvar apenas como &ldquo;Configurada&rdquo; sem ativar conexão.
              </span>
            </span>
          </label>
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
              Salvar configuração
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
