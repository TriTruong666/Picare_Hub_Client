import { createContext, useContext } from "react";
import type {
  ApiBotSummary,
  ApiChatMessage,
  ApiChatTrace,
  ApiConversationSummary,
  ApiModelRoute,
  DeepThinkingMode,
} from "./aiApi";
import type {
  CanonicalRole,
  MockBot,
  MockCollection,
  MockConversation,
  MockDocument,
  MockGlossaryTerm,
} from "./mockData";

export interface UploadMockInput {
  title?: string;
  fileName: string;
  fileExt: "pdf" | "docx" | "xlsx" | "md";
  fileSizeLabel?: string;
  collectionSlug: string;
  docCode: string;
  effectiveFrom: string;
  forceOcr: boolean;
  file?: File | null;
  sampleMarkdown?: string;
}

export interface UpdateMockDocumentInput {
  title: string;
  docCode: string;
  effectiveFrom: string;
  collectionSlug: string;
  allowedRoles: CanonicalRole[];
}

export interface PlaygroundContextValue {
  // True only for Hub `admin` role (unlocks Knowledge, Retrieval, Prompts, Memory, Evals, X-Ray & Role Sim)
  isPlaygroundAdmin: boolean;

  // Real Backend API state (Chat, Bots, Conversations, Messages, Traces)
  apiBots: ApiBotSummary[];
  modelRoutes: ApiModelRoute[];
  activeModelOverride: string | null;
  setActiveModelOverride: (routeName: string | null) => void;
  webSearchEnabled: boolean;
  setWebSearchEnabled: (enabled: boolean) => void;
  deepThinkingMode: DeepThinkingMode;
  setDeepThinkingMode: (mode: DeepThinkingMode) => void;
  liveConversations: ApiConversationSummary[];
  loadingConversations: boolean;
  loadingMessages: boolean;
  apiError: string | null;
  clearApiError: () => void;
  messagesByConvId: Record<string, ApiChatMessage[]>;
  tracesByMessageId: Record<string, ApiChatTrace>;
  refreshConversations: () => Promise<void>;
  loadConversationMessages: (conversationId: string) => Promise<void>;
  upsertLiveConversation: (conv: ApiConversationSummary) => void;
  deleteLiveConversation: (conversationId: string) => Promise<void>;
  setMessagesForConversation: (
    conversationId: string,
    updater: (prev: ApiChatMessage[]) => ApiChatMessage[],
  ) => void;
  setTraceForMessage: (messageId: string, trace: ApiChatTrace) => void;
  loadMessageTrace: (messageId: string) => Promise<void>;

  // Shared active selections
  activeBotId: string;
  setActiveBotId: (botId: string) => void;
  simulatedRole: CanonicalRole;
  setSimulatedRole: (role: CanonicalRole) => void;
  activeConversationId: string | null;
  setActiveConversationId: (id: string | null) => void;
  isCommandOpen: boolean;
  setIsCommandOpen: (open: boolean) => void;
  isInfoOpen: boolean;
  setIsInfoOpen: (open: boolean) => void;
  selectedMessageId: string | null;
  setSelectedMessageId: (id: string | null) => void;

  // Knowledge Studio (Real Postgres-backed KB) & Secondary tabs
  bots: MockBot[];
  collections: MockCollection[];
  documents: MockDocument[];
  kbLoading: boolean;
  kbError: string | null;
  clearKbError: () => void;
  refreshKnowledgeBase: () => Promise<void>;
  loadDocumentDetail: (docId: string) => Promise<void>;
  selectedDocumentId: string | null;
  setSelectedDocumentId: (docId: string | null) => void;
  startMockUpload: (input: UploadMockInput) => Promise<void>;
  updateMockDocument: (docId: string, patch: UpdateMockDocumentInput) => Promise<void>;
  reindexMockDocument: (docId: string, forceOcr?: boolean) => Promise<void>;
  deleteMockDocument: (docId: string) => Promise<void>;
  updateMockChunk: (
    docId: string,
    parentId: string,
    chunkId: string,
    patch: { contextualHeader: string; rawContent: string },
  ) => Promise<void>;
  glossary: MockGlossaryTerm[];
  addGlossaryTerm: (term: Omit<MockGlossaryTerm, "id">) => void;
  deleteGlossaryTerm: (id: string) => void;
  conversations: MockConversation[];
  upsertConversation: (conv: MockConversation) => void;
}

export const PlaygroundContext = createContext<PlaygroundContextValue | null>(
  null,
);

export function usePlayground() {
  const ctx = useContext(PlaygroundContext);
  if (!ctx) {
    throw new Error("usePlayground must be used inside PlaygroundProvider");
  }
  return ctx;
}
