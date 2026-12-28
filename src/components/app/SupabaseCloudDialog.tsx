import { useState } from "react";
import {
  Cloud,
  CloudOff,
  CheckCircle2,
  RefreshCw,
  LogOut,
  Loader2,
  KeyRound,
  UserPlus,
  LogIn,
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDateBr } from "@/lib/agency-os/store";
import { useSupabase } from "@/lib/supabase/SupabaseContext";

function translateAuthError(raw?: string): string {
  if (!raw) return "Não foi possível completar a operação. Tente novamente.";
  const msg = raw.toLowerCase();
  if (msg.includes("invalid login credentials")) {
    return "E-mail ou senha incorretos. Verifique seus dados e tente novamente.";
  }
  if (msg.includes("email not confirmed")) {
    return "Seu e-mail ainda não foi confirmado. Verifique sua caixa de entrada.";
  }
  if (msg.includes("user already registered") || msg.includes("already been registered")) {
    return "Este e-mail já possui conta cadastrada. Use a aba Entrar.";
  }
  if (msg.includes("password should be at least")) {
    return "A senha deve ter no mínimo 6 caracteres.";
  }
  if (msg.includes("rate limit") || msg.includes("too many requests")) {
    return "Muitas tentativas em sequência. Aguarde alguns instantes e tente novamente.";
  }
  if (msg.includes("invalid email") || msg.includes("unable to validate email")) {
    return "Informe um endereço de e-mail válido.";
  }
  return raw;
}

export function SupabaseCloudButton() {
  const { configured, session, syncStatus } = useSupabase();
  const [open, setOpen] = useState(false);

  if (!configured) return null;

  const isConnected = Boolean(session);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title={isConnected ? "Gerenciar sincronização em nuvem" : "Conectar conta à nuvem"}
        className={`hidden h-8 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium transition-colors md:inline-flex ${
          syncStatus === "error"
            ? "border-destructive/40 bg-destructive/10 text-destructive"
            : isConnected
              ? "border-success/35 bg-success/10 text-success hover:bg-success/15"
              : "border-chart-1/35 bg-chart-1/10 text-chart-1 hover:bg-chart-1/15"
        }`}
      >
        {syncStatus === "syncing" ? (
          <Loader2 className="size-3.5 animate-spin" />
        ) : isConnected ? (
          <Cloud className="size-3.5" />
        ) : (
          <CloudOff className="size-3.5" />
        )}
        <span>
          {syncStatus === "syncing"
            ? "Sincronizando..."
            : syncStatus === "error"
              ? "Erro nuvem"
              : isConnected
                ? "Nuvem ativa"
                : "Conectar nuvem"}
        </span>
      </button>

      <SupabaseCloudDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

export function SupabaseCloudDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const {
    projectUrl,
    session,
    authUser,
    agencyId,
    syncStatus,
    lastSyncedAt,
    lastError,
    signIn,
    signUp,
    resetPassword,
    signOut,
    syncNow,
  } = useSupabase();

  const [mode, setMode] = useState<"login" | "signup" | "reset">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackSuccess, setFeedbackSuccess] = useState<string | null>(null);

  const switchMode = (next: "login" | "signup" | "reset") => {
    setMode(next);
    setFeedbackError(null);
    setFeedbackSuccess(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackError(null);
    setFeedbackSuccess(null);
    setSubmitting(true);
    try {
      if (mode === "login") {
        const res = await signIn(email, password);
        if (!res.ok) setFeedbackError(translateAuthError(res.error));
        else onOpenChange(false);
      } else if (mode === "signup") {
        const res = await signUp(email, password, fullName);
        if (!res.ok) setFeedbackError(translateAuthError(res.error));
        else if (res.needsConfirmation) {
          setFeedbackSuccess("Conta criada! Confirme o link enviado ao seu e-mail para entrar.");
          setMode("login");
        } else {
          onOpenChange(false);
        }
      } else {
        const res = await resetPassword(email);
        if (!res.ok) setFeedbackError(translateAuthError(res.error));
        else {
          setFeedbackSuccess("Link de redefinição enviado para seu e-mail.");
          setMode("login");
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const passwordValid = password.length >= 6;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader className="space-y-2.5">
          <div className="flex items-center gap-3 pr-6">
            <span
              className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${
                session ? "bg-success/15 text-success" : "bg-chart-1/15 text-chart-1"
              }`}
            >
              <Cloud className="size-5" />
            </span>
            <div className="min-w-0">
              <DialogTitle className="text-base font-bold tracking-tight">
                {session ? "Nuvem Conectada" : "Sincronização em Nuvem"}
              </DialogTitle>
              <div className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-sidebar/80 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                <span
                  className={`size-1.5 rounded-full ${session ? "bg-success" : "bg-chart-1"}`}
                />
                Supabase · TLS &amp; RLS ativo
              </div>
            </div>
          </div>
          <DialogDescription className="text-xs leading-relaxed">
            {session
              ? "Os 13 módulos da Agência e da Operação do Cliente estão protegidos e sincronizados em tempo real."
              : "Entre ou crie sua conta para salvar e sincronizar os dados da Agência e dos seus clientes na nuvem."}
          </DialogDescription>
        </DialogHeader>

        {session && authUser ? (
          <div className="space-y-4 pt-1 text-xs">
            <div className="space-y-2.5 rounded-2xl border border-border/80 bg-sidebar/70 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Status</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2.5 py-0.5 text-[10px] font-semibold text-success">
                  <CheckCircle2 className="size-3" />
                  {syncStatus === "syncing" ? "Sincronizando" : "Conectado"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Conta autenticada</span>
                <span className="truncate font-semibold">{authUser.email}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Escopo sincronizado</span>
                <span className="font-semibold text-foreground">7 Agência + 6 Cliente</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Servidor</span>
                <span className="truncate font-mono text-[11px] text-chart-1">
                  {projectUrl.replace("https://", "")}
                </span>
              </div>
              {agencyId && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">ID da Agência</span>
                  <span className="truncate font-mono text-[10px] text-muted-foreground">
                    {agencyId.slice(0, 8)}…
                  </span>
                </div>
              )}
              {lastSyncedAt && (
                <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2">
                  <span className="text-muted-foreground">Última sincronização</span>
                  <span className="tabular-nums font-medium">
                    {formatDateBr(lastSyncedAt, true)}
                  </span>
                </div>
              )}
            </div>

            {lastError && (
              <p className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-destructive">
                <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                <span>{lastError}</span>
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-destructive/40 px-3.5 text-xs font-medium text-destructive hover:bg-destructive/10"
              >
                <LogOut className="size-3.5" />
                Desconectar
              </button>
              <button
                type="button"
                disabled={syncStatus === "syncing"}
                onClick={() => void syncNow()}
                className="pill-primary inline-flex h-9 items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                <RefreshCw
                  className={`size-3.5 ${syncStatus === "syncing" ? "animate-spin" : ""}`}
                />
                Sincronizar agora
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5 pt-1 text-xs">
            <div className="flex gap-1 rounded-full border border-border/80 bg-sidebar/90 p-1">
              <button
                type="button"
                onClick={() => switchMode("login")}
                className={`flex-1 rounded-full py-1.5 font-semibold transition-colors ${
                  mode === "login"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Entrar
              </button>
              <button
                type="button"
                onClick={() => switchMode("signup")}
                className={`flex-1 rounded-full py-1.5 font-semibold transition-colors ${
                  mode === "signup"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Criar conta
              </button>
              <button
                type="button"
                onClick={() => switchMode("reset")}
                className={`flex-1 rounded-full py-1.5 font-semibold transition-colors ${
                  mode === "reset"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Recuperar
              </button>
            </div>

            {mode === "signup" && (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-muted-foreground">
                  Nome completo
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ex.: Rodrigo Vilela"
                    className="h-10 w-full rounded-xl border border-border bg-background pr-3.5 pl-10 text-sm outline-hidden placeholder:text-muted-foreground/70 focus:border-ring"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-muted-foreground">E-mail</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="voce@suaagencia.com.br"
                  className="h-10 w-full rounded-xl border border-border bg-background pr-3.5 pl-10 text-sm outline-hidden placeholder:text-muted-foreground/70 focus:border-ring"
                />
              </div>
            </div>

            {mode !== "reset" && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-muted-foreground">Senha</label>
                  {mode === "login" && (
                    <button
                      type="button"
                      onClick={() => switchMode("reset")}
                      className="text-[11px] font-medium text-primary hover:underline"
                    >
                      Esqueci minha senha
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="h-10 w-full rounded-xl border border-border bg-background pr-10 pl-10 text-sm outline-hidden placeholder:text-muted-foreground/70 focus:border-ring"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
                {mode === "signup" && (
                  <p
                    className={`flex items-center gap-1.5 text-[11px] ${
                      passwordValid ? "text-success" : "text-muted-foreground"
                    }`}
                  >
                    <CheckCircle2 className="size-3" />
                    Mínimo de 6 caracteres
                  </p>
                )}
              </div>
            )}

            {feedbackError && (
              <p className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-destructive">
                <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                <span>{feedbackError}</span>
              </p>
            )}
            {feedbackSuccess && (
              <p className="flex items-start gap-2 rounded-xl border border-success/30 bg-success/10 px-3 py-2.5 text-success">
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" />
                <span>{feedbackSuccess}</span>
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="pill-primary flex h-10 w-full items-center justify-center gap-2 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : mode === "login" ? (
                <LogIn className="size-4" />
              ) : mode === "signup" ? (
                <UserPlus className="size-4" />
              ) : (
                <KeyRound className="size-4" />
              )}
              {mode === "login"
                ? "Entrar e sincronizar"
                : mode === "signup"
                  ? "Criar conta e conectar"
                  : "Enviar link de recuperação"}
            </button>

            <div className="flex items-center justify-center gap-1.5 border-t border-border/60 pt-3 text-[11px] text-muted-foreground">
              <ShieldCheck className="size-3.5 text-success" />
              <span>Isolamento RLS por agência · 13 módulos em nuvem</span>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
