import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { canAccessAiPlaygroundAdmin } from "@/config/dashboardAccess";
import { useAuth } from "@/hooks/useAuth";
import type { UserRole } from "@/types/User";
import {
  deleteConversationApi,
  deleteKbDocumentApi,
  fetchBotsApi,
  fetchConversationMessagesApi,
  fetchConversationsApi,
  fetchKbCollectionsApi,
  fetchKbDocumentDetailApi,
  fetchKbDocumentsApi,
  fetchMessageTraceApi,
  fetchModelRoutesApi,
  patchKbChunkApi,
  patchKbDocumentApi,
  reindexKbDocumentApi,
  uploadKbDocumentApi,
  type ApiBotSummary,
  type ApiChatMessage,
  type ApiChatTrace,
  type ApiConversationSummary,
  type ApiKbCollection,
  type ApiKbDocument,
  type ApiModelRoute,
  type DeepThinkingMode,
} from "./aiApi";
import {
  MOCK_BOTS,
  MOCK_COLLECTIONS,
  MOCK_CONVERSATIONS,
  MOCK_GLOSSARY,
  type CanonicalRole,
  type MockCollection,
  type MockConversation,
  type MockDocument,
  type MockGlossaryTerm,
} from "./mockData";
import {
  PlaygroundContext,
  type PlaygroundContextValue,
  type UpdateMockDocumentInput,
  type UploadMockInput,
} from "./usePlayground";

function mapApiCollection(c: ApiKbCollection): MockCollection {
  return {
    id: c.id,
    slug: c.slug,
    name: c.name,
    description: c.description,
    department: c.department,
    visibility: c.visibility,
    allowedRoles: c.allowedRoles as CanonicalRole[],
    residency: c.residency,
    docCount: c.docCount,
    chunkCount: c.chunkCount,
  };
}

function mapApiDocument(d: ApiKbDocument): MockDocument {
  return {
    id: d.id,
    collectionSlug: d.collectionSlug,
    title: d.title,
    docCode: d.docCode,
    fileName: d.fileName,
    fileExt: d.fileExt,
    fileSizeLabel: d.fileSizeLabel,
    status: d.status,
    progress: d.progress,
    stageLabel: d.stageLabel,
    version: d.version,
    isLatest: d.isLatest,
    effectiveFrom: d.effectiveFrom,
    department: d.department,
    allowedRoles: d.allowedRoles as CanonicalRole[],
    residency: d.residency,
    parseEngine: d.parseEngine,
    pageCount: d.pageCount,
    ocrPagesCount: d.ocrPagesCount,
    parentCount: d.parentCount,
    childCount: d.childCount,
    updatedAt: d.updatedAt,
    pages: (d.pages ?? []).map((p) => ({
      pageNumber: p.pageNumber,
      markdown: p.markdown,
      usedOcr: p.usedOcr,
      ocrEngine: p.ocrEngine ?? undefined,
    })),
    parents: d.parents ?? [],
  };
}

function mapHubRoleToCanonical(role?: UserRole | null): CanonicalRole {
  switch (role) {
    case "ceo":
      return "ceo";
    case "admin":
      return "admin";
    case "finance":
      return "finance";
    case "hr":
      return "hr";
    case "sales":
    case "business_development":
      return "sales";
    case "marketing":
    case "ecom":
    case "admin_brand":
      return "marketing_ecom";
    case "warehouse":
    case "logistics":
    case "supply_chain":
    case "qc":
      return "operations";
    default:
      return "intern";
  }
}

export function PlaygroundProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const isPlaygroundAdmin = canAccessAiPlaygroundAdmin(user?.role);
  const actualCanonicalRole = useMemo(
    () => mapHubRoleToCanonical(user?.role),
    [user?.role],
  );

  // Real backend state (Chat, Bots, Conversations, Messages, Traces)
  const [activeBotId, setActiveBotId] = useState<string>(() =>
    user?.role === "ceo" || isPlaygroundAdmin ? "prototype-5" : "prototype-1",
  );
  const [simulatedRoleState, setSimulatedRoleState] = useState<CanonicalRole>(
    () => (isPlaygroundAdmin ? "ceo" : actualCanonicalRole),
  );
  const simulatedRole: CanonicalRole = isPlaygroundAdmin
    ? simulatedRoleState
    : actualCanonicalRole;
  const [apiBots, setApiBots] = useState<ApiBotSummary[]>([]);
  const [modelRoutesState, setModelRoutes] = useState<ApiModelRoute[]>([]);
  const modelRoutes = useMemo(
    () => (isPlaygroundAdmin ? modelRoutesState : []),
    [isPlaygroundAdmin, modelRoutesState],
  );
  const [activeModelOverrideState, setActiveModelOverrideState] = useState<string | null>(null);
  const activeModelOverride = isPlaygroundAdmin ? activeModelOverrideState : null;
  const [webSearchEnabled, setWebSearchEnabled] = useState<boolean>(true);
  const [deepThinkingMode, setDeepThinkingMode] =
    useState<DeepThinkingMode>("auto");
  const [liveConversations, setLiveConversations] = useState<ApiConversationSummary[]>([]);
  const [loadingConversations, setLoadingConversations] = useState<boolean>(true);
  const [loadingMessages, setLoadingMessages] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [messagesByConvId, setMessagesByConvId] = useState<
    Record<string, ApiChatMessage[]>
  >({});
  const [tracesByMessageId, setTracesByMessageId] = useState<
    Record<string, ApiChatTrace>
  >({});

  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [isCommandOpen, setIsCommandOpen] = useState(false);
  const [isInfoOpenState, setIsInfoOpenState] = useState(false);
  const isInfoOpen = isPlaygroundAdmin ? isInfoOpenState : false;
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);

  // Real Postgres-backed Knowledge Studio state (loaded for admin only)
  const [collections, setCollections] = useState<MockCollection[]>(MOCK_COLLECTIONS);
  const [documents, setDocuments] = useState<MockDocument[]>([]);
  const [kbLoadingState, setKbLoading] = useState<boolean>(isPlaygroundAdmin);
  const kbLoading = isPlaygroundAdmin ? kbLoadingState : false;
  const [kbError, setKbError] = useState<string | null>(null);
  const [selectedDocumentId, setSelectedDocumentId] = useState<string | null>(null);

  // Secondary tabs state (Glossary, Legacy preview)
  const [glossary, setGlossary] = useState<MockGlossaryTerm[]>(MOCK_GLOSSARY);
  const [conversations, setConversations] =
    useState<MockConversation[]>(MOCK_CONVERSATIONS);

  const clearApiError = useCallback(() => setApiError(null), []);
  const clearKbError = useCallback(() => setKbError(null), []);

  const setActiveModelOverride = useCallback(
    (routeName: string | null) => {
      if (!isPlaygroundAdmin) return;
      setActiveModelOverrideState(routeName);
    },
    [isPlaygroundAdmin],
  );

  const setIsInfoOpen = useCallback(
    (open: boolean) => {
      if (!isPlaygroundAdmin) {
        setIsInfoOpenState(false);
        return;
      }
      setIsInfoOpenState(open);
    },
    [isPlaygroundAdmin],
  );

  const setSimulatedRole = useCallback(
    (nextRole: CanonicalRole) => {
      if (!isPlaygroundAdmin) return;
      setSimulatedRoleState(nextRole);
      if (nextRole === "ceo") {
        setActiveBotId("prototype-5");
      }
    },
    [isPlaygroundAdmin],
  );

  // Load real bots (admin passes simulatedRole; non-admin uses real authenticated role)
  useEffect(() => {
    let cancelled = false;
    fetchBotsApi(isPlaygroundAdmin ? simulatedRole : undefined)
      .then((items) => {
        if (cancelled) return;
        setApiBots(items);
        setApiError(null);
        setActiveBotId((curr) =>
          items.some((b) => b.id === curr)
            ? curr
            : simulatedRole === "ceo" && items.some((b) => b.id === "prototype-5")
              ? "prototype-5"
              : (items[0]?.id ?? "prototype-1"),
        );
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setApiError(
          err instanceof Error ? err.message : "Không tải được danh sách trợ lý AI.",
        );
      });
    return () => {
      cancelled = true;
    };
  }, [isPlaygroundAdmin, simulatedRole]);

  // Load real model routes once (admin only — endpoint requires admin privilege)
  useEffect(() => {
    if (!isPlaygroundAdmin) return;
    let cancelled = false;
    fetchModelRoutesApi()
      .then((items) => {
        if (cancelled) return;
        setModelRoutes(items.filter((r) => r.is_active && r.capability === "chat"));
      })
      .catch(() => {
        // Non-blocking for chat
      });
    return () => {
      cancelled = true;
    };
  }, [isPlaygroundAdmin]);

  const refreshConversations = useCallback(async () => {
    setLoadingConversations(true);
    try {
      const items = await fetchConversationsApi();
      setLiveConversations(items);
      setApiError(null);
    } catch (err: unknown) {
      setApiError(
        err instanceof Error ? err.message : "Không tải được danh sách hội thoại.",
      );
    } finally {
      setLoadingConversations(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchConversationsApi()
      .then((items) => {
        if (cancelled) return;
        setLiveConversations(items);
        setApiError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setApiError(
          err instanceof Error ? err.message : "Không tải được danh sách hội thoại.",
        );
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingConversations(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadConversationMessages = useCallback(
    async (conversationId: string) => {
      setLoadingMessages(true);
      try {
        const items = await fetchConversationMessagesApi(conversationId);
        setMessagesByConvId((prev) => ({
          ...prev,
          [conversationId]: items,
        }));
        const lastAssistant = [...items]
          .reverse()
          .find((m) => m.role === "assistant");
        setSelectedMessageId(lastAssistant?.id ?? null);
        if (isPlaygroundAdmin && lastAssistant) {
          const trace = await fetchMessageTraceApi(lastAssistant.id);
          if (trace) {
            setTracesByMessageId((prev) => ({
              ...prev,
              [lastAssistant.id]: trace,
            }));
          }
        }
      } catch (err: unknown) {
        setApiError(
          err instanceof Error ? err.message : "Không tải được lịch sử tin nhắn.",
        );
      } finally {
        setLoadingMessages(false);
      }
    },
    [isPlaygroundAdmin],
  );

  const loadMessageTrace = useCallback(
    async (messageId: string) => {
      if (!isPlaygroundAdmin) return;
      const trace = await fetchMessageTraceApi(messageId);
      if (trace) {
        setTracesByMessageId((prev) => ({
          ...prev,
          [messageId]: trace,
        }));
      }
    },
    [isPlaygroundAdmin],
  );

  const upsertLiveConversation = useCallback((conv: ApiConversationSummary) => {
    setLiveConversations((prev) => {
      const exists = prev.some((c) => c.id === conv.id);
      if (!exists) return [conv, ...prev];
      return [conv, ...prev.filter((c) => c.id !== conv.id)];
    });
  }, []);

  const deleteLiveConversation = useCallback(async (conversationId: string) => {
    await deleteConversationApi(conversationId);
    setLiveConversations((prev) => prev.filter((c) => c.id !== conversationId));
    setMessagesByConvId((prev) => {
      const next = { ...prev };
      delete next[conversationId];
      return next;
    });
    setActiveConversationId((curr) => (curr === conversationId ? null : curr));
  }, []);

  const setMessagesForConversation = useCallback(
    (
      conversationId: string,
      updater: (prev: ApiChatMessage[]) => ApiChatMessage[],
    ) => {
      setMessagesByConvId((prev) => ({
        ...prev,
        [conversationId]: updater(prev[conversationId] ?? []),
      }));
    },
    [],
  );

  const setTraceForMessage = useCallback(
    (messageId: string, trace: ApiChatTrace) => {
      setTracesByMessageId((prev) => ({
        ...prev,
        [messageId]: trace,
      }));
    },
    [],
  );

  // Real Knowledge Base (PostgreSQL) CRUD & Upload handlers (admin only)
  const refreshKnowledgeBase = useCallback(async () => {
    if (!isPlaygroundAdmin) {
      setKbLoading(false);
      return;
    }
    setKbLoading(true);
    try {
      const [cols, docs] = await Promise.all([
        fetchKbCollectionsApi(),
        fetchKbDocumentsApi(),
      ]);
      if (cols.length > 0) {
        setCollections(cols.map(mapApiCollection));
      }
      setDocuments(docs.map(mapApiDocument));
      setKbError(null);
    } catch (err: unknown) {
      setKbError(
        err instanceof Error ? err.message : "Không tải được danh sách Kho tri thức.",
      );
    } finally {
      setKbLoading(false);
    }
  }, [isPlaygroundAdmin]);

  useEffect(() => {
    if (!isPlaygroundAdmin) return;
    let cancelled = false;
    Promise.all([fetchKbCollectionsApi(), fetchKbDocumentsApi()])
      .then(([cols, docs]) => {
        if (cancelled) return;
        if (cols.length > 0) {
          setCollections(cols.map(mapApiCollection));
        }
        setDocuments(docs.map(mapApiDocument));
        setKbError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setKbError(
          err instanceof Error ? err.message : "Không tải được danh sách Kho tri thức.",
        );
      })
      .finally(() => {
        if (!cancelled) setKbLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isPlaygroundAdmin]);

  const loadDocumentDetail = useCallback(async (docId: string) => {
    try {
      const full = await fetchKbDocumentDetailApi(docId);
      const mapped = mapApiDocument(full);
      setDocuments((prev) =>
        prev.some((d) => d.id === mapped.id)
          ? prev.map((d) => (d.id === mapped.id ? mapped : d))
          : [mapped, ...prev],
      );
    } catch (err: unknown) {
      setKbError(
        err instanceof Error ? err.message : "Không tải được chi tiết phân đoạn tài liệu.",
      );
    }
  }, []);

  const startMockUpload = useCallback(
    async (input: UploadMockInput) => {
      const collection =
        collections.find((c) => c.slug === input.collectionSlug) ??
        collections[0] ??
        MOCK_COLLECTIONS[0];
      const tempId = `uploading-${Date.now()}`;
      const cleanTitle =
        input.title?.trim() ||
        input.fileName
          .replace(/\.[^.]+$/, "")
          .replaceAll("_", " ")
          .replaceAll("-", " ");

      const optimisticDoc: MockDocument = {
        id: tempId,
        collectionSlug: collection.slug,
        title: cleanTitle,
        docCode: input.docCode || "",
        fileName: input.fileName,
        fileExt: input.fileExt,
        fileSizeLabel: input.fileSizeLabel || "Đang tải...",
        status: "parsing",
        progress: 45,
        stageLabel: input.forceOcr
          ? "Đang bóc tách & OCR..."
          : "Đang tải lên & lập chỉ mục...",
        version: 1,
        isLatest: true,
        effectiveFrom: input.effectiveFrom || "",
        department: collection.department,
        allowedRoles: collection.allowedRoles,
        residency: collection.residency,
        parseEngine: "Đang xử lý",
        pageCount: 0,
        ocrPagesCount: 0,
        parentCount: 0,
        childCount: 0,
        updatedAt: "Đang xử lý",
        pages: [],
        parents: [],
      };

      setKbError(null);
      setDocuments((prev) => [optimisticDoc, ...prev]);

      try {
        const formData = new FormData();
        formData.append("collection_slug", collection.slug);
        formData.append("title", cleanTitle);
        formData.append("doc_code", input.docCode || "");
        formData.append("effective_from", input.effectiveFrom || "");
        formData.append("force_ocr", String(Boolean(input.forceOcr)));
        formData.append("file_name_override", input.fileName);

        if (input.file) {
          formData.append("file", input.file, input.file.name);
        } else {
          const fallbackMd =
            input.sampleMarkdown?.trim() ||
            `# ${cleanTitle}\n\n- Mã hiệu: ${input.docCode || "N/A"}\n- Phân mục: ${collection.name}\n- Ngày hiệu lực: ${input.effectiveFrom || "Hiện hành"}`;
          formData.append("sample_markdown", fallbackMd);
        }

        const saved = mapApiDocument(await uploadKbDocumentApi(formData));
        setDocuments((prev) => [
          saved,
          ...prev.filter((d) => d.id !== tempId && d.id !== saved.id),
        ]);
        const freshCols = await fetchKbCollectionsApi();
        if (freshCols.length > 0) {
          setCollections(freshCols.map(mapApiCollection));
        }
      } catch (err: unknown) {
        setDocuments((prev) => prev.filter((d) => d.id !== tempId));
        setKbError(
          err instanceof Error
            ? err.message
            : "Tải tài liệu lên Kho tri thức thất bại.",
        );
      }
    },
    [collections],
  );

  const updateMockDocument = useCallback(
    async (docId: string, patch: UpdateMockDocumentInput) => {
      try {
        const saved = mapApiDocument(
          await patchKbDocumentApi(docId, {
            title: patch.title.trim(),
            doc_code: patch.docCode.trim(),
            effective_from: patch.effectiveFrom.trim(),
            collection_slug: patch.collectionSlug,
            allowed_roles: patch.allowedRoles,
          }),
        );
        setDocuments((prev) => prev.map((d) => (d.id === docId ? saved : d)));
        const freshCols = await fetchKbCollectionsApi();
        if (freshCols.length > 0) setCollections(freshCols.map(mapApiCollection));
        setKbError(null);
      } catch (err: unknown) {
        setKbError(
          err instanceof Error ? err.message : "Cập nhật thông tin tài liệu thất bại.",
        );
      }
    },
    [],
  );

  const reindexMockDocument = useCallback(
    async (docId: string, forceOcr = false) => {
      setDocuments((prev) =>
        prev.map((doc) =>
          doc.id === docId
            ? { ...doc, status: "parsing", progress: 50, stageLabel: "Đang nạp lại chỉ mục..." }
            : doc,
        ),
      );
      try {
        const saved = mapApiDocument(await reindexKbDocumentApi(docId, forceOcr));
        setDocuments((prev) => prev.map((d) => (d.id === docId ? saved : d)));
        setKbError(null);
      } catch (err: unknown) {
        setKbError(err instanceof Error ? err.message : "Nạp lại chỉ mục thất bại.");
        void refreshKnowledgeBase();
      }
    },
    [refreshKnowledgeBase],
  );

  const deleteMockDocument = useCallback(async (docId: string) => {
    try {
      await deleteKbDocumentApi(docId);
      setDocuments((prev) => prev.filter((doc) => doc.id !== docId));
      setSelectedDocumentId((prev) => (prev === docId ? null : prev));
      const freshCols = await fetchKbCollectionsApi();
      if (freshCols.length > 0) setCollections(freshCols.map(mapApiCollection));
      setKbError(null);
    } catch (err: unknown) {
      setKbError(err instanceof Error ? err.message : "Xóa tài liệu thất bại.");
    }
  }, []);

  const updateMockChunk = useCallback(
    async (
      docId: string,
      parentId: string,
      chunkId: string,
      patch: { contextualHeader: string; rawContent: string },
    ) => {
      try {
        await patchKbChunkApi(docId, chunkId, {
          contextual_header: patch.contextualHeader,
          raw_content: patch.rawContent,
        });
        setDocuments((prev) =>
          prev.map((doc) => {
            if (doc.id !== docId) return doc;
            return {
              ...doc,
              updatedAt: "Vừa chỉnh sửa",
              parents: doc.parents.map((parent) => {
                if (parent.id !== parentId) return parent;
                return {
                  ...parent,
                  children: parent.children.map((child) =>
                    child.id === chunkId
                      ? {
                          ...child,
                          contextualHeader: patch.contextualHeader,
                          rawContent: patch.rawContent,
                          isManuallyEdited: true,
                        }
                      : child,
                  ),
                };
              }),
            };
          }),
        );
        setKbError(null);
      } catch (err: unknown) {
        setKbError(err instanceof Error ? err.message : "Lưu chỉnh sửa phân đoạn thất bại.");
      }
    },
    [],
  );

  const addGlossaryTerm = useCallback((term: Omit<MockGlossaryTerm, "id">) => {
    setGlossary((prev) => [{ ...term, id: `gl-${Date.now()}` }, ...prev]);
  }, []);

  const deleteGlossaryTerm = useCallback((id: string) => {
    setGlossary((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const upsertConversation = useCallback((conv: MockConversation) => {
    setConversations((prev) => {
      const exists = prev.some((c) => c.id === conv.id);
      if (!exists) return [conv, ...prev];
      return prev.map((c) => (c.id === conv.id ? conv : c));
    });
  }, []);

  const value = useMemo<PlaygroundContextValue>(
    () => ({
      isPlaygroundAdmin,
      apiBots,
      modelRoutes,
      activeModelOverride,
      setActiveModelOverride,
      webSearchEnabled,
      setWebSearchEnabled,
      deepThinkingMode,
      setDeepThinkingMode,
      liveConversations,
      loadingConversations,
      loadingMessages,
      apiError,
      clearApiError,
      messagesByConvId,
      tracesByMessageId,
      refreshConversations,
      loadConversationMessages,
      upsertLiveConversation,
      deleteLiveConversation,
      setMessagesForConversation,
      setTraceForMessage,
      loadMessageTrace,
      activeBotId,
      setActiveBotId,
      simulatedRole,
      setSimulatedRole,
      activeConversationId,
      setActiveConversationId,
      isCommandOpen,
      setIsCommandOpen,
      isInfoOpen,
      setIsInfoOpen,
      selectedMessageId,
      setSelectedMessageId,
      bots: MOCK_BOTS,
      collections,
      documents,
      kbLoading,
      kbError,
      clearKbError,
      refreshKnowledgeBase,
      loadDocumentDetail,
      selectedDocumentId,
      setSelectedDocumentId,
      startMockUpload,
      updateMockDocument,
      reindexMockDocument,
      deleteMockDocument,
      updateMockChunk,
      glossary,
      addGlossaryTerm,
      deleteGlossaryTerm,
      conversations,
      upsertConversation,
    }),
    [
      isPlaygroundAdmin,
      apiBots,
      modelRoutes,
      activeModelOverride,
      setActiveModelOverride,
      webSearchEnabled,
      deepThinkingMode,
      liveConversations,
      loadingConversations,
      loadingMessages,
      apiError,
      clearApiError,
      messagesByConvId,
      tracesByMessageId,
      refreshConversations,
      loadConversationMessages,
      upsertLiveConversation,
      deleteLiveConversation,
      setMessagesForConversation,
      setTraceForMessage,
      loadMessageTrace,
      activeBotId,
      simulatedRole,
      setSimulatedRole,
      activeConversationId,
      isCommandOpen,
      isInfoOpen,
      setIsInfoOpen,
      selectedMessageId,
      collections,
      documents,
      kbLoading,
      kbError,
      clearKbError,
      refreshKnowledgeBase,
      loadDocumentDetail,
      selectedDocumentId,
      startMockUpload,
      updateMockDocument,
      reindexMockDocument,
      deleteMockDocument,
      updateMockChunk,
      glossary,
      addGlossaryTerm,
      deleteGlossaryTerm,
      conversations,
      upsertConversation,
    ],
  );

  return (
    <PlaygroundContext.Provider value={value}>
      {children}
    </PlaygroundContext.Provider>
  );
}
