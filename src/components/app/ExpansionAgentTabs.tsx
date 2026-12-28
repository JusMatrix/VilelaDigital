import { useMemo, useState } from "react";
import {
  Store,
  Network,
  Download,
  Sparkles,
  CheckCircle2,
  ShieldCheck,
  Search,
} from "lucide-react";
import { formatDateBr } from "@/lib/agency-os/store";
import { useAiOps } from "@/lib/ai/AiOpsContext";
import type { AutonomyLevel } from "@/lib/ai/types";
import { useExpansion } from "@/lib/expansion/ExpansionContext";
import { useTenant } from "@/lib/foundation/TenantContext";

const AUTONOMY_STYLES: Record<AutonomyLevel, string> = {
  Assistido: "bg-chart-1/15 text-chart-1",
  Supervisionado: "bg-warning/15 text-warning",
  "Autônomo limitado": "bg-success/15 text-success",
};

const DIRECTOR_GOAL_PRESETS = [
  "Aumentar conversão do funil em 25% mantendo SLA abaixo de 1 min",
  "Recuperar oportunidades paradas há mais de 5 dias com follow-up assistido",
  "Reduzir consumo de IA em 20% sem perda de qualidade no atendimento",
] as const;

export function AgentMarketplaceTab() {
  const { can, activePlan } = useTenant();
  const { agents } = useAiOps();
  const { marketplaceTemplates, installTemplate } = useExpansion();
  const [query, setQuery] = useState("");
  const [deptFilter, setDeptFilter] = useState("Todos");
  const canManage = can("agents:manage");

  const departments = useMemo(() => {
    const set = new Set<string>();
    for (const tpl of marketplaceTemplates) set.add(tpl.department);
    return ["Todos", ...Array.from(set)];
  }, [marketplaceTemplates]);

  const filteredTemplates = useMemo(() => {
    const q = query.trim().toLowerCase();
    return marketplaceTemplates.filter((tpl) => {
      if (deptFilter !== "Todos" && tpl.department !== deptFilter) return false;
      if (!q) return true;
      return (
        tpl.name.toLowerCase().includes(q) ||
        tpl.description.toLowerCase().includes(q) ||
        tpl.department.toLowerCase().includes(q)
      );
    });
  }, [marketplaceTemplates, deptFilter, query]);

  const activeCount = agents.filter((a) => a.active).length;
  const maxAgents = activePlan?.maxAgents ?? 1;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] sm:w-60">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar agente no catálogo…"
              className="h-8 w-full rounded-full border border-border bg-card pr-3 pl-8 text-xs outline-hidden placeholder:text-muted-foreground focus:border-ring"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1 rounded-full border border-border bg-card/80 p-1">
            {departments.map((dept) => (
              <button
                key={dept}
                type="button"
                onClick={() => setDeptFilter(dept)}
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors ${
                  deptFilter === dept
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {dept}
              </button>
            ))}
          </div>
        </div>
        <span className="rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground tabular-nums">
          Limite do plano:{" "}
          <strong className="text-foreground">
            {activeCount}/{maxAgents}
          </strong>{" "}
          ativos
        </span>
      </div>

      {filteredTemplates.length === 0 ? (
        <div className="ocean-card rounded-2xl p-8 text-center text-sm text-muted-foreground">
          Nenhum agente encontrado no marketplace para este filtro.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredTemplates.map((tpl) => {
            const alreadyInstalled = agents.some((a) => a.name === tpl.name);
            return (
              <div
                key={tpl.id}
                className="ocean-card flex flex-col rounded-2xl p-5 transition-colors hover:border-primary/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="grid size-10 place-items-center rounded-xl bg-primary/15 text-primary">
                    {tpl.badge === "Multiagente" ? (
                      <Network className="size-5" />
                    ) : (
                      <Store className="size-5" />
                    )}
                  </div>
                  <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                    {tpl.badge ?? tpl.department}
                  </span>
                </div>

                <h3 className="mt-3.5 text-sm font-semibold">{tpl.name}</h3>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${AUTONOMY_STYLES[tpl.autonomy]}`}
                  >
                    {tpl.autonomy}
                  </span>
                  <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground">
                    {tpl.model}
                  </span>
                </div>

                <p className="mt-3 flex-1 text-xs leading-relaxed text-muted-foreground">
                  {tpl.description}
                </p>

                <div className="mt-4 border-t border-border/80 pt-3.5">
                  {alreadyInstalled ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-success">
                      <CheckCircle2 className="size-3.5" />
                      Instalado na empresa
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!canManage}
                      onClick={() => installTemplate(tpl)}
                      className="flex h-8 w-full items-center justify-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-3 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground disabled:opacity-50"
                    >
                      <Download className="size-3.5" />
                      Instalar agente
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function DirectorAgentTab() {
  const { can } = useTenant();
  const { briefings, orchestrateWithDirector } = useExpansion();
  const [goal, setGoal] = useState("");
  const canManage = can("agents:manage");

  return (
    <div className="space-y-5">
      <div className="ocean-card rounded-2xl p-5">
        <div className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <Network className="size-4" />
          </span>
          <div>
            <h2 className="text-base font-semibold">Agente Diretor (Orquestração Multiagente)</h2>
            <p className="text-xs text-muted-foreground">
              Informe uma meta executiva. O Agente Diretor analisa os dados reais da empresa, separa{" "}
              <strong className="text-foreground">Fatos</strong>,{" "}
              <strong className="text-foreground">Inferências</strong> e{" "}
              <strong className="text-foreground">Recomendações</strong> e propõe delegações
              coordenadas entre os agentes especializados.
            </p>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!goal.trim()) return;
            orchestrateWithDirector(goal);
            setGoal("");
          }}
          className="mt-4 flex flex-col gap-2 sm:flex-row"
        >
          <input
            disabled={!canManage}
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="Ex.: Reduzir tempo de resposta e aumentar fechamento no funil em 25% no próximo mês"
            className="h-10 flex-1 rounded-full border border-border bg-background px-4 text-sm outline-hidden placeholder:text-muted-foreground focus:border-ring"
          />
          <button
            type="submit"
            disabled={!canManage || !goal.trim()}
            className="pill-primary flex h-10 items-center justify-center gap-1.5 rounded-full bg-primary px-5 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            <Sparkles className="size-3.5" />
            Orquestrar plano
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
            <Sparkles className="size-3 text-primary" />
            Metas sugeridas:
          </span>
          {DIRECTOR_GOAL_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              disabled={!canManage}
              onClick={() => setGoal(preset)}
              className="rounded-full border border-border bg-background/60 px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground disabled:opacity-50"
            >
              {preset}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        {briefings.map((b) => (
          <div key={b.id} className="ocean-card space-y-4 rounded-2xl p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Meta executiva · por {b.createdBy}
                </p>
                <h3 className="mt-1 text-base font-semibold">{b.goal}</h3>
              </div>
              <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[11px] tabular-nums text-muted-foreground">
                {formatDateBr(b.createdAt)}
              </span>
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              <SectionList title="Fatos registrados" items={b.facts} accent="text-success" />
              <SectionList title="Inferências" items={b.inferences} accent="text-warning" />
              <SectionList title="Recomendações" items={b.recommendations} accent="text-primary" />
            </div>

            <div>
              <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Delegações multiagente ({b.delegations.length})
              </p>
              <div className="grid gap-2.5 md:grid-cols-3">
                {b.delegations.map((d, idx) => (
                  <div
                    key={`${b.id}-del-${idx}`}
                    className="rounded-xl border border-border/80 bg-sidebar p-3.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">{d.agentName}</span>
                      {d.requiresApproval && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-warning/15 px-2 py-0.5 text-[10px] font-semibold text-warning">
                          <ShieldCheck className="size-3" />
                          Aprovação
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{d.department}</p>
                    <p className="mt-2 leading-relaxed text-foreground/90">{d.action}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function SectionList({ title, items, accent }: { title: string; items: string[]; accent: string }) {
  return (
    <div className="rounded-xl border border-border/60 bg-sidebar p-3.5 text-xs">
      <p className={`font-semibold ${accent}`}>{title}</p>
      <ul className="mt-2 space-y-1.5 text-muted-foreground">
        {items.map((item, idx) => (
          <li key={idx}>• {item}</li>
        ))}
      </ul>
    </div>
  );
}
