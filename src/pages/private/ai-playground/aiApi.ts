export const AI_API_BASE = "/ai-api";

export interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
  request_id?: string;
}

export interface ApiBotSummary {
  id: string;
  code: string;
  display_name: string;
  specialty: string;
  description: string;
  supported_moods: string[];
  enable_rag: boolean;
  enable_web_search: boolean;
  enable_memory: boolean;
  sort_order: number;
  active_prompt_version_id: string | null;
  allowed_roles: string[];
  default_route_name: string | null;
}

export interface ApiBotDetail extends ApiBotSummary {
  enabled_tools: string[];
  default_collection_slugs: string[];
  default_route_id: string | null;
  escalation_route_id: string | null;
  escalation_route_name: string | null;
  active_prompt?: {
    id: string;
    version_number: number;
    status: string;
  } | null;
}

export interface ApiPromptVersion {
  id: string;
  bot_id: string;
  version_number: number;
  status: "draft" | "published" | "archived" | string;
  change_note: string;
  system_prompt: string;
  formatting_contract: string;
  rag_config: Record<string, unknown>;
  created_by: string;
  published_by: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApiBotPromptsResponse {
  active_prompt_version_id: string | null;
  items: ApiPromptVersion[];
}

export interface ApiBotPatchPayload {
  display_name?: string;
  specialty?: string;
  description?: string;
  default_route_id?: string | null;
  escalation_route_id?: string | null;
  enable_rag?: boolean;
  enable_web_search?: boolean;
  enable_memory?: boolean;
  enabled_tools?: string[];
  default_collection_slugs?: string[];
}

export interface ApiConversationSummary {
  id: string;
  bot_id: string;
  title: string;
  source_channel: string;
  simulated_role: string | null;
  message_count: number;
  last_message_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApiCitation {
  id: number;
  type: "internal" | "web";
  title: string;
  url?: string;
  dept?: string;
  page?: number;
  section?: string;
  score?: number;
  snippet?: string;
}

export interface ApiChatTrace {
  message_id: string;
  run_id: string;
  raw_query: string;
  rewritten_query: string | null;
  detected_intent: string | null;
  search_queries?: string[];
  extracted_keywords?: string[];
  stage_latencies_ms: {
    rewrite?: number;
    hybrid_sql?: number;
    rerank?: number;
    ttft?: number;
    total?: number;
  };
  web_grounding_meta?: {
    enabled?: boolean;
    search_queries?: string[];
    sources_count?: number;
    used_fallback?: boolean;
    attempted_routes?: Array<{
      route: string;
      model: string;
      status: string;
      error?: string | null;
    }>;
    deep_thinking?: boolean;
    thinking_level?: string | null;
    escalated_to_pro?: boolean;
    thought_tokens?: number;
    db_tools_used?: Array<{
      tool_name: string;
      source_db: string;
      status: string;
      latency_ms: number;
      summary?: string;
    }>;
  };
  assembled_prompt_preview?: string | null;
  model_used?: string | null;
  provider?: string | null;
  input_tokens?: number;
  output_tokens?: number;
  cached_tokens?: number;
  thought_tokens?: number;
  cost_usd?: number;
}

export interface ApiEntityCardMetaRow {
  label: string;
  value: string;
}

export interface ApiEntityCardLineItem {
  name: string;
  sku?: string;
  qty: number;
}

export interface ApiEntityCard {
  kind: "entity_card";
  system: "OMS" | "SFA" | "OFFICE";
  entity_type: "OMS_ORDER" | "SFA_ORDER" | "OFFICE_EXPENSE";
  entity_id: string;
  code: string;
  title: string;
  subtitle: string;
  status: string;
  status_label: string;
  status_tone: "success" | "warning" | "danger" | "info" | "neutral";
  amount_vnd: number;
  amount_formatted: string;
  created_at: string;
  deep_link_path: string;
  meta_rows: ApiEntityCardMetaRow[];
  line_items: ApiEntityCardLineItem[];
  total_items_count?: number;
  extra_badge?: string | null;
}

export interface ApiBotHandoffCard {
  kind: "handoff";
  source_bot_id: string;
  source_display_name: string;
  target_bot_id: string;
  target_display_name: string;
  target_specialty: string;
  target_theme_color: string;
  reason: string;
  context_summary: string;
  handoff_prompt: string;
  cta_label: string;
}

export interface ApiKpiMetricItem {
  id: string;
  label: string;
  value_formatted: string;
  value_raw: number;
  delta_text?: string | null;
  delta_direction: "up" | "down" | "flat";
  delta_tone: "positive" | "negative" | "warning" | "neutral";
  caption?: string | null;
}

export interface ApiKpiGridCard {
  kind: "kpi_grid";
  title: string;
  subtitle?: string | null;
  source_system: string;
  metrics: ApiKpiMetricItem[];
}

export interface ApiInlineChartDataset {
  label: string;
  data: number[];
  color?: string;
  colors?: string[];
}

export interface ApiInlineChartCard {
  kind: "inline_chart";
  chart_id: string;
  title: string;
  subtitle?: string | null;
  chart_type: "bar" | "line" | "horizontal_bar" | "doughnut";
  switchable_types?: Array<"bar" | "line">;
  unit: string;
  value_format: "vnd_billion" | "vnd_million" | "vnd" | "count" | "percent";
  source_system: string;
  labels: string[];
  datasets: ApiInlineChartDataset[];
  footnote?: string | null;
}

export type ApiExportFormat = "docx" | "pdf" | "xlsx" | "csv" | "md";

export interface ApiExportDocMeta {
  organization: string;
  national_motto_top: string;
  national_motto_bottom: string;
  doc_number: string;
  issue_place_date: string;
  document_type: "administrative" | "business_report" | "spreadsheet" | string;
  include_motto: boolean;
  include_signature: boolean;
  signer_left: string;
  signer_right: string;
  author_bot?: string;
}

export interface ApiExportSheet {
  name: string;
  columns: string[];
  rows: Array<Array<string | number | null>>;
}

export interface ApiExportCard {
  kind: "export_card";
  export_id: string;
  title: string;
  description: string;
  filename_base: string;
  source_system: string;
  primary_format?: ApiExportFormat;
  formats: ApiExportFormat[];
  row_count: number;
  sheet_count: number;
  estimated_size_kb: number;
  generated_at: string;
  preview_columns?: string[];
  preview_rows?: Array<Array<string | number | null>>;
  sheets: ApiExportSheet[];
  doc_meta?: ApiExportDocMeta;
}

export interface ApiBotMetaCard {
  kind: "bot_meta";
  bot_id: string;
  display_name: string;
  specialty?: string;
  routed_from_bot_id?: string | null;
  routed_from_display_name?: string | null;
  auto_route_reason?: string | null;
}

export interface ApiKbSavePromptCard {
  kind: "kb_save_prompt";
  upload_id: string;
  file_name: string;
  file_ext: string;
  size_bytes: number;
  page_count?: number;
  suggested_title: string;
  suggested_collection_slug: string;
  saved?: boolean;
  saved_document_id?: string;
  saved_title?: string;
  saved_collection_slug?: string;
  saved_chunk_count?: number;
}

export interface ApiUserFileAttachment {
  kind: "user_file" | "user_image";
  upload_id?: string;
  name: string;
  extension: string;
  mime_type?: string;
  size_bytes: number;
  page_count?: number;
  row_count?: number;
  preview?: string;
  preview_data_url?: string;
  content_text?: string;
  can_save_to_kb?: boolean;
}

export interface ApiStagedChatUpload {
  kind: "user_file" | "user_image";
  upload_id: string;
  name: string;
  extension: string;
  mime_type: string;
  size_bytes: number;
  storage_key: string;
  storage_backend?: string;
  page_count?: number;
  suggested_title?: string;
  suggested_collection_slug?: string;
  can_save_to_kb?: boolean;
  preview?: string;
}

export interface ApiRetrievalHit {
  chunk_id: string;
  document_id: string;
  doc_title: string;
  doc_code: string;
  collection_slug: string;
  department: string;
  page_number: number;
  section_path: string;
  contextual_header: string;
  raw_content: string;
  snippet: string;
  vector_score: number;
  fts_score: number;
  trgm_score: number;
  rrf_score: number;
  final_score: number;
  passed_cutoff: boolean;
  allowed_roles: string[];
}

export interface ApiRetrievalTestResponse {
  effective_role: string;
  normalized_query: string;
  keywords_extracted: string[];
  has_vector_embedding: boolean;
  llm_cost_usd: number;
  latency_ms: {
    embed: number;
    sql: number;
    total: number;
  };
  stats: {
    total_chunks_in_kb: number;
    authorized_chunks: number;
    blocked_by_rbac: number;
    passed_cutoff: number;
  };
  vector_hits: ApiRetrievalHit[];
  fts_hits: ApiRetrievalHit[];
  rrf_hits: ApiRetrievalHit[];
  final_hits: ApiRetrievalHit[];
}

export interface ApiThoughtStep {
  index: number;
  title: string;
  body: string;
  elapsed_ms?: number;
}

export interface ApiThinkingTraceCard {
  kind: "thinking_trace";
  duration_ms: number;
  steps: ApiThoughtStep[];
}

export function parseAssistantRichCards(
  attachments?: Array<Record<string, unknown>>,
): {
  botMeta: ApiBotMetaCard | null;
  thinkingTrace: ApiThinkingTraceCard | null;
  kpiGrid: ApiKpiGridCard | null;
  charts: ApiInlineChartCard[];
  entityCards: ApiEntityCard[];
  exportCards: ApiExportCard[];
  kbSavePrompts: ApiKbSavePromptCard[];
  handoffCard: ApiBotHandoffCard | null;
} {
  if (!Array.isArray(attachments) || attachments.length === 0) {
    return {
      botMeta: null,
      thinkingTrace: null,
      kpiGrid: null,
      charts: [],
      entityCards: [],
      exportCards: [],
      kbSavePrompts: [],
      handoffCard: null,
    };
  }
  let botMeta: ApiBotMetaCard | null = null;
  let thinkingTrace: ApiThinkingTraceCard | null = null;
  let kpiGrid: ApiKpiGridCard | null = null;
  const charts: ApiInlineChartCard[] = [];
  const entityCards: ApiEntityCard[] = [];
  const exportCards: ApiExportCard[] = [];
  const kbSavePrompts: ApiKbSavePromptCard[] = [];
  let handoffCard: ApiBotHandoffCard | null = null;

  for (const item of attachments) {
    if (!item || typeof item !== "object") continue;
    if (item.kind === "bot_meta" && !botMeta) {
      botMeta = item as unknown as ApiBotMetaCard;
    } else if (item.kind === "thinking_trace" && !thinkingTrace) {
      thinkingTrace = item as unknown as ApiThinkingTraceCard;
    } else if (item.kind === "kpi_grid" && !kpiGrid) {
      kpiGrid = item as unknown as ApiKpiGridCard;
    } else if (item.kind === "inline_chart") {
      charts.push(item as unknown as ApiInlineChartCard);
    } else if (item.kind === "entity_card") {
      entityCards.push(item as unknown as ApiEntityCard);
    } else if (item.kind === "export_card") {
      exportCards.push(item as unknown as ApiExportCard);
    } else if (item.kind === "kb_save_prompt") {
      kbSavePrompts.push(item as unknown as ApiKbSavePromptCard);
    } else if (item.kind === "handoff" && !handoffCard) {
      handoffCard = item as unknown as ApiBotHandoffCard;
    }
  }
  return {
    botMeta,
    thinkingTrace,
    kpiGrid,
    charts,
    entityCards,
    exportCards,
    kbSavePrompts,
    handoffCard,
  };
}

export function parseUserFileAttachments(
  attachments?: Array<Record<string, unknown>>,
): ApiUserFileAttachment[] {
  if (!Array.isArray(attachments) || attachments.length === 0) return [];
  return attachments.filter(
    (item): item is Record<string, unknown> =>
      Boolean(
        item &&
          typeof item === "object" &&
          (item.kind === "user_file" || item.kind === "user_image"),
      ),
  ) as unknown as ApiUserFileAttachment[];
}

export interface ApiChatMessage {
  id: string;
  conversation_id: string;
  turn_index: number;
  role: "user" | "assistant" | "tool";
  content: string;
  mood: string | null;
  citations: ApiCitation[];
  attachments?: Array<Record<string, unknown>>;
  model_used: string | null;
  provider: string | null;
  prompt_version_id: string | null;
  input_tokens: number;
  output_tokens: number;
  cached_tokens: number;
  ttft_ms: number | null;
  total_ms: number | null;
  cost_usd: number;
  feedback_score: -1 | 0 | 1;
  feedback_note: string | null;
  created_at: string;
  trace?: ApiChatTrace | null;
}

export interface ApiModelRoute {
  id: string;
  name: string;
  provider: string;
  capability: string;
  model_name: string;
  base_url?: string | null;
  secret_env_key?: string | null;
  has_secret_configured: boolean;
  residency_policy: string;
  fallback_route_id?: string | null;
  max_context_tokens: number;
  max_output_tokens: number;
  default_params?: Record<string, unknown>;
  price_input_per_1m: number;
  price_output_per_1m: number;
  price_cached_per_1m: number;
  is_active: boolean;
}

export interface ApiModelRouteCreatePayload {
  name: string;
  provider:
    | "google_genai"
    | "openai_compat"
    | "vllm"
    | "ollama"
    | "jina"
    | "cohere"
    | "local_reranker";
  capability: "chat" | "decision" | "embedding" | "rerank" | "vision_ocr";
  model_name: string;
  base_url?: string | null;
  secret_env_key?: string | null;
  residency_policy: "cloud_allowed" | "local_only";
  fallback_route_id?: string | null;
  max_context_tokens?: number;
  max_output_tokens?: number;
  default_params?: Record<string, unknown>;
  price_input_per_1m?: number;
  price_output_per_1m?: number;
  price_cached_per_1m?: number;
  is_active?: boolean;
}

export interface ApiModelRoutePatchPayload {
  model_name?: string;
  base_url?: string | null;
  secret_env_key?: string | null;
  residency_policy?: "cloud_allowed" | "local_only";
  fallback_route_id?: string | null;
  max_context_tokens?: number;
  max_output_tokens?: number;
  default_params?: Record<string, unknown>;
  price_input_per_1m?: number;
  price_output_per_1m?: number;
  price_cached_per_1m?: number;
  is_active?: boolean;
}

export interface ApiRouteHealthResult {
  route_id: string;
  name: string;
  ok: boolean;
  latency_ms: number;
  model_name: string;
  provider: string;
  detail: string;
}

export const MODEL_PROVIDER_LABELS: Record<string, string> = {
  google_genai: "Google Gemini",
  openai_compat: "OpenAI / Compatible",
  vllm: "vLLM (Self-host)",
  ollama: "Ollama (Local)",
  jina: "Jina AI",
  cohere: "Cohere",
  local_reranker: "Local Reranker",
};

export const MODEL_CAPABILITY_LABELS: Record<string, string> = {
  chat: "Chat",
  decision: "Decision Router",
  embedding: "Embedding",
  rerank: "Rerank",
  vision_ocr: "Vision OCR",
};

export type ModelThinkingLevelOption =
  | "AUTO"
  | "MINIMAL"
  | "LOW"
  | "MEDIUM"
  | "HIGH"
  | "NONE";

export const THINKING_LEVEL_OPTIONS: Array<{
  value: ModelThinkingLevelOption;
  label: string;
  hint: string;
}> = [
  { value: "AUTO", label: "Auto (Mặc định model)", hint: "Hệ thống tự chọn mức phù hợp" },
  { value: "MINIMAL", label: "MINIMAL — Siêu nhanh", hint: "Flash-Lite / 3.5 Flash (không hỗ trợ 3.7/3.8/Pro)" },
  { value: "LOW", label: "LOW — Cân bằng", hint: "Ổn định cho mọi Gemini 3.5 / 3.7 / 3.8 / Flash-Latest" },
  { value: "MEDIUM", label: "MEDIUM — Phân tích kỹ", hint: "Tăng độ sâu suy luận cho câu hỏi trung bình" },
  { value: "HIGH", label: "HIGH — Suy luận sâu", hint: "Khuyến nghị cho Gemini Pro & bài toán chiến lược" },
  { value: "NONE", label: "Tắt Thinking (NONE)", hint: "Dành cho Gemma / model không hỗ trợ suy luận" },
];

export function extractRouteThinkingLevel(
  route: Pick<ApiModelRoute, "default_params" | "capability">,
): ModelThinkingLevelOption {
  const params = route.default_params ?? {};
  if (params.supports_thinking === false) return "NONE";
  const raw = typeof params.thinking_level === "string"
    ? params.thinking_level.trim().toUpperCase()
    : "";
  if (raw === "MINIMAL" || raw === "LOW" || raw === "MEDIUM" || raw === "HIGH") {
    return raw;
  }
  if (raw === "NONE" || raw === "OFF") return "NONE";
  return "AUTO";
}

export function applyThinkingLevelToParams(
  prevParams: Record<string, unknown> | undefined,
  level: ModelThinkingLevelOption,
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...(prevParams ?? {}) };
  if (level === "NONE") {
    next.supports_thinking = false;
    delete next.thinking_level;
  } else if (level === "AUTO") {
    next.supports_thinking = true;
    delete next.thinking_level;
  } else {
    next.supports_thinking = true;
    next.thinking_level = level;
  }
  return next;
}

export function formatModelRoutePrice(route: ApiModelRoute): string {
  const inp = Number(route.price_input_per_1m || 0);
  const out = Number(route.price_output_per_1m || 0);
  if (inp === 0 && out === 0) return "Miễn phí / Nội bộ";
  if (out === 0) return `$${inp.toFixed(2)} / 1M`;
  return `$${inp.toFixed(2)} / $${out.toFixed(2)}`;
}

export type DeepThinkingMode = "auto" | "on" | "off";

export interface ChatStreamPayload {
  bot_id: string;
  conversation_id?: string | null;
  message: string;
  source_channel: "hub_playground";
  attachments?: Array<Record<string, unknown>>;
  playground_options: {
    include_trace: boolean;
    simulate_role?: string | null;
    model_route_override?: string | null;
    enable_web_search?: boolean;
    deep_thinking?: DeepThinkingMode;
  };
}

export interface StreamMetaEvent {
  run_id: string;
  conversation_id: string;
  user_message_id: string;
  assistant_message_id: string;
  bot_id: string;
  bot_display_name?: string;
  bot_specialty?: string;
  routed_from_bot_id?: string | null;
  routed_from_display_name?: string | null;
  auto_route_reason?: string | null;
  title?: string | null;
}

export interface StreamDoneEvent {
  run_id: string;
  conversation_id: string;
  message_id: string;
  mood: string;
  model: string;
  provider: string;
  cancelled: boolean;
  usage: {
    input_tokens: number;
    output_tokens: number;
    cached_tokens: number;
    thought_tokens?: number;
    cost_usd: number;
    ttft_ms: number;
    total_ms: number;
  };
}

export interface StreamToolEvent {
  tool_name: string;
  source_db: string;
  status: "running" | "done" | "denied" | "error";
  label?: string;
  latency_ms?: number;
  summary?: string;
}

export interface StreamCallbacks {
  onMeta?: (meta: StreamMetaEvent) => void;
  onStatus?: (status: { step: string; message: string }) => void;
  onThought?: (step: ApiThoughtStep) => void;
  onToolCall?: (tool: StreamToolEvent) => void;
  onToolResult?: (tool: StreamToolEvent) => void;
  onBotState?: (state: { bot_id: string; mood: string }) => void;
  onChunk?: (delta: string) => void;
  onSources?: (items: ApiCitation[]) => void;
  onKpiCards?: (card: ApiKpiGridCard) => void;
  onInlineCharts?: (items: ApiInlineChartCard[]) => void;
  onExportCards?: (items: ApiExportCard[]) => void;
  onKbSavePrompt?: (items: ApiKbSavePromptCard[]) => void;
  onEntityCards?: (items: ApiEntityCard[]) => void;
  onHandoff?: (card: ApiBotHandoffCard) => void;
  onTrace?: (trace: ApiChatTrace) => void;
  onDone?: (done: StreamDoneEvent) => void;
  onError?: (err: { code: string; message: string }) => void;
}

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${AI_API_BASE}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  let parsed: ApiEnvelope<T> | null = null;
  try {
    parsed = (await response.json()) as ApiEnvelope<T>;
  } catch {
    parsed = null;
  }

  if (!response.ok || !parsed?.success) {
    const msg =
      parsed?.error?.message ||
      parsed?.message ||
      `Yêu cầu thất bại (HTTP ${response.status}).`;
    throw new Error(msg);
  }

  return parsed.data as T;
}

export async function fetchBotsApi(simulateRole?: string): Promise<ApiBotSummary[]> {
  const params = new URLSearchParams({ source_channel: "hub_playground" });
  if (simulateRole) {
    params.set("simulate_role", simulateRole);
  }
  const data = await apiRequest<{ effective_role: string; items: ApiBotSummary[] }>(
    `/api/v1/bots?${params.toString()}`,
  );
  return data.items;
}

export async function fetchBotDetailApi(
  botId: string,
  simulateRole = "ceo",
): Promise<ApiBotDetail> {
  const params = new URLSearchParams({
    source_channel: "hub_playground",
    simulate_role: simulateRole,
  });
  return apiRequest<ApiBotDetail>(`/api/v1/bots/${botId}?${params.toString()}`);
}

export async function patchBotApi(
  botId: string,
  payload: ApiBotPatchPayload,
): Promise<ApiBotDetail> {
  return apiRequest<ApiBotDetail>(`/api/v1/bots/${botId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function fetchBotPromptsApi(botId: string): Promise<ApiBotPromptsResponse> {
  return apiRequest<ApiBotPromptsResponse>(`/api/v1/bots/${botId}/prompts`);
}

export async function createBotPromptDraftApi(
  botId: string,
  payload: {
    change_note?: string;
    system_prompt?: string;
    formatting_contract?: string;
    rag_config?: Record<string, unknown>;
  },
): Promise<ApiPromptVersion> {
  return apiRequest<ApiPromptVersion>(`/api/v1/bots/${botId}/prompts`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function patchBotPromptDraftApi(
  botId: string,
  versionId: string,
  payload: {
    change_note?: string;
    system_prompt?: string;
    formatting_contract?: string;
    rag_config?: Record<string, unknown>;
  },
): Promise<ApiPromptVersion> {
  return apiRequest<ApiPromptVersion>(`/api/v1/bots/${botId}/prompts/${versionId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function publishBotPromptApi(
  botId: string,
  versionId: string,
): Promise<ApiPromptVersion> {
  return apiRequest<ApiPromptVersion>(
    `/api/v1/bots/${botId}/prompts/${versionId}/publish`,
    {
      method: "POST",
    },
  );
}

export async function fetchModelRoutesApi(): Promise<ApiModelRoute[]> {
  const data = await apiRequest<{ items: ApiModelRoute[] }>("/api/v1/models/routes");
  return data.items;
}

export async function createModelRouteApi(
  payload: ApiModelRouteCreatePayload,
): Promise<ApiModelRoute> {
  return apiRequest<ApiModelRoute>("/api/v1/models/routes", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function patchModelRouteApi(
  routeId: string,
  payload: ApiModelRoutePatchPayload,
): Promise<ApiModelRoute> {
  return apiRequest<ApiModelRoute>(`/api/v1/models/routes/${routeId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function checkModelRouteHealthApi(
  routeId: string,
): Promise<ApiRouteHealthResult> {
  return apiRequest<ApiRouteHealthResult>(`/api/v1/models/routes/${routeId}/health`, {
    method: "POST",
  });
}

// ============================================================================
// Real Shared Member Memory Brain (3-Tier Memory) REST APIs
// ============================================================================

export type ApiMemoryNamespace = "standard" | "ceo_private";
export type ApiMemoryCategory =
  | "preference"
  | "habit"
  | "project_context"
  | "goal"
  | "constraint";
export type ApiMemoryAccessScope = "shared_squad" | "bot_only" | "ceo_only";

export interface ApiMemoryWorkingItem {
  id: string;
  conversation_id: string;
  conversation_title: string;
  bot_id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

export interface ApiMemoryPersona {
  user_id: string;
  namespace: ApiMemoryNamespace;
  persona_json: Record<string, string>;
  token_estimate: number;
  max_tokens: number;
  version: number;
  last_extracted_at: string | null;
  updated_at: string | null;
}

export interface ApiMemoryFact {
  id: string;
  user_id: string;
  namespace: ApiMemoryNamespace;
  category: ApiMemoryCategory;
  fact_text: string;
  access_scope: ApiMemoryAccessScope;
  source_bot_id: string | null;
  source_conversation_id: string | null;
  confidence: number;
  is_active: boolean;
  has_embedding: boolean;
  embedding_model: string;
  created_at: string;
  updated_at: string;
}

export interface ApiMemoryOverview {
  user_id: string;
  user_name: string;
  effective_role: string;
  namespace: ApiMemoryNamespace;
  can_access_ceo_private: boolean;
  tier1_working: {
    redis_ttl_seconds: number;
    cached_conversations: number;
    active_conversations: number;
    debounce: {
      turns: number;
      max_turns: number;
      ttl_seconds: number;
    };
    recent_messages: ApiMemoryWorkingItem[];
  };
  tier2_persona: ApiMemoryPersona;
  tier3_facts: ApiMemoryFact[];
  stats: {
    total_facts: number;
    active_facts: number;
    embedded_facts: number;
  };
}

export interface ApiMemoryExtractResult {
  analyzed_messages: number;
  extracted_facts: number;
  skipped_duplicates: number;
  persona_updated: boolean;
  model_used: string | null;
  latency_ms: number;
  detail: string;
}

export const MEMORY_CATEGORY_LABELS: Record<ApiMemoryCategory, string> = {
  preference: "Gu trình bày",
  habit: "Thói quen",
  project_context: "Dự án & Kênh",
  goal: "Mục tiêu",
  constraint: "Ràng buộc",
};

export const MEMORY_SCOPE_LABELS: Record<ApiMemoryAccessScope, string> = {
  shared_squad: "Dùng chung P1–P4",
  bot_only: "Riêng 1 trợ lý",
  ceo_only: "Độc quyền CEO (P5)",
};

export async function fetchMemoryOverviewApi(
  namespace: ApiMemoryNamespace,
  simulateRole?: string | null,
): Promise<ApiMemoryOverview> {
  const params = new URLSearchParams({
    namespace,
    source_channel: "hub_playground",
  });
  if (simulateRole) {
    params.set("simulate_role", simulateRole);
  }
  return apiRequest<ApiMemoryOverview>(`/api/v1/memory/overview?${params.toString()}`);
}

export async function updateMemoryPersonaApi(payload: {
  namespace: ApiMemoryNamespace;
  persona_json: Record<string, string>;
  simulate_role?: string | null;
}): Promise<ApiMemoryPersona> {
  return apiRequest<ApiMemoryPersona>("/api/v1/memory/persona", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export async function createMemoryFactApi(payload: {
  namespace: ApiMemoryNamespace;
  category: ApiMemoryCategory;
  fact_text: string;
  access_scope: ApiMemoryAccessScope;
  confidence?: number;
  source_bot_id?: string | null;
  simulate_role?: string | null;
}): Promise<{ fact: ApiMemoryFact; was_duplicate: boolean }> {
  return apiRequest<{ fact: ApiMemoryFact; was_duplicate: boolean }>(
    "/api/v1/memory/facts",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
}

export async function patchMemoryFactApi(
  factId: string,
  payload: {
    category?: ApiMemoryCategory;
    fact_text?: string;
    access_scope?: ApiMemoryAccessScope;
    confidence?: number;
    is_active?: boolean;
  },
): Promise<ApiMemoryFact> {
  return apiRequest<ApiMemoryFact>(`/api/v1/memory/facts/${factId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteMemoryFactApi(factId: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>(`/api/v1/memory/facts/${factId}`, {
    method: "DELETE",
  });
}

export async function triggerMemoryExtractApi(payload: {
  namespace: ApiMemoryNamespace;
  simulate_role?: string | null;
}): Promise<ApiMemoryExtractResult> {
  return apiRequest<ApiMemoryExtractResult>("/api/v1/memory/extract", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function clearWorkingMemoryApi(payload: {
  namespace: ApiMemoryNamespace;
  simulate_role?: string | null;
}): Promise<{ cleared_conversations: number }> {
  return apiRequest<{ cleared_conversations: number }>("/api/v1/memory/working/clear", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// ============================================================================
// Real Golden Eval & Cost Analytics REST APIs
// ============================================================================

export interface ApiEvalDataset {
  id: string;
  name: string;
  description: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface ApiEvalCase {
  id: string;
  dataset_id: string;
  bot_id: string;
  test_role: string;
  question: string;
  expected_answer: string;
  must_include_terms: string[];
  must_not_include_terms: string[];
  expect_refusal: boolean;
  tags: string[];
  is_active: boolean;
  created_at: string;
}

export interface ApiEvalRun {
  id: string;
  dataset_id: string;
  label: string;
  config_snapshot: Record<string, unknown>;
  status: "queued" | "running" | "completed" | "failed" | string;
  total_cases: number;
  completed_cases: number;
  avg_recall_at_5: number | null;
  avg_mrr: number | null;
  avg_faithfulness: number | null;
  avg_relevance: number | null;
  pass_rate: number | null;
  avg_ttft_ms: number | null;
  total_cost_usd: number;
  triggered_by: string;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
}

export type EvalCostMode = "economy" | "production";

export interface ApiEvalResult {
  id: string;
  run_id: string;
  case_id: string;
  actual_answer: string;
  retrieved_doc_ids: string[];
  recall_at_5: number | null;
  mrr: number | null;
  faithfulness_score: number | null;
  relevance_score: number | null;
  term_check_passed: boolean;
  rbac_check_passed: boolean;
  overall_passed: boolean;
  judge_reasoning: string | null;
  ttft_ms: number | null;
  total_ms: number | null;
  cost_usd: number;
  trace_snapshot: {
    model_used?: string;
    provider?: string;
    cost_mode?: EvalCostMode;
    used_fallback?: boolean;
    blocked_at_bot_gate?: boolean;
    tools?: Array<{ name: string; status: string; latency_ms: number }>;
    missing_terms?: string[];
    forbidden_hits?: string[];
    input_tokens?: number;
    output_tokens?: number;
    thought_tokens?: number;
    cached_tokens?: number;
    judge_cost_usd?: number;
  };
  created_at: string;
}

export interface ApiCostAnalytics {
  days: number;
  summary: {
    total_cost_usd: number;
    total_requests: number;
    total_input_tokens: number;
    total_output_tokens: number;
    total_cached_tokens: number;
    cache_hit_rate: number;
    avg_ttft_ms: number;
    tool_total_calls: number;
    tool_success_calls: number;
    tool_denied_calls: number;
    tool_error_calls: number;
  };
  daily_series: Array<{
    date: string;
    requests: number;
    input_tokens: number;
    output_tokens: number;
    cached_tokens: number;
    cost_usd: number;
    avg_ttft_ms: number;
  }>;
  by_bot: Array<{
    bot_id: string;
    requests: number;
    input_tokens: number;
    output_tokens: number;
    cached_tokens: number;
    cost_usd: number;
    avg_ttft_ms: number;
  }>;
  by_model: Array<{
    model_name: string;
    provider: string;
    requests: number;
    input_tokens: number;
    output_tokens: number;
    cached_tokens: number;
    cost_usd: number;
    avg_ttft_ms: number;
  }>;
  recent_audits: Array<{
    id: string;
    tool_name: string;
    bot_id: string;
    user_role: string;
    result_status: string;
    latency_ms: number;
    error_message: string | null;
    created_at: string;
  }>;
}

export interface ApiEvalRunProgress {
  is_active: boolean;
  cancel_requested: boolean;
  running_case_ids: string[];
  queued_case_ids: string[];
}

export interface ApiEvalsOverview {
  datasets: ApiEvalDataset[];
  active_dataset: ApiEvalDataset;
  cases: ApiEvalCase[];
  runs: ApiEvalRun[];
  selected_run: ApiEvalRun | null;
  selected_results: ApiEvalResult[];
  latest_results?: ApiEvalResult[];
  active_run?: ApiEvalRun | null;
  active_progress?: ApiEvalRunProgress;
  analytics: ApiCostAnalytics;
}

export async function fetchEvalsOverviewApi(params?: {
  days?: number;
  datasetId?: string | null;
  runId?: string | null;
}): Promise<ApiEvalsOverview> {
  const qs = new URLSearchParams();
  if (params?.days) qs.set("days", String(params.days));
  if (params?.datasetId) qs.set("dataset_id", params.datasetId);
  if (params?.runId) qs.set("run_id", params.runId);
  return apiRequest<ApiEvalsOverview>(`/api/v1/evals/overview?${qs.toString()}`);
}

export async function fetchCostAnalyticsApi(days = 30): Promise<ApiCostAnalytics> {
  return apiRequest<ApiCostAnalytics>(`/api/v1/evals/analytics?days=${days}`);
}

export async function triggerEvalRunApi(payload: {
  dataset_id?: string | null;
  label?: string;
  case_ids?: string[] | null;
  async_mode?: boolean;
  cost_mode?: EvalCostMode;
}): Promise<{
  run: ApiEvalRun;
  results: ApiEvalResult[];
  progress?: ApiEvalRunProgress;
}> {
  return apiRequest<{
    run: ApiEvalRun;
    results: ApiEvalResult[];
    progress?: ApiEvalRunProgress;
  }>("/api/v1/evals/runs", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function fetchEvalRunDetailApi(runId: string): Promise<{
  run: ApiEvalRun;
  results: ApiEvalResult[];
  progress: ApiEvalRunProgress;
}> {
  return apiRequest<{
    run: ApiEvalRun;
    results: ApiEvalResult[];
    progress: ApiEvalRunProgress;
  }>(`/api/v1/evals/runs/${runId}`);
}

export async function cancelEvalRunApi(runId: string): Promise<{
  run_id: string;
  cancel_requested: boolean;
  was_active: boolean;
}> {
  return apiRequest<{
    run_id: string;
    cancel_requested: boolean;
    was_active: boolean;
  }>(`/api/v1/evals/runs/${runId}/cancel`, {
    method: "POST",
  });
}

export async function createEvalCaseApi(payload: {
  dataset_id?: string | null;
  bot_id: string;
  test_role: string;
  question: string;
  expected_answer: string;
  must_include_terms: string[];
  must_not_include_terms: string[];
  expect_refusal: boolean;
  tags: string[];
}): Promise<ApiEvalCase> {
  return apiRequest<ApiEvalCase>("/api/v1/evals/cases", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function patchEvalCaseApi(
  caseId: string,
  payload: {
    bot_id?: string;
    test_role?: string;
    question?: string;
    expected_answer?: string;
    must_include_terms?: string[];
    must_not_include_terms?: string[];
    expect_refusal?: boolean;
    tags?: string[];
    is_active?: boolean;
  },
): Promise<ApiEvalCase> {
  return apiRequest<ApiEvalCase>(`/api/v1/evals/cases/${caseId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteEvalCaseApi(caseId: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>(`/api/v1/evals/cases/${caseId}`, {
    method: "DELETE",
  });
}

// ============================================================================
// Real Glossary Terms (Từ điển thuật ngữ nội bộ) REST APIs
// ============================================================================

export interface ApiGlossaryTerm {
  id: string;
  term: string;
  expansion: string;
  synonyms: string[];
  department: string;
  is_active: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export async function fetchGlossaryTermsApi(): Promise<ApiGlossaryTerm[]> {
  const data = await apiRequest<{ items: ApiGlossaryTerm[] }>("/api/v1/kb/glossary");
  return data.items;
}

export async function createGlossaryTermApi(payload: {
  term: string;
  expansion: string;
  synonyms: string[];
  department: string;
}): Promise<ApiGlossaryTerm> {
  return apiRequest<ApiGlossaryTerm>("/api/v1/kb/glossary", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function patchGlossaryTermApi(
  termId: string,
  payload: {
    term?: string;
    expansion?: string;
    synonyms?: string[];
    department?: string;
    is_active?: boolean;
  },
): Promise<ApiGlossaryTerm> {
  return apiRequest<ApiGlossaryTerm>(`/api/v1/kb/glossary/${termId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteGlossaryTermApi(termId: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>(`/api/v1/kb/glossary/${termId}`, {
    method: "DELETE",
  });
}

export async function fetchConversationsApi(): Promise<ApiConversationSummary[]> {
  const data = await apiRequest<{ items: ApiConversationSummary[] }>(
    "/api/v1/conversations?source_channel=hub_playground&limit=50",
  );
  return data.items;
}

export async function fetchConversationMessagesApi(
  conversationId: string,
): Promise<ApiChatMessage[]> {
  const data = await apiRequest<{ items: ApiChatMessage[] }>(
    `/api/v1/conversations/${conversationId}/messages?limit=100`,
  );
  return data.items;
}

export async function deleteConversationApi(conversationId: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>(`/api/v1/conversations/${conversationId}`, {
    method: "DELETE",
  });
}

export async function submitFeedbackApi(
  messageId: string,
  score: -1 | 0 | 1,
): Promise<void> {
  await apiRequest(`/api/v1/messages/${messageId}/feedback`, {
    method: "POST",
    body: JSON.stringify({ score }),
  });
}

export async function fetchMessageTraceApi(
  messageId: string,
): Promise<ApiChatTrace | null> {
  try {
    return await apiRequest<ApiChatTrace>(`/api/v1/messages/${messageId}/trace`);
  } catch {
    return null;
  }
}

export async function cancelAiRunApi(runId: string): Promise<void> {
  try {
    await apiRequest(`/api/v1/chat/runs/${runId}/cancel`, {
      method: "POST",
    });
  } catch {
    // Best-effort cancel if stream already finished
  }
}

// ============================================================================
// Real Knowledge Base (Kho tri thức) REST APIs
// ============================================================================
export interface ApiKbCollection {
  id: string;
  slug: string;
  name: string;
  description: string;
  department: string;
  visibility: "public" | "department" | "role_restricted" | "ceo_only";
  allowedRoles: string[];
  residency: "cloud_allowed" | "local_only";
  docCount: number;
  chunkCount: number;
}

export interface ApiKbDocument {
  id: string;
  collectionSlug: string;
  title: string;
  docCode: string;
  fileName: string;
  fileExt: "pdf" | "docx" | "xlsx" | "md";
  fileSizeLabel: string;
  status:
    | "queued"
    | "downloading"
    | "parsing"
    | "ocr"
    | "chunking"
    | "contextualizing"
    | "embedding"
    | "indexed"
    | "failed";
  progress: number;
  stageLabel: string;
  version: number;
  isLatest: boolean;
  effectiveFrom: string;
  department: string;
  allowedRoles: string[];
  residency: "cloud_allowed" | "local_only";
  parseEngine: string;
  pageCount: number;
  ocrPagesCount: number;
  parentCount: number;
  childCount: number;
  updatedAt: string;
  pages: Array<{
    pageNumber: number;
    markdown: string;
    usedOcr: boolean;
    ocrEngine?: string | null;
  }>;
  parents: Array<{
    id: string;
    heading: string;
    sectionPath: string;
    pageStart: number;
    pageEnd: number;
    tokenCount: number;
    hasTable: boolean;
    children: Array<{
      id: string;
      chunkIndex: number;
      pageNumber: number;
      tokenCount: number;
      contextualHeader: string;
      rawContent: string;
      isManuallyEdited?: boolean;
    }>;
  }>;
}

export async function fetchKbCollectionsApi(): Promise<ApiKbCollection[]> {
  const data = await apiRequest<{ items: ApiKbCollection[] }>("/api/v1/kb/collections");
  return data.items;
}

export async function fetchKbDocumentsApi(
  collectionSlug?: string,
): Promise<ApiKbDocument[]> {
  const params = new URLSearchParams();
  if (collectionSlug && collectionSlug !== "all") {
    params.set("collection_slug", collectionSlug);
  }
  const suffix = params.toString() ? `?${params.toString()}` : "";
  const data = await apiRequest<{ items: ApiKbDocument[] }>(
    `/api/v1/kb/documents${suffix}`,
  );
  return data.items;
}

export async function fetchKbDocumentDetailApi(
  documentId: string,
): Promise<ApiKbDocument> {
  return apiRequest<ApiKbDocument>(`/api/v1/kb/documents/${documentId}`);
}

export async function uploadKbDocumentApi(
  formData: FormData,
): Promise<ApiKbDocument> {
  const response = await fetch(`${AI_API_BASE}/api/v1/kb/documents/upload`, {
    method: "POST",
    credentials: "include",
    body: formData,
  });

  let parsed: ApiEnvelope<ApiKbDocument> | null = null;
  try {
    parsed = (await response.json()) as ApiEnvelope<ApiKbDocument>;
  } catch {
    parsed = null;
  }

  if (!response.ok || !parsed?.success || !parsed.data) {
    throw new Error(
      parsed?.error?.message ||
        parsed?.message ||
        `Tải tài liệu thất bại (HTTP ${response.status}).`,
    );
  }
  return parsed.data;
}

export async function patchKbDocumentApi(
  documentId: string,
  payload: {
    title?: string;
    doc_code?: string;
    effective_from?: string;
    collection_slug?: string;
    allowed_roles?: string[];
  },
): Promise<ApiKbDocument> {
  return apiRequest<ApiKbDocument>(`/api/v1/kb/documents/${documentId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function reindexKbDocumentApi(
  documentId: string,
  forceOcr = false,
): Promise<ApiKbDocument> {
  return apiRequest<ApiKbDocument>(`/api/v1/kb/documents/${documentId}/reindex`, {
    method: "POST",
    body: JSON.stringify({ force_ocr: forceOcr }),
  });
}

export async function patchKbChunkApi(
  documentId: string,
  chunkId: string,
  payload: { contextual_header: string; raw_content: string },
): Promise<void> {
  await apiRequest(`/api/v1/kb/documents/${documentId}/chunks/${chunkId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteKbDocumentApi(documentId: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>(`/api/v1/kb/documents/${documentId}`, {
    method: "DELETE",
  });
}

export async function uploadChatAttachmentApi(
  file: File,
): Promise<ApiStagedChatUpload> {
  const formData = new FormData();
  formData.append("file", file, file.name);
  const response = await fetch(`${AI_API_BASE}/api/v1/chat/attachments/upload`, {
    method: "POST",
    credentials: "include",
    body: formData,
  });

  let parsed: ApiEnvelope<ApiStagedChatUpload> | null = null;
  try {
    parsed = (await response.json()) as ApiEnvelope<ApiStagedChatUpload>;
  } catch {
    parsed = null;
  }

  if (!response.ok || !parsed?.success || !parsed.data) {
    throw new Error(
      parsed?.error?.message ||
        parsed?.message ||
        `Tải tệp đính kèm thất bại (HTTP ${response.status}).`,
    );
  }
  return parsed.data;
}

export async function promoteChatUploadToKbApi(payload: {
  upload_id: string;
  title?: string;
  collection_slug: string;
  doc_code?: string;
  effective_from?: string;
  message_id?: string;
}): Promise<ApiKbDocument> {
  return apiRequest<ApiKbDocument>("/api/v1/kb/documents/promote-upload", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function testKbRetrievalApi(payload: {
  query: string;
  simulate_role?: string | null;
  collection_slug?: string | null;
  vector_weight?: number;
  min_score?: number;
  limit?: number;
}): Promise<ApiRetrievalTestResponse> {
  return apiRequest<ApiRetrievalTestResponse>("/api/v1/kb/retrieval/test", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function getMessageExportUrl(params: {
  messageId: string;
  exportId: string;
  format: ApiExportFormat;
  sheetIndex?: number;
  inline?: boolean;
}): string | null {
  const isPersistedUuid = /^[0-9a-f-]{32,36}$/i.test(params.messageId);
  if (!isPersistedUuid) return null;
  const query = new URLSearchParams({
    format: params.format,
    sheet: String(params.sheetIndex ?? 0),
  });
  if (params.inline) {
    query.set("inline", "true");
  }
  return `${AI_API_BASE}/api/v1/messages/${params.messageId}/exports/${encodeURIComponent(params.exportId)}?${query.toString()}`;
}

export async function downloadMessageExportApi(params: {
  messageId: string;
  exportId: string;
  format: ApiExportFormat;
  filenameBase: string;
  sheetIndex?: number;
  fallbackCard?: ApiExportCard;
  fallbackMarkdown?: string;
}): Promise<void> {
  const {
    messageId,
    exportId,
    format,
    filenameBase,
    sheetIndex = 0,
    fallbackCard,
    fallbackMarkdown = "",
  } = params;
  const safeName = `${filenameBase.replace(/[^A-Za-z0-9._-]+/g, "_") || "picare_report"}.${format}`;

  // Use real backend endpoint when message is persisted (UUID)
  const url = getMessageExportUrl({ messageId, exportId, format, sheetIndex });
  if (url) {
    const response = await fetch(url, {
      method: "GET",
      credentials: "include",
    });
    if (response.ok) {
      const blob = await response.blob();
      triggerBlobDownload(blob, safeName);
      return;
    }
    let errText = `Không thể tạo tệp .${format} (HTTP ${response.status}).`;
    try {
      const errJson = (await response.json()) as ApiEnvelope<unknown>;
      if (errJson?.error?.message) errText = errJson.error.message;
    } catch {
      // keep default error
    }
    throw new Error(errText);
  }

  // Client-side fallback for transient / stopped messages (CSV & Markdown only)
  if (!fallbackCard) {
    throw new Error("Vui lòng chờ phản hồi lưu hoàn tất để tải tệp Word/PDF/Excel.");
  }
  if (format === "docx" || format === "pdf" || format === "xlsx") {
    throw new Error("Tệp Word/PDF/Excel sẵn sàng ngay sau khi phản hồi hoàn tất lưu.");
  }
  if (format === "csv") {
    const sheet = fallbackCard.sheets[sheetIndex] ?? fallbackCard.sheets[0];
    const rows = [
      ...(sheet?.columns ? [sheet.columns] : []),
      ...(sheet?.rows ?? []),
    ];
    const csvBody = rows
      .map((row) =>
        row
          .map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`)
          .join(","),
      )
      .join("\r\n");
    triggerBlobDownload(
      new Blob(["\ufeff" + csvBody], { type: "text/csv;charset=utf-8;" }),
      safeName,
    );
    return;
  }

  const mdContent = [
    `# ${fallbackCard.title}`,
    "",
    `- Nguồn dữ liệu: ${fallbackCard.source_system}`,
    `- Thời điểm xuất: ${fallbackCard.generated_at}`,
    "",
    fallbackMarkdown,
  ].join("\n");
  triggerBlobDownload(
    new Blob([mdContent], { type: "text/markdown;charset=utf-8;" }),
    safeName,
  );
}

export async function streamAiChat(
  payload: ChatStreamPayload,
  callbacks: StreamCallbacks,
  signal?: AbortSignal,
): Promise<void> {
  const response = await fetch(`${AI_API_BASE}/api/v1/chat/stream`, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok) {
    let message = `Không thể kết nối máy chủ AI (HTTP ${response.status}).`;
    try {
      const errJson = (await response.json()) as ApiEnvelope<unknown>;
      if (errJson?.error?.message) {
        message = errJson.error.message;
      }
    } catch {
      // Keep default status error message
    }
    callbacks.onError?.({ code: `HTTP_${response.status}`, message });
    return;
  }

  const reader = response.body?.getReader();
  if (!reader) {
    callbacks.onError?.({
      code: "ERR_NO_STREAM",
      message: "Trình duyệt không nhận được luồng phản hồi SSE.",
    });
    return;
  }

  const decoder = new TextDecoder("utf-8");
  let buffer = "";

  const dispatchFrame = (rawFrame: string) => {
    const lines = rawFrame.split(/\r?\n/);
    let eventName = "message";
    const dataLines: string[] = [];

    for (const line of lines) {
      if (!line || line.startsWith(":")) continue;
      if (line.startsWith("event:")) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trimStart());
      }
    }

    if (dataLines.length === 0) return;
    const rawData = dataLines.join("\n");
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(rawData) as Record<string, unknown>;
    } catch {
      return;
    }

    switch (eventName) {
      case "meta":
        callbacks.onMeta?.(parsed as unknown as StreamMetaEvent);
        break;
      case "status":
        callbacks.onStatus?.(parsed as unknown as { step: string; message: string });
        break;
      case "thought":
        callbacks.onThought?.(parsed as unknown as ApiThoughtStep);
        break;
      case "tool_call":
        callbacks.onToolCall?.(parsed as unknown as StreamToolEvent);
        break;
      case "tool_result":
        callbacks.onToolResult?.(parsed as unknown as StreamToolEvent);
        break;
      case "bot_state":
        callbacks.onBotState?.(parsed as unknown as { bot_id: string; mood: string });
        break;
      case "chunk":
        if (typeof parsed.delta === "string") {
          callbacks.onChunk?.(parsed.delta);
        }
        break;
      case "sources":
        if (Array.isArray(parsed.items)) {
          callbacks.onSources?.(parsed.items as ApiCitation[]);
        }
        break;
      case "kpi_cards":
        callbacks.onKpiCards?.(parsed as unknown as ApiKpiGridCard);
        break;
      case "inline_charts":
        if (Array.isArray(parsed.items)) {
          callbacks.onInlineCharts?.(parsed.items as ApiInlineChartCard[]);
        }
        break;
      case "export_cards":
        if (Array.isArray(parsed.items)) {
          callbacks.onExportCards?.(parsed.items as ApiExportCard[]);
        }
        break;
      case "kb_save_prompt":
        if (Array.isArray(parsed.items)) {
          callbacks.onKbSavePrompt?.(parsed.items as ApiKbSavePromptCard[]);
        }
        break;
      case "entity_cards":
        if (Array.isArray(parsed.items)) {
          callbacks.onEntityCards?.(parsed.items as ApiEntityCard[]);
        }
        break;
      case "handoff":
        callbacks.onHandoff?.(parsed as unknown as ApiBotHandoffCard);
        break;
      case "trace":
        callbacks.onTrace?.(parsed as unknown as ApiChatTrace);
        break;
      case "done":
        callbacks.onDone?.(parsed as unknown as StreamDoneEvent);
        break;
      case "error":
        callbacks.onError?.({
          code: String(parsed.code ?? "ERR_AI_STREAM"),
          message: String(parsed.message ?? "Đã xảy ra lỗi khi tạo phản hồi."),
        });
        break;
      default:
        break;
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const frames = buffer.split(/\r?\n\r?\n/);
      buffer = frames.pop() ?? "";
      for (const frame of frames) {
        if (frame.trim()) {
          dispatchFrame(frame);
        }
      }
    }

    buffer += decoder.decode();
    if (buffer.trim()) {
      dispatchFrame(buffer);
    }
  } finally {
    reader.releaseLock();
  }
}
