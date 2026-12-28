import type { AutonomyLevel } from "@/lib/ai/types";

export type ContentType =
  "post_instagram" | "roteiro_video" | "campanha_whatsapp" | "email_marketing";

export type ContentStatus =
  "rascunho" | "aguardando_aprovacao" | "aprovado" | "agendado" | "publicado" | "rejeitado";

export interface BrandProfile {
  organizationId: string;
  targetAudience: string;
  toneOfVoice: string;
  valueProposition: string;
  productsSummary: string;
}

export interface MarketingContent {
  id: string;
  organizationId: string;
  title: string;
  contentType: ContentType;
  channel: string;
  objective: string;
  copyText: string;
  status: ContentStatus;
  scheduledFor?: string | undefined; // YYYY-MM-DD
  generatedByAgent: string;
  reviewedBy?: string | undefined;
  createdAt: string;
}

export interface MarketplaceTemplate {
  id: string;
  name: string;
  department: string;
  description: string;
  autonomy: AutonomyLevel;
  model: string;
  systemPrompt: string;
  tools: string[];
  badge?: string | undefined;
}

export interface DirectorDelegation {
  agentName: string;
  department: string;
  action: string;
  requiresApproval: boolean;
}

export interface DirectorBriefing {
  id: string;
  organizationId: string;
  goal: string;
  facts: string[];
  inferences: string[];
  recommendations: string[];
  delegations: DirectorDelegation[];
  createdBy: string;
  createdAt: string;
}

export interface WhiteLabelConfig {
  organizationId: string;
  enabled: boolean;
  brandName: string;
  customDomain: string;
  supportEmail: string;
}

export interface CalendarConnection {
  organizationId: string;
  connected: boolean;
  email: string;
  defaultDurationMinutes: number;
  erpConnectedName?: string | undefined;
}

export interface MarketingCampaign {
  id: string;
  organizationId: string;
  name: string;
  channel: string;
  briefing: string;
  budgetBrl: number;
  status: "planejada" | "ativa" | "concluida";
  reach: number;
  leadsGenerated: number;
  conversions: number;
  createdAt: string;
}

export interface ExpansionState {
  brands: BrandProfile[];
  contents: MarketingContent[];
  campaigns?: MarketingCampaign[] | undefined;
  briefings: DirectorBriefing[];
  whiteLabels: WhiteLabelConfig[];
  calendars: CalendarConnection[];
}
