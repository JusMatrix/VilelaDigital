import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { CLOUD_HYDRATED_EVENT } from "@/lib/supabase/cloudBridge";
import { useAgencyOs } from "@/lib/agency-os/AgencyOsContext";
import { useAgencyCommercial } from "@/lib/agency-os/commercial/AgencyCommercialContext";
import { useAgencyOpsStage } from "@/lib/agency-os/operations/AgencyOpsStageContext";
import {
  closeCompetenceMonth,
  createDemoAgencyFinanceState,
  createPayable,
  createReceivable,
  generateRecurringReceivables,
  liquidatePayable,
  loadAgencyFinanceState,
  registerReceivablePayment,
  saveAgencyFinanceState,
} from "./store";
import type { AgencyFinanceState, CostNature, ReceivableKind } from "./types";

interface AgencyFinanceContextValue {
  state: AgencyFinanceState;
  addReceivable: (input: {
    clientName: string;
    contractNumber: string;
    kind: ReceivableKind;
    description: string;
    category: string;
    costCenter: string;
    competence: string;
    dueDate: string;
    amountBrl: number;
    paymentMethod: string;
  }) => { ok: boolean; error?: string };
  payReceivable: (
    receivableId: string,
    input: {
      amountBrl: number;
      paidAt: string;
      method: string;
      isReversal?: boolean;
      notes?: string;
    },
  ) => void;
  generateMonthlyRecurrences: (competence: string) => void;
  addPayable: (input: {
    supplierName: string;
    clientName?: string | undefined;
    description: string;
    category: string;
    costCenter: string;
    costNature: CostNature;
    competence: string;
    dueDate: string;
    amountBrl: number;
    paymentMethod: string;
  }) => { ok: boolean; error?: string };
  payPayable: (payableId: string) => void;
  markCommissionPaid: (commissionId: string) => void;
  closeMonth: (competence: string) => void;
}

const AgencyFinanceContext = createContext<AgencyFinanceContextValue | null>(null);

export function AgencyFinanceProvider({ children }: { children: ReactNode }) {
  const { state: agencyOs, activeRoleConfig } = useAgencyOs();
  const { state: commercial } = useAgencyCommercial();
  const { state: ops } = useAgencyOpsStage();
  const [state, setState] = useState<AgencyFinanceState>(() => createDemoAgencyFinanceState());
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setState(loadAgencyFinanceState());
    setHydrated(true);
    if (typeof window === "undefined") return;
    const onCloudHydrated = () => setState(loadAgencyFinanceState());
    window.addEventListener(CLOUD_HYDRATED_EVENT, onCloudHydrated);
    return () => window.removeEventListener(CLOUD_HYDRATED_EVENT, onCloudHydrated);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveAgencyFinanceState(state);
  }, [state, hydrated]);

  const actorName =
    agencyOs.users.find((u) => u.roleCode === activeRoleConfig.code)?.name ??
    agencyOs.users[0]?.name ??
    "Financeiro";

  const addReceivable = useCallback(
    (input: Parameters<typeof createReceivable>[1]) => {
      const res = createReceivable(state, input);
      if (res.error) {
        toast.error(res.error);
        return { ok: false, error: res.error };
      }
      setState(res.state);
      toast.success("Conta a receber registrada");
      return { ok: true };
    },
    [state],
  );

  const payReceivable = useCallback(
    (
      receivableId: string,
      input: {
        amountBrl: number;
        paidAt: string;
        method: string;
        isReversal?: boolean;
        notes?: string;
      },
    ) => {
      const res = registerReceivablePayment(state, receivableId, input);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      setState(res.state);
      toast.success(input.isReversal ? "Estorno registrado" : "Recebimento registrado no caixa");
    },
    [state],
  );

  const generateMonthlyRecurrences = useCallback(
    (competence: string) => {
      const res = generateRecurringReceivables(state, commercial.contracts, competence);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      setState(res.state);
      if (res.createdCount === 0) {
        toast("Recorrências desta competência já foram geradas (sem duplicidade)");
      } else {
        toast.success(
          `Programados ${res.createdCount} recebível(is) recorrente(s) para ${competence}`,
        );
      }
    },
    [state, commercial.contracts],
  );

  const addPayable = useCallback(
    (input: Parameters<typeof createPayable>[1]) => {
      const res = createPayable(state, input);
      if (res.error) {
        toast.error(res.error);
        return { ok: false, error: res.error };
      }
      setState(res.state);
      toast.success("Conta a pagar registrada");
      return { ok: true };
    },
    [state],
  );

  const payPayable = useCallback((payableId: string) => {
    setState((prev) => liquidatePayable(prev, payableId, new Date().toISOString().slice(0, 10)));
    toast.success("Despesa liquidada no caixa");
  }, []);

  const markCommissionPaid = useCallback((commissionId: string) => {
    setState((prev) => ({
      ...prev,
      commissions: prev.commissions.map((c) =>
        c.id === commissionId ? { ...c, status: "pago" } : c,
      ),
    }));
    toast.success("Comissão marcada como paga");
  }, []);

  const closeMonth = useCallback(
    (competence: string) => {
      const directHoursCost = ops.timeEntries
        .filter((te) => te.workDate.startsWith(competence))
        .reduce((sum, te) => {
          const emp = ops.employees.find((e) => e.name === te.employeeName);
          return sum + te.hours * (emp?.hourlyCostBrl ?? 55);
        }, 0);
      const res = closeCompetenceMonth(state, competence, actorName, directHoursCost);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      setState(res.state);
      toast.success(`Fechamento mensal da competência ${competence} concluído`);
    },
    [state, ops.timeEntries, ops.employees, actorName],
  );

  return (
    <AgencyFinanceContext.Provider
      value={{
        state,
        addReceivable,
        payReceivable,
        generateMonthlyRecurrences,
        addPayable,
        payPayable,
        markCommissionPaid,
        closeMonth,
      }}
    >
      {children}
    </AgencyFinanceContext.Provider>
  );
}

export function useAgencyFinance() {
  const ctx = useContext(AgencyFinanceContext);
  if (!ctx) {
    throw new Error("useAgencyFinance deve ser utilizado dentro de AgencyFinanceProvider");
  }
  return ctx;
}
