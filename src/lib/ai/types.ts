export type ConversationChannel = "WhatsApp" | "Instagram" | "Site" | "E-mail" | "Formulário";

export type ConversationStatus =
  | "Nova"
  | "Em atendimento IA"
  | "Aguardando cliente"
  | "Aguardando humano"
  | "Em atendimento humano"
  | "Resolvida"
  | "Encerrada";

export type MessageSender = "cliente" | "agente" | "humano" | "nota_interna";
export type DeliveryStatus = "enviando" | "enviada" | "entregue" | "lida" | "falhou";

export interface ChatMessage {
  id: string;
  sender: MessageSender;
  senderName: string;
  text: string;
  time: string;
  deliveryStatus: DeliveryStatus;
  templateName?: string | undefined;
  attachmentName?: string | undefined;
}

export interface Conversation {
  id: string;
  organizationId: string;
  contactName: string;
  contactPhoneE164: string;
  channel: ConversationChannel;
  status: ConversationStatus;
  assigneeName: string;
  aiPaused: boolean;
  windowExpiresAt?: string | undefined;
  handoffSummary?: string | undefined;
  handoffReason?: string | undefined;
  previousAgentName?: string | undefined;
  preview: string;
  time: string;
  unread: number;
  messages: ChatMessage[];
}

export interface WhatsappTemplate {
  id: string;
  organizationId: string;
  name: string;
  category: "UTILITY" | "MARKETING";
  language: "pt_BR";
  body: string;
  status: "aprovado" | "em_analise" | "rejeitado";
}

export type DocFormat = "PDF" | "DOCX" | "TXT" | "MD" | "FAQ";

export interface KnowledgeDocument {
  id: string;
  organizationId: string;
  title: string;
  category: string;
  format: DocFormat;
  sizeBytes: number;
  scopeAgentId: string | null; // null = compartilhado por toda a empresa
  content: string;
  status: "processando" | "indexado" | "erro";
  updatedAt: string;
}

export type AutonomyLevel = "Assistido" | "Supervisionado" | "Autônomo limitado";

export interface AgentVersion {
  version: number;
  model: string;
  temperature: number;
  systemPrompt: string;
  tools: string[];
  changelog: string;
  publishedBy: string;
  publishedAt: string;
}

export interface AiAgent {
  id: string;
  organizationId: string;
  name: string;
  department: string;
  description: string;
  active: boolean;
  autonomy: AutonomyLevel;
  currentVersion: number;
  model: string;
  temperature: number;
  systemPrompt: string;
  tools: string[];
  executionLimitPerDay?: number | undefined;
  triggers?: string[] | undefined;
  runs: number;
  successRate: number;
  costBrl: number;
  versions: AgentVersion[];
}

export type ExecutionStatus = "sucesso" | "aguardando_aprovacao" | "erro" | "bloqueado_cota";

export interface AgentExecution {
  id: string;
  organizationId: string;
  agentId: string;
  agentName: string;
  agentVersion: number;
  trigger: "whatsapp" | "crm" | "sandbox" | "automacao";
  inputText: string;
  outputText: string;
  citedSources: string[];
  toolsUsed: string[];
  status: ExecutionStatus;
  durationMs: number;
  tokensUsed: number;
  costBrl: number;
  createdAt: string;
}

export type ApprovalStatus =
  "pendente" | "aprovada" | "editada_e_aprovada" | "rejeitada" | "expirada";

export interface ApprovalRequest {
  id: string;
  organizationId: string;
  agentId: string;
  agentName: string;
  conversationId?: string | undefined;
  actionLabel: string;
  proposedContent: string;
  finalContent?: string | undefined;
  status: ApprovalStatus;
  expiresAt: string;
  reviewedBy?: string | undefined;
  reviewedAt?: string | undefined;
  createdAt: string;
}

export interface IntegrationConfig {
  id: string;
  organizationId: string;
  provider: "whatsapp_cloud_api" | "webhook" | "email_transactional";
  displayName: string;
  status: "conectado" | "desconectado" | "erro";
  wabaId?: string | undefined;
  phoneNumberId?: string | undefined;
  displayPhone?: string | undefined;
  webhookUrl?: string | undefined;
  lastTestedAt?: string | undefined;
  lastError?: string | undefined;
}

export interface AiOpsState {
  conversations: Conversation[];
  templates: WhatsappTemplate[];
  documents: KnowledgeDocument[];
  agents: AiAgent[];
  executions: AgentExecution[];
  approvals: ApprovalRequest[];
  integrations: IntegrationConfig[];
}
