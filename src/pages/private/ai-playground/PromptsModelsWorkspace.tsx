import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FiActivity,
  FiAlertCircle,
  FiCheck,
  FiCheckCircle,
  FiChevronRight,
  FiCloud,
  FiCopy,
  FiCpu,
  FiFileText,
  FiKey,
  FiLayers,
  FiLink2,
  FiLock,
  FiPlus,
  FiRefreshCw,
  FiRotateCcw,
  FiSave,
  FiSearch,
  FiSliders,
} from "react-icons/fi";
import {
  checkModelRouteHealthApi,
  createBotPromptDraftApi,
  createModelRouteApi,
  extractRouteThinkingLevel,
  fetchBotDetailApi,
  fetchBotPromptsApi,
  fetchBotsApi,
  fetchModelRoutesApi,
  formatModelRoutePrice,
  MODEL_CAPABILITY_LABELS,
  MODEL_PROVIDER_LABELS,
  patchBotApi,
  patchBotPromptDraftApi,
  patchModelRouteApi,
  publishBotPromptApi,
  type ApiBotDetail,
  type ApiBotSummary,
  type ApiModelRoute,
  type ApiModelRouteCreatePayload,
  type ApiModelRoutePatchPayload,
  type ApiPromptVersion,
  type ApiRouteHealthResult,
} from "./aiApi";
import { CreateModelRouteModal, ModelRouteDrawer } from "./ModelRoutePanels";
import { ROLE_OPTIONS } from "./mockData";
import { usePlayground } from "./usePlayground";

type MainTab = "prompts" | "models";
type PromptEditorTab = "system" | "contract" | "config";
type CapabilityFilter = "all" | "chat" | "decision" | "embedding" | "rerank" | "vision_ocr";

const ROLE_LABEL_MAP = new Map<string, string>(
  ROLE_OPTIONS.map((r) => [r.value, r.label]),
);

function formatDateTimeVi(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatCharCount(text: string): string {
  return `${text.length.toLocaleString("vi-VN")} ký tự`;
}

function BotAvatarThumb({ botId, name }: { botId: string; name: string }) {
  return (
    <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-xl border border-gray-200 bg-gray-50 dark:border-white/10 dark:bg-white/[0.04]">
      <img
        src={`/ai-bots/${botId}-pastel.png`}
        alt={name}
        className="h-full w-full object-cover dark:hidden"
        loading="lazy"
      />
      <img
        src={`/ai-bots/${botId}-dark.png`}
        alt={name}
        className="hidden h-full w-full object-cover dark:block"
        loading="lazy"
      />
    </div>
  );
}

export default function PromptsModelsWorkspace() {
  const { activeBotId, setActiveBotId } = usePlayground();

  const [mainTab, setMainTab] = useState<MainTab>("prompts");
  const [editorTab, setEditorTab] = useState<PromptEditorTab>("system");

  // Core data from PostgreSQL
  const [adminBots, setAdminBots] = useState<ApiBotSummary[]>([]);
  const [selectedBotId, setSelectedBotId] = useState<string>(
    activeBotId || "prototype-1",
  );
  const [botDetail, setBotDetail] = useState<ApiBotDetail | null>(null);
  const [promptVersions, setPromptVersions] = useState<ApiPromptVersion[]>([]);
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(null);
  const [routes, setRoutes] = useState<ApiModelRoute[]>([]);

  // Loading & feedback states
  const [loadingBoot, setLoadingBoot] = useState(true);
  const [loadedBotId, setLoadedBotId] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  // Draft prompt editor buffer
  const [draftSystemPrompt, setDraftSystemPrompt] = useState("");
  const [draftContract, setDraftContract] = useState("");
  const [draftChangeNote, setDraftChangeNote] = useState("");
  const [draftVectorWeight, setDraftVectorWeight] = useState(0.55);
  const [draftMinScore, setDraftMinScore] = useState(0.18);
  const [draftTopK, setDraftTopK] = useState(6);

  // Bot configuration buffer
  const [cfgSpecialty, setCfgSpecialty] = useState("");
  const [cfgDescription, setCfgDescription] = useState("");
  const [cfgDefaultRouteId, setCfgDefaultRouteId] = useState("");
  const [cfgEscalationRouteId, setCfgEscalationRouteId] = useState("");
  const [cfgEnableRag, setCfgEnableRag] = useState(true);
  const [cfgEnableWeb, setCfgEnableWeb] = useState(true);
  const [cfgEnableMemory, setCfgEnableMemory] = useState(true);

  // Model Router states
  const [capabilityFilter, setCapabilityFilter] = useState<CapabilityFilter>("all");
  const [routeSearch, setRouteSearch] = useState("");
  const [drawerRouteId, setDrawerRouteId] = useState<string | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [healthMap, setHealthMap] = useState<Record<string, ApiRouteHealthResult>>({});
  const [pingingIds, setPingingIds] = useState<Record<string, boolean>>({});
  const [togglingRouteId, setTogglingRouteId] = useState<string | null>(null);

  const showFeedback = useCallback((tone: "success" | "error", text: string) => {
    setFeedback({ tone, text });
  }, []);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 4200);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const syncPromptBuffer = useCallback((pv: ApiPromptVersion | null) => {
    if (!pv) {
      setDraftSystemPrompt("");
      setDraftContract("");
      setDraftChangeNote("");
      setDraftVectorWeight(0.55);
      setDraftMinScore(0.18);
      setDraftTopK(6);
      return;
    }
    setDraftSystemPrompt(pv.system_prompt ?? "");
    setDraftContract(pv.formatting_contract ?? "");
    setDraftChangeNote(pv.change_note ?? "");
    const rag = pv.rag_config ?? {};
    setDraftVectorWeight(
      typeof rag.vector_weight === "number" ? rag.vector_weight : 0.55,
    );
    setDraftMinScore(typeof rag.min_score === "number" ? rag.min_score : 0.18);
    setDraftTopK(typeof rag.top_k_final === "number" ? rag.top_k_final : 6);
  }, []);

  const syncBotConfigBuffer = useCallback((detail: ApiBotDetail | null) => {
    if (!detail) return;
    setCfgSpecialty(detail.specialty ?? "");
    setCfgDescription(detail.description ?? "");
    setCfgDefaultRouteId(detail.default_route_id ?? "");
    setCfgEscalationRouteId(detail.escalation_route_id ?? "");
    setCfgEnableRag(detail.enable_rag);
    setCfgEnableWeb(detail.enable_web_search);
    setCfgEnableMemory(detail.enable_memory);
  }, []);

  // Load ALL 5 bots (as CEO admin scope) + all Model Routes on mount
  const loadInitialData = useCallback(async () => {
    const [botsRes, routesRes] = await Promise.all([
      fetchBotsApi("ceo"),
      fetchModelRoutesApi(),
    ]);
    setAdminBots(botsRes);
    setRoutes(routesRes);
    setSelectedBotId((prev) =>
      botsRes.some((b) => b.id === prev) ? prev : (botsRes[0]?.id ?? "prototype-1"),
    );
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchBotsApi("ceo"), fetchModelRoutesApi()])
      .then(([botsRes, routesRes]) => {
        if (cancelled) return;
        setAdminBots(botsRes);
        setRoutes(routesRes);
        setSelectedBotId((prev) =>
          botsRes.some((b) => b.id === prev) ? prev : (botsRes[0]?.id ?? "prototype-1"),
        );
      })
      .catch((err) => {
        if (!cancelled) {
          showFeedback(
            "error",
            err instanceof Error
              ? err.message
              : "Không thể tải danh sách trợ lý và model routes.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingBoot(false);
      });
    return () => {
      cancelled = true;
    };
  }, [showFeedback]);

  // Load selected bot detail + all prompt versions from PostgreSQL
  const loadBotWorkspace = useCallback(
    async (botId: string, preferredVersionId?: string | null) => {
      try {
        const [detail, promptsRes] = await Promise.all([
          fetchBotDetailApi(botId, "ceo"),
          fetchBotPromptsApi(botId),
        ]);
        setBotDetail(detail);
        syncBotConfigBuffer(detail);
        setPromptVersions(promptsRes.items);

        const targetVersion =
          (preferredVersionId
            ? promptsRes.items.find((v) => v.id === preferredVersionId)
            : null) ??
          promptsRes.items.find(
            (v) => v.id === promptsRes.active_prompt_version_id,
          ) ??
          promptsRes.items[0] ??
          null;

        setSelectedVersionId(targetVersion?.id ?? null);
        syncPromptBuffer(targetVersion);
        setLoadedBotId(botId);
      } catch (err) {
        showFeedback(
          "error",
          err instanceof Error
            ? err.message
            : "Không thể tải lịch sử phiên bản prompt.",
        );
      }
    },
    [showFeedback, syncBotConfigBuffer, syncPromptBuffer],
  );

  useEffect(() => {
    if (!selectedBotId) return;
    let cancelled = false;
    Promise.all([
      fetchBotDetailApi(selectedBotId, "ceo"),
      fetchBotPromptsApi(selectedBotId),
    ])
      .then(([detail, promptsRes]) => {
        if (cancelled) return;
        setBotDetail(detail);
        syncBotConfigBuffer(detail);
        setPromptVersions(promptsRes.items);

        const targetVersion =
          promptsRes.items.find(
            (v) => v.id === promptsRes.active_prompt_version_id,
          ) ??
          promptsRes.items[0] ??
          null;

        setSelectedVersionId(targetVersion?.id ?? null);
        syncPromptBuffer(targetVersion);
        setLoadedBotId(selectedBotId);
      })
      .catch((err) => {
        if (!cancelled) {
          showFeedback(
            "error",
            err instanceof Error
              ? err.message
              : "Không thể tải lịch sử phiên bản prompt.",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedBotId, showFeedback, syncBotConfigBuffer, syncPromptBuffer]);

  const loadingBot = loadedBotId !== selectedBotId;

  const selectedVersion = useMemo(
    () => promptVersions.find((v) => v.id === selectedVersionId) ?? null,
    [promptVersions, selectedVersionId],
  );

  const isDraft = selectedVersion?.status === "draft";

  const isDraftDirty = useMemo(() => {
    if (!selectedVersion || selectedVersion.status !== "draft") return false;
    const rag = selectedVersion.rag_config ?? {};
    const prevVw = typeof rag.vector_weight === "number" ? rag.vector_weight : 0.55;
    const prevMs = typeof rag.min_score === "number" ? rag.min_score : 0.18;
    const prevTk = typeof rag.top_k_final === "number" ? rag.top_k_final : 6;
    return (
      draftSystemPrompt !== (selectedVersion.system_prompt ?? "") ||
      draftContract !== (selectedVersion.formatting_contract ?? "") ||
      draftChangeNote !== (selectedVersion.change_note ?? "") ||
      Math.abs(draftVectorWeight - prevVw) > 0.001 ||
      Math.abs(draftMinScore - prevMs) > 0.001 ||
      draftTopK !== prevTk
    );
  }, [
    selectedVersion,
    draftSystemPrompt,
    draftContract,
    draftChangeNote,
    draftVectorWeight,
    draftMinScore,
    draftTopK,
  ]);

  const isBotConfigDirty = useMemo(() => {
    if (!botDetail) return false;
    return (
      cfgSpecialty !== (botDetail.specialty ?? "") ||
      cfgDescription !== (botDetail.description ?? "") ||
      cfgDefaultRouteId !== (botDetail.default_route_id ?? "") ||
      cfgEscalationRouteId !== (botDetail.escalation_route_id ?? "") ||
      cfgEnableRag !== botDetail.enable_rag ||
      cfgEnableWeb !== botDetail.enable_web_search ||
      cfgEnableMemory !== botDetail.enable_memory
    );
  }, [
    botDetail,
    cfgSpecialty,
    cfgDescription,
    cfgDefaultRouteId,
    cfgEscalationRouteId,
    cfgEnableRag,
    cfgEnableWeb,
    cfgEnableMemory,
  ]);

  const handleSelectBot = (botId: string) => {
    setSelectedBotId(botId);
    setActiveBotId(botId);
  };

  const handleSelectVersion = (pv: ApiPromptVersion) => {
    setSelectedVersionId(pv.id);
    syncPromptBuffer(pv);
  };

  const handleCloneToDraft = async () => {
    if (!botDetail || !selectedVersion) return;
    setBusyAction("clone");
    try {
      const created = await createBotPromptDraftApi(botDetail.id, {
        change_note: `Bản nháp từ v${selectedVersion.version_number}`,
        system_prompt: selectedVersion.system_prompt,
        formatting_contract: selectedVersion.formatting_contract,
        rag_config: selectedVersion.rag_config,
      });
      await loadBotWorkspace(botDetail.id, created.id);
      showFeedback(
        "success",
        `Đã tạo bản nháp v${created.version_number} cho ${botDetail.display_name}. Bạn có thể chỉnh sửa và Publish trực tiếp.`,
      );
    } catch (err) {
      showFeedback(
        "error",
        err instanceof Error ? err.message : "Tạo bản nháp thất bại.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveDraft = async (): Promise<boolean> => {
    if (!botDetail || !selectedVersion || selectedVersion.status !== "draft") {
      return false;
    }
    setBusyAction("save_draft");
    try {
      const mergedRag = {
        ...(selectedVersion.rag_config ?? {}),
        vector_weight: Number(draftVectorWeight.toFixed(2)),
        min_score: Number(draftMinScore.toFixed(2)),
        top_k_final: Math.max(1, Math.min(20, Math.round(draftTopK))),
      };
      const updated = await patchBotPromptDraftApi(botDetail.id, selectedVersion.id, {
        change_note: draftChangeNote.trim() || selectedVersion.change_note,
        system_prompt: draftSystemPrompt,
        formatting_contract: draftContract,
        rag_config: mergedRag,
      });
      setPromptVersions((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      );
      syncPromptBuffer(updated);
      showFeedback(
        "success",
        `Đã lưu bản nháp v${updated.version_number} vào PostgreSQL.`,
      );
      return true;
    } catch (err) {
      showFeedback(
        "error",
        err instanceof Error ? err.message : "Lưu bản nháp thất bại.",
      );
      return false;
    } finally {
      setBusyAction(null);
    }
  };

  const handlePublishVersion = async () => {
    if (!botDetail || !selectedVersion) return;
    if (selectedVersion.status === "draft" && isDraftDirty) {
      const saved = await handleSaveDraft();
      if (!saved) return;
    }
    setBusyAction("publish");
    try {
      const published = await publishBotPromptApi(botDetail.id, selectedVersion.id);
      await loadBotWorkspace(botDetail.id, published.id);
      showFeedback(
        "success",
        `Đã kích hoạt Prompt v${published.version_number} cho ${botDetail.display_name} và phát tín hiệu làm mới cache Redis trên toàn worker.`,
      );
    } catch (err) {
      showFeedback(
        "error",
        err instanceof Error ? err.message : "Publish phiên bản prompt thất bại.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveBotConfig = async () => {
    if (!botDetail) return;
    setBusyAction("save_config");
    try {
      const updated = await patchBotApi(botDetail.id, {
        specialty: cfgSpecialty.trim(),
        description: cfgDescription.trim(),
        default_route_id: cfgDefaultRouteId || null,
        escalation_route_id: cfgEscalationRouteId || null,
        enable_rag: cfgEnableRag,
        enable_web_search: cfgEnableWeb,
        enable_memory: cfgEnableMemory,
      });
      setBotDetail(updated);
      syncBotConfigBuffer(updated);
      setAdminBots((prev) =>
        prev.map((b) =>
          b.id === updated.id
            ? {
                ...b,
                specialty: updated.specialty,
                description: updated.description,
                default_route_name: updated.default_route_name,
                enable_rag: updated.enable_rag,
                enable_web_search: updated.enable_web_search,
                enable_memory: updated.enable_memory,
              }
            : b,
        ),
      );
      showFeedback(
        "success",
        `Đã lưu cấu hình model & tính năng cho ${updated.display_name}.`,
      );
    } catch (err) {
      showFeedback(
        "error",
        err instanceof Error ? err.message : "Lưu cấu hình trợ lý thất bại.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  // Model Router actions
  const routeById = useMemo(
    () => new Map(routes.map((r) => [r.id, r])),
    [routes],
  );

  const chatRoutes = useMemo(
    () => routes.filter((r) => r.capability === "chat"),
    [routes],
  );

  const capabilityCounts = useMemo(() => {
    const counts: Record<CapabilityFilter, number> = {
      all: routes.length,
      chat: 0,
      decision: 0,
      embedding: 0,
      rerank: 0,
      vision_ocr: 0,
    };
    for (const r of routes) {
      if (r.capability === "chat") counts.chat += 1;
      else if (r.capability === "decision") counts.decision += 1;
      else if (r.capability === "embedding") counts.embedding += 1;
      else if (r.capability === "rerank") counts.rerank += 1;
      else if (r.capability === "vision_ocr") counts.vision_ocr += 1;
    }
    return counts;
  }, [routes]);

  const filteredRoutes = useMemo(() => {
    const q = routeSearch.trim().toLowerCase();
    return routes.filter((r) => {
      if (capabilityFilter !== "all" && r.capability !== capabilityFilter) {
        return false;
      }
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.model_name.toLowerCase().includes(q) ||
        r.provider.toLowerCase().includes(q)
      );
    });
  }, [routes, capabilityFilter, routeSearch]);

  const drawerRoute = useMemo(
    () => (drawerRouteId ? routes.find((r) => r.id === drawerRouteId) ?? null : null),
    [drawerRouteId, routes],
  );

  const handlePingRoute = async (routeId: string) => {
    setPingingIds((prev) => ({ ...prev, [routeId]: true }));
    try {
      const result = await checkModelRouteHealthApi(routeId);
      setHealthMap((prev) => ({ ...prev, [routeId]: result }));
      showFeedback(
        result.ok ? "success" : "error",
        result.ok
          ? `${result.name} phản hồi thành công (${result.latency_ms}ms).`
          : `${result.name}: ${result.detail || "Kết nối không thành công."}`,
      );
    } catch (err) {
      showFeedback(
        "error",
        err instanceof Error ? err.message : "Kiểm tra kết nối thất bại.",
      );
    } finally {
      setPingingIds((prev) => ({ ...prev, [routeId]: false }));
    }
  };

  const handlePingAllActive = async () => {
    const activeTargets = filteredRoutes.filter((r) => r.is_active);
    if (activeTargets.length === 0) return;
    setBusyAction("ping_all");
    let okCount = 0;
    try {
      await Promise.all(
        activeTargets.map(async (rt) => {
          setPingingIds((prev) => ({ ...prev, [rt.id]: true }));
          try {
            const res = await checkModelRouteHealthApi(rt.id);
            setHealthMap((prev) => ({ ...prev, [rt.id]: res }));
            if (res.ok) okCount += 1;
          } finally {
            setPingingIds((prev) => ({ ...prev, [rt.id]: false }));
          }
        }),
      );
      showFeedback(
        okCount === activeTargets.length ? "success" : "error",
        `Đã kiểm tra ${activeTargets.length} route đang bật: ${okCount}/${activeTargets.length} phản hồi OK.`,
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleRouteActive = async (route: ApiModelRoute) => {
    setTogglingRouteId(route.id);
    try {
      const updated = await patchModelRouteApi(route.id, {
        is_active: !route.is_active,
      });
      setRoutes((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      showFeedback(
        "success",
        `Đã ${updated.is_active ? "kích hoạt" : "tạm tắt"} route ${updated.name}.`,
      );
    } catch (err) {
      showFeedback(
        "error",
        err instanceof Error ? err.message : "Không thể cập nhật trạng thái route.",
      );
    } finally {
      setTogglingRouteId(null);
    }
  };

  const handleSaveRouteDrawer = async (
    routeId: string,
    payload: ApiModelRoutePatchPayload,
  ) => {
    setBusyAction("save_route");
    try {
      const updated = await patchModelRouteApi(routeId, payload);
      setRoutes((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      showFeedback("success", `Đã lưu cấu hình route ${updated.name}.`);
    } catch (err) {
      showFeedback(
        "error",
        err instanceof Error ? err.message : "Lưu cấu hình route thất bại.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateRoute = async (payload: ApiModelRouteCreatePayload) => {
    setBusyAction("create_route");
    try {
      const created = await createModelRouteApi(payload);
      setRoutes((prev) => [created, ...prev]);
      setIsCreateModalOpen(false);
      showFeedback("success", `Đã tạo Model Route ${created.name}.`);
    } catch (err) {
      showFeedback(
        "error",
        err instanceof Error ? err.message : "Tạo Model Route thất bại.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleRefreshAll = async () => {
    setBusyAction("refresh");
    try {
      await loadInitialData();
      if (selectedBotId) {
        await loadBotWorkspace(selectedBotId, selectedVersionId);
      }
      showFeedback("success", "Đã đồng bộ dữ liệu mới nhất từ PostgreSQL.");
    } catch (err) {
      showFeedback(
        "error",
        err instanceof Error ? err.message : "Đồng bộ dữ liệu thất bại.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-white dark:bg-[#050505]">
      {/* Top Header matching KnowledgeStudioWorkspace & RetrievalLabWorkspace */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-gray-200 bg-white px-6 py-4 dark:border-white/10 dark:bg-[#08080a]">
        <div className="min-w-0 pl-8 lg:pl-0">
          <h1 className="text-base font-semibold text-gray-900 dark:text-white">
            Prompt Studio & Unified Model Router
          </h1>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-white/50">
            Quản lý phiên bản Prompt thật (Draft · Publish · Rollback) và chuỗi định tuyến Failover Cloud ↔ Local GPU
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-lg border border-gray-200 bg-gray-100/80 p-0.5 text-xs dark:border-white/10 dark:bg-white/[0.04]">
            <button
              type="button"
              onClick={() => setMainTab("prompts")}
              className={`rounded-md px-3 py-1.5 transition ${
                mainTab === "prompts"
                  ? "bg-white font-medium text-gray-900 shadow-xs dark:bg-white/12 dark:text-white"
                  : "text-gray-600 hover:text-gray-900 dark:text-white/55 dark:hover:text-white"
              }`}
            >
              Prompt Studio ({adminBots.length || 5})
            </button>
            <button
              type="button"
              onClick={() => setMainTab("models")}
              className={`rounded-md px-3 py-1.5 transition ${
                mainTab === "models"
                  ? "bg-white font-medium text-gray-900 shadow-xs dark:bg-white/12 dark:text-white"
                  : "text-gray-600 hover:text-gray-900 dark:text-white/55 dark:hover:text-white"
              }`}
            >
              Model Router ({routes.length})
            </button>
          </div>

          <button
            type="button"
            onClick={() => void handleRefreshAll()}
            disabled={busyAction === "refresh"}
            title="Đồng bộ dữ liệu từ server"
            className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 transition hover:border-gray-400 hover:text-gray-900 disabled:opacity-50 dark:border-white/12 dark:bg-[#111113] dark:text-white/65 dark:hover:border-white/30 dark:hover:text-white"
          >
            <FiRefreshCw
              className={`h-3.5 w-3.5 ${busyAction === "refresh" ? "animate-spin" : ""}`}
            />
          </button>
        </div>
      </header>

      {/* Inline feedback banner */}
      {feedback ? (
        <div
          className={`flex shrink-0 items-center justify-between gap-3 border-b px-6 py-2.5 text-xs ${
            feedback.tone === "success"
              ? "border-emerald-200 bg-emerald-50/80 text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300"
              : "border-rose-200 bg-rose-50/80 text-rose-800 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.tone === "success" ? (
              <FiCheckCircle className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <FiAlertCircle className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-current opacity-65 hover:opacity-100"
          >
            Đóng
          </button>
        </div>
      ) : null}

      {mainTab === "prompts" ? (
        <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-gray-200 lg:grid-cols-12 lg:divide-x lg:divide-y-0 dark:divide-white/10">
          {/* LEFT RAIL: All 5 Real Prototypes */}
          <aside className="flex min-h-0 flex-col overflow-y-auto bg-gray-50/40 lg:col-span-3 dark:bg-[#08080a]">
            <div className="border-b border-gray-200 px-5 py-3 dark:border-white/10">
              <div className="text-xs font-medium text-gray-900 dark:text-white">
                Danh sách trợ lý (5 Prototype)
              </div>
              <p className="mt-0.5 text-[11px] text-gray-500 dark:text-white/45">
                Chọn trợ lý để xem toàn bộ lịch sử phiên bản prompt thật
              </p>
            </div>

            {loadingBoot ? (
              <div className="space-y-3 p-5 text-xs text-gray-500 dark:text-white/45">
                Đang tải danh sách trợ lý...
              </div>
            ) : (
              <div className="divide-y divide-gray-200/80 dark:divide-white/[0.06]">
                {adminBots.map((bot) => {
                  const active = bot.id === selectedBotId;
                  return (
                    <button
                      key={bot.id}
                      type="button"
                      onClick={() => handleSelectBot(bot.id)}
                      className={`group relative flex w-full items-center gap-3 px-4 py-3.5 text-left transition ${
                        active
                          ? "bg-white text-gray-900 dark:bg-white/[0.06] dark:text-white"
                          : "text-gray-700 hover:bg-white/70 dark:text-white/70 dark:hover:bg-white/[0.03]"
                      }`}
                    >
                      {active ? (
                        <span className="absolute inset-y-2 left-0 w-0.5 rounded-r bg-black dark:bg-primary" />
                      ) : null}
                      <BotAvatarThumb botId={bot.id} name={bot.display_name} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-medium">
                            {bot.display_name}
                          </span>
                          {bot.allowed_roles.length === 1 &&
                          bot.allowed_roles[0] === "ceo" ? (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-300">
                              <FiLock className="h-2.5 w-2.5" />
                              CEO
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-gray-500 dark:text-white/45">
                          {bot.specialty}
                        </p>
                        <div className="mt-1 flex items-center gap-2 font-mono text-[11px] text-gray-400 dark:text-white/35">
                          <span className="truncate">
                            {bot.default_route_name || "Chưa gán model"}
                          </span>
                        </div>
                      </div>
                      <FiChevronRight
                        className={`h-4 w-4 shrink-0 transition ${
                          active
                            ? "text-gray-900 dark:text-white"
                            : "text-gray-300 group-hover:text-gray-500 dark:text-white/20"
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </aside>

          {/* RIGHT WORKSPACE: Prompt Versions & Live Bot Configuration */}
          <section className="flex min-h-0 flex-col overflow-hidden bg-white lg:col-span-9 dark:bg-[#050505]">
            {loadingBot && !botDetail ? (
              <div className="flex flex-1 items-center justify-center text-xs text-gray-500 dark:text-white/45">
                Đang tải dữ liệu prompt từ PostgreSQL...
              </div>
            ) : botDetail ? (
              <>
                {/* Bot & Version Action Header */}
                <div className="shrink-0 space-y-3 border-b border-gray-200 px-6 py-4 dark:border-white/10">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <BotAvatarThumb
                        botId={botDetail.id}
                        name={botDetail.display_name}
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-sm font-semibold text-gray-900 dark:text-white">
                            {botDetail.display_name}
                          </h2>
                          {selectedVersion ? (
                            <span
                              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                                selectedVersion.status === "published"
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300"
                                  : selectedVersion.status === "draft"
                                    ? "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-300"
                                    : "border-gray-200 bg-gray-100 text-gray-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-white/60"
                              }`}
                            >
                              v{selectedVersion.version_number} ·{" "}
                              {selectedVersion.status === "published"
                                ? "Đang chạy"
                                : selectedVersion.status === "draft"
                                  ? "Bản nháp"
                                  : "Lưu trữ"}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 text-xs text-gray-500 dark:text-white/50">
                          {botDetail.specialty} · Mặc định:{" "}
                          <span className="font-mono text-gray-700 dark:text-white/75">
                            {botDetail.default_route_name || "—"}
                          </span>
                          {botDetail.escalation_route_name
                            ? ` → Nâng cấp: ${botDetail.escalation_route_name}`
                            : ""}
                        </p>
                      </div>
                    </div>

                    {/* Version CTAs */}
                    <div className="flex flex-wrap items-center gap-2">
                      {editorTab !== "config" && selectedVersion ? (
                        isDraft ? (
                          <>
                            <button
                              type="button"
                              disabled={!isDraftDirty || busyAction !== null}
                              onClick={() => void handleSaveDraft()}
                              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 text-xs font-medium text-gray-800 transition hover:border-black hover:text-black disabled:opacity-45 dark:border-white/15 dark:bg-[#111113] dark:text-white/85 dark:hover:border-white/35"
                            >
                              <FiSave className="h-3.5 w-3.5" />
                              <span>
                                {busyAction === "save_draft"
                                  ? "Đang lưu..."
                                  : "Lưu nháp"}
                              </span>
                            </button>
                            <button
                              type="button"
                              disabled={busyAction !== null}
                              onClick={() => void handlePublishVersion()}
                              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-black px-3.5 text-xs font-medium text-white transition hover:bg-black/85 disabled:opacity-50 dark:bg-primary dark:text-black dark:hover:bg-primary/90"
                            >
                              <FiCheck className="h-3.5 w-3.5" />
                              <span>
                                {busyAction === "publish"
                                  ? "Đang publish..."
                                  : `Publish v${selectedVersion.version_number}`}
                              </span>
                            </button>
                          </>
                        ) : (
                          <>
                            {selectedVersion.status === "archived" ? (
                              <button
                                type="button"
                                disabled={busyAction !== null}
                                onClick={() => void handlePublishVersion()}
                                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 text-xs font-medium text-gray-800 transition hover:border-black hover:text-black disabled:opacity-50 dark:border-white/15 dark:bg-[#111113] dark:text-white/85 dark:hover:border-white/35"
                              >
                                <FiRotateCcw className="h-3.5 w-3.5" />
                                <span>
                                  Rollback về v{selectedVersion.version_number}
                                </span>
                              </button>
                            ) : null}
                            <button
                              type="button"
                              disabled={busyAction !== null}
                              onClick={() => void handleCloneToDraft()}
                              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-black px-3.5 text-xs font-medium text-white transition hover:bg-black/85 disabled:opacity-50 dark:bg-primary dark:text-black dark:hover:bg-primary/90"
                            >
                              <FiCopy className="h-3.5 w-3.5" />
                              <span>
                                {busyAction === "clone"
                                  ? "Đang tạo..."
                                  : "Nhân bản thành Draft"}
                              </span>
                            </button>
                          </>
                        )
                      ) : editorTab === "config" ? (
                        <button
                          type="button"
                          disabled={!isBotConfigDirty || busyAction !== null}
                          onClick={() => void handleSaveBotConfig()}
                          className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-black px-3.5 text-xs font-medium text-white transition hover:bg-black/85 disabled:opacity-45 dark:bg-primary dark:text-black dark:hover:bg-primary/90"
                        >
                          <FiSave className="h-3.5 w-3.5" />
                          <span>
                            {busyAction === "save_config"
                              ? "Đang lưu..."
                              : "Lưu cấu hình trợ lý"}
                          </span>
                        </button>
                      ) : null}
                    </div>
                  </div>

                  {/* Version History Strip */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    <span className="mr-1 shrink-0 text-[11px] text-gray-500 dark:text-white/45">
                      Phiên bản ({promptVersions.length}):
                    </span>
                    {promptVersions.map((pv) => {
                      const active = pv.id === selectedVersionId;
                      return (
                        <button
                          key={pv.id}
                          type="button"
                          onClick={() => handleSelectVersion(pv)}
                          className={`inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition ${
                            active
                              ? "border-black bg-black font-medium text-white dark:border-primary dark:bg-primary dark:text-black"
                              : "border-gray-200 bg-white text-gray-600 hover:border-gray-400 hover:text-gray-900 dark:border-white/10 dark:bg-[#111114] dark:text-white/65 dark:hover:border-white/25 dark:hover:text-white"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              pv.status === "published"
                                ? active
                                  ? "bg-emerald-300 dark:bg-emerald-900"
                                  : "bg-emerald-500"
                                : pv.status === "draft"
                                  ? active
                                    ? "bg-amber-300 dark:bg-amber-900"
                                    : "bg-amber-500"
                                  : active
                                    ? "bg-white/60 dark:bg-black/50"
                                    : "bg-gray-400 dark:bg-white/30"
                            }`}
                          />
                          <span className="font-mono">v{pv.version_number}</span>
                          {pv.status === "published" ? (
                            <span className="text-[10px] opacity-80">Live</span>
                          ) : pv.status === "draft" ? (
                            <span className="text-[10px] opacity-80">Draft</span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Editor Sub-tabs */}
                <div className="flex shrink-0 items-center justify-between gap-4 border-b border-gray-200 px-6 dark:border-white/10">
                  <div className="flex items-center gap-5 text-xs">
                    <button
                      type="button"
                      onClick={() => setEditorTab("system")}
                      className={`relative flex items-center gap-1.5 py-2.5 transition ${
                        editorTab === "system"
                          ? "font-medium text-gray-900 dark:text-white"
                          : "text-gray-500 hover:text-gray-900 dark:text-white/50 dark:hover:text-white"
                      }`}
                    >
                      <FiFileText className="h-3.5 w-3.5" />
                      <span>System Prompt</span>
                      <span className="font-mono text-[11px] text-gray-400 dark:text-white/35">
                        ({formatCharCount(draftSystemPrompt)})
                      </span>
                      {editorTab === "system" ? (
                        <span className="absolute right-0 bottom-0 left-0 h-0.5 bg-black dark:bg-primary" />
                      ) : null}
                    </button>

                    <button
                      type="button"
                      onClick={() => setEditorTab("contract")}
                      className={`relative flex items-center gap-1.5 py-2.5 transition ${
                        editorTab === "contract"
                          ? "font-medium text-gray-900 dark:text-white"
                          : "text-gray-500 hover:text-gray-900 dark:text-white/50 dark:hover:text-white"
                      }`}
                    >
                      <FiLayers className="h-3.5 w-3.5" />
                      <span>Formatting Contract</span>
                      <span className="font-mono text-[11px] text-gray-400 dark:text-white/35">
                        ({formatCharCount(draftContract)})
                      </span>
                      {editorTab === "contract" ? (
                        <span className="absolute right-0 bottom-0 left-0 h-0.5 bg-black dark:bg-primary" />
                      ) : null}
                    </button>

                    <button
                      type="button"
                      onClick={() => setEditorTab("config")}
                      className={`relative flex items-center gap-1.5 py-2.5 transition ${
                        editorTab === "config"
                          ? "font-medium text-gray-900 dark:text-white"
                          : "text-gray-500 hover:text-gray-900 dark:text-white/50 dark:hover:text-white"
                      }`}
                    >
                      <FiSliders className="h-3.5 w-3.5" />
                      <span>Cấu hình Bot & Model</span>
                      {editorTab === "config" ? (
                        <span className="absolute right-0 bottom-0 left-0 h-0.5 bg-black dark:bg-primary" />
                      ) : null}
                    </button>
                  </div>

                  {selectedVersion && editorTab !== "config" ? (
                    <div className="hidden text-[11px] text-gray-400 sm:block dark:text-white/40">
                      Cập nhật: {formatDateTimeVi(selectedVersion.updated_at)}
                    </div>
                  ) : null}
                </div>

                {/* Main Editor / Config Scroll Area */}
                <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
                  {editorTab === "system" || editorTab === "contract" ? (
                    <div className="space-y-4">
                      {/* Immutable version notice OR editable change note */}
                      {!isDraft && selectedVersion ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-200 bg-gray-50/70 px-4 py-2.5 text-xs dark:border-white/10 dark:bg-white/[0.03]">
                          <div className="min-w-0 text-gray-600 dark:text-white/65">
                            <span className="font-medium text-gray-900 dark:text-white">
                              Ghi chú v{selectedVersion.version_number}:
                            </span>{" "}
                            {selectedVersion.change_note || "Không có ghi chú"} · Bản đã
                            publish/lưu trữ ở chế độ chỉ đọc (bất biến).
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleCloneToDraft()}
                            disabled={busyAction !== null}
                            className="shrink-0 font-medium text-gray-900 underline underline-offset-2 hover:opacity-80 dark:text-primary"
                          >
                            Nhân bản thành Draft để sửa
                          </button>
                        </div>
                      ) : selectedVersion ? (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                          <label className="block space-y-1 sm:col-span-6">
                            <span className="text-xs font-medium text-gray-700 dark:text-white/75">
                              Ghi chú thay đổi (Change Note)
                            </span>
                            <input
                              type="text"
                              value={draftChangeNote}
                              onChange={(e) => setDraftChangeNote(e.target.value)}
                              placeholder="Mô tả ngắn nội dung điều chỉnh ở bản nháp này..."
                              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#111114] dark:text-white dark:focus:border-primary"
                            />
                          </label>
                          <label className="block space-y-1 sm:col-span-2">
                            <span className="text-xs text-gray-500 dark:text-white/50">
                              Vector Weight
                            </span>
                            <input
                              type="number"
                              step="0.05"
                              min={0}
                              max={1}
                              value={draftVectorWeight}
                              onChange={(e) =>
                                setDraftVectorWeight(Number(e.target.value))
                              }
                              className="w-full rounded-lg border border-gray-200 bg-white px-2.5 py-2 font-mono text-xs text-gray-900 tabular-nums focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#111114] dark:text-white"
                            />
                          </label>
                          <label className="block space-y-1 sm:col-span-2">
                            <span className="text-xs text-gray-500 dark:text-white/50">
                              Min Score
                            </span>
                            <input
                              type="number"
                              step="0.02"
                              min={0}
                              max={1}
                              value={draftMinScore}
                              onChange={(e) =>
                                setDraftMinScore(Number(e.target.value))
                              }
                              className="w-full rounded-lg border border-gray-200 bg-white px-2.5 py-2 font-mono text-xs text-gray-900 tabular-nums focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#111114] dark:text-white"
                            />
                          </label>
                          <label className="block space-y-1 sm:col-span-2">
                            <span className="text-xs text-gray-500 dark:text-white/50">
                              Top-K Chunks
                            </span>
                            <input
                              type="number"
                              min={1}
                              max={20}
                              value={draftTopK}
                              onChange={(e) => setDraftTopK(Number(e.target.value))}
                              className="w-full rounded-lg border border-gray-200 bg-white px-2.5 py-2 font-mono text-xs text-gray-900 tabular-nums focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#111114] dark:text-white"
                            />
                          </label>
                        </div>
                      ) : null}

                      {/* Main Prompt Textarea */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-gray-800 dark:text-white/85">
                            {editorTab === "system"
                              ? "System Prompt — Nhân cách, thẩm quyền & nhiệm vụ cốt lõi"
                              : "Formatting Contract — Quy chuẩn xưng hô, số liệu SFA/OMS, chống bịa & thẻ trực quan"}
                          </span>
                          <span className="font-mono text-[11px] text-gray-400 dark:text-white/40">
                            {editorTab === "system"
                              ? `${formatCharCount(draftSystemPrompt)} · ${draftSystemPrompt.split("\n").length} dòng`
                              : `${formatCharCount(draftContract)} · ${draftContract.split("\n").length} dòng`}
                          </span>
                        </div>

                        <textarea
                          readOnly={!isDraft}
                          rows={editorTab === "system" ? 16 : 22}
                          value={
                            editorTab === "system" ? draftSystemPrompt : draftContract
                          }
                          onChange={(e) =>
                            editorTab === "system"
                              ? setDraftSystemPrompt(e.target.value)
                              : setDraftContract(e.target.value)
                          }
                          className={`min-h-[360px] w-full resize-y rounded-xl border p-4 font-mono text-[12.5px] leading-relaxed focus:outline-none ${
                            isDraft
                              ? "border-gray-300 bg-white text-gray-900 focus:border-black dark:border-white/15 dark:bg-[#0d0d10] dark:text-white/90 dark:focus:border-primary"
                              : "border-gray-200 bg-gray-50/70 text-gray-800 dark:border-white/10 dark:bg-[#0b0b0e] dark:text-white/80"
                          }`}
                        />
                      </div>

                      {/* Metadata summary bar below editor */}
                      {selectedVersion ? (
                        <div className="grid grid-cols-1 gap-3 border-t border-gray-200 pt-4 text-xs sm:grid-cols-3 dark:border-white/10">
                          <div>
                            <div className="text-gray-500 dark:text-white/45">
                              Tham số RAG phiên bản này
                            </div>
                            <div className="mt-1 font-mono text-gray-800 dark:text-white/85">
                              vector={draftVectorWeight.toFixed(2)} · min_score=
                              {draftMinScore.toFixed(2)} · top_k={draftTopK}
                            </div>
                          </div>
                          <div>
                            <div className="text-gray-500 dark:text-white/45">
                              Người tạo / Publish
                            </div>
                            <div className="mt-1 text-gray-800 dark:text-white/85">
                              {selectedVersion.created_by}
                              {selectedVersion.published_at
                                ? ` · Live từ ${formatDateTimeVi(selectedVersion.published_at)}`
                                : ""}
                            </div>
                          </div>
                          <div>
                            <div className="text-gray-500 dark:text-white/45">
                              Tổng dung lượng Prompt gửi LLM
                            </div>
                            <div className="mt-1 font-mono text-gray-800 tabular-nums dark:text-white/85">
                              {(
                                draftSystemPrompt.length + draftContract.length
                              ).toLocaleString("vi-VN")}{" "}
                              ký tự (~
                              {Math.round(
                                (draftSystemPrompt.length + draftContract.length) / 3.8,
                              ).toLocaleString("vi-VN")}{" "}
                              tokens)
                            </div>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  ) : (
                    /* BOT & MODEL CONFIGURATION TAB */
                    <div className="max-w-3xl space-y-6 text-xs">
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <label className="block space-y-1.5">
                          <span className="font-medium text-gray-800 dark:text-white/85">
                            Model mặc định (Default Route)
                          </span>
                          <select
                            value={cfgDefaultRouteId}
                            onChange={(e) => setCfgDefaultRouteId(e.target.value)}
                            className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#111114] dark:text-white dark:focus:border-primary"
                          >
                            <option value="">Chọn route mặc định...</option>
                            {chatRoutes.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.name} ({r.model_name})
                                {r.is_active ? "" : " [Đang tắt]"}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="block space-y-1.5">
                          <span className="font-medium text-gray-800 dark:text-white/85">
                            Model nâng cấp (Deep Thinking / Escalation)
                          </span>
                          <select
                            value={cfgEscalationRouteId}
                            onChange={(e) => setCfgEscalationRouteId(e.target.value)}
                            className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#111114] dark:text-white dark:focus:border-primary"
                          >
                            <option value="">Không cấu hình model nâng cấp</option>
                            {chatRoutes.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.name} ({r.model_name})
                                {r.is_active ? "" : " [Đang tắt]"}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>

                      <div className="space-y-3.5">
                        <label className="block space-y-1.5">
                          <span className="font-medium text-gray-800 dark:text-white/85">
                            Chuyên môn (Specialty)
                          </span>
                          <input
                            type="text"
                            value={cfgSpecialty}
                            onChange={(e) => setCfgSpecialty(e.target.value)}
                            className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#111114] dark:text-white dark:focus:border-primary"
                          />
                        </label>
                        <label className="block space-y-1.5">
                          <span className="font-medium text-gray-800 dark:text-white/85">
                            Mô tả vai trò
                          </span>
                          <textarea
                            rows={3}
                            value={cfgDescription}
                            onChange={(e) => setCfgDescription(e.target.value)}
                            className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs leading-relaxed text-gray-900 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#111114] dark:text-white dark:focus:border-primary"
                          />
                        </label>
                      </div>

                      {/* Capability Switches */}
                      <div className="divide-y divide-gray-200 rounded-xl border border-gray-200 dark:divide-white/10 dark:border-white/10">
                        {[
                          {
                            label: "Truy xuất Kho tri thức nội bộ (Hybrid RAG)",
                            desc: "Tìm kiếm tài liệu công ty trong pgvector + FTS + Trigram trước khi trả lời",
                            checked: cfgEnableRag,
                            onToggle: () => setCfgEnableRag((v) => !v),
                          },
                          {
                            label: "Tra cứu Web trực tiếp (Google Grounding)",
                            desc: "Cho phép trợ lý đối chiếu thông tin thị trường & đối thủ bên ngoài khi cần",
                            checked: cfgEnableWeb,
                            onToggle: () => setCfgEnableWeb((v) => !v),
                          },
                          {
                            label: "Trí nhớ hội thoại dài hạn (Memory)",
                            desc: "Ghi nhớ ngữ cảnh các lượt trước trong Redis working memory & PostgreSQL",
                            checked: cfgEnableMemory,
                            onToggle: () => setCfgEnableMemory((v) => !v),
                          },
                        ].map((item) => (
                          <div
                            key={item.label}
                            className="flex items-center justify-between gap-4 px-4 py-3"
                          >
                            <div>
                              <div className="font-medium text-gray-900 dark:text-white">
                                {item.label}
                              </div>
                              <p className="mt-0.5 text-[11px] text-gray-500 dark:text-white/45">
                                {item.desc}
                              </p>
                            </div>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={item.checked}
                              onClick={item.onToggle}
                              className={`relative inline-flex h-5.5 w-10 shrink-0 items-center rounded-full transition ${
                                item.checked
                                  ? "bg-black dark:bg-primary"
                                  : "bg-gray-200 dark:bg-white/15"
                              }`}
                            >
                              <span
                                className={`inline-block h-4 w-4 transform rounded-full bg-white transition dark:bg-black ${
                                  item.checked ? "translate-x-5" : "translate-x-1"
                                }`}
                              />
                            </button>
                          </div>
                        ))}
                      </div>

                      {/* Read-only RBAC, Moods & Collections */}
                      <div className="grid grid-cols-1 gap-4 border-t border-gray-200 pt-5 sm:grid-cols-2 dark:border-white/10">
                        <div>
                          <div className="font-medium text-gray-700 dark:text-white/70">
                            Quyền truy cập trợ lý (RBAC)
                          </div>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {botDetail.allowed_roles.map((r) => (
                              <span
                                key={r}
                                className="rounded-md border border-gray-200 bg-gray-50 px-2 py-0.5 text-[11px] text-gray-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-white/75"
                              >
                                {ROLE_LABEL_MAP.get(r) ?? r}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div>
                          <div className="font-medium text-gray-700 dark:text-white/70">
                            Phân mục Kho tri thức ưu tiên
                          </div>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {botDetail.default_collection_slugs.length > 0 ? (
                              botDetail.default_collection_slugs.map((slug) => (
                                <span
                                  key={slug}
                                  className="rounded-md border border-gray-200 bg-gray-50 px-2 py-0.5 font-mono text-[11px] text-gray-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-white/75"
                                >
                                  {slug}
                                </span>
                              ))
                            ) : (
                              <span className="text-gray-400">Tất cả phân mục được phép</span>
                            )}
                          </div>
                        </div>

                        <div className="sm:col-span-2">
                          <div className="font-medium text-gray-700 dark:text-white/70">
                            Trạng thái cảm xúc 3D (Supported Moods)
                          </div>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {botDetail.supported_moods.map((mood) => (
                              <span
                                key={mood}
                                className="rounded-md border border-gray-200 bg-white px-2 py-0.5 font-mono text-[11px] text-gray-600 dark:border-white/10 dark:bg-white/[0.03] dark:text-white/65"
                              >
                                {mood}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : null}
          </section>
        </div>
      ) : (
        /* TAB 2: UNIFIED MODEL ROUTER */
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {/* Filter & Action Toolbar */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-gray-200 bg-white px-6 py-3 dark:border-white/10 dark:bg-[#050505]">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ["all", "Tất cả"],
                  ["chat", "Chat"],
                  ["decision", "Decision"],
                  ["embedding", "Embedding"],
                  ["rerank", "Rerank"],
                  ["vision_ocr", "Vision OCR"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCapabilityFilter(key)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs transition ${
                    capabilityFilter === key
                      ? "bg-black font-medium text-white dark:bg-primary dark:text-black"
                      : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-white/60 dark:hover:bg-white/[0.06] dark:hover:text-white"
                  }`}
                >
                  {label}{" "}
                  <span className="ml-0.5 font-mono text-[11px] opacity-75">
                    {capabilityCounts[key]}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2.5">
              <div className="relative w-56 sm:w-64">
                <FiSearch className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={routeSearch}
                  onChange={(e) => setRouteSearch(e.target.value)}
                  placeholder="Tìm route, model, provider..."
                  className="h-8.5 w-full rounded-lg border border-gray-200 bg-white pr-3 pl-8.5 text-xs text-gray-900 placeholder:text-gray-400 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#111114] dark:text-white dark:placeholder:text-white/35 dark:focus:border-primary"
                />
              </div>

              <button
                type="button"
                disabled={busyAction === "ping_all"}
                onClick={() => void handlePingAllActive()}
                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 text-xs font-medium text-gray-800 transition hover:border-black hover:text-black disabled:opacity-50 dark:border-white/15 dark:bg-[#111113] dark:text-white/85 dark:hover:border-white/35"
              >
                <FiActivity
                  className={`h-3.5 w-3.5 ${busyAction === "ping_all" ? "animate-spin" : ""}`}
                />
                <span>
                  {busyAction === "ping_all" ? "Đang kiểm tra..." : "Ping tất cả đang bật"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setIsCreateModalOpen(true)}
                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-black px-3.5 text-xs font-medium text-white transition hover:bg-black/85 dark:bg-primary dark:text-black dark:hover:bg-primary/90"
              >
                <FiPlus className="h-3.5 w-3.5" />
                <span>Thêm Route</span>
              </button>
            </div>
          </div>

          {/* Compact Routes Table */}
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-full min-w-[880px] border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 border-b border-gray-200 bg-gray-50/90 text-gray-500 backdrop-blur-xs dark:border-white/10 dark:bg-[#0a0a0d]/95 dark:text-white/45">
                <tr>
                  <th className="py-3 pr-4 pl-6 font-medium">Route & Model</th>
                  <th className="px-4 py-3 font-medium">Provider</th>
                  <th className="px-4 py-3 font-medium">Năng lực</th>
                  <th className="px-4 py-3 font-medium">Lưu trú & API Key</th>
                  <th className="px-4 py-3 font-medium">Đơn giá (In / Out)</th>
                  <th className="py-3 pr-6 pl-4 text-right font-medium">
                    Kích hoạt & Kiểm tra
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200/80 dark:divide-white/[0.06]">
                {filteredRoutes.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-6 py-12 text-center text-xs text-gray-500 dark:text-white/45"
                    >
                      Không tìm thấy Model Route nào khớp bộ lọc hiện tại.
                    </td>
                  </tr>
                ) : (
                  filteredRoutes.map((route) => {
                    const fallback = route.fallback_route_id
                      ? routeById.get(route.fallback_route_id)
                      : null;
                    const health = healthMap[route.id];
                    const isPinging = Boolean(pingingIds[route.id]);
                    const thinkingLevel =
                      route.capability === "chat"
                        ? extractRouteThinkingLevel(route)
                        : null;

                    return (
                      <tr
                        key={route.id}
                        onClick={() => setDrawerRouteId(route.id)}
                        className="cursor-pointer transition hover:bg-gray-50/80 dark:hover:bg-white/[0.025]"
                      >
                        <td className="py-3.5 pr-4 pl-6">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[12.5px] font-medium text-gray-900 dark:text-white">
                              {route.name}
                            </span>
                            {thinkingLevel ? (
                              <span
                                className={`inline-flex rounded border px-1.5 py-0.2 font-mono text-[10px] ${
                                  thinkingLevel === "HIGH"
                                    ? "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-500/25 dark:bg-violet-500/10 dark:text-violet-300"
                                    : thinkingLevel === "LOW" || thinkingLevel === "MEDIUM"
                                      ? "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/25 dark:bg-blue-500/10 dark:text-blue-300"
                                      : thinkingLevel === "MINIMAL"
                                        ? "border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-500/25 dark:bg-teal-500/10 dark:text-teal-300"
                                        : "border-gray-200 bg-gray-50 text-gray-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-white/50"
                                }`}
                              >
                                {thinkingLevel === "NONE"
                                  ? "no-thinking"
                                  : `thinking:${thinkingLevel}`}
                              </span>
                            ) : null}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-gray-500 dark:text-white/45">
                            <span className="font-mono">{route.model_name}</span>
                            {fallback ? (
                              <span className="inline-flex items-center gap-1 rounded border border-gray-200 bg-gray-50 px-1.5 py-0.2 font-mono text-[10px] text-gray-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-white/60">
                                <FiLink2 className="h-2.5 w-2.5" />→ {fallback.name}
                              </span>
                            ) : null}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 text-gray-700 dark:text-white/75">
                          {MODEL_PROVIDER_LABELS[route.provider] ?? route.provider}
                        </td>

                        <td className="px-4 py-3.5">
                          <span className="inline-flex rounded-md border border-gray-200 bg-gray-50 px-2 py-0.5 text-[11px] text-gray-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-white/75">
                            {MODEL_CAPABILITY_LABELS[route.capability] ?? route.capability}
                          </span>
                        </td>

                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-1.5 text-gray-700 dark:text-white/75">
                            {route.residency_policy === "local_only" ? (
                              <FiCpu className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                            ) : (
                              <FiCloud className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                            )}
                            <span>
                              {route.residency_policy === "local_only"
                                ? "Local Only"
                                : "Cloud Allowed"}
                            </span>
                          </div>
                          <div className="mt-0.5 flex items-center gap-1 text-[11px]">
                            <FiKey
                              className={`h-3 w-3 ${
                                route.has_secret_configured
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-gray-400 dark:text-white/35"
                              }`}
                            />
                            <span
                              className={
                                route.has_secret_configured
                                  ? "text-emerald-700 dark:text-emerald-400"
                                  : "text-gray-400 dark:text-white/40"
                              }
                            >
                              {route.has_secret_configured
                                ? "API Key sẵn sàng"
                                : route.secret_env_key
                                  ? `Chưa cấu hình ${route.secret_env_key}`
                                  : "Không cần key"}
                            </span>
                          </div>
                        </td>

                        <td className="px-4 py-3.5 font-mono text-gray-600 tabular-nums dark:text-white/65">
                          {formatModelRoutePrice(route)}
                        </td>

                        <td
                          className="py-3.5 pr-6 pl-4 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center justify-end gap-2.5">
                            {health ? (
                              <span
                                title={health.detail}
                                className={`font-mono text-[11px] tabular-nums ${
                                  health.ok
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : "text-rose-600 dark:text-rose-400"
                                }`}
                              >
                                {health.ok ? `OK · ${health.latency_ms}ms` : "Lỗi ping"}
                              </span>
                            ) : null}

                            <button
                              type="button"
                              disabled={isPinging}
                              onClick={() => void handlePingRoute(route.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-gray-200 bg-white px-2.5 py-1 text-[11px] font-medium text-gray-700 transition hover:border-black hover:text-black disabled:opacity-50 dark:border-white/12 dark:bg-[#111114] dark:text-white/75 dark:hover:border-white/35 dark:hover:text-white"
                            >
                              <FiActivity
                                className={`h-3 w-3 ${isPinging ? "animate-spin" : ""}`}
                              />
                              <span>{isPinging ? "Ping..." : "Kiểm tra"}</span>
                            </button>

                            <button
                              type="button"
                              role="switch"
                              aria-checked={route.is_active}
                              disabled={togglingRouteId === route.id}
                              onClick={() => void handleToggleRouteActive(route)}
                              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition disabled:opacity-50 ${
                                route.is_active
                                  ? "bg-black dark:bg-primary"
                                  : "bg-gray-200 dark:bg-white/15"
                              }`}
                            >
                              <span
                                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition dark:bg-black ${
                                  route.is_active ? "translate-x-4.5" : "translate-x-1"
                                }`}
                              />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Slide-over Route Configuration Drawer */}
      <ModelRouteDrawer
        route={drawerRoute}
        allRoutes={routes}
        health={drawerRoute ? healthMap[drawerRoute.id] : undefined}
        isPinging={drawerRoute ? Boolean(pingingIds[drawerRoute.id]) : false}
        isSaving={busyAction === "save_route"}
        onClose={() => setDrawerRouteId(null)}
        onPing={(id) => void handlePingRoute(id)}
        onSave={handleSaveRouteDrawer}
      />

      {/* Add Route Modal */}
      <CreateModelRouteModal
        isOpen={isCreateModalOpen}
        allRoutes={routes}
        isSubmitting={busyAction === "create_route"}
        onClose={() => setIsCreateModalOpen(false)}
        onCreate={handleCreateRoute}
      />
    </div>
  );
}
