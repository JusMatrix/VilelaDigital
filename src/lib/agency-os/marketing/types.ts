export type MarketingScope = "agencia" | "cliente";

export type CampaignStatus = "planejada" | "ativa" | "pausada" | "concluida";

export type CampaignChannelType =
  "trafego_pago" | "organico" | "landing_page" | "parceria" | "indicacao" | "email";

export type ContentStatus =
  "planejado" | "producao" | "revisao_interna" | "aprovacao_cliente" | "aprovado" | "publicado";

export type ContentFormat =
  "Reels" | "Carrossel" | "Post Estático" | "Vídeo YouTube" | "Artigo Blog" | "E-mail" | "Anúncio";

export type ApprovalAction = "avancar_etapa" | "aprovado" | "alteracao_solicitada" | "publicado";

export interface AgencyAcquisitionGoal {
  competence: string; // YYYY-MM
  targetLeads: number;
  targetMeetings: number;
  targetContracts: number;
  targetMaxCacBrl: number;
  targetInvestmentBrl: number;
}

export interface AgencyMarketingCampaign {
  id: string;
  scope: MarketingScope;
  clientName?: string | undefined;
  name: string;
  channel: string;
  channelType: CampaignChannelType;
  objective: string;
  landingPageUrl?: string | undefined;
  status: CampaignStatus;
  startDate: string; // YYYY-MM-DD
  endDate?: string | undefined;
  investmentBrl: number;
  reach: number;
  leadsGenerated: number;
  meetingsScheduled: number;
  contractsClosed: number;
  attributedRevenueBrl: number;
  createdAt: string;
}

export interface ClientMarketingProfile {
  clientName: string;
  positioning: string;
  targetAudience: string;
  toneOfVoice: string;
  visualIdentity: string;
  strategicPlan: string;
  monthlyGoals: string;
  updatedAt: string;
}

export interface ContentApprovalRecord {
  id: string;
  version: number;
  action: ApprovalAction;
  fromStatus: ContentStatus;
  toStatus: ContentStatus;
  actorName: string;
  comment: string;
  createdAt: string;
}

export interface AgencyContentItem {
  id: string;
  scope: MarketingScope;
  clientName?: string | undefined;
  campaignId?: string | undefined;
  title: string;
  format: ContentFormat;
  channel: string;
  objective: string;
  caption: string;
  assetName?: string | undefined;
  assigneeName: string;
  publishDate: string; // YYYY-MM-DD
  status: ContentStatus;
  version: number;
  lastFeedback?: string | undefined;
  approvals: ContentApprovalRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface AgencyMarketingMetrics {
  totalInvestmentBrl: number;
  totalLeads: number;
  totalMeetings: number;
  totalContracts: number;
  totalAttributedRevenueBrl: number;
  cplBrl: number;
  cacBrl: number;
  roiPct: number;
  leadToContractPct: number;
}

export interface ChannelPerformanceRow {
  channel: string;
  campaignsCount: number;
  investmentBrl: number;
  leads: number;
  meetings: number;
  contracts: number;
  attributedRevenueBrl: number;
  cplBrl: number;
  cacBrl: number;
  roiPct: number;
  conversionPct: number;
}

export interface AgencyMarketingState {
  acquisitionGoal: AgencyAcquisitionGoal;
  campaigns: AgencyMarketingCampaign[];
  clientProfiles: ClientMarketingProfile[];
  contents: AgencyContentItem[];
}
