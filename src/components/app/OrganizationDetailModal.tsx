import { useState } from "react";
import { CheckSquare, Square, Sparkles, UserPlus, UserX, Bot, Plug, LifeBuoy } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAgencyOps } from "@/lib/agency/AgencyOpsContext";
import {
  getTicketSlaState,
  TICKET_PRIORITY_LABELS,
  TICKET_PRIORITY_STYLES,
  TICKET_STATUS_LABELS,
} from "@/lib/agency/store";
import { useAiOps } from "@/lib/ai/AiOpsContext";
import { useTenant } from "@/lib/foundation/TenantContext";
import { getQuotaStatus, ORG_ROLES, ROLE_LABELS, STATUS_LABELS } from "@/lib/foundation/rbac";
import { isValidCnpj } from "@/lib/foundation/store";
import type {
  Organization,
  OrganizationStatus,
  OrgRoleCode,
  PlanCode,
} from "@/lib/foundation/types";
import { brl } from "@/lib/mock-data";

export function OrganizationDetailModal({
  org,
  onClose,
}: {
  org: Organization;
  onClose: () => void;
}) {
  const {
    state,
    updateOrg,
    changeOrgStatus,
    grantExtraQuota,
    toggleImplStep,
    inviteOrgMember,
    changeMemberRole,
    revokeOrgMember,
  } = useTenant();
  const { allAgents, allIntegrations } = useAiOps();
  const { allTickets } = useAgencyOps();

  const plan = state.plans.find((p) => p.code === org.planCode) ?? null;
  const members = state.memberships.filter((m) => m.organizationId === org.id);
  const activeMembersCount = members.filter((m) => m.status !== "revoked").length;
  const orgAgents = allAgents.filter((a) => a.organizationId === org.id);
  const orgIntegrations = allIntegrations.filter((i) => i.organizationId === org.id);
  const orgTickets = allTickets.filter((t) => t.organizationId === org.id);

  // Edit form state (PRD §7.2 + §7.3)
  const [tradeName, setTradeName] = useState(org.tradeName);
  const [legalName, setLegalName] = useState(org.legalName);
  const [cnpj, setCnpj] = useState(org.cnpj);
  const [segment, setSegment] = useState(org.segment);
  const [activityDescription, setActivityDescription] = useState(org.activityDescription);
  const [ownerName, setOwnerName] = useState(org.ownerName);
  const [email, setEmail] = useState(org.email);
  const [phone, setPhone] = useState(org.phone);
  const [website, setWebsite] = useState(org.website);
  const [address, setAddress] = useState(org.address);
  const [planCode, setPlanCode] = useState<PlanCode>(org.planCode);
  const [notes, setNotes] = useState(org.notes);
  const [cnpjError, setCnpjError] = useState<string | null>(null);

  // Implementation schedule & blockers (PRD §18.2)
  const [implOwner, setImplOwner] = useState(org.implementationOwner);
  const [implDue, setImplDue] = useState(org.implementationDueDate);
  const [implBlockers, setImplBlockers] = useState(org.implementationBlockers);

  // Direct agency member invite
  const [invName, setInvName] = useState("");
  const [invEmail, setInvEmail] = useState("");
  const [invDept, setInvDept] = useState("Operações");
  const [invRole, setInvRole] = useState<OrgRoleCode>("org_admin");
  const [invError, setInvError] = useState<string | null>(null);

  const totalLimit = (plan?.monthlyAiExecutions ?? 0) + org.extraAiExecutions;
  const quota = getQuotaStatus(org.usedAiExecutions, totalLimit);

  const handleSaveDetails = (e: React.FormEvent) => {
    e.preventDefault();
    setCnpjError(null);
    if (!isValidCnpj(cnpj)) {
      setCnpjError("CNPJ inválido. Informe 14 dígitos válidos ou deixe em branco.");
      return;
    }
    updateOrg(org.id, {
      tradeName,
      legalName,
      cnpj,
      segment,
      activityDescription,
      ownerName,
      email,
      phone,
      website,
      address,
      planCode,
      notes,
    });
  };

  const handleSaveImplementation = (e: React.FormEvent) => {
    e.preventDefault();
    updateOrg(org.id, {
      implementationOwner: implOwner,
      implementationDueDate: implDue,
      implementationBlockers: implBlockers,
    });
  };

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    setInvError(null);
    const res = inviteOrgMember({
      organizationId: org.id,
      name: invName,
      email: invEmail,
      department: invDept,
      role: invRole,
    });
    if (!res.ok) {
      setInvError(res.error ?? "Erro ao convidar usuário.");
      return;
    }
    setInvName("");
    setInvEmail("");
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{org.tradeName}</DialogTitle>
          <DialogDescription>
            {org.legalName} · Contratado em {org.contractedAt} · Cota IA: {quota.percent}% (
            {quota.used.toLocaleString("pt-BR")}/{quota.limit.toLocaleString("pt-BR")})
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="cadastro" className="mt-1 space-y-4">
          <TabsList className="h-auto flex-wrap">
            <TabsTrigger value="cadastro">Resumo & Cadastro</TabsTrigger>
            <TabsTrigger value="usuarios">
              Usuários ({activeMembersCount}/{plan?.maxUsers ?? "—"})
            </TabsTrigger>
            <TabsTrigger value="agentes">Agentes ({orgAgents.length})</TabsTrigger>
            <TabsTrigger value="integracoes">Integrações ({orgIntegrations.length})</TabsTrigger>
            <TabsTrigger value="implantacao">Implantação</TabsTrigger>
            <TabsTrigger value="suporte">Suporte ({orgTickets.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="cadastro" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-sidebar p-3.5 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2">
                  <span className="text-muted-foreground">Status:</span>
                  <select
                    value={org.status}
                    onChange={(e) => changeOrgStatus(org.id, e.target.value as OrganizationStatus)}
                    className="h-7 rounded border border-border bg-card px-2 text-xs"
                  >
                    {(
                      [
                        "prospect",
                        "em_negociacao",
                        "implantacao",
                        "ativo",
                        "suspenso",
                        "cancelado",
                      ] as OrganizationStatus[]
                    ).map((st) => (
                      <option key={st} value={st}>
                        {STATUS_LABELS[st]}
                      </option>
                    ))}
                  </select>
                </label>
                <span className="text-muted-foreground">
                  Extra atual: +{org.extraAiExecutions.toLocaleString("pt-BR")} exec.
                </span>
              </div>
              <button
                type="button"
                onClick={() => grantExtraQuota(org.id, 2000)}
                className="flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:opacity-90"
              >
                <Sparkles className="size-3.5" />
                +2.000 execuções IA
              </button>
            </div>

            <form onSubmit={handleSaveDetails} className="grid gap-3 sm:grid-cols-2">
              <Field label="Nome fantasia *">
                <input
                  required
                  value={tradeName}
                  onChange={(e) => setTradeName(e.target.value)}
                  className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
                />
              </Field>
              <Field label="Razão social">
                <input
                  value={legalName}
                  onChange={(e) => setLegalName(e.target.value)}
                  className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
                />
              </Field>
              <Field label="CNPJ">
                <input
                  value={cnpj}
                  onChange={(e) => {
                    setCnpj(e.target.value);
                    setCnpjError(null);
                  }}
                  placeholder="00.000.000/0001-00"
                  className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
                />
              </Field>
              <Field label="Plano contratado">
                <select
                  value={planCode}
                  onChange={(e) => setPlanCode(e.target.value as PlanCode)}
                  className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
                >
                  {state.plans.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.name} ({brl(p.monthlyPriceBrl)}/mês)
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Segmento">
                <input
                  value={segment}
                  onChange={(e) => setSegment(e.target.value)}
                  className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
                />
              </Field>
              <Field label="Responsável principal">
                <input
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
                />
              </Field>
              <Field label="E-mail comercial">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
                />
              </Field>
              <Field label="Telefone">
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
                />
              </Field>
              <Field label="Site">
                <input
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
                />
              </Field>
              <Field label="Endereço">
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
                />
              </Field>
              <Field label="Descrição da atividade" className="sm:col-span-2">
                <input
                  value={activityDescription}
                  onChange={(e) => setActivityDescription(e.target.value)}
                  className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm"
                />
              </Field>
              <Field label="Observações internas" className="sm:col-span-2">
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-md border border-border bg-card p-2.5 text-sm"
                />
              </Field>
              {cnpjError && (
                <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive sm:col-span-2">
                  {cnpjError}
                </p>
              )}
              <div className="flex justify-end sm:col-span-2">
                <button
                  type="submit"
                  className="h-9 rounded-lg bg-primary px-4 text-xs font-medium text-primary-foreground hover:opacity-90"
                >
                  Salvar cadastro e plano
                </button>
              </div>
            </form>

            <div className="space-y-2 rounded-lg border border-border bg-sidebar p-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">Contratos e anexos comerciais</span>
                <label className="cursor-pointer rounded-md border border-border bg-card px-2.5 py-1 hover:bg-accent">
                  + Anexar contrato
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      updateOrg(org.id, {
                        contractAttachments: [
                          ...(org.contractAttachments ?? []),
                          {
                            id: `att-${Date.now()}`,
                            name: file.name,
                            uploadedAt: new Date().toISOString().slice(0, 10),
                          },
                        ],
                      });
                    }}
                  />
                </label>
              </div>
              {(org.contractAttachments ?? []).length === 0 ? (
                <p className="text-muted-foreground">Nenhum contrato anexado ainda.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {(org.contractAttachments ?? []).map((att) => (
                    <span
                      key={att.id}
                      className="rounded-full border border-border bg-card px-2.5 py-0.5 text-[11px]"
                    >
                      📄 {att.name} ({att.uploadedAt})
                    </span>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="usuarios" className="space-y-4">
            <form
              onSubmit={handleInvite}
              className="grid gap-2 rounded-lg border border-border bg-sidebar p-3 sm:grid-cols-2 lg:grid-cols-5"
            >
              <input
                required
                value={invName}
                onChange={(e) => setInvName(e.target.value)}
                placeholder="Nome *"
                className="h-8 rounded border border-border bg-card px-2.5 text-xs"
              />
              <input
                required
                type="email"
                value={invEmail}
                onChange={(e) => setInvEmail(e.target.value)}
                placeholder="E-mail *"
                className="h-8 rounded border border-border bg-card px-2.5 text-xs"
              />
              <input
                value={invDept}
                onChange={(e) => setInvDept(e.target.value)}
                placeholder="Depto"
                className="h-8 rounded border border-border bg-card px-2.5 text-xs"
              />
              <select
                value={invRole}
                onChange={(e) => setInvRole(e.target.value as OrgRoleCode)}
                className="h-8 rounded border border-border bg-card px-2 text-xs"
              >
                {ORG_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="flex h-8 items-center justify-center gap-1 rounded bg-primary px-2.5 text-xs font-medium text-primary-foreground hover:opacity-90"
              >
                <UserPlus className="size-3.5" />
                Convidar
              </button>
              {invError && (
                <p className="text-xs text-destructive sm:col-span-2 lg:col-span-5">{invError}</p>
              )}
            </form>

            <div className="divide-y divide-border rounded-lg border border-border bg-card">
              {members.length === 0 ? (
                <p className="p-6 text-center text-xs text-muted-foreground">
                  Nenhum usuário vinculado ainda.
                </p>
              ) : (
                members.map((m) => (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium">
                        {m.name}{" "}
                        <span className="font-normal text-muted-foreground">({m.status})</span>
                      </p>
                      <p className="text-muted-foreground">
                        {m.email} · {m.department}
                      </p>
                    </div>
                    {m.status !== "revoked" && (
                      <div className="flex items-center gap-2">
                        <select
                          aria-label={`Papel de ${m.name}`}
                          value={m.role}
                          onChange={(e) => changeMemberRole(m.id, e.target.value as OrgRoleCode)}
                          className="h-7 rounded border border-border bg-background px-2 text-xs"
                        >
                          {ORG_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABELS[r]}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => revokeOrgMember(m.id)}
                          className="flex h-7 items-center gap-1 rounded border border-destructive/40 px-2 text-destructive hover:bg-destructive/10"
                        >
                          <UserX className="size-3" />
                          Revogar
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </TabsContent>

          <TabsContent value="agentes">
            <div className="divide-y divide-border rounded-lg border border-border bg-card">
              {orgAgents.length === 0 ? (
                <p className="p-6 text-center text-xs text-muted-foreground">
                  Nenhum agente configurado para esta empresa.
                </p>
              ) : (
                orgAgents.map((a) => (
                  <div key={a.id} className="flex items-center justify-between gap-3 p-3.5 text-xs">
                    <div className="flex items-center gap-2.5">
                      <Bot className="size-4 text-primary" />
                      <div>
                        <p className="font-medium">
                          {a.name} (v{a.currentVersion})
                        </p>
                        <p className="text-muted-foreground">
                          {a.department} · {a.autonomy} · {a.runs.toLocaleString("pt-BR")} exec.
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                          a.active
                            ? "bg-success/15 text-success"
                            : "bg-secondary text-muted-foreground"
                        }`}
                      >
                        {a.active ? "Ativo" : "Pausado"}
                      </span>
                      <p className="mt-1 tabular-nums text-muted-foreground">{brl(a.costBrl, 2)}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </TabsContent>

          <TabsContent value="integracoes">
            <div className="divide-y divide-border rounded-lg border border-border bg-card">
              {orgIntegrations.length === 0 ? (
                <p className="p-6 text-center text-xs text-muted-foreground">
                  Nenhuma integração configurada para esta empresa ainda.
                </p>
              ) : (
                orgIntegrations.map((i) => (
                  <div key={i.id} className="flex items-center justify-between gap-3 p-3.5 text-xs">
                    <div className="flex items-center gap-2.5">
                      <Plug className="size-4 text-primary" />
                      <div>
                        <p className="font-medium">{i.displayName}</p>
                        <p className="text-muted-foreground">
                          {i.displayPhone || i.webhookUrl || i.provider}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        i.status === "conectado"
                          ? "bg-success/15 text-success"
                          : i.status === "erro"
                            ? "bg-destructive/15 text-destructive"
                            : "bg-secondary text-muted-foreground"
                      }`}
                    >
                      {i.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </TabsContent>

          <TabsContent value="implantacao" className="space-y-4">
            <form
              onSubmit={handleSaveImplementation}
              className="grid gap-3 rounded-lg border border-border bg-sidebar p-3.5 sm:grid-cols-2"
            >
              <Field label="Responsável pela implantação">
                <input
                  value={implOwner}
                  onChange={(e) => setImplOwner(e.target.value)}
                  className="h-8 w-full rounded border border-border bg-card px-2.5 text-xs"
                />
              </Field>
              <Field label="Prazo previsto (Go-Live)">
                <input
                  type="date"
                  value={implDue}
                  onChange={(e) => setImplDue(e.target.value)}
                  className="h-8 w-full rounded border border-border bg-card px-2.5 text-xs"
                />
              </Field>
              <Field label="Pendências / Bloqueios atuais" className="sm:col-span-2">
                <input
                  value={implBlockers}
                  onChange={(e) => setImplBlockers(e.target.value)}
                  placeholder="Ex.: Aguardando aprovação da WABA ou envio de FAQs"
                  className="h-8 w-full rounded border border-border bg-card px-2.5 text-xs"
                />
              </Field>
              <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-2">
                <label className="cursor-pointer rounded-md border border-border bg-card px-2.5 py-1 text-xs hover:bg-accent">
                  + Anexar documento de implantação
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      updateOrg(org.id, {
                        implementationAttachments: [
                          ...(org.implementationAttachments ?? []),
                          {
                            id: `imp-${Date.now()}`,
                            name: file.name,
                            uploadedAt: new Date().toISOString().slice(0, 10),
                          },
                        ],
                      });
                    }}
                  />
                </label>
                <button
                  type="submit"
                  className="h-8 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:opacity-90"
                >
                  Salvar cronograma
                </button>
              </div>
              {(org.implementationAttachments ?? []).length > 0 && (
                <div className="flex flex-wrap gap-1.5 sm:col-span-2">
                  {(org.implementationAttachments ?? []).map((att) => (
                    <span
                      key={att.id}
                      className="rounded-full border border-border bg-card px-2.5 py-0.5 text-[11px]"
                    >
                      📎 {att.name} ({att.uploadedAt})
                    </span>
                  ))}
                </div>
              )}
            </form>

            <div className="space-y-1.5">
              {org.implementationSteps.map((step) => (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => toggleImplStep(org.id, step.id)}
                  className="flex w-full items-center gap-2.5 rounded-lg border border-border bg-card px-3 py-2 text-left text-sm transition-colors hover:bg-accent"
                >
                  {step.done ? (
                    <CheckSquare className="size-4 shrink-0 text-success" />
                  ) : (
                    <Square className="size-4 shrink-0 text-muted-foreground" />
                  )}
                  <span className={step.done ? "text-muted-foreground line-through" : ""}>
                    {step.label}
                  </span>
                </button>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="suporte">
            <div className="divide-y divide-border rounded-lg border border-border bg-card">
              {orgTickets.length === 0 ? (
                <p className="p-6 text-center text-xs text-muted-foreground">
                  Nenhum chamado de suporte registrado para esta empresa.
                </p>
              ) : (
                orgTickets.map((t) => {
                  const sla = getTicketSlaState(t);
                  return (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-3 p-3.5 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <LifeBuoy className="size-4 shrink-0 text-primary" />
                        <div className="min-w-0">
                          <p className="truncate font-medium">{t.subject}</p>
                          <p className="text-muted-foreground">
                            {TICKET_STATUS_LABELS[t.status]} · Resp.: {t.assigneeName} ·{" "}
                            <span className={sla.breached ? "text-destructive" : ""}>
                              {sla.label}
                            </span>
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${TICKET_PRIORITY_STYLES[t.priority]}`}
                      >
                        {TICKET_PRIORITY_LABELS[t.priority]}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  label,
  children,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`block space-y-1 ${className}`}>
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
