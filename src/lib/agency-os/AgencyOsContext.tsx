import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { CLOUD_HYDRATED_EVENT } from "@/lib/supabase/cloudBridge";
import {
  createAgencyDepartment,
  createAgencyUser,
  createCleanAgencyOsState,
  createDemoAgencyOsState,
  loadAgencyOsState,
  saveAgencyOsState,
  setAgencyUserStatus,
  toggleAgencyDepartment,
  updateAgencyProfile,
  updateAgencyRolePermissions,
  updateAgencyUser,
} from "./store";
import type {
  AgencyModuleKey,
  AgencyOsState,
  AgencyProfile,
  AgencyRoleCode,
  AgencyRoleConfig,
  AgencyUser,
  AgencyUserStatus,
  ThemeMode,
} from "./types";

const UI_PREFS_KEY = "agency_os.ui_prefs.v1";

interface AgencyOsContextValue {
  state: AgencyOsState;
  activeProfile: AgencyRoleCode;
  activeRoleConfig: AgencyRoleConfig;
  setActiveProfile: (role: AgencyRoleCode) => void;
  canAccessAgencyModule: (moduleKey: AgencyModuleKey) => boolean;
  sidebarCollapsed: boolean;
  toggleSidebarCollapsed: () => void;
  themeMode: ThemeMode;
  toggleThemeMode: () => void;
  saveAgencyProfile: (
    patch: Partial<
      Pick<
        AgencyProfile,
        | "name"
        | "legalName"
        | "cnpj"
        | "email"
        | "phone"
        | "website"
        | "address"
        | "logoDataUrl"
        | "primaryAccent"
        | "isDemoMode"
      >
    >,
  ) => void;
  addDepartment: (input: { name: string; headName: string }) => { ok: boolean; error?: string };
  toggleDepartment: (departmentId: string) => void;
  addUser: (input: {
    name: string;
    email: string;
    roleCode: AgencyRoleCode;
    departmentId: string | null;
    jobTitle: string;
  }) => { ok: boolean; error?: string };
  editUser: (
    userId: string,
    patch: Partial<
      Pick<AgencyUser, "name" | "email" | "roleCode" | "departmentId" | "jobTitle" | "status">
    >,
  ) => { ok: boolean; error?: string };
  changeUserStatus: (userId: string, status: AgencyUserStatus) => void;
  saveRolePermissions: (
    roleCode: AgencyRoleCode,
    patch: Partial<Pick<AgencyRoleConfig, "modules" | "canWrite" | "canManagePermissions">>,
  ) => void;
  startCleanBase: () => void;
  restoreDemoBase: () => void;
}

const AgencyOsContext = createContext<AgencyOsContextValue | null>(null);

export function AgencyOsProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AgencyOsState>(() => createDemoAgencyOsState());
  const [hydrated, setHydrated] = useState(false);
  const [activeProfile, setActiveProfileState] = useState<AgencyRoleCode>("proprietario");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [themeMode, setThemeMode] = useState<ThemeMode>("dark");

  useEffect(() => {
    setState(loadAgencyOsState());
    if (typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem(UI_PREFS_KEY);
        if (raw) {
          const prefs = JSON.parse(raw) as {
            sidebarCollapsed?: boolean;
            themeMode?: ThemeMode;
            activeProfile?: AgencyRoleCode;
          };
          if (typeof prefs.sidebarCollapsed === "boolean") {
            setSidebarCollapsed(prefs.sidebarCollapsed);
          }
          if (prefs.themeMode === "light" || prefs.themeMode === "dark") {
            setThemeMode(prefs.themeMode);
          }
          if (prefs.activeProfile) {
            setActiveProfileState(prefs.activeProfile);
          }
        }
      } catch {
        // ignore
      }
    }
    setHydrated(true);
    if (typeof window === "undefined") return;
    const onCloudHydrated = () => setState(loadAgencyOsState());
    window.addEventListener(CLOUD_HYDRATED_EVENT, onCloudHydrated);
    return () => window.removeEventListener(CLOUD_HYDRATED_EVENT, onCloudHydrated);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveAgencyOsState(state);
  }, [state, hydrated]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    if (themeMode === "light") {
      root.classList.add("light");
    } else {
      root.classList.remove("light");
    }
    root.dataset["accent"] = state.agency.primaryAccent;
    if (hydrated && typeof window !== "undefined") {
      try {
        window.localStorage.setItem(
          UI_PREFS_KEY,
          JSON.stringify({ sidebarCollapsed, themeMode, activeProfile }),
        );
      } catch {
        // ignore
      }
    }
  }, [themeMode, state.agency.primaryAccent, sidebarCollapsed, activeProfile, hydrated]);

  const activeRoleConfig = useMemo(
    () => state.roles.find((r) => r.code === activeProfile) ?? state.roles[0]!,
    [state.roles, activeProfile],
  );

  const actor = useMemo(() => {
    const matched = state.users.find((u) => u.roleCode === activeProfile && u.status === "ativo");
    return {
      name: matched?.name ?? state.users[0]?.name ?? "Proprietário",
      role: activeProfile,
    };
  }, [state.users, activeProfile]);

  const setActiveProfile = useCallback(
    (role: AgencyRoleCode) => {
      setActiveProfileState(role);
      const label = state.roles.find((r) => r.code === role)?.label ?? role;
      toast.success(`Visualizando como perfil: ${label}`);
    },
    [state.roles],
  );

  const canAccessAgencyModule = useCallback(
    (moduleKey: AgencyModuleKey) => activeRoleConfig.modules.includes(moduleKey),
    [activeRoleConfig],
  );

  const toggleSidebarCollapsed = useCallback(() => {
    setSidebarCollapsed((v) => !v);
  }, []);

  const toggleThemeMode = useCallback(() => {
    setThemeMode((m) => (m === "dark" ? "light" : "dark"));
  }, []);

  const saveAgencyProfile = useCallback(
    (
      patch: Partial<
        Pick<
          AgencyProfile,
          | "name"
          | "legalName"
          | "cnpj"
          | "email"
          | "phone"
          | "website"
          | "address"
          | "logoDataUrl"
          | "primaryAccent"
          | "isDemoMode"
        >
      >,
    ) => {
      if (!activeRoleConfig.canManagePermissions) {
        toast.error("Apenas Proprietário ou Administrador pode alterar os dados da agência.");
        return;
      }
      setState((prev) => updateAgencyProfile(prev, patch, actor));
      toast.success("Configurações da agência salvas");
    },
    [activeRoleConfig, actor],
  );

  const addDepartment = useCallback(
    (input: { name: string; headName: string }) => {
      if (!activeRoleConfig.canManagePermissions) {
        return { ok: false, error: "Sem permissão para criar departamentos." };
      }
      const res = createAgencyDepartment(state, input, actor);
      if (res.error) return { ok: false, error: res.error };
      setState(res.state);
      toast.success(`Departamento "${input.name}" criado`);
      return { ok: true };
    },
    [activeRoleConfig, state, actor],
  );

  const toggleDepartment = useCallback(
    (departmentId: string) => {
      if (!activeRoleConfig.canManagePermissions) return;
      setState((prev) => toggleAgencyDepartment(prev, departmentId, actor));
      toast.success("Status do departamento atualizado");
    },
    [activeRoleConfig, actor],
  );

  const addUser = useCallback(
    (input: {
      name: string;
      email: string;
      roleCode: AgencyRoleCode;
      departmentId: string | null;
      jobTitle: string;
    }) => {
      if (!activeRoleConfig.canManagePermissions) {
        return { ok: false, error: "Sem permissão para cadastrar usuários." };
      }
      const res = createAgencyUser(state, input, actor);
      if (res.error) return { ok: false, error: res.error };
      setState(res.state);
      toast.success(`Usuário ${input.name} cadastrado`);
      return { ok: true };
    },
    [activeRoleConfig, state, actor],
  );

  const editUser = useCallback(
    (
      userId: string,
      patch: Partial<
        Pick<AgencyUser, "name" | "email" | "roleCode" | "departmentId" | "jobTitle" | "status">
      >,
    ) => {
      if (!activeRoleConfig.canManagePermissions) {
        return { ok: false, error: "Sem permissão para editar usuários." };
      }
      const res = updateAgencyUser(state, userId, patch, actor);
      if (res.error) return { ok: false, error: res.error };
      setState(res.state);
      toast.success("Usuário atualizado");
      return { ok: true };
    },
    [activeRoleConfig, state, actor],
  );

  const changeUserStatus = useCallback(
    (userId: string, status: AgencyUserStatus) => {
      if (!activeRoleConfig.canManagePermissions) return;
      setState((prev) => setAgencyUserStatus(prev, userId, status, actor));
      toast.success(`Usuário marcado como ${status}`);
    },
    [activeRoleConfig, actor],
  );

  const saveRolePermissions = useCallback(
    (
      roleCode: AgencyRoleCode,
      patch: Partial<Pick<AgencyRoleConfig, "modules" | "canWrite" | "canManagePermissions">>,
    ) => {
      if (!activeRoleConfig.canManagePermissions) {
        toast.error("Sem permissão para alterar perfis de acesso.");
        return;
      }
      setState((prev) => updateAgencyRolePermissions(prev, roleCode, patch, actor));
      toast.success("Permissões do perfil atualizadas e auditadas");
    },
    [activeRoleConfig, actor],
  );

  const startCleanBase = useCallback(() => {
    setState(createCleanAgencyOsState(actor.name, state.agency.email || "admin@agencyos.com.br"));
    setActiveProfileState("proprietario");
    toast.success("Base limpa iniciada — pronto para operação com dados reais");
  }, [actor.name, state.agency.email]);

  const restoreDemoBase = useCallback(() => {
    setState(createDemoAgencyOsState());
    setActiveProfileState("proprietario");
    toast.success("Dados de demonstração restaurados");
  }, []);

  const value: AgencyOsContextValue = {
    state,
    activeProfile,
    activeRoleConfig,
    setActiveProfile,
    canAccessAgencyModule,
    sidebarCollapsed,
    toggleSidebarCollapsed,
    themeMode,
    toggleThemeMode,
    saveAgencyProfile,
    addDepartment,
    toggleDepartment,
    addUser,
    editUser,
    changeUserStatus,
    saveRolePermissions,
    startCleanBase,
    restoreDemoBase,
  };

  return <AgencyOsContext.Provider value={value}>{children}</AgencyOsContext.Provider>;
}

export function useAgencyOs() {
  const ctx = useContext(AgencyOsContext);
  if (!ctx) {
    throw new Error("useAgencyOs deve ser utilizado dentro de AgencyOsProvider");
  }
  return ctx;
}
