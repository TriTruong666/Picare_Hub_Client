import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  FiCheckCircle,
  FiCpu,
  FiDatabase,
  FiExternalLink,
  FiFolder,
  FiGlobe,
  FiHelpCircle,
  FiLogOut,
  FiMenu,
  FiMessageSquare,
  FiMoon,
  FiPlus,
  FiSearch,
  FiShield,
  FiSliders,
  FiSun,
  FiTarget,
  FiTrash2,
  FiX,
} from "react-icons/fi";
import { FullScreenSpinner } from "@/components/custom_ui/Spinner";
import { Tooltip } from "@/components/custom_ui/Tooltip";
import {
  canAccessDashboard,
  getDashboardHomePath,
} from "@/config/dashboardAccess";
import { PATHS } from "@/config/paths";
import { useAuth } from "@/hooks/useAuth";
import { ROLE_LABELS } from "@/types/User";
import AiCustomSelect from "./AiCustomSelect";
import { PlaygroundProvider } from "./PlaygroundContext";
import { usePlayground } from "./usePlayground";
import { ROLE_OPTIONS, type CanonicalRole } from "./mockData";
import HomeChatWorkspace from "./HomeChatWorkspace";

// Admin-only AI workspaces are lazy-loaded so Vite isolates them into `protected/admin/` chunks.
const KnowledgeStudioWorkspace = lazy(
  () => import("./KnowledgeStudioWorkspace"),
);
const GlossaryWorkspace = lazy(() => import("./GlossaryWorkspace"));
const RetrievalLabWorkspace = lazy(() => import("./RetrievalLabWorkspace"));
const PromptsModelsWorkspace = lazy(() => import("./PromptsModelsWorkspace"));
const MemoryWorkspace = lazy(() => import("./MemoryWorkspace"));
const EvalsWorkspace = lazy(() => import("./EvalsWorkspace"));

type ViewTransitionDocument = Document & {
  startViewTransition?: (callback: () => void) => {
    ready: Promise<void>;
  };
};

function subscribeTheme(callback: () => void) {
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  return () => observer.disconnect();
}

function getThemeSnapshot() {
  if (typeof document === "undefined") return false;
  return document.documentElement.classList.contains("dark");
}

function usePlaygroundDarkMode() {
  return useSyncExternalStore(subscribeTheme, getThemeSnapshot, () => false);
}

function toggleThemeWithRipple(
  nextDark: boolean,
  event: React.MouseEvent<HTMLButtonElement>,
) {
  const root = document.documentElement;
  const doc = document as ViewTransitionDocument;

  const applyTheme = () => {
    root.classList.toggle("dark", nextDark);
    localStorage.setItem("theme", nextDark ? "dark" : "light");
  };

  if (!doc.startViewTransition) {
    applyTheme();
    return;
  }

  const rect = event.currentTarget.getBoundingClientRect();
  const x = Math.round(rect.left + rect.width / 2);
  const y = Math.round(rect.top + rect.height / 2);
  const maxRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y),
  );

  const transition = doc.startViewTransition(applyTheme);
  transition.ready.then(() => {
    document.documentElement.animate(
      {
        clipPath: [
          `circle(0px at ${x}px ${y}px)`,
          `circle(${maxRadius}px at ${x}px ${y}px)`,
        ],
      },
      {
        duration: 500,
        easing: "ease-in-out",
        pseudoElement: "::view-transition-new(root)",
      },
    );
  });
}

function formatCompactTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

type UtilityNavId =
  | "chat"
  | "knowledge"
  | "retrieval"
  | "prompts"
  | "memory"
  | "evals";

const UTILITY_NAV_ITEMS: Array<{
  id: UtilityNavId;
  label: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}> = [
  {
    id: "chat",
    label: "Trò chuyện AI",
    path: PATHS.DASHBOARD.AI_PLAYGROUND.ROOT,
    icon: FiMessageSquare,
  },
  {
    id: "knowledge",
    label: "Kho tri thức",
    path: PATHS.DASHBOARD.AI_PLAYGROUND.KNOWLEDGE,
    icon: FiFolder,
    adminOnly: true,
  },
  {
    id: "retrieval",
    label: "Retrieval Lab",
    path: PATHS.DASHBOARD.AI_PLAYGROUND.RETRIEVAL_LAB,
    icon: FiTarget,
    adminOnly: true,
  },
  {
    id: "prompts",
    label: "Prompt & Models",
    path: PATHS.DASHBOARD.AI_PLAYGROUND.PROMPTS,
    icon: FiSliders,
    adminOnly: true,
  },
  {
    id: "memory",
    label: "Bộ nhớ dùng chung",
    path: PATHS.DASHBOARD.AI_PLAYGROUND.MEMORY,
    icon: FiDatabase,
    adminOnly: true,
  },
  {
    id: "evals",
    label: "Đánh giá chuẩn",
    path: PATHS.DASHBOARD.AI_PLAYGROUND.EVALS,
    icon: FiCheckCircle,
    adminOnly: true,
  },
];

function resolveActiveTab(pathname: string): UtilityNavId {
  if (pathname.startsWith(PATHS.DASHBOARD.AI_PLAYGROUND.KNOWLEDGE)) return "knowledge";
  if (pathname.startsWith(PATHS.DASHBOARD.AI_PLAYGROUND.RETRIEVAL_LAB)) return "retrieval";
  if (pathname.startsWith(PATHS.DASHBOARD.AI_PLAYGROUND.PROMPTS)) return "prompts";
  if (pathname.startsWith(PATHS.DASHBOARD.AI_PLAYGROUND.MEMORY)) return "memory";
  if (pathname.startsWith(PATHS.DASHBOARD.AI_PLAYGROUND.EVALS)) return "evals";
  return "chat";
}

/**
 * Standardized Conversation Sidebar backed by real PostgreSQL conversations & RBAC bots.
 */
function PlaygroundConversationSidebar({
  onItemPicked,
}: {
  onItemPicked?: () => void;
}) {
  const {
    isPlaygroundAdmin,
    apiBots,
    modelRoutes,
    activeModelOverride,
    setActiveModelOverride,
    webSearchEnabled,
    setWebSearchEnabled,
    deepThinkingMode,
    setDeepThinkingMode,
    activeBotId,
    setActiveBotId,
    simulatedRole,
    setSimulatedRole,
    liveConversations,
    loadingConversations,
    activeConversationId,
    setActiveConversationId,
    loadConversationMessages,
    deleteLiveConversation,
    setSelectedMessageId,
  } = usePlayground();

  const [searchQuery, setSearchQuery] = useState("");
  const [sidebarTab, setSidebarTab] = useState<"history" | "bots">("history");

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return liveConversations;
    return liveConversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.bot_id.toLowerCase().includes(q),
    );
  }, [liveConversations, searchQuery]);

  const filteredBots = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return apiBots;
    return apiBots.filter(
      (b) =>
        b.display_name.toLowerCase().includes(q) ||
        b.specialty.toLowerCase().includes(q),
    );
  }, [apiBots, searchQuery]);

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* 1. Search + New Chat */}
      <div className="border-b border-[#E3E7ED] px-3.5 py-3 dark:border-white/[0.08]">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <FiSearch className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-[#5F6368] dark:text-white/40" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm hội thoại..."
              aria-label="Tìm kiếm hội thoại AI"
              className="h-9 w-full rounded-full border border-[#DDE3EA] bg-white pr-7 pl-8.5 text-[12.5px] font-normal text-[#1F1F1F] transition placeholder:text-[#747775] focus:border-[#1F1F1F]/35 focus:outline-none dark:border-white/12 dark:bg-[#1E1F20] dark:text-[#E3E3E3] dark:placeholder:text-white/40 dark:focus:border-white/30"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Xóa từ khóa"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#747775] hover:text-[#1F1F1F] dark:hover:text-white"
              >
                <FiX className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>

          <Tooltip content="Cuộc trò chuyện mới" position="bottom">
            <button
              type="button"
              onClick={() => {
                setActiveConversationId(null);
                setSelectedMessageId(null);
                if (
                  simulatedRole === "ceo" &&
                  apiBots.some((b) => b.id === "prototype-5")
                ) {
                  setActiveBotId("prototype-5");
                } else if (
                  apiBots.length > 0 &&
                  !apiBots.some((b) => b.id === activeBotId)
                ) {
                  setActiveBotId(apiBots[0].id);
                }
                onItemPicked?.();
              }}
              aria-label="Cuộc trò chuyện mới"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#DDE3EA] bg-white text-[#1F1F1F] transition-all duration-150 hover:bg-[#E8EEF6] active:scale-95 dark:border-white/12 dark:bg-[#1E1F20] dark:text-[#E3E3E3] dark:hover:bg-white/[0.1]"
            >
              <FiPlus className="h-4 w-4" />
            </button>
          </Tooltip>
        </div>
      </div>

      {/* 2. Underline Tabs (Hội thoại, Trợ lý) + Inline Role Selector */}
      <div className="flex items-center justify-between border-b border-[#E3E7ED] px-3.5 dark:border-white/[0.08]">
        <div className="flex items-center gap-4" role="tablist">
          {(
            [
              { id: "history", label: "Hội thoại", count: liveConversations.length },
              { id: "bots", label: "Trợ lý", count: apiBots.length },
            ] as const
          ).map((tab) => {
            const isActive = sidebarTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setSidebarTab(tab.id)}
                className={`relative flex items-center gap-1.5 py-2.5 text-xs font-normal transition-colors ${
                  isActive
                    ? "text-black dark:text-white"
                    : "text-gray-400 hover:text-gray-700 dark:text-white/45 dark:hover:text-white/80"
                }`}
              >
                <span>{tab.label}</span>
                <span className="font-mono text-[11px] text-gray-400 tabular-nums dark:text-white/40">
                  {tab.count}
                </span>
                {isActive ? (
                  <motion.div
                    layoutId="ai-chat-sidebar-underline"
                    transition={{ duration: 0.16, ease: "easeOut" }}
                    className="absolute inset-x-0 bottom-0 h-[1.5px] bg-black dark:bg-white"
                  />
                ) : null}
              </button>
            );
          })}
        </div>

        {isPlaygroundAdmin ? (
          <AiCustomSelect
            ariaLabel="Giả lập vai trò RBAC"
            variant="ghost"
            menuAlign="right"
            menuMinWidth={184}
            className="max-w-[126px]"
            value={simulatedRole}
            onChange={(next) => setSimulatedRole(next as CanonicalRole)}
            options={ROLE_OPTIONS.map((opt) => ({
              value: opt.value,
              label: opt.label,
            }))}
          />
        ) : null}
      </div>

      {/* 2b. Compact Runtime Controls: Global Web Search, Deep Thinking & Model Route */}
      <div className="space-y-1.5 border-b border-[#E3E7ED] px-3.5 py-2 text-[11.5px] dark:border-white/[0.08]">
        <div className="flex items-center justify-between gap-1.5">
          <button
            type="button"
            onClick={() => setWebSearchEnabled(!webSearchEnabled)}
            aria-pressed={webSearchEnabled}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 transition ${
              webSearchEnabled
                ? "bg-[#E8EEF6] font-medium text-[#0B57D0] dark:bg-[#A8C7FA]/15 dark:text-[#A8C7FA]"
                : "text-[#5F6368] hover:bg-[#EEF2F7] dark:text-white/50 dark:hover:bg-white/[0.06]"
            }`}
          >
            <FiGlobe className="h-3.5 w-3.5" />
            <span>Web {webSearchEnabled ? "Bật" : "Tắt"}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setDeepThinkingMode(
                deepThinkingMode === "auto"
                  ? "on"
                  : deepThinkingMode === "on"
                    ? "off"
                    : "auto",
              )
            }
            title="Tự động bật suy nghĩ sâu + Pro khi hỏi về chiến lược, cạnh tranh hoặc ra quyết định"
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 transition ${
              deepThinkingMode === "on"
                ? "bg-[#1F1F1F] font-medium text-white dark:bg-[#E3E3E3] dark:text-[#131314]"
                : deepThinkingMode === "auto"
                  ? "bg-[#EEF2F7] font-medium text-[#1F1F1F] dark:bg-white/[0.08] dark:text-[#E3E3E3]"
                  : "text-[#5F6368] hover:bg-[#EEF2F7] dark:text-white/50 dark:hover:bg-white/[0.06]"
            }`}
          >
            <FiCpu className="h-3.5 w-3.5" />
            <span>
              {deepThinkingMode === "on"
                ? "Nghĩ sâu: Luôn bật"
                : deepThinkingMode === "auto"
                  ? "Nghĩ sâu: Tự động"
                  : "Nhanh"}
            </span>
          </button>
        </div>

        {isPlaygroundAdmin && modelRoutes.length > 0 ? (
          <div className="flex items-center justify-between gap-2 text-[11px] text-[#5F6368] dark:text-white/50">
            <span className="shrink-0">Model</span>
            <AiCustomSelect
              ariaLabel="Chọn model AI"
              variant="ghost"
              mono
              menuAlign="right"
              menuMinWidth={230}
              className="max-w-[185px]"
              triggerClassName="text-[11px] text-[#1F1F1F] dark:text-[#E3E3E3]"
              value={activeModelOverride ?? ""}
              onChange={(next) => setActiveModelOverride(next ? next : null)}
              options={[
                { value: "", label: "Tự động (Flash → Pro)" },
                ...modelRoutes.map((route) => ({
                  value: route.name,
                  label: route.name,
                })),
              ]}
            />
          </div>
        ) : null}
      </div>

      {/* 3. Flat Hairline List (Real Postgres Conversations & Live Bots) */}
      <div className="flex-1 divide-y divide-[#E3E7ED]/70 overflow-y-auto dark:divide-white/[0.06]">
        {sidebarTab === "history" ? (
          loadingConversations && liveConversations.length === 0 ? (
            <div className="px-4 py-10 text-center text-xs text-[#747775] dark:text-white/40">
              Đang tải lịch sử hội thoại...
            </div>
          ) : filteredConversations.length === 0 ? (
            <div className="px-4 py-10 text-center text-xs text-[#747775] dark:text-white/40">
              Chưa có hội thoại nào. Hãy bắt đầu câu hỏi đầu tiên.
            </div>
          ) : (
            filteredConversations.map((conv) => {
              const isSelected = conv.id === activeConversationId;
              return (
                <div
                  key={conv.id}
                  className={`group flex items-center transition ${
                    isSelected
                      ? "bg-[#E8EEF6]/80 dark:bg-white/[0.08]"
                      : "hover:bg-[#EEF2F7]/70 dark:hover:bg-white/[0.04]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (apiBots.some((b) => b.id === conv.bot_id)) {
                        setActiveBotId(conv.bot_id);
                      } else if (
                        simulatedRole === "ceo" &&
                        apiBots.some((b) => b.id === "prototype-5")
                      ) {
                        setActiveBotId("prototype-5");
                      } else if (apiBots.length > 0) {
                        setActiveBotId(apiBots[0].id);
                      }
                      setActiveConversationId(conv.id);
                      void loadConversationMessages(conv.id);
                      onItemPicked?.();
                    }}
                    className="flex min-w-0 flex-1 flex-col gap-1 px-3.5 py-3 text-left"
                  >
                    <div className="line-clamp-1 text-[13px] font-medium text-[#1F1F1F] dark:text-[#E3E3E3]">
                      {conv.title}
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11.5px] text-[#5F6368] dark:text-white/45">
                      <span className="truncate">
                        {conv.bot_id}
                        {isPlaygroundAdmin && conv.simulated_role
                          ? ` · ${conv.simulated_role}`
                          : ""}
                      </span>
                      <span className="shrink-0 font-mono text-[11px] tabular-nums">
                        {formatCompactTime(conv.last_message_at ?? conv.updated_at)}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void deleteLiveConversation(conv.id);
                    }}
                    aria-label="Xóa hội thoại"
                    className="mr-2 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#747775] opacity-0 transition group-hover:opacity-100 hover:bg-black/5 hover:text-rose-600 dark:text-white/40 dark:hover:bg-white/10 dark:hover:text-rose-400"
                  >
                    <FiTrash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })
          )
        ) : filteredBots.length === 0 ? (
          <div className="px-4 py-10 text-center text-xs text-[#747775] dark:text-white/40">
            Không tìm thấy trợ lý phù hợp vai trò này.
          </div>
        ) : (
          filteredBots.map((bot) => {
            const isSelected = bot.id === activeBotId;
            return (
              <button
                key={bot.id}
                type="button"
                onClick={() => {
                  setActiveBotId(bot.id);
                  setActiveConversationId(null);
                  setSelectedMessageId(null);
                  onItemPicked?.();
                }}
                className={`flex w-full flex-col gap-1 px-3.5 py-3 text-left transition ${
                  isSelected
                    ? "bg-[#E8EEF6]/80 dark:bg-white/[0.08]"
                    : "hover:bg-[#EEF2F7]/70 dark:hover:bg-white/[0.04]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-[#1F1F1F] dark:text-[#E3E3E3]">
                    {bot.display_name}
                  </span>
                  {isPlaygroundAdmin ? (
                    <span className="font-mono text-[11px] text-[#5F6368] dark:text-white/40">
                      {bot.default_route_name ?? "gemini"}
                    </span>
                  ) : null}
                </div>
                <p className="line-clamp-1 text-xs text-[#5F6368] dark:text-white/50">
                  {bot.specialty}
                </p>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

/**
 * Right Info / Telemetry & Grounding X-Ray Panel backed by real ChatTrace records.
 */
function PlaygroundRightInfoPanel({ onClose }: { onClose: () => void }) {
  const {
    activeConversationId,
    messagesByConvId,
    tracesByMessageId,
    selectedMessageId,
  } = usePlayground();

  const messages = activeConversationId
    ? (messagesByConvId[activeConversationId] ?? [])
    : [];
  const inspectedMessage =
    messages.find((m) => m.id === selectedMessageId && m.role === "assistant") ??
    [...messages].reverse().find((m) => m.role === "assistant") ??
    null;

  const trace = inspectedMessage
    ? (tracesByMessageId[inspectedMessage.id] ?? inspectedMessage.trace ?? null)
    : null;

  const searchQueries =
    trace?.web_grounding_meta?.search_queries ??
    trace?.search_queries ??
    trace?.extracted_keywords ??
    [];

  return (
    <div className="flex h-full w-80 flex-col overflow-hidden">
      <div className="flex h-13 shrink-0 items-center justify-between border-b border-[#E3E7ED] px-4 dark:border-white/[0.08]">
        <span className="text-xs font-medium text-[#1F1F1F] dark:text-white">
          Chi tiết phản hồi & X-Ray
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng bảng thông tin"
          className="rounded-full p-1.5 text-[#5F6368] transition hover:bg-black/5 hover:text-[#1F1F1F] dark:hover:bg-white/10 dark:hover:text-white"
        >
          <FiX className="h-4 w-4" />
        </button>
      </div>

      {inspectedMessage ? (
        <div className="flex-1 divide-y divide-[#E3E7ED]/80 overflow-y-auto text-xs dark:divide-white/[0.08]">
          {/* Timing */}
          <section className="space-y-2 px-4 py-3.5">
            <div className="flex items-center justify-between text-[#5F6368] dark:text-white/50">
              <span>Tổng thời gian</span>
              <span className="font-mono font-medium text-[#1F1F1F] tabular-nums dark:text-white">
                {trace?.stage_latencies_ms?.total ?? inspectedMessage.total_ms ?? 0} ms
              </span>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-[11px] text-[#5F6368] tabular-nums dark:text-white/55">
              <div className="flex justify-between">
                <span>TTFT</span>
                <span className="text-emerald-600 dark:text-emerald-400">
                  {trace?.stage_latencies_ms?.ttft ?? inspectedMessage.ttft_ms ?? 0}ms
                </span>
              </div>
              <div className="flex justify-between">
                <span>Mood 3D</span>
                <span className="text-[#1F1F1F] dark:text-white">
                  {inspectedMessage.mood ?? "idle"}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Chế độ</span>
                <span className="text-[#1F1F1F] dark:text-white">
                  {trace?.detected_intent ?? "direct"}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Nguồn web</span>
                <span className="text-[#1F1F1F] dark:text-white">
                  {inspectedMessage.citations?.length ?? 0}
                </span>
              </div>
            </div>
          </section>

          {/* Live Internal DB Tools Used */}
          {trace?.web_grounding_meta?.db_tools_used &&
          trace.web_grounding_meta.db_tools_used.length > 0 ? (
            <section className="space-y-1.5 px-4 py-3.5">
              <div className="text-[#5F6368] dark:text-white/50">
                Dữ liệu nội bộ đã truy vấn (Read-only)
              </div>
              <div className="space-y-1">
                {trace.web_grounding_meta.db_tools_used.map((tool) => (
                  <div
                    key={`${tool.source_db}-${tool.tool_name}`}
                    className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 font-mono text-[11px] dark:bg-white/[0.05]"
                  >
                    <span className="truncate text-[#1F1F1F] dark:text-[#E3E3E3]">
                      {tool.source_db.toUpperCase()} · {tool.tool_name}
                    </span>
                    <span className="shrink-0 text-emerald-600 tabular-nums dark:text-emerald-400">
                      {tool.latency_ms}ms
                    </span>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {/* Search Queries */}
          {searchQueries.length > 0 ? (
            <section className="space-y-1.5 px-4 py-3.5">
              <div className="text-[#5F6368] dark:text-white/50">
                Truy vấn Google Search Grounding
              </div>
              <div className="space-y-1">
                {searchQueries.map((q) => (
                  <div
                    key={q}
                    className="rounded-lg bg-white px-2.5 py-1.5 font-mono text-[11px] text-[#1F1F1F] dark:bg-white/[0.05] dark:text-[#E3E3E3]"
                  >
                    {q}
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {/* Citations */}
          {inspectedMessage.citations && inspectedMessage.citations.length > 0 ? (
            <section className="space-y-2 px-4 py-3.5">
              <div className="flex items-center justify-between text-[#5F6368] dark:text-white/50">
                <span>Nguồn trích dẫn</span>
                <span className="font-mono text-[11px]">
                  {inspectedMessage.citations.length} mục
                </span>
              </div>
              <div className="divide-y divide-[#EEF1F5] dark:divide-white/[0.06]">
                {inspectedMessage.citations.map((src) => (
                  <div
                    key={`${src.type}-${src.id}-${src.title}`}
                    className="py-2 first:pt-0 last:pb-0"
                  >
                    {src.url ? (
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-start gap-1.5 font-medium text-[#0B57D0] hover:underline dark:text-[#A8C7FA]"
                      >
                        <FiExternalLink className="mt-0.5 h-3 w-3 shrink-0" />
                        <span className="line-clamp-2">{src.title}</span>
                      </a>
                    ) : (
                      <div className="font-medium text-[#1F1F1F] dark:text-white">
                        [{src.id}] {src.title}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {/* Model, Tokens, Cost */}
          <section className="space-y-1 px-4 py-3.5 font-mono text-[11px] text-[#5F6368] tabular-nums dark:text-white/55">
            <div className="flex justify-between">
              <span>Model</span>
              <span className="text-[#1F1F1F] dark:text-white">
                {trace?.model_used ?? inspectedMessage.model_used ?? "—"}
                {trace?.web_grounding_meta?.used_fallback ? " (dự phòng)" : ""}
              </span>
            </div>
            {trace?.web_grounding_meta?.attempted_routes &&
            trace.web_grounding_meta.attempted_routes.length > 1 ? (
              <div className="space-y-0.5 pt-1 text-[10.5px] text-[#5F6368] dark:text-white/50">
                <div>Chuỗi chuyển model dự phòng:</div>
                {trace.web_grounding_meta.attempted_routes.map((attempt, idx) => (
                  <div key={`${attempt.route}-${idx}`} className="flex justify-between gap-2">
                    <span className="truncate">{attempt.model}</span>
                    <span
                      className={
                        attempt.status === "success"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-amber-600 dark:text-amber-400"
                      }
                    >
                      {attempt.status}
                    </span>
                  </div>
                ))}
              </div>
            ) : null}
            <div className="flex justify-between">
              <span>Tokens (in / out)</span>
              <span className="text-[#1F1F1F] dark:text-white">
                {trace?.input_tokens ?? inspectedMessage.input_tokens} /{" "}
                {trace?.output_tokens ?? inspectedMessage.output_tokens}
              </span>
            </div>
            {(trace?.web_grounding_meta?.thought_tokens ?? trace?.thought_tokens ?? 0) > 0 ? (
              <div className="flex justify-between">
                <span>Thinking ({trace?.web_grounding_meta?.thinking_level ?? "HIGH"})</span>
                <span className="text-[#0B57D0] dark:text-[#A8C7FA]">
                  {trace?.web_grounding_meta?.thought_tokens ?? trace?.thought_tokens} tok
                </span>
              </div>
            ) : null}
            <div className="flex justify-between">
              <span>Cached tokens</span>
              <span className="text-emerald-600 dark:text-emerald-400">
                {trace?.cached_tokens ?? inspectedMessage.cached_tokens}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Chi phí ước tính</span>
              <span className="text-[#1F1F1F] dark:text-white">
                ${(trace?.cost_usd ?? inspectedMessage.cost_usd ?? 0).toFixed(6)}
              </span>
            </div>
          </section>

          {/* Assembled System Prompt Preview */}
          {trace?.assembled_prompt_preview ? (
            <section className="space-y-1.5 px-4 py-3.5">
              <div className="text-[#5F6368] dark:text-white/50">
                System Prompt đã áp dụng
              </div>
              <pre className="max-h-52 overflow-auto rounded-lg bg-white p-2.5 font-mono text-[10.5px] leading-relaxed whitespace-pre-wrap text-[#3C4043] dark:bg-white/[0.04] dark:text-[#C4C7C5]">
                {trace.assembled_prompt_preview}
              </pre>
            </section>
          ) : null}
        </div>
      ) : (
        <div className="flex flex-1 items-center justify-center px-6 text-center text-xs text-[#747775] dark:text-white/40">
          Gửi một câu hỏi hoặc chọn câu trả lời để xem độ trễ, nguồn Web và System Prompt.
        </div>
      )}
    </div>
  );
}

function AIPlaygroundLayoutInner() {
  const navigate = useNavigate();
  const location = useLocation();
  const isDark = usePlaygroundDarkMode();
  const { user } = useAuth();
  const { isPlaygroundAdmin, isInfoOpen, setIsInfoOpen } = usePlayground();

  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isProfilePopoverOpen, setIsProfilePopoverOpen] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const activeTab = resolveActiveTab(location.pathname);
  const visibleNavItems = useMemo(
    () =>
      UTILITY_NAV_ITEMS.filter(
        (item) => !item.adminOnly || isPlaygroundAdmin,
      ),
    [isPlaygroundAdmin],
  );
  const exitHubPath = canAccessDashboard(user?.role)
    ? getDashboardHomePath(user?.role)
    : PATHS.LOGIN_CLIENT;
  const displayName = user?.name || "Thành viên Picare";
  const displayEmail =
    user?.email || (user?.role ? ROLE_LABELS[user.role] || user.role : "");
  const userInitial = displayName.trim().charAt(0).toUpperCase();

  // Keyboard shortcut Alt + I to toggle Right Info/X-Ray drawer (admin only)
  useEffect(() => {
    if (!isPlaygroundAdmin) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey && event.key.toLowerCase() === "i") {
        event.preventDefault();
        setIsInfoOpen(!isInfoOpen);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isInfoOpen, isPlaygroundAdmin, setIsInfoOpen]);

  // Hard client-side guard: non-admin users navigating directly to admin subroutes go straight to AI Chat
  if (activeTab !== "chat" && !isPlaygroundAdmin) {
    return <Navigate to={PATHS.DASHBOARD.AI_PLAYGROUND.ROOT} replace />;
  }

  return (
    <div className="font-chat relative flex h-dvh w-screen overflow-hidden bg-white text-[#1F1F1F] antialiased transition-colors duration-200 [--font-mono:var(--font-mono-code)] dark:bg-[#131314] dark:text-[#E3E3E3]">
      {/* PHẦN 1: UTILITY ICON RAIL (w-16) */}
      <aside
        aria-label="Thanh công cụ AI Playground"
        className="relative z-30 flex h-full w-16 shrink-0 flex-col items-center justify-between border-r border-[#E3E7ED] bg-[#F8FAFD] py-3.5 dark:border-white/[0.08] dark:bg-[#1B1C1E]"
      >
        {/* Top: User Avatar + Utility Icons */}
        <div className="flex w-full flex-col items-center gap-4">
          <div className="relative">
            <Tooltip content={displayName} position="right">
              <button
                type="button"
                onClick={() => setIsProfilePopoverOpen((prev) => !prev)}
                aria-label="Tài khoản Playground"
                className="flex h-10 w-10 items-center justify-center rounded border border-gray-300 bg-gray-950 text-xs font-medium text-white transition hover:border-black dark:border-white/15 dark:bg-white dark:text-black"
              >
                {userInitial}
              </button>
            </Tooltip>

            <AnimatePresence>
              {isProfilePopoverOpen ? (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setIsProfilePopoverOpen(false)}
                  />
                  <motion.div
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -6 }}
                    transition={{ duration: 0.14 }}
                    className="absolute top-0 left-full z-50 ml-3 w-64 overflow-hidden rounded border border-gray-300 bg-white p-4 shadow-xl dark:border-white/15 dark:bg-[#1E1F20]"
                  >
                    <p className="text-sm font-medium text-gray-900 dark:text-white">
                      {displayName}
                    </p>
                    <p className="mt-0.5 text-xs text-gray-500 dark:text-white/55">
                      {displayEmail}
                    </p>
                    <div className="my-3 h-px bg-gray-200 dark:bg-white/10" />
                    <button
                      type="button"
                      onClick={() => {
                        setIsProfilePopoverOpen(false);
                        navigate(exitHubPath);
                      }}
                      className="flex w-full items-center justify-center rounded bg-black px-3 py-2 text-xs font-normal text-white transition hover:bg-black/85 dark:bg-white dark:text-black dark:hover:bg-white/90"
                    >
                      Quay lại Picare Hub
                    </button>
                  </motion.div>
                </>
              ) : null}
            </AnimatePresence>
          </div>

          <div className="h-px w-8 bg-gray-200 dark:bg-white/10" />

          <nav
            aria-label="Danh mục AI Playground"
            className="flex w-full flex-col items-center gap-2 px-2"
          >
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <Tooltip key={item.id} content={item.label} position="right">
                  <button
                    type="button"
                    onClick={() => navigate(item.path)}
                    aria-label={item.label}
                    aria-pressed={isActive}
                    className={`relative flex h-10 w-10 items-center justify-center rounded transition-all duration-150 active:scale-95 ${
                      isActive
                        ? "bg-black text-white dark:bg-white dark:text-black"
                        : "text-gray-600 hover:bg-gray-100 hover:text-black dark:text-white/60 dark:hover:bg-white/[0.08] dark:hover:text-white"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </button>
                </Tooltip>
              );
            })}
          </nav>
        </div>

        {/* Bottom: Theme Toggle, Help, Exit to Hub */}
        <div className="flex w-full flex-col items-center gap-2 px-2">
          <Tooltip
            content={isDark ? "Chế độ Sáng" : "Chế độ Tối"}
            position="right"
          >
            <button
              type="button"
              onClick={(e) => toggleThemeWithRipple(!isDark, e)}
              aria-label="Đổi giao diện Sáng / Tối"
              className="flex h-9 w-9 items-center justify-center rounded text-gray-600 transition-all duration-150 hover:bg-gray-100 hover:text-black active:scale-95 dark:text-white/60 dark:hover:bg-white/[0.08] dark:hover:text-white"
            >
              {isDark ? (
                <FiSun className="h-4.5 w-4.5 text-white" />
              ) : (
                <FiMoon className="h-4.5 w-4.5 text-black" />
              )}
            </button>
          </Tooltip>

          <Tooltip content="Phím tắt & Trợ giúp" position="right">
            <button
              type="button"
              onClick={() => setIsHelpOpen(true)}
              aria-label="Phím tắt và Trợ giúp"
              className="flex h-9 w-9 items-center justify-center rounded text-gray-600 transition-all duration-150 hover:bg-gray-100 hover:text-black active:scale-95 dark:text-white/60 dark:hover:bg-white/[0.08] dark:hover:text-white"
            >
              <FiHelpCircle className="h-4.5 w-4.5" />
            </button>
          </Tooltip>

          <div className="my-0.5 h-px w-8 bg-gray-200 dark:bg-white/10" />

          <Tooltip content="Thoát về Picare Hub" position="right">
            <button
              type="button"
              onClick={() => navigate(exitHubPath)}
              aria-label="Thoát về Picare Hub"
              className="flex h-9.5 w-9.5 items-center justify-center rounded border border-gray-300 bg-white text-gray-800 transition-all duration-150 hover:border-black hover:text-black active:scale-95 dark:border-white/15 dark:bg-white/[0.03] dark:text-white/70 dark:hover:border-white/40 dark:hover:text-white"
            >
              <FiLogOut className="h-4.5 w-4.5 rotate-180" />
            </button>
          </Tooltip>
        </div>
      </aside>

      {activeTab !== "chat" && isPlaygroundAdmin ? (
        <main className="relative flex h-full min-w-0 flex-1 flex-col overflow-hidden bg-white dark:bg-[#131314]">
          <Suspense fallback={<FullScreenSpinner />}>
            <Routes>
              <Route path="knowledge" element={<KnowledgeStudioWorkspace />} />
              <Route path="knowledge/glossary" element={<GlossaryWorkspace />} />
              <Route path="retrieval-lab" element={<RetrievalLabWorkspace />} />
              <Route path="prompts" element={<PromptsModelsWorkspace />} />
              <Route path="memory" element={<MemoryWorkspace />} />
              <Route path="evals" element={<EvalsWorkspace />} />
              <Route
                path="*"
                element={<Navigate to={PATHS.DASHBOARD.AI_PLAYGROUND.ROOT} replace />}
              />
            </Routes>
          </Suspense>
        </main>
      ) : (
        <>
          {/* PHẦN 2: SIDEBAR DANH SÁCH HỘI THOẠI (Desktop) */}
          <aside
            aria-label="Danh sách hội thoại AI"
            className="relative z-20 hidden h-full w-72 shrink-0 flex-col border-r border-[#E3E7ED] bg-[#F8FAFD] md:flex lg:w-[300px] dark:border-white/[0.08] dark:bg-[#18191B]"
          >
            <PlaygroundConversationSidebar />
          </aside>

          {/* Mobile Conversation Drawer */}
          <AnimatePresence>
            {isMobileSidebarOpen ? (
              <div className="fixed inset-0 z-40 flex md:hidden">
                <div
                  className="fixed inset-0 bg-black/50"
                  onClick={() => setIsMobileSidebarOpen(false)}
                />
                <aside className="relative z-50 flex h-full w-80 flex-col border-r border-[#E3E7ED] bg-[#F8FAFD] dark:border-white/[0.08] dark:bg-[#18191B]">
                  <PlaygroundConversationSidebar
                    onItemPicked={() => setIsMobileSidebarOpen(false)}
                  />
                </aside>
              </div>
            ) : null}
          </AnimatePresence>

          {/* PHẦN 3: KHUNG CHAT CHÍNH */}
          <main className="relative flex h-full min-w-0 flex-1 flex-col overflow-hidden bg-white dark:bg-[#131314]">
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              aria-label="Mở danh sách hội thoại"
              className="absolute top-3.5 left-3.5 z-30 flex h-8 w-8 items-center justify-center rounded-full border border-[#DDE3EA] bg-white/90 text-[#444746] backdrop-blur-sm md:hidden dark:border-white/12 dark:bg-[#1E1F20]/90 dark:text-[#E3E3E3]"
            >
              <FiMenu className="h-4 w-4" />
            </button>

            <HomeChatWorkspace isDark={isDark} />
          </main>

          {/* PHẦN 4: THÔNG TIN ĐOẠN CHAT / X-RAY (Admin only) */}
          {isPlaygroundAdmin ? (
            <AnimatePresence initial={false}>
              {isInfoOpen ? (
                <>
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => setIsInfoOpen(false)}
                    className="fixed inset-0 z-30 bg-black/50 xl:hidden"
                  />
                  <motion.aside
                    aria-label="Chi tiết phản hồi & X-Ray"
                    initial={{ width: 0, opacity: 0 }}
                    animate={{ width: 320, opacity: 1 }}
                    exit={{ width: 0, opacity: 0 }}
                    transition={{ duration: 0.18, ease: "easeOut" }}
                    className="fixed top-0 right-0 bottom-0 z-40 flex h-full w-80 shrink-0 flex-col overflow-hidden border-l border-[#E3E7ED] bg-[#F8FAFD] shadow-xl xl:relative xl:z-20 xl:shadow-none dark:border-white/[0.08] dark:bg-[#18191B]"
                  >
                    <PlaygroundRightInfoPanel onClose={() => setIsInfoOpen(false)} />
                  </motion.aside>
                </>
              ) : null}
            </AnimatePresence>
          ) : null}
        </>
      )}

      {/* Help & Shortcuts Modal */}
      {typeof document !== "undefined"
        ? createPortal(
            <AnimatePresence>
              {isHelpOpen ? (
                <div
                  className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
                  onClick={() => setIsHelpOpen(false)}
                >
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="w-full max-w-md"
                  >
                    <motion.div
                      initial={{ opacity: 0, scale: 0.98, y: 6 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.98, y: 6 }}
                      transition={{ duration: 0.14 }}
                      className="w-full overflow-hidden rounded-xl border border-gray-300 bg-white shadow-2xl dark:border-white/15 dark:bg-[#1E1F20]"
                    >
                      <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3 dark:border-white/10">
                        <div className="flex items-center gap-2">
                          <FiShield className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                          <h3 className="text-xs font-medium text-gray-900 dark:text-white">
                            Picare Core AI Playground
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => setIsHelpOpen(false)}
                          className="rounded-lg p-1 text-gray-400 transition hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-white/10 dark:hover:text-white"
                        >
                          <FiX className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="space-y-3 p-4 text-xs leading-relaxed text-gray-600 dark:text-white/70">
                        <p>
                          {isPlaygroundAdmin
                            ? "Môi trường quản trị và trò chuyện trực tiếp trên Picare Core AI Server."
                            : "Trợ lý AI nội bộ Picare hỗ trợ tra cứu dữ liệu, phân tích nghiệp vụ và soạn thảo tài liệu."}
                        </p>
                        <div className="grid grid-cols-2 gap-2 border-t border-gray-200 pt-3 text-[11px] dark:border-white/10">
                          <div className="flex items-center justify-between">
                            <span>Gửi câu hỏi</span>
                            <kbd className="rounded border border-gray-300 px-1.5 py-0.5 font-mono text-[10px] dark:border-white/15">
                              Enter
                            </kbd>
                          </div>
                          <div className="flex items-center justify-between">
                            <span>Xóa ô nhập</span>
                            <kbd className="rounded border border-gray-300 px-1.5 py-0.5 font-mono text-[10px] dark:border-white/15">
                              Esc
                            </kbd>
                          </div>
                          <div className="flex items-center justify-between">
                            <span>Xuống dòng</span>
                            <kbd className="rounded border border-gray-300 px-1.5 py-0.5 font-mono text-[10px] dark:border-white/15">
                              Shift + Enter
                            </kbd>
                          </div>
                          {isPlaygroundAdmin ? (
                            <div className="flex items-center justify-between">
                              <span>Soi X-Ray</span>
                              <kbd className="rounded border border-gray-300 px-1.5 py-0.5 font-mono text-[10px] dark:border-white/15">
                                Alt + I
                              </kbd>
                            </div>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex justify-end border-t border-gray-200 px-4 py-2.5 dark:border-white/10">
                        <button
                          type="button"
                          onClick={() => setIsHelpOpen(false)}
                          className="rounded-lg bg-black px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-black/85 dark:bg-white dark:text-black dark:hover:bg-white/90"
                        >
                          Đóng
                        </button>
                      </div>
                    </motion.div>
                  </div>
                </div>
              ) : null}
            </AnimatePresence>,
            document.body,
          )
        : null}
    </div>
  );
}

export default function AIPlaygroundShell() {
  return (
    <PlaygroundProvider>
      <AIPlaygroundLayoutInner />
    </PlaygroundProvider>
  );
}
