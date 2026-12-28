import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  CheckCircle2,
  XCircle,
  Sparkles,
  ShieldCheck,
  TrendingUp,
  AlertTriangle,
  Info,
  Crown,
  Radar,
  Briefcase,
  Megaphone,
  Layers,
  Wallet,
  HeartHandshake,
  DollarSign,
  Users,
  BarChart3,
  type LucideIcon,
} from "lucide-react";
import { useAgencyIntelligence } from "@/lib/agency-os/intelligence/AgencyIntelligenceContext";
import { ASSISTANT_METADATA } from "@/lib/agency-os/intelligence/store";
import type { AssistantRole } from "@/lib/agency-os/intelligence/types";
import { formatDateBr } from "@/lib/agency-os/store";
import { brl } from "@/lib/mock-data";

const ROLES: readonly AssistantRole[] = [
  "diretor_executivo",
  "prospeccao",
  "comercial",
  "marketing",
  "operacional",
  "financeiro",
  "relacionamento",
];

const ROLE_ICONS: Record<AssistantRole, LucideIcon> = {
  diretor_executivo: Crown,
  prospeccao: Radar,
  comercial: Briefcase,
  marketing: Megaphone,
  operacional: Layers,
  financeiro: Wallet,
  relacionamento: HeartHandshake,
};

const ROLE_QUICK_PROMPTS: Record<AssistantRole, string[]> = {
  diretor_executivo: [
    "Quais são os 3 maiores riscos e oportunidades da agência hoje?",
    "Faça um resumo executivo de margem, caixa e retenção deste mês.",
  ],
  prospeccao: [
    "Quais leads têm maior pontuação para abordagem imediata?",
    "Sugira um roteiro de diagnóstico comercial para clínicas sem site.",
  ],
  comercial: [
    "Quais oportunidades abertas precisam de follow-up urgente?",
    "Qual é a previsão de fechamento ponderada para os próximos 30 dias?",
  ],
  marketing: [
    "Qual canal da agência gera melhor ROI e menor CAC?",
    "Quais conteúdos estão parados aguardando aprovação editorial?",
  ],
  operacional: [
    "Existem tarefas atrasadas ou colaboradores próximos da sobrecarga?",
    "Qual projeto concentra maior volume de horas e retrabalho?",
  ],
  financeiro: [
    "Quais clientes estão abaixo da meta de margem e por quê?",
    "Como está a projeção de caixa considerando a inadimplência atual?",
  ],
  relacionamento: [
    "Quais clientes apresentam maior risco de churn neste momento?",
    "Quais contratos estão próximos da renovação com potencial de upsell?",
  ],
};

function formatAxisBrl(value: number): string {
  if (value >= 1000) {
    const k = value / 1000;
    return `R$ ${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return `R$ ${value}`;
}

const tooltipStyle = {
  background: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: 12,
  fontSize: 12,
};

export function AssistentesIaTab() {
  const { state, askAssistant, reviewAiAction } = useAgencyIntelligence();
  const [selectedRole, setSelectedRole] = useState<AssistantRole>("diretor_executivo");
  const [prompt, setPrompt] = useState(ASSISTANT_METADATA.diretor_executivo.defaultPrompt);

  const activeMeta = ASSISTANT_METADATA[selectedRole];
  const ActiveIcon = ROLE_ICONS[selectedRole];
  const quickPrompts = ROLE_QUICK_PROMPTS[selectedRole];

  return (
    <div className="space-y-4">
      {/* Faixa compacta de Governança em azul confiável */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-chart-1/30 bg-chart-1/10 px-4 py-2.5 text-xs">
        <ShieldCheck className="size-4 shrink-0 text-chart-1" />
        <p className="text-muted-foreground">
          <strong className="text-foreground">Governança de IA:</strong> consultas exclusivas sobre
          dados reais autorizados da agência, distinguindo <strong>Fatos</strong>,{" "}
          <strong>Hipóteses</strong> e <strong>Recomendações</strong>, com aprovação humana
          obrigatória para ações sensíveis.
        </p>
      </div>

      {/* Layout de Estúdio em 2 colunas (sem buraco na grade) */}
      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        {/* Coluna Esquerda: Lista dos 7 Assistentes */}
        <div className="ocean-card space-y-1.5 rounded-2xl p-2.5">
          <p className="px-2 pt-1 pb-1.5 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
            Assistentes por Departamento (7)
          </p>
          {ROLES.map((role) => {
            const meta = ASSISTANT_METADATA[role];
            const Icon = ROLE_ICONS[role];
            const active = role === selectedRole;
            const roleRunsCount = state.aiRuns.filter((r) => r.assistantRole === role).length;
            return (
              <button
                key={role}
                type="button"
                onClick={() => {
                  setSelectedRole(role);
                  setPrompt(meta.defaultPrompt);
                }}
                className={`flex w-full items-start gap-2.5 rounded-xl border p-2.5 text-left text-xs transition-all ${
                  active
                    ? "border-primary/60 bg-primary/10"
                    : "border-transparent hover:border-border hover:bg-secondary/40"
                }`}
              >
                <span
                  className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg ${
                    active ? "bg-primary/20 text-primary" : "bg-secondary text-muted-foreground"
                  }`}
                >
                  <Icon className="size-3.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="truncate font-semibold">{meta.label}</span>
                    {roleRunsCount > 0 && (
                      <span className="shrink-0 rounded-full bg-secondary px-1.5 py-0.2 text-[9px] font-semibold tabular-nums text-muted-foreground">
                        {roleRunsCount}
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-muted-foreground">{meta.department}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Coluna Direita: Painel do Assistente + Histórico */}
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              askAssistant(selectedRole, prompt);
            }}
            className="ocean-card space-y-3 rounded-2xl p-4 text-xs"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                  <ActiveIcon className="size-4" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="text-sm font-semibold">{activeMeta.label}</h3>
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground">
                      {activeMeta.department}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {activeMeta.description}
                  </p>
                </div>
              </div>
              <button
                type="submit"
                className="pill-primary inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-90"
              >
                <Sparkles className="size-3.5" />
                Executar análise com dados reais
              </button>
            </div>

            {/* Sugestões rápidas clicáveis */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-medium text-muted-foreground">Sugestões:</span>
              {quickPrompts.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => setPrompt(suggestion)}
                  className="rounded-full border border-border bg-background/70 px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                >
                  {suggestion}
                </button>
              ))}
            </div>

            <textarea
              rows={2}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Descreva o que deseja analisar neste departamento..."
              className="w-full rounded-xl border border-border bg-background/80 p-3 text-xs leading-relaxed focus:border-primary/60 focus:outline-none"
            />
          </form>

          {/* Histórico Auditável das Análises */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">
                Histórico auditável de execuções ({state.aiRuns.length})
              </h3>
            </div>
            {state.aiRuns.length === 0 ? (
              <div className="ocean-card rounded-2xl border-dashed p-8 text-center text-xs text-muted-foreground">
                Escolha um assistente à esquerda ou clique em uma sugestão acima e acione{" "}
                <strong>Executar análise com dados reais</strong> para gerar o primeiro diagnóstico
                auditado.
              </div>
            ) : (
              state.aiRuns.map((run) => (
                <div key={run.id} className="ocean-card space-y-3 rounded-2xl p-4 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-2.5">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-[10px] font-semibold text-primary">
                          {run.assistantLabel}
                        </span>
                        <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground">
                          {run.analyzedPeriod}
                        </span>
                      </div>
                      <p className="mt-1 font-medium">&ldquo;{run.prompt}&rdquo;</p>
                      <p className="mt-0.5 text-[10px] text-muted-foreground">
                        Solicitado por {run.requestedBy} em {formatDateBr(run.createdAt)} · Fontes:{" "}
                        {run.dataSources.join(", ")}
                      </p>
                    </div>

                    {run.requiresHumanApproval && (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          run.approvalStatus === "aprovada"
                            ? "bg-success/15 text-success"
                            : run.approvalStatus === "rejeitada"
                              ? "bg-destructive/15 text-destructive"
                              : "bg-warning/15 text-warning"
                        }`}
                      >
                        {run.approvalStatus === "aguardando_aprovacao"
                          ? "Aguardando aprovação humana"
                          : run.approvalStatus === "aprovada"
                            ? "Ação aprovada"
                            : "Ação rejeitada"}
                      </span>
                    )}
                  </div>

                  <div className="grid gap-3 md:grid-cols-3">
                    <div className="rounded-xl bg-secondary/40 p-3">
                      <p className="font-semibold text-foreground">1. Fatos registrados</p>
                      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-muted-foreground">
                        {run.facts.map((f, i) => (
                          <li key={i}>{f}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-xl bg-secondary/40 p-3">
                      <p className="font-semibold text-warning">2. Hipóteses</p>
                      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-muted-foreground">
                        {run.hypotheses.map((h, i) => (
                          <li key={i}>{h}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-xl bg-secondary/40 p-3">
                      <p className="font-semibold text-chart-1">3. Recomendações</p>
                      <ul className="mt-1.5 list-disc space-y-1 pl-4 text-muted-foreground">
                        {run.recommendations.map((rec, i) => (
                          <li key={i}>{rec}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {run.suggestedAction && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background/70 px-3 py-2.5">
                      <div>
                        <p className="text-[11px] font-semibold">
                          Ação sugerida (exige aprovação):
                        </p>
                        <p className="text-muted-foreground">{run.suggestedAction}</p>
                        {run.reviewedBy && (
                          <p className="mt-0.5 text-[10px] text-muted-foreground">
                            Decisão por {run.reviewedBy} em{" "}
                            {run.reviewedAt ? formatDateBr(run.reviewedAt) : ""}
                          </p>
                        )}
                      </div>
                      {run.approvalStatus === "aguardando_aprovacao" && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => reviewAiAction(run.id, "aprovada")}
                            className="pill-primary inline-flex h-7 items-center gap-1 rounded-full bg-primary px-3 text-[11px] font-semibold text-primary-foreground"
                          >
                            <CheckCircle2 className="size-3" />
                            Aprovar ação
                          </button>
                          <button
                            type="button"
                            onClick={() => reviewAiAction(run.id, "rejeitada")}
                            className="inline-flex h-7 items-center gap-1 rounded-full border border-destructive/40 px-2.5 text-[11px] font-medium text-destructive hover:bg-destructive/10"
                          >
                            <XCircle className="size-3" />
                            Rejeitar
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AnalisesPreditivasTab() {
  const { predictive } = useAgencyIntelligence();

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-2.5 rounded-2xl border border-chart-1/30 bg-chart-1/10 px-4 py-3 text-xs">
        <Info className="mt-0.5 size-4 shrink-0 text-chart-1" />
        <div>
          <p className="font-semibold">
            Projeção Preditiva Transparente · {predictive.analyzedPeriod}
          </p>
          <p className="mt-0.5 text-muted-foreground">
            Calculada ao vivo combinando MRR contratado ativo, funil comercial ponderado por
            probabilidade, fluxo de caixa e despesas, capacidade da equipe e saúde/risco de churn
            dos clientes.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="ocean-card rounded-2xl p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-medium text-muted-foreground">MRR contratado base</p>
            <DollarSign className="size-3.5 text-muted-foreground" />
          </div>
          <p className="mt-1.5 text-lg font-bold tabular-nums">
            {brl(predictive.currentMrrBrl, 2)}
          </p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">Recorrência ativa atual</p>
        </div>

        <div className="ocean-card rounded-2xl p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-medium text-muted-foreground">
              Pipeline ponderado (CRM)
            </p>
            <TrendingUp className="size-3.5 text-chart-1" />
          </div>
          <p className="mt-1.5 text-lg font-bold tabular-nums text-chart-1">
            +{brl(predictive.weightedPipelineMrrBrl, 2)}/mês
          </p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">
            Potencial ajustado por probabilidade
          </p>
        </div>

        <div className="ocean-card rounded-2xl p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-medium text-muted-foreground">MRR em risco de churn</p>
            <AlertTriangle
              className={`size-3.5 ${
                predictive.mrrAtChurnRiskBrl > 0 ? "text-destructive" : "text-success"
              }`}
            />
          </div>
          <p
            className={`mt-1.5 text-lg font-bold tabular-nums ${
              predictive.mrrAtChurnRiskBrl > 0 ? "text-destructive" : "text-success"
            }`}
          >
            {brl(predictive.mrrAtChurnRiskBrl, 2)}
          </p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">
            {predictive.atRiskClientsCount} cliente(s) em risco crítico
          </p>
        </div>

        <div className="ocean-card rounded-2xl p-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-medium text-muted-foreground">
              Risco de gargalo operacional
            </p>
            <Users
              className={`size-3.5 ${
                predictive.overloadedEmployeesCount > 0 ? "text-warning" : "text-success"
              }`}
            />
          </div>
          <p
            className={`mt-1.5 text-lg font-bold tabular-nums ${
              predictive.overloadedEmployeesCount > 0 ? "text-warning" : "text-success"
            }`}
          >
            {predictive.overloadedEmployeesCount} sobrecarregado(s)
          </p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">
            Capacidade semanal acima de 90%
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="ocean-card rounded-2xl p-4">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h4 className="text-sm font-semibold">Projeção de Receita (90 dias)</h4>
              <p className="text-[11px] text-muted-foreground">
                Cenários Conservador (com risco de churn), Base e Otimista.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <span className="size-2 rounded-full bg-destructive" />
                Conservador
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="size-2 rounded-full bg-chart-1" />
                Base
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="size-2 rounded-full bg-chart-2" />
                Otimista
              </span>
              <TrendingUp className="size-4 text-primary" />
            </div>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={predictive.forecastMonths}
                margin={{ top: 8, right: 8, left: 4, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="monthLabel" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={formatAxisBrl} width={58} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  cursor={false}
                  formatter={(value: unknown, name: unknown) => [
                    brl(Number(value) || 0, 2),
                    String(name ?? ""),
                  ]}
                />
                <Bar
                  dataKey="conservativeRevenueBrl"
                  name="Conservador"
                  fill="var(--destructive)"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="baseRevenueBrl"
                  name="Base"
                  fill="var(--chart-1)"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="optimisticRevenueBrl"
                  name="Otimista"
                  fill="var(--chart-2)"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="ocean-card rounded-2xl p-4 text-xs">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h4 className="text-sm font-semibold">Tabela de Projeção & Caixa Estimado</h4>
              <p className="text-[11px] text-muted-foreground">
                Comparativo mensal dos 3 cenários de receita e saldo projetado.
              </p>
            </div>
            <BarChart3 className="size-4 text-chart-1" />
          </div>
          <table className="w-full text-left">
            <thead className="border-b border-border text-[11px] text-muted-foreground">
              <tr>
                <th className="py-2 font-semibold">Horizonte</th>
                <th className="py-2 text-right font-semibold">Conservador</th>
                <th className="py-2 text-right font-semibold">Base</th>
                <th className="py-2 text-right font-semibold">Otimista</th>
                <th className="py-2 text-right font-semibold">Caixa Proj.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {predictive.forecastMonths.map((m) => (
                <tr key={m.monthLabel}>
                  <td className="py-2.5 font-medium">{m.monthLabel}</td>
                  <td className="py-2.5 text-right tabular-nums text-destructive">
                    {brl(m.conservativeRevenueBrl)}
                  </td>
                  <td className="py-2.5 text-right font-semibold tabular-nums text-chart-1">
                    {brl(m.baseRevenueBrl)}
                  </td>
                  <td className="py-2.5 text-right tabular-nums text-primary">
                    {brl(m.optimisticRevenueBrl)}
                  </td>
                  <td className="py-2.5 text-right font-semibold tabular-nums text-success">
                    {brl(m.projectedCashBrl)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
