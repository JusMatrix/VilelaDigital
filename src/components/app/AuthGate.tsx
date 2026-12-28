import { useState } from "react";
import { ShieldCheck, ArrowRight, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { useTenant } from "@/lib/foundation/TenantContext";
import { ROLE_LABELS } from "@/lib/foundation/rbac";
import { getUserRoleInOrg } from "@/lib/foundation/store";

export function AuthGate() {
  const { state, loginWithEmail, switchDemoUser } = useTenant();
  const [email, setEmail] = useState("rodrigo@ecossistemaia.com.br");
  const [password, setPassword] = useState("••••••••••••");
  const [error, setError] = useState<string | null>(null);
  const [recoveryMode, setRecoveryMode] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (recoveryMode) {
      if (!email.trim()) {
        setError("Informe seu e-mail corporativo para receber o link de redefinição.");
        return;
      }
      toast.success(`Link de recuperação enviado para ${email.trim()}`);
      setRecoveryMode(false);
      return;
    }
    const res = loginWithEmail(email);
    if (!res.ok && res.error) {
      setError(res.error);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12 text-foreground">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="pill-primary mx-auto grid size-12 place-items-center rounded-2xl bg-primary text-primary-foreground">
            <svg
              viewBox="0 0 24 24"
              className="size-6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.3"
            >
              <polygon points="7,4 20,12 7,20" fill="currentColor" stroke="none" opacity="0.25" />
              <polygon points="7,4 20,12 7,20" strokeLinejoin="round" />
            </svg>
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight">Ecossistema IA</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {recoveryMode
              ? "Informe seu e-mail para redefinir sua senha de acesso."
              : "Acesse o painel da sua empresa ou o ambiente administrativo."}
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-border bg-card p-6"
        >
          <div className="space-y-1.5">
            <label htmlFor="auth-email" className="text-xs font-medium text-muted-foreground">
              E-mail corporativo
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nome@empresa.com.br"
              className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-hidden focus:border-ring"
            />
          </div>

          {!recoveryMode && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="auth-password"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Senha
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setRecoveryMode(true);
                  }}
                  className="text-xs text-primary hover:underline"
                >
                  Esqueci minha senha
                </button>
              </div>
              <input
                id="auth-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-hidden focus:border-ring"
              />
            </div>
          )}

          {error && (
            <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="pill-primary flex h-11 w-full items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            {recoveryMode ? (
              <>
                <KeyRound className="size-4" />
                Enviar link de recuperação
              </>
            ) : (
              <>
                Entrar na plataforma
                <ArrowRight className="size-4" />
              </>
            )}
          </button>

          {recoveryMode && (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setRecoveryMode(false);
              }}
              className="w-full text-center text-xs text-muted-foreground hover:text-foreground"
            >
              Voltar para o login
            </button>
          )}

          <div className="flex items-start gap-2 rounded-lg bg-secondary/50 p-3 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
            <span>
              No MVP, novas empresas são habilitadas via onboarding assistido pela agência.
            </span>
          </div>
        </form>

        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Acesso rápido por papel (RBAC)
          </p>
          <div className="mt-3 grid gap-2">
            {state.users.map((u) => {
              const firstOrgId =
                state.memberships.find((m) => m.userId === u.id && m.status === "active")
                  ?.organizationId ?? null;
              const role = getUserRoleInOrg(state, u, firstOrgId);
              const orgName = firstOrgId
                ? state.organizations.find((o) => o.id === firstOrgId)?.tradeName
                : "Agência Global";
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => switchDemoUser(u.id)}
                  className="flex items-center justify-between rounded-lg border border-border bg-background px-3 py-2 text-left transition-colors hover:border-ring/60 hover:bg-accent"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{u.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {ROLE_LABELS[role]} · {orgName}
                    </p>
                  </div>
                  <span className="ml-2 shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[11px] text-muted-foreground">
                    Entrar
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
