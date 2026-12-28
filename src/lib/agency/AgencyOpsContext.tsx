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
import { useTenant } from "@/lib/foundation/TenantContext";
import { CLOUD_HYDRATED_EVENT, runWithoutCloudEcho } from "@/lib/supabase/cloudBridge";
import {
  addTicketComment,
  assignSupportTicket,
  calculateClientMargins,
  createInitialAgencyOpsState,
  createInvoice,
  createSupportTicket,
  getVisibleTickets,
  loadAgencyOpsState,
  markInvoiceStatus,
  saveAgencyOpsState,
  updateSubscriptionGateway,
  updateTicketStatus,
} from "./store";
import type {
  AgencyOpsState,
  ClientMarginRow,
  Invoice,
  InvoiceKind,
  InvoiceStatus,
  PaymentGateway,
  Subscription,
  SupportTicket,
  TicketCategory,
  TicketPriority,
  TicketStatus,
} from "./types";

interface AgencyOpsContextValue {
  allSubscriptions: Subscription[];
  allInvoices: Invoice[];
  activeSubscription: Subscription | null;
  activeOrgInvoices: Invoice[];
  marginRows: ClientMarginRow[];
  visibleTickets: SupportTicket[];
  allTickets: SupportTicket[];
  emitInvoice: (input: {
    organizationId: string;
    kind: InvoiceKind;
    description: string;
    amountBrl: number;
    dueDate: string;
  }) => void;
  setInvoiceStatus: (invoiceId: string, status: InvoiceStatus) => void;
  changeGateway: (organizationId: string, gateway: PaymentGateway) => void;
  openTicket: (input: {
    organizationId: string;
    subject: string;
    description: string;
    category: TicketCategory;
    priority: TicketPriority;
    attachments?: string[] | undefined;
  }) => void;
  setTicketStatus: (ticketId: string, status: TicketStatus) => void;
  assignTicket: (ticketId: string, assigneeName: string) => void;
  replyTicket: (ticketId: string, body: string, isInternal?: boolean) => void;
}

const AgencyOpsContext = createContext<AgencyOpsContextValue | null>(null);

export function AgencyOpsProvider({ children }: { children: ReactNode }) {
  const { state: foundation, user, scope, activeOrganization, effectiveRole, can } = useTenant();
  const [state, setState] = useState<AgencyOpsState>(() => createInitialAgencyOpsState());
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setState(loadAgencyOpsState());
    setHydrated(true);
    const onHydrated = () => {
      runWithoutCloudEcho(() => {
        setState(loadAgencyOpsState());
      });
    };
    window.addEventListener(CLOUD_HYDRATED_EVENT, onHydrated);
    return () => window.removeEventListener(CLOUD_HYDRATED_EVENT, onHydrated);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveAgencyOpsState(state);
  }, [state, hydrated]);

  const orgId = activeOrganization?.id ?? null;

  const marginRows = useMemo(
    () => calculateClientMargins(foundation.organizations, foundation.plans, state),
    [foundation.organizations, foundation.plans, state],
  );

  const activeSubscription = useMemo(
    () => (orgId ? (state.subscriptions.find((s) => s.organizationId === orgId) ?? null) : null),
    [state.subscriptions, orgId],
  );

  const activeOrgInvoices = useMemo(
    () => (orgId ? state.invoices.filter((i) => i.organizationId === orgId) : []),
    [state.invoices, orgId],
  );

  const visibleTickets = useMemo(
    () => getVisibleTickets(state, scope, orgId, effectiveRole),
    [state, scope, orgId, effectiveRole],
  );

  const emitInvoice = useCallback(
    (input: {
      organizationId: string;
      kind: InvoiceKind;
      description: string;
      amountBrl: number;
      dueDate: string;
    }) => {
      if (!can("agency:manage_orgs")) {
        toast.error("Apenas Superadministradores podem emitir faturas.");
        return;
      }
      setState((prev) => createInvoice(prev, input).state);
      toast.success("Fatura emitida com sucesso");
    },
    [can],
  );

  const setInvoiceStatus = useCallback(
    (invoiceId: string, status: InvoiceStatus) => {
      if (!can("agency:manage_orgs")) return;
      setState((prev) => markInvoiceStatus(prev, invoiceId, status));
      toast.success(
        status === "paga"
          ? "Pagamento confirmado e adimplência atualizada"
          : `Fatura marcada como ${status}`,
      );
    },
    [can],
  );

  const changeGateway = useCallback(
    (organizationId: string, gateway: PaymentGateway) => {
      if (!can("agency:manage_orgs")) return;
      setState((prev) => updateSubscriptionGateway(prev, organizationId, gateway));
      toast.success("Provedor de cobrança atualizado");
    },
    [can],
  );

  const openTicket = useCallback(
    (input: {
      organizationId: string;
      subject: string;
      description: string;
      category: TicketCategory;
      priority: TicketPriority;
      attachments?: string[] | undefined;
    }) => {
      setState(
        (prev) =>
          createSupportTicket(prev, {
            ...input,
            requesterName: user?.name ?? "Cliente",
          }).state,
      );
      toast.success("Chamado de suporte aberto com SLA automático");
    },
    [user],
  );

  const setTicketStatus = useCallback(
    (ticketId: string, status: TicketStatus) => {
      if (!can("agency:manage_orgs")) return;
      setState((prev) => updateTicketStatus(prev, ticketId, status, user?.name));
      toast.success(`Chamado atualizado para ${status}`);
    },
    [can, user],
  );

  const assignTicket = useCallback(
    (ticketId: string, assigneeName: string) => {
      if (!can("agency:manage_orgs")) return;
      setState((prev) => assignSupportTicket(prev, ticketId, assigneeName));
      toast.success(`Chamado atribuído para ${assigneeName}`);
    },
    [can],
  );

  const replyTicket = useCallback(
    (ticketId: string, body: string, isInternal = false) => {
      setState((prev) =>
        addTicketComment(prev, ticketId, {
          authorName: user?.name ?? "Usuário",
          authorRole: effectiveRole,
          body,
          isInternal,
        }),
      );
      toast.success(
        isInternal ? "Nota interna da agência registrada" : "Resposta enviada no chamado",
      );
    },
    [user, effectiveRole],
  );

  const value: AgencyOpsContextValue = {
    allSubscriptions: state.subscriptions,
    allInvoices: state.invoices,
    activeSubscription,
    activeOrgInvoices,
    marginRows,
    visibleTickets,
    allTickets: state.tickets,
    emitInvoice,
    setInvoiceStatus,
    changeGateway,
    openTicket,
    setTicketStatus,
    assignTicket,
    replyTicket,
  };

  return <AgencyOpsContext.Provider value={value}>{children}</AgencyOpsContext.Provider>;
}

export function useAgencyOps() {
  const ctx = useContext(AgencyOpsContext);
  if (!ctx) {
    throw new Error("useAgencyOps deve ser utilizado dentro de AgencyOpsProvider");
  }
  return ctx;
}
