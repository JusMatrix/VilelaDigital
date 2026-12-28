export type DigitalPresenceStatus =
  "sem_site" | "site_desatualizado" | "redes_baixa" | "completo" | "nao_verificado";

export type LeadPriority = "baixa" | "media" | "alta";
export type ProspectLeadStatus = "ativo" | "convertido" | "arquivado";

export interface LeadDiagnostic {
  id: string;
  category:
    | "Ausência de site"
    | "Melhoria no site"
    | "Presença digital insuficiente"
    | "Redes sociais baixa atividade"
    | "Perfil Google incompleto"
    | "Oportunidade de marketing"
    | "Oportunidade de automação"
    | "Atendimento com IA"
    | "Gestão comercial";
  evidence: string;
  source: string;
  analyzedAt: string; // YYYY-MM-DD
}

export interface ProspectLead {
  id: string;
  companyName: string;
  tradeName: string;
  legalName: string;
  cnpj: string;
  segment: string;
  city: string;
  stateUf: string;
  address: string;
  phone: string;
  whatsapp: string;
  email: string;
  website: string;
  instagram: string;
  googleProfile: string;
  contactName: string;
  source: string;
  ownerName: string;
  digitalPresence: DigitalPresenceStatus;
  diagnostics: LeadDiagnostic[];
  suggestedServices: string[];
  score: number;
  priority: LeadPriority;
  nextAction: string;
  followUpDate: string; // YYYY-MM-DD
  notes: string;
  consultedSources: string[];
  status: ProspectLeadStatus;
  convertedOpportunityId?: string | undefined;
  createdAt: string;
  updatedAt: string;
}

export type OpportunityStageKind = "open" | "won" | "lost";

export interface AgencyPipelineStage {
  id: string;
  slug: string;
  name: string;
  kind: OpportunityStageKind;
  position: number;
  enabled: boolean;
}

export interface CommercialActivity {
  id: string;
  opportunityId: string;
  actorName: string;
  type: "criado" | "etapa" | "contato" | "reuniao" | "proposta" | "contrato";
  content: string;
  createdAt: string;
}

export interface AgencyOpportunity {
  id: string;
  leadId?: string | undefined;
  companyName: string;
  contactName: string;
  ownerName: string;
  source: string;
  stageId: string;
  interestedServices: string[];
  setupValueBrl: number;
  recurringValueBrl: number;
  probability: number; // 0..100
  expectedCloseDate: string; // YYYY-MM-DD
  nextAction: string;
  lossReason?: string | undefined;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceCatalogItem {
  id: string;
  name: string;
  category: string;
  description: string;
  setupPriceBrl: number;
  monthlyPriceBrl: number;
  estimatedCostBrl: number;
  estimatedHours: number;
  deliveryDays: number;
  deliverables: string;
  deliverablesQty: number;
  frequency: "unico" | "mensal" | "trimestral";
  revisionLimit: number;
  department: string;
  projectTemplate: string;
  active: boolean;
  createdAt: string;
}

export interface ServicePackageItem {
  serviceId: string;
  quantity: number;
}

export interface ServicePackage {
  id: string;
  name: string;
  description: string;
  items: ServicePackageItem[];
  commercialTerms: string;
  active: boolean;
  createdAt: string;
}

export type ProposalStatus =
  "rascunho" | "em_revisao" | "enviada" | "em_negociacao" | "aceita" | "recusada" | "expirada";

export interface ProposalLineItem {
  id: string;
  label: string;
  quantity: number;
  setupUnitBrl: number;
  monthlyUnitBrl: number;
  scopeNotes: string;
}

export interface AgencyProposal {
  id: string;
  code: string;
  opportunityId: string;
  clientName: string;
  title: string;
  version: number;
  status: ProposalStatus;
  items: ProposalLineItem[];
  discountPct: number;
  setupTotalBrl: number;
  monthlyTotalBrl: number;
  paymentTerms: string;
  validUntil: string; // YYYY-MM-DD
  executionDeadline: string;
  generatedContractId?: string | undefined;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type ContractStatus =
  | "rascunho"
  | "aguardando_assinatura"
  | "ativo"
  | "em_renovacao"
  | "suspenso"
  | "encerrado"
  | "cancelado";

export interface ContractActivationSummary {
  executedAt: string;
  clientSynced: boolean;
  onboardingCreated: boolean;
  projectsGenerated: string[];
  initialTasksCount: number;
  receivablesScheduled: number;
}

export interface AgencyContract {
  id: string;
  contractNumber: string;
  proposalId?: string | undefined;
  opportunityId?: string | undefined;
  clientName: string;
  services: string[];
  scope: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  setupValueBrl: number;
  monthlyValueBrl: number;
  billingDay: number;
  periodicity: "mensal" | "trimestral" | "anual";
  adjustmentIndex: string;
  cancellationTerms: string;
  ownerName: string;
  documentName?: string | undefined;
  status: ContractStatus;
  activation?: ContractActivationSummary | undefined;
  createdAt: string;
  updatedAt: string;
}

export interface AgencyCommercialState {
  leads: ProspectLead[];
  stages: AgencyPipelineStage[];
  opportunities: AgencyOpportunity[];
  activities: CommercialActivity[];
  services: ServiceCatalogItem[];
  packages: ServicePackage[];
  proposals: AgencyProposal[];
  contracts: AgencyContract[];
}
