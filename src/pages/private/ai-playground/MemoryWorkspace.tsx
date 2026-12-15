import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FiAlertCircle,
  FiCheckCircle,
  FiClock,
  FiCode,
  FiCpu,
  FiDatabase,
  FiEdit2,
  FiLayers,
  FiLock,
  FiMessageSquare,
  FiPlus,
  FiRefreshCw,
  FiSave,
  FiShield,
  FiSliders,
  FiTrash2,
  FiZap,
} from "react-icons/fi";
import {
  clearWorkingMemoryApi,
  createMemoryFactApi,
  deleteMemoryFactApi,
  fetchMemoryOverviewApi,
  MEMORY_CATEGORY_LABELS,
  MEMORY_SCOPE_LABELS,
  patchMemoryFactApi,
  triggerMemoryExtractApi,
  updateMemoryPersonaApi,
  type ApiMemoryAccessScope,
  type ApiMemoryCategory,
  type ApiMemoryFact,
  type ApiMemoryNamespace,
  type ApiMemoryOverview,
} from "./aiApi";
import { MemoryFactModal } from "./MemoryFactModal";
import { usePlayground } from "./usePlayground";

type CategoryFilter = "all" | ApiMemoryCategory;

function formatTtlVi(seconds: number): string {
  if (!seconds || seconds <= 0) return "Chưa có cache";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function formatDateTimeVi(iso?: string | null): string {
  if (!iso) return "Chưa trích xuất";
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

function estimateTokensFromForm(fields: Record<string, string>): number {
  const nonEmpty: Record<string, string> = {};
  for (const [k, v] of Object.entries(fields)) {
    if (v.trim()) nonEmpty[k] = v.trim();
  }
  if (Object.keys(nonEmpty).length === 0) return 0;
  return Math.max(1, Math.ceil(JSON.stringify(nonEmpty).length / 3.8));
}

export default function MemoryWorkspace() {
  const { simulatedRole } = usePlayground();

  const [namespace, setNamespace] = useState<ApiMemoryNamespace>("standard");
  const [overview, setOverview] = useState<ApiMemoryOverview | null>(null);
  const [loadedKey, setLoadedKey] = useState<string>("");
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  // Tier 2 Persona form buffer
  const [personaMode, setPersonaMode] = useState<"form" | "json">("form");
  const [addressStyle, setAddressStyle] = useState("");
  const [preferredTone, setPreferredTone] = useState("");
  const [formatPreference, setFormatPreference] = useState("");
  const [roleFocus, setRoleFocus] = useState("");
  const [customNotes, setCustomNotes] = useState("");

  // Tier 3 Fact filter & modal
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [factModalOpen, setFactModalOpen] = useState(false);
  const [editingFact, setEditingFact] = useState<ApiMemoryFact | null>(null);

  const showFeedback = useCallback((tone: "success" | "error", text: string) => {
    setFeedback({ tone, text });
  }, []);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 4800);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const hydratePersonaForm = useCallback((pJson: Record<string, string>) => {
    setAddressStyle(pJson.address_style ?? "");
    setPreferredTone(pJson.preferred_tone ?? "");
    setFormatPreference(pJson.format_preference ?? "");
    setRoleFocus(pJson.role_focus ?? "");
    setCustomNotes(pJson.custom_notes ?? "");
  }, []);

  const fetchKey = `${namespace}:${simulatedRole ?? ""}`;

  const reloadOverview = useCallback(
    async (targetNs: ApiMemoryNamespace = namespace) => {
      const data = await fetchMemoryOverviewApi(targetNs, simulatedRole);
      setOverview(data);
      hydratePersonaForm(data.tier2_persona.persona_json ?? {});
      setLoadedKey(`${targetNs}:${simulatedRole ?? ""}`);
      return data;
    },
    [namespace, simulatedRole, hydratePersonaForm],
  );

  useEffect(() => {
    let cancelled = false;
    fetchMemoryOverviewApi(namespace, simulatedRole)
      .then((data) => {
        if (cancelled) return;
        setOverview(data);
        hydratePersonaForm(data.tier2_persona.persona_json ?? {});
        setLoadedKey(fetchKey);
      })
      .catch((err) => {
        if (cancelled) return;
        const msg =
          err instanceof Error
            ? err.message
            : "Không thể tải dữ liệu Bộ nhớ dùng chung.";
        if (namespace === "ceo_private") {
          setNamespace("standard");
        }
        showFeedback("error", msg);
      });
    return () => {
      cancelled = true;
    };
  }, [namespace, simulatedRole, fetchKey, hydratePersonaForm, showFeedback]);

  const isLoading = loadedKey !== fetchKey;

  const currentPersonaDraft = useMemo(() => {
    const base: Record<string, string> = {
      ...(overview?.tier2_persona.persona_json ?? {}),
    };
    const pairs: Array<[string, string]> = [
      ["address_style", addressStyle.trim()],
      ["preferred_tone", preferredTone.trim()],
      ["format_preference", formatPreference.trim()],
      ["role_focus", roleFocus.trim()],
      ["custom_notes", customNotes.trim()],
    ];
    for (const [k, v] of pairs) {
      if (v) base[k] = v;
      else delete base[k];
    }
    return base;
  }, [
    overview?.tier2_persona.persona_json,
    addressStyle,
    preferredTone,
    formatPreference,
    roleFocus,
    customNotes,
  ]);

  const isPersonaDirty = useMemo(() => {
    const saved = overview?.tier2_persona.persona_json ?? {};
    return (
      (saved.address_style ?? "") !== addressStyle.trim() ||
      (saved.preferred_tone ?? "") !== preferredTone.trim() ||
      (saved.format_preference ?? "") !== formatPreference.trim() ||
      (saved.role_focus ?? "") !== roleFocus.trim() ||
      (saved.custom_notes ?? "") !== customNotes.trim()
    );
  }, [
    overview?.tier2_persona.persona_json,
    addressStyle,
    preferredTone,
    formatPreference,
    roleFocus,
    customNotes,
  ]);

  const livePersonaTokens = useMemo(
    () => estimateTokensFromForm(currentPersonaDraft),
    [currentPersonaDraft],
  );

  const visibleFacts = useMemo(() => {
    const items = overview?.tier3_facts ?? [];
    if (categoryFilter === "all") return items;
    return items.filter((f) => f.category === categoryFilter);
  }, [overview?.tier3_facts, categoryFilter]);

  const handleSavePersona = async () => {
    setBusyAction("save_persona");
    try {
      const updated = await updateMemoryPersonaApi({
        namespace,
        persona_json: currentPersonaDraft,
        simulate_role: simulatedRole,
      });
      setOverview((prev) =>
        prev ? { ...prev, tier2_persona: updated } : prev,
      );
      hydratePersonaForm(updated.persona_json ?? {});
      showFeedback(
        "success",
        `Đã lưu hồ sơ Member Persona v${updated.version} (${updated.token_estimate}/${updated.max_tokens} tokens).`,
      );
    } catch (err) {
      showFeedback(
        "error",
        err instanceof Error ? err.message : "Lưu Member Persona thất bại.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleExtractNow = async () => {
    setBusyAction("extract");
    try {
      const res = await triggerMemoryExtractApi({
        namespace,
        simulate_role: simulatedRole,
      });
      await reloadOverview(namespace);
      showFeedback("success", res.detail);
    } catch (err) {
      showFeedback(
        "error",
        err instanceof Error ? err.message : "Chạy Memory Extractor thất bại.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleClearWorkingCache = async () => {
    setBusyAction("clear_wm");
    try {
      const res = await clearWorkingMemoryApi({
        namespace,
        simulate_role: simulatedRole,
      });
      await reloadOverview(namespace);
      showFeedback(
        "success",
        `Đã xóa bộ nhớ đệm Redis cho ${res.cleared_conversations} hội thoại & đặt lại bộ đếm debounce.`,
      );
    } catch (err) {
      showFeedback(
        "error",
        err instanceof Error ? err.message : "Xóa cache Working Memory thất bại.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleSubmitFactModal = async (payload: {
    category: ApiMemoryCategory;
    fact_text: string;
    access_scope: ApiMemoryAccessScope;
    confidence: number;
  }) => {
    setBusyAction("save_fact");
    try {
      if (editingFact) {
        await patchMemoryFactApi(editingFact.id, payload);
        showFeedback("success", "Đã cập nhật ghi nhớ & làm mới vector 1536 chiều.");
      } else {
        const res = await createMemoryFactApi({
          namespace,
          ...payload,
          simulate_role: simulatedRole,
        });
        showFeedback(
          "success",
          res.was_duplicate
            ? "Phát hiện ghi nhớ tương tự đã tồn tại (đã chống trùng lặp tự động)."
            : "Đã thêm ghi nhớ mới vào Bộ nhớ dùng chung (pgvector 1536 chiều).",
        );
      }
      setFactModalOpen(false);
      setEditingFact(null);
      await reloadOverview(namespace);
    } catch (err) {
      showFeedback(
        "error",
        err instanceof Error ? err.message : "Lưu ghi nhớ thất bại.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleFactActive = async (fact: ApiMemoryFact) => {
    setBusyAction(`toggle:${fact.id}`);
    try {
      const updated = await patchMemoryFactApi(fact.id, {
        is_active: !fact.is_active,
      });
      setOverview((prev) => {
        if (!prev) return prev;
        const nextFacts = prev.tier3_facts.map((item) =>
          item.id === updated.id ? updated : item,
        );
        return {
          ...prev,
          tier3_facts: nextFacts,
          stats: {
            ...prev.stats,
            active_facts: nextFacts.filter((f) => f.is_active).length,
          },
        };
      });
    } catch (err) {
      showFeedback(
        "error",
        err instanceof Error ? err.message : "Không thể đổi trạng thái ghi nhớ.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteFact = async (fact: ApiMemoryFact) => {
    setBusyAction(`delete:${fact.id}`);
    try {
      await deleteMemoryFactApi(fact.id);
      await reloadOverview(namespace);
      showFeedback("success", "Đã xóa ghi nhớ khỏi PostgreSQL.");
    } catch (err) {
      showFeedback(
        "error",
        err instanceof Error ? err.message : "Xóa ghi nhớ thất bại.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleManualRefresh = async () => {
    setBusyAction("refresh");
    try {
      await reloadOverview(namespace);
      showFeedback("success", "Đã đồng bộ dữ liệu Bộ nhớ dùng chung mới nhất.");
    } catch (err) {
      showFeedback(
        "error",
        err instanceof Error ? err.message : "Đồng bộ dữ liệu thất bại.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const maxTokens = overview?.tier2_persona.max_tokens ?? 300;
  const debounce = overview?.tier1_working.debounce ?? {
    turns: 0,
    max_turns: 5,
    ttl_seconds: 0,
  };
  const canAccessCeo = overview?.can_access_ceo_private ?? true;

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-white dark:bg-[#050505]">
      {/* Header matching KnowledgeStudio, RetrievalLab & PromptsModels */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-gray-200 bg-white px-6 py-4 dark:border-white/10 dark:bg-[#08080a]">
        <div className="min-w-0 pl-8 lg:pl-0">
          <h1 className="text-base font-semibold text-gray-900 dark:text-white">
            Bộ nhớ dùng chung (Shared Member Memory Brain)
          </h1>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-white/50">
            Cô lập tuyệt đối theo tài khoản & namespace (standard P1–P4 ↔ ceo_private P5) · Tự động nạp vào mọi lượt trò chuyện
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Namespace Switcher */}
          <div className="flex items-center rounded-lg border border-gray-200 bg-gray-100/80 p-0.5 text-xs dark:border-white/10 dark:bg-white/[0.04]">
            <button
              type="button"
              onClick={() => setNamespace("standard")}
              className={`rounded-md px-3 py-1.5 transition ${
                namespace === "standard"
                  ? "bg-white font-medium text-gray-900 shadow-xs dark:bg-white/12 dark:text-white"
                  : "text-gray-600 hover:text-gray-900 dark:text-white/55 dark:hover:text-white"
              }`}
            >
              standard (P1–P4)
            </button>
            <button
              type="button"
              disabled={!canAccessCeo}
              title={
                canAccessCeo
                  ? "Không gian chiến lược riêng của Prototype-5"
                  : "Chỉ Ban Giám đốc (CEO/Admin) mới được xem ceo_private"
              }
              onClick={() => setNamespace("ceo_private")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition disabled:cursor-not-allowed disabled:opacity-45 ${
                namespace === "ceo_private"
                  ? "bg-white font-medium text-gray-900 shadow-xs dark:bg-white/12 dark:text-white"
                  : "text-gray-600 hover:text-gray-900 dark:text-white/55 dark:hover:text-white"
              }`}
            >
              <FiLock className="h-3 w-3" />
              <span>ceo_private (P5)</span>
            </button>
          </div>

          <button
            type="button"
            disabled={busyAction === "refresh"}
            onClick={() => void handleManualRefresh()}
            title="Đồng bộ dữ liệu từ server"
            className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 transition hover:border-gray-400 hover:text-gray-900 disabled:opacity-50 dark:border-white/12 dark:bg-[#111113] dark:text-white/65 dark:hover:border-white/30 dark:hover:text-white"
          >
            <FiRefreshCw
              className={`h-3.5 w-3.5 ${busyAction === "refresh" ? "animate-spin" : ""}`}
            />
          </button>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handleExtractNow()}
            className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-black px-3.5 text-xs font-medium text-white transition hover:bg-black/85 disabled:opacity-50 dark:bg-primary dark:text-black dark:hover:bg-primary/90"
          >
            <FiZap className={`h-3.5 w-3.5 ${busyAction === "extract" ? "animate-pulse" : ""}`} />
            <span>
              {busyAction === "extract" ? "Đang trích xuất..." : "Trích xuất ngay"}
            </span>
          </button>
        </div>
      </header>

      {/* Inline Feedback Banner */}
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

      {/* Flat Hairline KPI Strip */}
      <div className="grid shrink-0 grid-cols-2 divide-x divide-y divide-gray-200 border-b border-gray-200 bg-gray-50/50 text-xs sm:grid-cols-4 sm:divide-y-0 dark:divide-white/10 dark:border-white/10 dark:bg-[#08080a]">
        <div className="px-5 py-3">
          <div className="flex items-center gap-1.5 text-[11px] text-gray-500 dark:text-white/45">
            <FiClock className="h-3.5 w-3.5" />
            <span>Tầng 1 · Redis Working</span>
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="font-mono text-sm font-semibold text-gray-900 tabular-nums dark:text-white">
              {formatTtlVi(overview?.tier1_working.redis_ttl_seconds ?? 0)}
            </span>
            <span className="font-mono text-[11px] text-gray-500 tabular-nums dark:text-white/45">
              Debounce {debounce.turns}/{debounce.max_turns}
            </span>
          </div>
        </div>

        <div className="px-5 py-3">
          <div className="flex items-center gap-1.5 text-[11px] text-gray-500 dark:text-white/45">
            <FiSliders className="h-3.5 w-3.5" />
            <span>Tầng 2 · Member Persona</span>
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span
              className={`font-mono text-sm font-semibold tabular-nums ${
                livePersonaTokens > maxTokens
                  ? "text-amber-600 dark:text-amber-400"
                  : "text-gray-900 dark:text-white"
              }`}
            >
              {livePersonaTokens} / {maxTokens} tokens
            </span>
            <span className="font-mono text-[11px] text-gray-500 dark:text-white/45">
              v{overview?.tier2_persona.version ?? 0}
            </span>
          </div>
        </div>

        <div className="px-5 py-3">
          <div className="flex items-center gap-1.5 text-[11px] text-gray-500 dark:text-white/45">
            <FiLayers className="h-3.5 w-3.5" />
            <span>Tầng 3 · Semantic Facts</span>
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="font-mono text-sm font-semibold text-gray-900 tabular-nums dark:text-white">
              {overview?.stats.active_facts ?? 0} hoạt động
            </span>
            <span className="font-mono text-[11px] text-gray-500 tabular-nums dark:text-white/45">
              Tổng {overview?.stats.total_facts ?? 0} mục
            </span>
          </div>
        </div>

        <div className="px-5 py-3">
          <div className="flex items-center gap-1.5 text-[11px] text-gray-500 dark:text-white/45">
            <FiDatabase className="h-3.5 w-3.5" />
            <span>Vector Index (pgvector)</span>
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="font-mono text-sm font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
              {overview?.stats.embedded_facts ?? 0}/{overview?.stats.total_facts ?? 0} nhúng
            </span>
            <span className="font-mono text-[11px] text-gray-500 dark:text-white/45">
              1536 dims
            </span>
          </div>
        </div>
      </div>

      {/* 3-Tier Hairline Workspace */}
      {isLoading && !overview ? (
        <div className="flex flex-1 items-center justify-center text-xs text-gray-500 dark:text-white/45">
          Đang tải dữ liệu Bộ nhớ dùng chung từ PostgreSQL & Redis...
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-gray-200 lg:grid-cols-12 lg:divide-x lg:divide-y-0 dark:divide-white/10">
          {/* TIER 1: REDIS WORKING MEMORY */}
          <section className="flex min-h-0 flex-col overflow-hidden bg-white lg:col-span-4 dark:bg-[#050505]">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-gray-200 px-5 py-3 dark:border-white/10">
              <div>
                <h2 className="text-xs font-semibold text-gray-900 dark:text-white">
                  Tầng 1 · Working Memory
                </h2>
                <p className="mt-0.5 text-[11px] text-gray-500 dark:text-white/45">
                  Hội thoại gần nhất trong namespace{" "}
                  <span className="font-mono">{namespace}</span>
                </p>
              </div>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleClearWorkingCache()}
                className="inline-flex items-center gap-1 rounded-md border border-gray-200 bg-white px-2.5 py-1 text-[11px] font-medium text-gray-600 transition hover:border-gray-400 hover:text-gray-900 disabled:opacity-50 dark:border-white/12 dark:bg-[#111114] dark:text-white/65 dark:hover:border-white/30 dark:hover:text-white"
              >
                <FiTrash2 className="h-3 w-3" />
                <span>Xóa cache</span>
              </button>
            </div>

            {/* Debounce Status Bar */}
            <div className="shrink-0 border-b border-gray-200 bg-gray-50/60 px-5 py-2.5 text-[11px] dark:border-white/10 dark:bg-white/[0.02]">
              <div className="flex items-center justify-between text-gray-600 dark:text-white/60">
                <span>Bộ đếm trích xuất (Debounce)</span>
                <span className="font-mono tabular-nums">
                  {debounce.turns} / {debounce.max_turns} lượt
                  {debounce.ttl_seconds > 0 ? ` · TTL ${debounce.ttl_seconds}s` : ""}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-white/10">
                <div
                  className="h-full rounded-full bg-black transition-all dark:bg-primary"
                  style={{
                    width: `${Math.min(100, (debounce.turns / Math.max(1, debounce.max_turns)) * 100)}%`,
                  }}
                />
              </div>
            </div>

            {/* Recent Messages */}
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
              {!overview?.tier1_working.recent_messages.length ? (
                <div className="flex h-full flex-col items-center justify-center py-10 text-center">
                  <FiMessageSquare className="h-5 w-5 text-gray-300 dark:text-white/20" />
                  <p className="mt-2.5 text-xs font-medium text-gray-700 dark:text-white/75">
                    Chưa có tin nhắn gần đây
                  </p>
                  <p className="mt-1 max-w-[260px] text-[11px] leading-relaxed text-gray-500 dark:text-white/45">
                    Hãy trò chuyện với trợ lý trong mục Chat; các lượt trao đổi mới nhất sẽ hiển thị tại đây để trích xuất bộ nhớ.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-gray-200/80 text-xs dark:divide-white/[0.06]">
                  {overview.tier1_working.recent_messages.map((msg) => (
                    <div key={msg.id} className="py-3 first:pt-0">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-gray-500 dark:text-white/45">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded px-1.5 py-0.2 font-medium ${
                              msg.role === "user"
                                ? "bg-gray-100 text-gray-800 dark:bg-white/10 dark:text-white/85"
                                : "bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300"
                            }`}
                          >
                            {msg.role === "user" ? "Thành viên" : msg.bot_id}
                          </span>
                          {msg.role === "user" ? (
                            <span className="font-mono text-[10px] opacity-70">
                              → {msg.bot_id}
                            </span>
                          ) : null}
                        </div>
                        <span className="font-mono text-[10px] tabular-nums">
                          {formatDateTimeVi(msg.created_at)}
                        </span>
                      </div>
                      <p className="mt-1.5 line-clamp-3 leading-relaxed text-gray-800 dark:text-white/80">
                        {msg.content}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* TIER 2: STRUCTURED MEMBER PERSONA */}
          <section className="flex min-h-0 flex-col overflow-hidden bg-white lg:col-span-4 dark:bg-[#050505]">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-gray-200 px-5 py-3 dark:border-white/10">
              <div>
                <h2 className="text-xs font-semibold text-gray-900 dark:text-white">
                  Tầng 2 · Member Persona
                </h2>
                <p className="mt-0.5 text-[11px] text-gray-500 dark:text-white/45">
                  Trích xuất gần nhất:{" "}
                  {formatDateTimeVi(overview?.tier2_persona.last_extracted_at)}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="flex rounded-md border border-gray-200 bg-gray-100/70 p-0.5 text-[11px] dark:border-white/10 dark:bg-white/[0.04]">
                  <button
                    type="button"
                    onClick={() => setPersonaMode("form")}
                    className={`rounded px-2 py-0.5 transition ${
                      personaMode === "form"
                        ? "bg-white font-medium text-gray-900 dark:bg-white/12 dark:text-white"
                        : "text-gray-500 dark:text-white/50"
                    }`}
                  >
                    Biểu mẫu
                  </button>
                  <button
                    type="button"
                    onClick={() => setPersonaMode("json")}
                    className={`inline-flex items-center gap-1 rounded px-2 py-0.5 transition ${
                      personaMode === "json"
                        ? "bg-white font-medium text-gray-900 dark:bg-white/12 dark:text-white"
                        : "text-gray-500 dark:text-white/50"
                    }`}
                  >
                    <FiCode className="h-3 w-3" />
                    <span>JSON</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 text-xs">
              {personaMode === "form" ? (
                <div className="space-y-3.5">
                  <label className="block space-y-1">
                    <span className="font-medium text-gray-700 dark:text-white/75">
                      Cách xưng hô ưa thích (address_style)
                    </span>
                    <input
                      type="text"
                      value={addressStyle}
                      onChange={(e) => setAddressStyle(e.target.value)}
                      placeholder={
                        namespace === "ceo_private"
                          ? "VD: em / Sếp hoặc con / Sếp"
                          : "VD: mình / bạn hoặc em / anh-chị"
                      }
                      className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 placeholder:text-gray-400 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#111114] dark:text-white dark:placeholder:text-white/30 dark:focus:border-primary"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="font-medium text-gray-700 dark:text-white/75">
                      Giọng điệu mong muốn (preferred_tone)
                    </span>
                    <input
                      type="text"
                      value={preferredTone}
                      onChange={(e) => setPreferredTone(e.target.value)}
                      placeholder="VD: súc tích, đi thẳng vào kết luận, dựa trên số liệu thật"
                      className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 placeholder:text-gray-400 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#111114] dark:text-white dark:placeholder:text-white/30 dark:focus:border-primary"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="font-medium text-gray-700 dark:text-white/75">
                      Gu trình bày câu trả lời (format_preference)
                    </span>
                    <input
                      type="text"
                      value={formatPreference}
                      onChange={(e) => setFormatPreference(e.target.value)}
                      placeholder="VD: bảng Markdown đối chiếu trước, diễn giải ngắn gọn sau"
                      className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 placeholder:text-gray-400 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#111114] dark:text-white dark:placeholder:text-white/30 dark:focus:border-primary"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="font-medium text-gray-700 dark:text-white/75">
                      Trọng tâm vai trò & mảng phụ trách (role_focus)
                    </span>
                    <input
                      type="text"
                      value={roleFocus}
                      onChange={(e) => setRoleFocus(e.target.value)}
                      placeholder="VD: Đẩy mạnh E-commerce TikTok Shop & theo dõi doanh thu OMS"
                      className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 placeholder:text-gray-400 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#111114] dark:text-white dark:placeholder:text-white/30 dark:focus:border-primary"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="font-medium text-gray-700 dark:text-white/75">
                      Ghi chú riêng cho trợ lý (custom_notes)
                    </span>
                    <textarea
                      rows={3}
                      value={customNotes}
                      onChange={(e) => setCustomNotes(e.target.value)}
                      placeholder="VD: Không cần viết kế hoạch 30–90 ngày trừ khi yêu cầu cụ thể."
                      className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs leading-relaxed text-gray-900 placeholder:text-gray-400 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#111114] dark:text-white dark:placeholder:text-white/30 dark:focus:border-primary"
                    />
                  </label>
                </div>
              ) : (
                <pre className="overflow-x-auto rounded-xl border border-gray-200 bg-gray-50/80 p-4 font-mono text-xs leading-relaxed text-gray-800 dark:border-white/10 dark:bg-[#0d0d11] dark:text-white/85">
                  {JSON.stringify(currentPersonaDraft, null, 2)}
                </pre>
              )}

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-gray-200 pt-3.5 dark:border-white/10">
                <div className="flex items-center gap-1.5 text-[11px] text-gray-500 dark:text-white/45">
                  <FiShield className="h-3.5 w-3.5" />
                  <span>
                    {namespace === "ceo_private"
                      ? "Cô lập riêng Prototype-5"
                      : "Đồng bộ tự động P1 → P4"}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={!isPersonaDirty || busyAction !== null}
                  onClick={() => void handleSavePersona()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-black px-3 text-xs font-medium text-white transition hover:bg-black/85 disabled:opacity-45 dark:bg-primary dark:text-black dark:hover:bg-primary/90"
                >
                  <FiSave className="h-3.5 w-3.5" />
                  <span>
                    {busyAction === "save_persona" ? "Đang lưu..." : "Lưu Persona"}
                  </span>
                </button>
              </div>
            </div>
          </section>

          {/* TIER 3: SEMANTIC FACTS (PGVECTOR 1536D) */}
          <section className="flex min-h-0 flex-col overflow-hidden bg-white lg:col-span-4 dark:bg-[#050505]">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-gray-200 px-5 py-3 dark:border-white/10">
              <div>
                <h2 className="text-xs font-semibold text-gray-900 dark:text-white">
                  Tầng 3 · Semantic Facts
                </h2>
                <p className="mt-0.5 text-[11px] text-gray-500 dark:text-white/45">
                  Lưu thật trong PostgreSQL + vector 1536d chống trùng lặp
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingFact(null);
                  setFactModalOpen(true);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-black px-2.5 py-1.5 text-[11px] font-medium text-white transition hover:bg-black/85 dark:bg-primary dark:text-black dark:hover:bg-primary/90"
              >
                <FiPlus className="h-3.5 w-3.5" />
                <span>Thêm ghi nhớ</span>
              </button>
            </div>

            {/* Category Filter Strip */}
            <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-gray-200 px-4 py-2 text-[11px] dark:border-white/10">
              <button
                type="button"
                onClick={() => setCategoryFilter("all")}
                className={`shrink-0 rounded-md px-2 py-1 transition ${
                  categoryFilter === "all"
                    ? "bg-black font-medium text-white dark:bg-primary dark:text-black"
                    : "text-gray-600 hover:bg-gray-100 dark:text-white/55 dark:hover:bg-white/[0.06]"
                }`}
              >
                Tất cả ({overview?.tier3_facts.length ?? 0})
              </button>
              {(
                Object.entries(MEMORY_CATEGORY_LABELS) as Array<
                  [ApiMemoryCategory, string]
                >
              ).map(([cat, label]) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`shrink-0 rounded-md px-2 py-1 transition ${
                    categoryFilter === cat
                      ? "bg-black font-medium text-white dark:bg-primary dark:text-black"
                      : "text-gray-600 hover:bg-gray-100 dark:text-white/55 dark:hover:bg-white/[0.06]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Facts List */}
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
              {visibleFacts.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center py-10 text-center">
                  <FiCpu className="h-5 w-5 text-gray-300 dark:text-white/20" />
                  <p className="mt-2.5 text-xs font-medium text-gray-700 dark:text-white/75">
                    Chưa có ghi nhớ dài hạn nào
                  </p>
                  <p className="mt-1 max-w-[260px] text-[11px] leading-relaxed text-gray-500 dark:text-white/45">
                    Bạn có thể bấm &ldquo;Thêm ghi nhớ&rdquo; thủ công hoặc bấm &ldquo;Trích xuất ngay&rdquo; để AI tự tổng hợp từ lịch sử trò chuyện.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-gray-200/80 text-xs dark:divide-white/[0.06]">
                  {visibleFacts.map((fact) => (
                    <div
                      key={fact.id}
                      className={`space-y-2 py-3.5 first:pt-0 transition ${
                        fact.is_active ? "" : "opacity-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded border border-gray-200 bg-gray-50 px-1.5 py-0.2 font-medium text-gray-700 dark:border-white/10 dark:bg-white/[0.05] dark:text-white/75">
                            {MEMORY_CATEGORY_LABELS[fact.category] ?? fact.category}
                          </span>
                          <span className="text-gray-500 dark:text-white/45">
                            {MEMORY_SCOPE_LABELS[fact.access_scope] ?? fact.access_scope}
                          </span>
                          <span className="font-mono text-[10px] text-gray-400 tabular-nums dark:text-white/40">
                            · {Math.round(fact.confidence * 100)}%
                          </span>
                          {fact.has_embedding ? (
                            <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
                              · 1536d
                            </span>
                          ) : null}
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={fact.is_active}
                            title={fact.is_active ? "Tạm tắt ghi nhớ này" : "Bật lại ghi nhớ này"}
                            disabled={busyAction === `toggle:${fact.id}`}
                            onClick={() => void handleToggleFactActive(fact)}
                            className={`relative mr-1 inline-flex h-4 w-7 items-center rounded-full transition ${
                              fact.is_active
                                ? "bg-black dark:bg-primary"
                                : "bg-gray-200 dark:bg-white/15"
                            }`}
                          >
                            <span
                              className={`inline-block h-2.5 w-2.5 transform rounded-full bg-white transition dark:bg-black ${
                                fact.is_active ? "translate-x-3.5" : "translate-x-0.5"
                              }`}
                            />
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setEditingFact(fact);
                              setFactModalOpen(true);
                            }}
                            aria-label="Sửa ghi nhớ"
                            className="rounded p-1 text-gray-400 transition hover:bg-gray-100 hover:text-gray-900 dark:text-white/45 dark:hover:bg-white/10 dark:hover:text-white"
                          >
                            <FiEdit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busyAction === `delete:${fact.id}`}
                            onClick={() => void handleDeleteFact(fact)}
                            aria-label="Xóa ghi nhớ"
                            className="rounded p-1 text-gray-400 transition hover:bg-rose-50 hover:text-rose-600 dark:text-white/45 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                          >
                            <FiTrash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <p className="leading-relaxed text-gray-800 dark:text-white/85">
                        {fact.fact_text}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      <MemoryFactModal
        isOpen={factModalOpen}
        initialFact={editingFact}
        namespace={namespace}
        isSubmitting={busyAction === "save_fact"}
        onClose={() => {
          setFactModalOpen(false);
          setEditingFact(null);
        }}
        onSubmit={handleSubmitFactModal}
      />
    </div>
  );
}
