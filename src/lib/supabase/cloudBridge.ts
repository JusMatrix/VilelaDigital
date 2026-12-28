export type CloudModuleKey =
  | "foundation"
  | "commercial"
  | "operations"
  | "finance"
  | "marketing"
  | "relationship"
  | "intelligence"
  | "client_foundation"
  | "client_commercial"
  | "client_ai_ops"
  | "client_automation"
  | "client_expansion"
  | "client_agency_ops";

export const CLOUD_MODULE_STORAGE_KEYS: Record<CloudModuleKey, string> = {
  foundation: "agency_os.foundation.v1",
  commercial: "agency_os.commercial.v1",
  operations: "agency_os.operations.v1",
  finance: "agency_os.finance.v1",
  marketing: "agency_os.marketing.v1",
  relationship: "agency_os.relationship.v1",
  intelligence: "agency_os.intelligence.v1",
  client_foundation: "ecossistema_ia.foundation.v1",
  client_commercial: "ecossistema_ia.commercial.v1",
  client_ai_ops: "ecossistema_ia.ai_ops.v1",
  client_automation: "ecossistema_ia.automation.v1",
  client_expansion: "ecossistema_ia.expansion.v1",
  client_agency_ops: "ecossistema_ia.agency_ops.v1",
};

export const CLOUD_MODULE_KEYS: readonly CloudModuleKey[] = [
  "foundation",
  "commercial",
  "operations",
  "finance",
  "marketing",
  "relationship",
  "intelligence",
  "client_foundation",
  "client_commercial",
  "client_ai_ops",
  "client_automation",
  "client_expansion",
  "client_agency_ops",
];

export const CLOUD_HYDRATED_EVENT = "agency_os:cloud_hydrated";

type ModuleSaveHandler = (moduleKey: CloudModuleKey, payload: unknown) => void;

let activeSaveHandler: ModuleSaveHandler | null = null;
let suppressLocalEcho = false;

export function registerCloudSaveHandler(handler: ModuleSaveHandler | null) {
  activeSaveHandler = handler;
}

export function runWithoutCloudEcho(fn: () => void) {
  suppressLocalEcho = true;
  try {
    fn();
  } finally {
    suppressLocalEcho = false;
  }
}

export function notifyCloudModuleChange(moduleKey: CloudModuleKey, payload: unknown) {
  if (suppressLocalEcho) return;
  activeSaveHandler?.(moduleKey, payload);
}

export function dispatchCloudHydrated() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(CLOUD_HYDRATED_EVENT));
}
