import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { toast } from "sonner";
import {
  CLOUD_MODULE_KEYS,
  CLOUD_MODULE_STORAGE_KEYS,
  dispatchCloudHydrated,
  registerCloudSaveHandler,
  runWithoutCloudEcho,
  type CloudModuleKey,
} from "./cloudBridge";
import { getSupabaseClient, SUPABASE_CONFIGURED, SUPABASE_PROJECT_URL } from "./client";

export type CloudSyncStatus = "unconfigured" | "local" | "syncing" | "synced" | "error";

interface SupabaseContextValue {
  configured: boolean;
  projectUrl: string;
  loadingAuth: boolean;
  session: Session | null;
  authUser: User | null;
  agencyId: string | null;
  syncStatus: CloudSyncStatus;
  lastSyncedAt: string | null;
  lastError: string | null;
  signIn: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signUp: (
    email: string,
    password: string,
    fullName: string,
  ) => Promise<{ ok: boolean; needsConfirmation?: boolean; error?: string }>;
  resetPassword: (email: string) => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;
}

const SupabaseContext = createContext<SupabaseContextValue | null>(null);

interface FoundationSnapshot {
  agency?: {
    name?: string;
    legalName?: string;
    cnpj?: string;
    email?: string;
    phone?: string;
    website?: string;
    address?: string;
    currency?: string;
    primaryAccent?: string;
    isDemoMode?: boolean;
  };
  departments?: Array<{
    id: string;
    name: string;
    headName?: string;
    active?: boolean;
  }>;
  activityLogs?: Array<{
    id: string;
    actorName?: string;
    actorRole?: string;
    action?: string;
    summary?: string;
  }>;
}

interface CommercialSnapshot {
  contracts?: Array<{
    id: string;
    clientName: string;
    status: string;
    monthlyMrrBrl?: number;
    ownerName?: string;
  }>;
}

function readLocalModule(key: CloudModuleKey): unknown | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CLOUD_MODULE_STORAGE_KEYS[key]);
    if (!raw) return null;
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function writeLocalModule(key: CloudModuleKey, payload: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CLOUD_MODULE_STORAGE_KEYS[key], JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

export function SupabaseProvider({ children }: { children: ReactNode }) {
  const [loadingAuth, setLoadingAuth] = useState<boolean>(SUPABASE_CONFIGURED);
  const [session, setSession] = useState<Session | null>(null);
  const [agencyId, setAgencyId] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>(
    SUPABASE_CONFIGURED ? "local" : "unconfigured",
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  const timersRef = useRef<Partial<Record<CloudModuleKey, ReturnType<typeof setTimeout>>>>({});
  const syncedLogIdsRef = useRef<Set<string>>(new Set());

  const mirrorRelationalTables = useCallback(
    async (targetAgencyId: string, userId: string, key: CloudModuleKey, payload: unknown) => {
      const supabase = getSupabaseClient();
      if (!supabase) return;

      if (key === "foundation" && payload && typeof payload === "object") {
        const snap = payload as FoundationSnapshot;
        if (snap.agency) {
          await supabase
            .from("agencies")
            .update({
              name: snap.agency.name ?? "Agency OS",
              legal_name: snap.agency.legalName ?? "",
              cnpj: snap.agency.cnpj ?? "",
              email: snap.agency.email ?? "",
              phone: snap.agency.phone ?? "",
              website: snap.agency.website ?? "",
              address: snap.agency.address ?? "",
              currency: snap.agency.currency ?? "BRL",
              primary_accent: snap.agency.primaryAccent ?? "orange",
              is_demo_mode: Boolean(snap.agency.isDemoMode),
              updated_at: new Date().toISOString(),
            })
            .eq("id", targetAgencyId);
        }

        if (Array.isArray(snap.departments) && snap.departments.length > 0) {
          const deptRows = snap.departments.map((d) => ({
            agency_id: targetAgencyId,
            external_key: d.id,
            name: d.name,
            head_name: d.headName ?? "",
            active: d.active ?? true,
          }));
          await supabase
            .from("agency_departments")
            .upsert(deptRows, { onConflict: "agency_id,external_key" });
        }

        if (Array.isArray(snap.activityLogs) && snap.activityLogs.length > 0) {
          const latest = snap.activityLogs[0];
          if (latest && latest.id && !syncedLogIdsRef.current.has(latest.id)) {
            syncedLogIdsRef.current.add(latest.id);
            await supabase.from("agency_activity_logs").insert({
              agency_id: targetAgencyId,
              actor_user_id: userId,
              actor_name: latest.actorName ?? "Usuário",
              actor_role: latest.actorRole ?? "proprietario",
              action: latest.action ?? "agency.updated",
              summary: latest.summary ?? "Atualização registrada",
              metadata: { clientLogId: latest.id },
            });
          }
        }
      }

      if (key === "commercial" && payload && typeof payload === "object") {
        const snap = payload as CommercialSnapshot;
        if (Array.isArray(snap.contracts) && snap.contracts.length > 0) {
          const clientRows = snap.contracts.map((c) => ({
            agency_id: targetAgencyId,
            external_key: c.id,
            trade_name: c.clientName,
            status: c.status,
            monthly_mrr_brl: Number(c.monthlyMrrBrl ?? 0),
            owner_name: c.ownerName ?? "",
            updated_at: new Date().toISOString(),
          }));
          await supabase
            .from("agency_clients")
            .upsert(clientRows, { onConflict: "agency_id,external_key" });
        }
      }
    },
    [],
  );

  const pushModuleToCloud = useCallback(
    async (targetAgencyId: string, userId: string, key: CloudModuleKey, payload: unknown) => {
      const supabase = getSupabaseClient();
      if (!supabase) return;
      setSyncStatus("syncing");
      setLastError(null);
      const { error } = await supabase.from("agency_module_states").upsert(
        {
          agency_id: targetAgencyId,
          module_key: key,
          payload,
          updated_by: userId,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "agency_id,module_key" },
      );

      if (error) {
        setSyncStatus("error");
        setLastError(error.message);
        return;
      }

      await mirrorRelationalTables(targetAgencyId, userId, key, payload);
      setLastSyncedAt(new Date().toISOString());
      setSyncStatus("synced");
    },
    [mirrorRelationalTables],
  );

  const bootstrapAgencyAndSync = useCallback(
    async (activeSession: Session) => {
      const supabase = getSupabaseClient();
      if (!supabase) return;
      const userId = activeSession.user.id;
      setSyncStatus("syncing");
      setLastError(null);

      try {
        // 1. Buscar agência onde o usuário já é membro
        const { data: membershipRows, error: memErr } = await supabase
          .from("agency_members")
          .select("agency_id")
          .eq("user_id", userId)
          .eq("status", "ativo")
          .limit(1);

        if (memErr) throw memErr;

        let resolvedAgencyId = membershipRows?.[0]?.agency_id as string | undefined;

        // 2. Se ainda não existe agência, criar a primeira agência do usuário
        if (!resolvedAgencyId) {
          const localFoundation = readLocalModule("foundation") as FoundationSnapshot | null;
          const agencyName =
            localFoundation?.agency?.name?.trim() ||
            (activeSession.user.user_metadata?.["agency_name"] as string | undefined) ||
            "Vilela Digital";

          const { data: createdAgency, error: createAgencyErr } = await supabase
            .from("agencies")
            .insert({
              owner_user_id: userId,
              name: agencyName,
              legal_name: localFoundation?.agency?.legalName ?? "",
              cnpj: localFoundation?.agency?.cnpj ?? "",
              email: localFoundation?.agency?.email ?? activeSession.user.email ?? "",
              phone: localFoundation?.agency?.phone ?? "",
              website: localFoundation?.agency?.website ?? "",
              address: localFoundation?.agency?.address ?? "",
              currency: "BRL",
              primary_accent: localFoundation?.agency?.primaryAccent ?? "orange",
              is_demo_mode: Boolean(localFoundation?.agency?.isDemoMode ?? true),
            })
            .select("id")
            .single();

          if (createAgencyErr || !createdAgency?.id) {
            throw createAgencyErr ?? new Error("Falha ao criar agência no Supabase.");
          }

          resolvedAgencyId = createdAgency.id as string;

          const { error: memberInsertErr } = await supabase.from("agency_members").insert({
            agency_id: resolvedAgencyId,
            user_id: userId,
            role_code: "proprietario",
            status: "ativo",
          });

          if (memberInsertErr) throw memberInsertErr;
        }

        setAgencyId(resolvedAgencyId);

        // 3. Buscar estados já salvos na nuvem
        const { data: remoteModules, error: fetchErr } = await supabase
          .from("agency_module_states")
          .select("module_key, payload, updated_at")
          .eq("agency_id", resolvedAgencyId);

        if (fetchErr) throw fetchErr;

        const remoteMap = new Map<CloudModuleKey, unknown>();
        for (const row of remoteModules ?? []) {
          remoteMap.set(row.module_key as CloudModuleKey, row.payload);
        }

        // 4. Hidratar localStorage com dados da nuvem ou fazer upload inicial dos módulos vazios
        let hydratedAny = false;
        runWithoutCloudEcho(() => {
          for (const modKey of CLOUD_MODULE_KEYS) {
            if (remoteMap.has(modKey)) {
              writeLocalModule(modKey, remoteMap.get(modKey));
              hydratedAny = true;
            }
          }
        });

        if (hydratedAny) {
          dispatchCloudHydrated();
        }

        // Upload inicial para módulos que ainda não existem no Postgres
        for (const modKey of CLOUD_MODULE_KEYS) {
          if (!remoteMap.has(modKey)) {
            const localData = readLocalModule(modKey);
            if (localData) {
              await pushModuleToCloud(resolvedAgencyId, userId, modKey, localData);
            }
          }
        }

        setLastSyncedAt(new Date().toISOString());
        setSyncStatus("synced");
      } catch (err) {
        const message = err instanceof Error ? err.message : "Erro ao sincronizar com Supabase";
        setLastError(message);
        setSyncStatus("error");
      }
    },
    [pushModuleToCloud],
  );

  // Ouvir sessão do Supabase Auth
  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      setLoadingAuth(false);
      return;
    }

    let mounted = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session ?? null);
      setLoadingAuth(false);
      if (data.session) {
        void bootstrapAgencyAndSync(data.session);
      } else {
        setSyncStatus("local");
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession ?? null);
      if (nextSession) {
        void bootstrapAgencyAndSync(nextSession);
      } else {
        setAgencyId(null);
        setSyncStatus("local");
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [bootstrapAgencyAndSync]);

  // Registrar handler de salvamento com debounce para qualquer alteração nos 7 módulos
  useEffect(() => {
    if (!session || !agencyId) {
      registerCloudSaveHandler(null);
      return;
    }

    const userId = session.user.id;
    const currentAgencyId = agencyId;

    registerCloudSaveHandler((moduleKey, payload) => {
      const prevTimer = timersRef.current[moduleKey];
      if (prevTimer) clearTimeout(prevTimer);
      timersRef.current[moduleKey] = setTimeout(() => {
        void pushModuleToCloud(currentAgencyId, userId, moduleKey, payload);
      }, 600);
    });

    const activeTimers = timersRef.current;
    return () => {
      registerCloudSaveHandler(null);
      for (const k of CLOUD_MODULE_KEYS) {
        const t = activeTimers[k];
        if (t) clearTimeout(t);
      }
    };
  }, [session, agencyId, pushModuleToCloud]);

  const signIn = useCallback(async (email: string, password: string) => {
    const supabase = getSupabaseClient();
    if (!supabase) return { ok: false, error: "Supabase não configurado neste ambiente." };
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      return { ok: false, error: error.message };
    }
    toast.success("Conectado ao Supabase · sincronizando dados da agência");
    return { ok: true };
  }, []);

  const signUp = useCallback(async (email: string, password: string, fullName: string) => {
    const supabase = getSupabaseClient();
    if (!supabase) return { ok: false, error: "Supabase não configurado neste ambiente." };
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: fullName.trim() || "Proprietário",
          agency_name: "Vilela Digital",
        },
      },
    });
    if (error) {
      return { ok: false, error: error.message };
    }
    if (!data.session) {
      toast.info("Conta criada! Verifique seu e-mail para confirmar o acesso.");
      return { ok: true, needsConfirmation: true };
    }
    toast.success("Conta criada e conectada ao Supabase!");
    return { ok: true, needsConfirmation: false };
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    const supabase = getSupabaseClient();
    if (!supabase) return { ok: false, error: "Supabase não configurado neste ambiente." };
    const redirectTo = typeof window !== "undefined" ? `${window.location.origin}/` : undefined;
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      ...(redirectTo ? { redirectTo } : {}),
    });
    if (error) return { ok: false, error: error.message };
    toast.success(`Link de redefinição enviado para ${email.trim()}`);
    return { ok: true };
  }, []);

  const signOut = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setAgencyId(null);
    setSyncStatus("local");
    toast.info("Desconectado da nuvem Supabase (dados locais preservados)");
  }, []);

  const syncNow = useCallback(async () => {
    if (!session || !agencyId) {
      toast.info("Faça login no Supabase para sincronizar na nuvem.");
      return;
    }
    setSyncStatus("syncing");
    for (const modKey of CLOUD_MODULE_KEYS) {
      const localData = readLocalModule(modKey);
      if (localData) {
        await pushModuleToCloud(agencyId, session.user.id, modKey, localData);
      }
    }
    toast.success("Todos os módulos foram sincronizados com o Supabase!");
  }, [session, agencyId, pushModuleToCloud]);

  return (
    <SupabaseContext.Provider
      value={{
        configured: SUPABASE_CONFIGURED,
        projectUrl: SUPABASE_PROJECT_URL,
        loadingAuth,
        session,
        authUser: session?.user ?? null,
        agencyId,
        syncStatus,
        lastSyncedAt,
        lastError,
        signIn,
        signUp,
        resetPassword,
        signOut,
        syncNow,
      }}
    >
      {children}
    </SupabaseContext.Provider>
  );
}

export function useSupabase() {
  const ctx = useContext(SupabaseContext);
  if (!ctx) throw new Error("useSupabase deve ser usado dentro de SupabaseProvider");
  return ctx;
}
