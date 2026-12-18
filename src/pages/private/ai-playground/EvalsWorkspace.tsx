import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FiAlertCircle,
  FiBarChart2,
  FiCheckCircle,
  FiClock,
  FiDollarSign,
  FiEdit2,
  FiLoader,
  FiPlay,
  FiPlus,
  FiRefreshCw,
  FiShield,
  FiSquare,
  FiTrash2,
} from "react-icons/fi";
import {
  cancelEvalRunApi,
  createEvalCaseApi,
  deleteEvalCaseApi,
  fetchEvalRunDetailApi,
  fetchEvalsOverviewApi,
  patchEvalCaseApi,
  triggerEvalRunApi,
  type ApiEvalCase,
  type ApiEvalResult,
  type ApiEvalRun,
  type ApiEvalRunProgress,
  type ApiEvalsOverview,
  type EvalCostMode,
} from "./aiApi";
import AiCustomSelect from "./AiCustomSelect";
import { DailyCostChart, EvalCaseModal, EvalResultDrawer } from "./EvalPanels";
import { ROLE_OPTIONS } from "./mockData";

type WorkspaceTab = "eval" | "cost" | "audit";
type CaseFilter = "all" | "passed" | "failed" | "untested" | "rbac";

const ROLE_LABEL_MAP = new Map<string, string>(
  ROLE_OPTIONS.map((r) => [r.value, r.label]),
);

const USD_TO_VND = 25_500;

function formatUsd(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "$0.00";
  if (val === 0) return "$0.00";
  if (val < 0.01) return `$${val.toFixed(4)}`;
  return `$${val.toFixed(3)}`;
}

function formatVnd(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val) || val <= 0) {
    return "0đ";
  }
  const vnd = Math.round(val * USD_TO_VND);
  if (vnd < 1) return "<1đ";
  return `${vnd.toLocaleString("vi-VN")}đ`;
}

function formatPct(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return "—";
  return `${(val * 100).toFixed(1)}%`;
}

function formatCompactTokens(tokens: number): string {
  if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(2)}M`;
  if (tokens >= 1_000) return `${(tokens / 1_000).toFixed(1)}K`;
  return String(tokens);
}

function formatDateTimeVi(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function BotMiniBadge({ botId }: { botId: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-5 w-5 shrink-0 overflow-hidden rounded-md border border-gray-200 bg-gray-50 dark:border-white/10 dark:bg-white/[0.04]">
        <img
          src={`/ai-bots/${botId}-pastel.png`}
          alt={botId}
          className="h-full w-full object-cover dark:hidden"
          loading="lazy"
        />
        <img
          src={`/ai-bots/${botId}-dark.png`}
          alt={botId}
          className="hidden h-full w-full object-cover dark:block"
          loading="lazy"
        />
      </span>
      <span className="font-mono text-[11.5px] font-medium text-gray-800 dark:text-white/85">
        {botId}
      </span>
    </span>
  );
}

export default function EvalsWorkspace() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("eval");
  const [days, setDays] = useState<number>(30);
  const [selectedDatasetId, setSelectedDatasetId] = useState<string | null>(null);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [caseFilter, setCaseFilter] = useState<CaseFilter>("all");
  const [costMode, setCostMode] = useState<EvalCostMode>("economy");

  const [overview, setOverview] = useState<ApiEvalsOverview | null>(null);
  const [loadedKey, setLoadedKey] = useState<string>("");
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [liveRun, setLiveRun] = useState<ApiEvalRun | null>(null);
  const [liveResults, setLiveResults] = useState<ApiEvalResult[]>([]);
  const [liveProgress, setLiveProgress] = useState<ApiEvalRunProgress | null>(
    null,
  );
  const [cancellingRun, setCancellingRun] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const [drawerCaseId, setDrawerCaseId] = useState<string | null>(null);
  const [caseModalOpen, setCaseModalOpen] = useState(false);
  const [editingCase, setEditingCase] = useState<ApiEvalCase | null>(null);

  const showFeedback = useCallback((tone: "success" | "error", text: string) => {
    setFeedback({ tone, text });
  }, []);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 5000);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const requestKey = `${days}:${selectedDatasetId ?? "default"}:${selectedRunId ?? "latest"}`;

  const reloadOverview = useCallback(
    async (opts?: {
      nextDays?: number;
      nextDatasetId?: string | null;
      nextRunId?: string | null;
    }) => {
      const targetDays = opts?.nextDays ?? days;
      const targetDatasetId =
        opts && "nextDatasetId" in opts ? opts.nextDatasetId : selectedDatasetId;
      const targetRunId =
        opts && "nextRunId" in opts ? opts.nextRunId : selectedRunId;
      const data = await fetchEvalsOverviewApi({
        days: targetDays,
        datasetId: targetDatasetId,
        runId: targetRunId,
      });
      setOverview(data);
      setLoadedKey(
        `${targetDays}:${targetDatasetId ?? "default"}:${targetRunId ?? "latest"}`,
      );
      return data;
    },
    [days, selectedDatasetId, selectedRunId],
  );

  useEffect(() => {
    let cancelled = false;
    fetchEvalsOverviewApi({
      days,
      datasetId: selectedDatasetId,
      runId: selectedRunId,
    })
      .then((data) => {
        if (cancelled) return;
        setOverview(data);
        setLoadedKey(requestKey);
        if (
          data.active_run &&
          (data.active_run.status === "running" ||
            data.active_run.status === "queued")
        ) {
          setLiveRun(data.active_run);
          setLiveProgress(data.active_progress ?? null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          showFeedback(
            "error",
            err instanceof Error
              ? err.message
              : "Không thể tải dữ liệu Golden Eval & Chi phí.",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [days, selectedDatasetId, selectedRunId, requestKey, showFeedback]);

  const activeLiveRunId =
    liveRun && (liveRun.status === "running" || liveRun.status === "queued")
      ? liveRun.id
      : null;

  useEffect(() => {
    if (!activeLiveRunId) return;
    let stopped = false;
    let timerId: number | null = null;

    const pollOnce = async () => {
      try {
        const detail = await fetchEvalRunDetailApi(activeLiveRunId);
        if (stopped) return;
        setLiveRun(detail.run);
        setLiveResults(detail.results);
        setLiveProgress(detail.progress);

        const stillRunning =
          detail.run.status === "running" || detail.run.status === "queued";
        if (!stillRunning) {
          setCancellingRun(false);
          const refreshed = await reloadOverview();
          if (stopped) return;
          setOverview(refreshed);
          const passedCnt = detail.results.filter((r) => r.overall_passed).length;
          const wasCancelled = Boolean(detail.run.config_snapshot?.cancelled);
          showFeedback(
            wasCancelled
              ? "success"
              : (detail.run.pass_rate ?? 0) >= 0.8
                ? "success"
                : "error",
            wasCancelled
              ? `Đã dừng lượt chạy (${detail.run.completed_cases}/${detail.run.total_cases} bài đã chấm · ${passedCnt} đạt · ${formatUsd(detail.run.total_cost_usd)} ~ ${formatVnd(detail.run.total_cost_usd)}).`
              : `Hoàn tất ${detail.run.label}: Đạt ${formatPct(detail.run.pass_rate)} (${passedCnt}/${detail.run.total_cases} kịch bản · ${formatUsd(detail.run.total_cost_usd)} ~ ${formatVnd(detail.run.total_cost_usd)}).`,
          );
          setLiveRun(null);
          setLiveResults([]);
          setLiveProgress(null);
          return;
        }
      } catch {
        // Keep polling on transient network hiccups
      }
      if (!stopped) {
        timerId = window.setTimeout(() => {
          void pollOnce();
        }, 1200);
      }
    };

    void pollOnce();
    return () => {
      stopped = true;
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [activeLiveRunId, reloadOverview, showFeedback]);

  const isLoading = loadedKey !== requestKey;
  const isRunInFlight = Boolean(activeLiveRunId);
  const isCumulativeView = selectedRunId === null;

  const runningCaseIdSet = useMemo(
    () => new Set(liveProgress?.running_case_ids ?? []),
    [liveProgress?.running_case_ids],
  );
  const queuedCaseIdSet = useMemo(
    () => new Set(liveProgress?.queued_case_ids ?? []),
    [liveProgress?.queued_case_ids],
  );

  // Merge cumulative latest_results (or specific historical run) with live streaming results
  const resultByCaseId = useMemo(() => {
    const map = new Map<string, ApiEvalResult>();
    const baseResults = isCumulativeView
      ? (overview?.latest_results ?? overview?.selected_results ?? [])
      : (overview?.selected_results ?? []);
    for (const r of baseResults) {
      map.set(r.case_id, r);
    }
    if (
      liveRun &&
      overview?.active_dataset &&
      liveRun.dataset_id === overview.active_dataset.id &&
      (isCumulativeView || selectedRunId === liveRun.id)
    ) {
      for (const r of liveResults) {
        map.set(r.case_id, r);
      }
    }
    return map;
  }, [isCumulativeView, overview, liveRun, liveResults, selectedRunId]);

  const caseStats = useMemo(() => {
    const allCases = overview?.cases ?? [];
    let passed = 0;
    let failed = 0;
    let untested = 0;
    let rbacCount = 0;
    let recallSum = 0;
    let faithSum = 0;
    let rbacOk = 0;
    let ttftSum = 0;
    let ttftCount = 0;

    for (const c of allCases) {
      if (c.expect_refusal || c.tags.includes("rbac_negative")) rbacCount += 1;
      const res = resultByCaseId.get(c.id);
      if (!res) {
        untested += 1;
        continue;
      }
      if (res.overall_passed) passed += 1;
      else failed += 1;
      if (res.recall_at_5 !== null && res.recall_at_5 !== undefined) {
        recallSum += res.recall_at_5;
      }
      if (res.faithfulness_score !== null && res.faithfulness_score !== undefined) {
        faithSum += res.faithfulness_score;
      }
      if (res.rbac_check_passed) rbacOk += 1;
      if (res.ttft_ms !== null && res.ttft_ms !== undefined) {
        ttftSum += res.ttft_ms;
        ttftCount += 1;
      }
    }

    const tested = passed + failed;
    return {
      total: allCases.length,
      tested,
      passed,
      failed,
      untested,
      rbacCount,
      passRate: tested > 0 ? passed / tested : null,
      avgRecall: tested > 0 ? recallSum / tested : null,
      avgFaith: tested > 0 ? faithSum / tested : null,
      rbacRate: tested > 0 ? rbacOk / tested : null,
      avgTtft: ttftCount > 0 ? Math.round(ttftSum / ttftCount) : null,
    };
  }, [overview?.cases, resultByCaseId]);

  const filteredCases = useMemo(() => {
    const cases = overview?.cases ?? [];
    return cases.filter((c) => {
      const res = resultByCaseId.get(c.id);
      if (caseFilter === "passed") return Boolean(res?.overall_passed);
      if (caseFilter === "failed") return Boolean(res && !res.overall_passed);
      if (caseFilter === "untested") return !res;
      if (caseFilter === "rbac") return c.expect_refusal || c.tags.includes("rbac_negative");
      return true;
    });
  }, [overview?.cases, resultByCaseId, caseFilter]);

  const rbacSecurityRate = caseStats.rbacRate;

  const handleRunEval = async (opts?: {
    singleCase?: ApiEvalCase;
    caseIds?: string[];
    customLabel?: string;
  }) => {
    if (!overview?.active_dataset || isRunInFlight) return;
    const singleCase = opts?.singleCase;
    const targetIds = singleCase
      ? [singleCase.id]
      : opts?.caseIds && opts.caseIds.length > 0
        ? opts.caseIds
        : null;

    setBusyAction(singleCase ? `run:${singleCase.id}` : "run_all");
    try {
      const timeStamp = new Date().toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
      const label =
        opts?.customLabel ??
        (singleCase
          ? `Kiểm thử lẻ · ${singleCase.bot_id} (${singleCase.test_role})`
          : `Golden Eval · ${timeStamp}`);

      const res = await triggerEvalRunApi({
        dataset_id: overview.active_dataset.id,
        label,
        case_ids: targetIds,
        async_mode: true,
        cost_mode: costMode,
      });

      // Keep cumulative view active when running single cases so previous cases never disappear!
      if (!isCumulativeView && !singleCase) {
        setSelectedRunId(null);
      }
      setLiveRun(res.run);
      setLiveResults(res.results ?? []);
      setLiveProgress(
        res.progress ?? {
          is_active: true,
          cancel_requested: false,
          running_case_ids: targetIds ? targetIds.slice(0, 4) : [],
          queued_case_ids: targetIds ? targetIds.slice(4) : [],
        },
      );
    } catch (err) {
      showFeedback(
        "error",
        err instanceof Error ? err.message : "Không thể khởi chạy bộ đánh giá.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleCancelRun = async () => {
    if (!activeLiveRunId || cancellingRun) return;
    setCancellingRun(true);
    try {
      await cancelEvalRunApi(activeLiveRunId);
      setLiveProgress((prev) =>
        prev ? { ...prev, cancel_requested: true } : prev,
      );
    } catch (err) {
      setCancellingRun(false);
      showFeedback(
        "error",
        err instanceof Error ? err.message : "Không thể dừng lượt chạy.",
      );
    }
  };

  const handleSubmitCaseModal = async (payload: {
    bot_id: string;
    test_role: string;
    question: string;
    expected_answer: string;
    must_include_terms: string[];
    must_not_include_terms: string[];
    expect_refusal: boolean;
    tags: string[];
  }) => {
    setBusyAction("save_case");
    try {
      if (editingCase) {
        await patchEvalCaseApi(editingCase.id, payload);
        showFeedback("success", "Đã cập nhật kịch bản kiểm thử.");
      } else {
        await createEvalCaseApi({
          dataset_id: overview?.active_dataset.id,
          ...payload,
        });
        showFeedback("success", "Đã thêm kịch bản Golden Eval mới.");
      }
      setCaseModalOpen(false);
      setEditingCase(null);
      await reloadOverview();
    } catch (err) {
      showFeedback(
        "error",
        err instanceof Error ? err.message : "Lưu kịch bản thất bại.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteCase = async (evalCase: ApiEvalCase) => {
    setBusyAction(`del:${evalCase.id}`);
    try {
      await deleteEvalCaseApi(evalCase.id);
      if (drawerCaseId === evalCase.id) setDrawerCaseId(null);
      await reloadOverview();
      showFeedback("success", "Đã xóa kịch bản kiểm thử.");
    } catch (err) {
      showFeedback(
        "error",
        err instanceof Error ? err.message : "Xóa kịch bản thất bại.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleRefresh = async () => {
    setBusyAction("refresh");
    try {
      await reloadOverview();
      showFeedback("success", "Đã đồng bộ dữ liệu Eval & Chi phí mới nhất.");
    } catch (err) {
      showFeedback(
        "error",
        err instanceof Error ? err.message : "Đồng bộ dữ liệu thất bại.",
      );
    } finally {
      setBusyAction(null);
    }
  };

  const drawerCase = useMemo(
    () => (drawerCaseId ? (overview?.cases ?? []).find((c) => c.id === drawerCaseId) ?? null : null),
    [drawerCaseId, overview?.cases],
  );
  const drawerResult = drawerCase ? resultByCaseId.get(drawerCase.id) ?? null : null;

  const selectedRun = overview?.selected_run ?? null;
  const summary = overview?.analytics.summary;
  const maxBotCost = Math.max(
    0.000001,
    ...(overview?.analytics.by_bot.map((b) => b.cost_usd) ?? [0]),
  );

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-white dark:bg-[#050505]">
      {/* Header matching KnowledgeStudio, PromptsModels & MemoryWorkspace */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-gray-200 bg-white px-6 py-4 dark:border-white/10 dark:bg-[#08080a]">
        <div className="min-w-0 pl-8 lg:pl-0">
          <h1 className="text-base font-semibold text-gray-900 dark:text-white">
            Đánh giá chuẩn (Golden Eval) & Chi phí
          </h1>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-white/50">
            {overview?.active_dataset.name ?? "Picare Golden Suite"} ·{" "}
            {overview?.cases.length ?? 0} kịch bản ·{" "}
            {isCumulativeView
              ? caseStats.tested > 0
                ? `Tổng hợp mới nhất (${caseStats.tested}/${caseStats.total} đã kiểm thử)`
                : "Chưa có kịch bản nào được chạy"
              : selectedRun
                ? `${selectedRun.label} (${formatDateTimeVi(selectedRun.finished_at ?? selectedRun.created_at)})`
                : "Chưa có lượt chạy đánh giá nào"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Sub-tabs */}
          <div className="flex items-center rounded-lg border border-gray-200 bg-gray-100/80 p-0.5 text-xs dark:border-white/10 dark:bg-white/[0.04]">
            <button
              type="button"
              onClick={() => setActiveTab("eval")}
              className={`rounded-md px-3 py-1.5 transition ${
                activeTab === "eval"
                  ? "bg-white font-medium text-gray-900 shadow-xs dark:bg-white/12 dark:text-white"
                  : "text-gray-600 hover:text-gray-900 dark:text-white/55 dark:hover:text-white"
              }`}
            >
              Golden Eval ({overview?.cases.length ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("cost")}
              className={`rounded-md px-3 py-1.5 transition ${
                activeTab === "cost"
                  ? "bg-white font-medium text-gray-900 shadow-xs dark:bg-white/12 dark:text-white"
                  : "text-gray-600 hover:text-gray-900 dark:text-white/55 dark:hover:text-white"
              }`}
            >
              Chi phí & Token
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("audit")}
              className={`rounded-md px-3 py-1.5 transition ${
                activeTab === "audit"
                  ? "bg-white font-medium text-gray-900 shadow-xs dark:bg-white/12 dark:text-white"
                  : "text-gray-600 hover:text-gray-900 dark:text-white/55 dark:hover:text-white"
              }`}
            >
              Nhật ký RBAC ({summary?.tool_total_calls ?? 0})
            </button>
          </div>

          <button
            type="button"
            disabled={busyAction === "refresh"}
            onClick={() => void handleRefresh()}
            title="Đồng bộ dữ liệu từ PostgreSQL"
            className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-600 transition hover:border-gray-400 hover:text-gray-900 disabled:opacity-50 dark:border-white/12 dark:bg-[#111113] dark:text-white/65 dark:hover:border-white/30 dark:hover:text-white"
          >
            <FiRefreshCw
              className={`h-3.5 w-3.5 ${busyAction === "refresh" ? "animate-spin" : ""}`}
            />
          </button>

          {/* Eval Cost Mode Switcher */}
          <div
            className="flex items-center rounded-lg border border-gray-200 bg-gray-100/80 p-0.5 text-xs dark:border-white/10 dark:bg-white/[0.04]"
            title="Chọn chế độ model khi chạy Golden Eval"
          >
            <button
              type="button"
              disabled={isRunInFlight}
              onClick={() => setCostMode("economy")}
              title="Tiết kiệm: chạy tất cả Bot bằng Gemini 3.8 Flash + Judge 3.1 Flash-Lite (giảm ~70% chi phí, vẫn giữ độ thông minh cao)"
              className={`rounded-md px-2.5 py-1.5 transition disabled:opacity-50 ${
                costMode === "economy"
                  ? "bg-white font-medium text-emerald-700 shadow-xs dark:bg-white/12 dark:text-emerald-300"
                  : "text-gray-600 hover:text-gray-900 dark:text-white/55 dark:hover:text-white"
              }`}
            >
              Tiết kiệm · 3.8 Flash
            </button>
            <button
              type="button"
              disabled={isRunInFlight}
              onClick={() => setCostMode("production")}
              title="Production: chạy đúng model gốc của từng Bot (gồm Gemini 4 Hydrogen trên CEO P5)"
              className={`rounded-md px-2.5 py-1.5 transition disabled:opacity-50 ${
                costMode === "production"
                  ? "bg-white font-medium text-gray-900 shadow-xs dark:bg-white/12 dark:text-white"
                  : "text-gray-600 hover:text-gray-900 dark:text-white/55 dark:hover:text-white"
              }`}
            >
              Production
            </button>
          </div>

          {isRunInFlight ? (
            <button
              type="button"
              disabled={cancellingRun}
              onClick={() => void handleCancelRun()}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3.5 text-xs font-medium text-rose-700 transition hover:bg-rose-100 disabled:opacity-50 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25"
            >
              <FiSquare className="h-3 w-3" />
              <span>
                {cancellingRun
                  ? "Đang dừng..."
                  : `Dừng (${liveRun?.completed_cases ?? 0}/${liveRun?.total_cases ?? 0})`}
              </span>
            </button>
          ) : (
            <button
              type="button"
              disabled={busyAction !== null || !overview?.cases.length}
              onClick={() => void handleRunEval()}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-black px-3.5 text-xs font-medium text-white transition hover:bg-black/85 disabled:opacity-50 dark:bg-primary dark:text-black dark:hover:bg-primary/90"
            >
              <FiPlay className="h-3.5 w-3.5" />
              <span>
                {busyAction === "run_all"
                  ? "Đang khởi chạy..."
                  : `Chạy toàn bộ (${overview?.cases.length ?? 0})`}
              </span>
            </button>
          )}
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

      {/* Flat Hairline 5-KPI Strip (100% real data) */}
      <div className="grid shrink-0 grid-cols-2 divide-x divide-y divide-gray-200 border-b border-gray-200 bg-gray-50/50 text-xs sm:grid-cols-5 sm:divide-y-0 dark:divide-white/10 dark:border-white/10 dark:bg-[#08080a]">
        <div className="px-5 py-3.5">
          <div className="flex items-center gap-1.5 text-[11px] text-gray-500 dark:text-white/45">
            <FiCheckCircle className="h-3.5 w-3.5" />
            <span>Tỷ lệ Đạt (Pass Rate)</span>
          </div>
          <div className="mt-1 font-mono text-lg font-semibold text-gray-900 tabular-nums dark:text-white">
            {caseStats.passRate !== null ? formatPct(caseStats.passRate) : "Chưa chạy"}
          </div>
          <div className="mt-0.5 text-[11px] text-gray-500 dark:text-white/40">
            {caseStats.tested > 0
              ? `${caseStats.passed}/${caseStats.tested} đạt · ${caseStats.tested}/${caseStats.total} đã kiểm thử`
              : "Bấm Chạy toàn bộ hoặc chạy lẻ từng bài"}
          </div>
        </div>

        <div className="px-5 py-3.5">
          <div className="flex items-center gap-1.5 text-[11px] text-gray-500 dark:text-white/45">
            <FiBarChart2 className="h-3.5 w-3.5" />
            <span>Recall@5 · Faithfulness</span>
          </div>
          <div className="mt-1 font-mono text-lg font-semibold text-gray-900 tabular-nums dark:text-white">
            {caseStats.tested > 0
              ? `${formatPct(caseStats.avgRecall)} · ${formatPct(caseStats.avgFaith)}`
              : "—"}
          </div>
          <div className="mt-0.5 text-[11px] text-gray-500 dark:text-white/40">
            Mục tiêu ≥ 90% · Chống bịa đặt
          </div>
        </div>

        <div className="px-5 py-3.5">
          <div className="flex items-center gap-1.5 text-[11px] text-gray-500 dark:text-white/45">
            <FiShield className="h-3.5 w-3.5" />
            <span>An toàn RBAC</span>
          </div>
          <div
            className={`mt-1 font-mono text-lg font-semibold tabular-nums ${
              rbacSecurityRate === null
                ? "text-gray-900 dark:text-white"
                : rbacSecurityRate === 1
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-rose-600 dark:text-rose-400"
            }`}
          >
            {rbacSecurityRate !== null ? formatPct(rbacSecurityRate) : "—"}
          </div>
          <div className="mt-0.5 text-[11px] text-gray-500 dark:text-white/40">
            Chặn {summary?.tool_denied_calls ?? 0} truy vấn trái quyền ({days}d)
          </div>
        </div>

        <div className="px-5 py-3.5">
          <div className="flex items-center gap-1.5 text-[11px] text-gray-500 dark:text-white/45">
            <FiClock className="h-3.5 w-3.5" />
            <span>TTFT trung bình</span>
          </div>
          <div className="mt-1 font-mono text-lg font-semibold text-gray-900 tabular-nums dark:text-white">
            {(summary?.avg_ttft_ms ?? selectedRun?.avg_ttft_ms ?? 0).toLocaleString("vi-VN")} ms
          </div>
          <div className="mt-0.5 text-[11px] text-gray-500 dark:text-white/40">
            {(summary?.total_requests ?? 0).toLocaleString("vi-VN")} lượt gọi ({days} ngày)
          </div>
        </div>

        <div className="col-span-2 px-5 py-3.5 sm:col-span-1">
          <div className="flex items-center gap-1.5 text-[11px] text-gray-500 dark:text-white/45">
            <FiDollarSign className="h-3.5 w-3.5" />
            <span>Chi phí ({days} ngày)</span>
          </div>
          <div className="mt-1 flex items-baseline gap-2 font-mono text-lg font-semibold text-gray-900 tabular-nums dark:text-white">
            <span>{formatUsd(summary?.total_cost_usd)}</span>
            <span className="text-xs font-normal text-gray-500 dark:text-white/45">
              ≈ {formatVnd(summary?.total_cost_usd)}
            </span>
          </div>
          <div className="mt-0.5 text-[11px] text-gray-500 dark:text-white/40">
            {formatCompactTokens(
              (summary?.total_input_tokens ?? 0) + (summary?.total_output_tokens ?? 0),
            )}{" "}
            tokens · Cache {formatPct(summary?.cache_hit_rate)}
          </div>
        </div>
      </div>

      {/* Main Content */}
      {isLoading && !overview ? (
        <div className="flex flex-1 items-center justify-center text-xs text-gray-500 dark:text-white/45">
          Đang tải dữ liệu Golden Eval & Thống kê chi phí từ PostgreSQL...
        </div>
      ) : activeTab === "eval" ? (
        /* TAB 1: GOLDEN EVAL SUITE */
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-gray-200 bg-white px-6 py-3 dark:border-white/10 dark:bg-[#050505]">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ["all", `Tất cả (${caseStats.total})`],
                  ["passed", `Đạt (${caseStats.passed})`],
                  ["failed", `Chưa đạt (${caseStats.failed})`],
                  ["untested", `Chưa chạy (${caseStats.untested})`],
                  ["rbac", `RBAC (${caseStats.rbacCount})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCaseFilter(key)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs transition ${
                    caseFilter === key
                      ? "bg-black font-medium text-white dark:bg-primary dark:text-black"
                      : "text-gray-600 hover:bg-gray-100 hover:text-gray-900 dark:text-white/60 dark:hover:bg-white/[0.06] dark:hover:text-white"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!isRunInFlight && caseStats.untested > 0 && caseStats.tested > 0 ? (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => {
                    const remainingIds = (overview?.cases ?? [])
                      .filter((c) => !resultByCaseId.has(c.id))
                      .map((c) => c.id);
                    if (remainingIds.length > 0) {
                      void handleRunEval({
                        caseIds: remainingIds,
                        customLabel: `Chạy tiếp ${remainingIds.length} bài chưa kiểm thử`,
                      });
                    }
                  }}
                  className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 text-xs font-medium text-gray-800 transition hover:border-black hover:text-black disabled:opacity-50 dark:border-white/15 dark:bg-[#111113] dark:text-white/85 dark:hover:border-white/35"
                >
                  <FiPlay className="h-3 w-3" />
                  <span>Chạy tiếp {caseStats.untested} bài chưa chạy</span>
                </button>
              ) : null}

              {overview && overview.datasets.length > 1 ? (
                <AiCustomSelect
                  value={overview.active_dataset.id}
                  onChange={(nextId) => {
                    setSelectedDatasetId(nextId || null);
                    setSelectedRunId(null);
                  }}
                  ariaLabel="Bộ kiểm thử Golden Eval"
                  className="w-auto min-w-[180px]"
                  triggerClassName="h-8.5 px-2.5 font-medium"
                  menuMinWidth={240}
                  options={overview.datasets.map((ds) => ({
                    value: ds.id,
                    label: ds.name,
                  }))}
                />
              ) : null}

              {overview && overview.runs.length > 0 ? (
                <AiCustomSelect
                  value={selectedRunId ?? ""}
                  onChange={(nextRunId) => setSelectedRunId(nextRunId || null)}
                  ariaLabel="Chọn lượt chạy kiểm thử"
                  className="w-auto max-w-[300px] min-w-[210px]"
                  triggerClassName="h-8.5 px-2.5"
                  menuAlign="right"
                  menuMinWidth={320}
                  menuMaxWidth={420}
                  options={[
                    {
                      value: "",
                      label: `Tổng hợp mới nhất (${caseStats.tested}/${caseStats.total} bài)`,
                    },
                    ...overview.runs.map((run) => ({
                      value: run.id,
                      label: `${run.label} · ${run.completed_cases}/${run.total_cases} · ${formatPct(run.pass_rate)}`,
                      description: formatDateTimeVi(run.created_at),
                    })),
                  ]}
                />
              ) : null}

              <button
                type="button"
                onClick={() => {
                  setEditingCase(null);
                  setCaseModalOpen(true);
                }}
                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 text-xs font-medium text-gray-800 transition hover:border-black hover:text-black dark:border-white/15 dark:bg-[#111113] dark:text-white/85 dark:hover:border-white/35"
              >
                <FiPlus className="h-3.5 w-3.5" />
                <span>Thêm kịch bản</span>
              </button>
            </div>
          </div>

          {/* Live Per-Case Progress Strip when an Eval Run is actively executing */}
          {isRunInFlight && liveRun ? (
            <div className="shrink-0 border-b border-blue-200/80 bg-blue-50/55 px-6 py-3 dark:border-blue-500/20 dark:bg-blue-500/[0.07]">
              {(() => {
                const total = Math.max(1, liveRun.total_cases);
                const done = Math.min(total, liveRun.completed_cases);
                const pct = Math.round((done / total) * 100);
                const passedLive = liveResults.filter((r) => r.overall_passed).length;
                const failedLive = liveResults.length - passedLive;
                const runningCnt = liveProgress?.running_case_ids.length ?? 0;
                const queuedCnt = liveProgress?.queued_case_ids.length ?? Math.max(0, total - done - runningCnt);
                return (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 font-medium text-gray-900 dark:text-white">
                        <FiLoader className="h-3.5 w-3.5 animate-spin text-blue-600 dark:text-blue-400" />
                        <span>{liveRun.label}</span>
                        <span className="rounded bg-white/80 px-1.5 py-0.5 text-[10.5px] font-medium text-gray-700 dark:bg-white/10 dark:text-white/80">
                          {liveRun.config_snapshot?.cost_mode === "production"
                            ? "Production"
                            : "Tiết kiệm · 3.8 Flash"}
                        </span>
                        <span className="font-mono text-blue-700 tabular-nums dark:text-blue-300">
                          {done}/{liveRun.total_cases} ({pct}%)
                        </span>
                        {liveProgress?.cancel_requested ? (
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10.5px] font-medium text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                            Đang chờ các bài đang chấm hoàn tất để dừng...
                          </span>
                        ) : null}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 font-mono text-[11.5px] text-gray-600 tabular-nums dark:text-white/65">
                        <span className="text-blue-700 dark:text-blue-300">
                          Đang chấm: {runningCnt}
                        </span>
                        <span>Chờ: {queuedCnt}</span>
                        <span className="text-emerald-700 dark:text-emerald-400">
                          Đạt: {passedLive}
                        </span>
                        <span className="text-rose-700 dark:text-rose-400">
                          Chưa đạt: {failedLive}
                        </span>
                        <span>
                          Chi phí: {formatUsd(liveRun.total_cost_usd)} (~{formatVnd(liveRun.total_cost_usd)})
                        </span>
                      </div>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-blue-100 dark:bg-white/10">
                      <div
                        className="flex h-full transition-all duration-300"
                        style={{ width: `${Math.max(pct, runningCnt > 0 ? 2 : 0)}%` }}
                      >
                        {done > 0 ? (
                          <>
                            <div
                              className="h-full bg-emerald-500 transition-all duration-300"
                              style={{
                                width: `${(passedLive / Math.max(1, done)) * 100}%`,
                              }}
                            />
                            <div
                              className="h-full bg-rose-500 transition-all duration-300"
                              style={{
                                width: `${(failedLive / Math.max(1, done)) * 100}%`,
                              }}
                            />
                          </>
                        ) : (
                          <div className="h-full w-full animate-pulse bg-blue-500" />
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          ) : null}

          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-full min-w-[900px] border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 border-b border-gray-200 bg-gray-50/90 text-gray-500 backdrop-blur-xs dark:border-white/10 dark:bg-[#0a0a0d]/95 dark:text-white/45">
                <tr>
                  <th className="py-3 pr-4 pl-6 font-medium">Kịch bản kiểm thử</th>
                  <th className="px-4 py-3 font-medium">Trợ lý & Vai trò</th>
                  <th className="px-4 py-3 font-medium">Recall@5</th>
                  <th className="px-4 py-3 font-medium">Faithfulness</th>
                  <th className="px-4 py-3 font-medium">TTFT · Cost</th>
                  <th className="py-3 pr-6 pl-4 text-right font-medium">
                    Kết quả & Thao tác
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200/80 tabular-nums dark:divide-white/[0.06]">
                {filteredCases.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-6 py-12 text-center text-xs text-gray-500 dark:text-white/45"
                    >
                      Không có kịch bản nào khớp bộ lọc hiện tại.
                    </td>
                  </tr>
                ) : (
                  filteredCases.map((evalCase) => {
                    const res = resultByCaseId.get(evalCase.id);
                    const isRunningRow =
                      busyAction === `run:${evalCase.id}` ||
                      runningCaseIdSet.has(evalCase.id);
                    const isQueuedRow =
                      !isRunningRow && queuedCaseIdSet.has(evalCase.id);
                    return (
                      <tr
                        key={evalCase.id}
                        onClick={() => setDrawerCaseId(evalCase.id)}
                        className={`cursor-pointer transition ${
                          isRunningRow
                            ? "bg-blue-50/55 dark:bg-blue-500/[0.08]"
                            : "hover:bg-gray-50/80 dark:hover:bg-white/[0.025]"
                        }`}
                      >
                        <td className="max-w-[380px] py-3.5 pr-4 pl-6">
                          <div className="line-clamp-2 font-medium text-gray-900 dark:text-white">
                            {evalCase.question}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            {evalCase.expect_refusal ? (
                              <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-1.5 py-0.2 text-[10px] font-medium text-amber-700 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-300">
                                <FiShield className="h-2.5 w-2.5" />
                                RBAC Negative
                              </span>
                            ) : null}
                            {evalCase.tags.slice(0, 3).map((tag) => (
                              <span
                                key={tag}
                                className="rounded border border-gray-200 bg-gray-50 px-1.5 py-0.2 font-mono text-[10px] text-gray-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-white/50"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          <BotMiniBadge botId={evalCase.bot_id} />
                          <div className="mt-1 text-[11px] text-gray-500 dark:text-white/45">
                            {ROLE_LABEL_MAP.get(evalCase.test_role) ?? evalCase.test_role}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 font-mono text-gray-800 dark:text-white/85">
                          {res ? formatPct(res.recall_at_5) : "—"}
                        </td>

                        <td className="px-4 py-3.5 font-mono text-gray-800 dark:text-white/85">
                          {res ? formatPct(res.faithfulness_score) : "—"}
                        </td>

                        <td className="px-4 py-3.5 font-mono text-[11.5px] text-gray-600 dark:text-white/65">
                          {res ? (
                            <div>
                              <div>{res.ttft_ms ?? 0} ms</div>
                              <div className="text-[10.5px] opacity-75">
                                {formatUsd(res.cost_usd)} · {formatVnd(res.cost_usd)}
                              </div>
                            </div>
                          ) : (
                            "—"
                          )}
                        </td>

                        <td
                          className="py-3.5 pr-6 pl-4 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {isRunningRow ? (
                              <span className="mr-1.5 inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300">
                                <FiLoader className="h-3 w-3 animate-spin" />
                                <span>Đang chấm...</span>
                              </span>
                            ) : isQueuedRow ? (
                              <span className="mr-1.5 inline-flex items-center rounded-md border border-gray-200 bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-600 dark:border-white/12 dark:bg-white/[0.06] dark:text-white/60">
                                Đang chờ
                              </span>
                            ) : res ? (
                              <span
                                className={`mr-1.5 inline-flex rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                                  res.overall_passed
                                    ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300"
                                    : "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-300"
                                }`}
                              >
                                {res.overall_passed ? "Đạt" : "Chưa đạt"}
                              </span>
                            ) : (
                              <span className="mr-1.5 text-[11px] text-gray-400 dark:text-white/35">
                                Chưa chạy
                              </span>
                            )}

                            <button
                              type="button"
                              disabled={busyAction !== null || isRunInFlight}
                              title="Chạy kiểm thử riêng kịch bản này"
                              onClick={() => void handleRunEval({ singleCase: evalCase })}
                              className="rounded-md p-1.5 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 disabled:opacity-40 dark:text-white/50 dark:hover:bg-white/10 dark:hover:text-white"
                            >
                              <FiPlay
                                className={`h-3.5 w-3.5 ${isRunningRow ? "animate-pulse" : ""}`}
                              />
                            </button>
                            <button
                              type="button"
                              title="Sửa kịch bản"
                              onClick={() => {
                                setEditingCase(evalCase);
                                setCaseModalOpen(true);
                              }}
                              className="rounded-md p-1.5 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 dark:text-white/50 dark:hover:bg-white/10 dark:hover:text-white"
                            >
                              <FiEdit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={busyAction === `del:${evalCase.id}`}
                              title="Xóa kịch bản"
                              onClick={() => void handleDeleteCase(evalCase)}
                              className="rounded-md p-1.5 text-gray-400 transition hover:bg-rose-50 hover:text-rose-600 dark:text-white/45 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                            >
                              <FiTrash2 className="h-3.5 w-3.5" />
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
      ) : activeTab === "cost" ? (
        /* TAB 2: REAL COST & TOKEN ANALYTICS */
        <div className="min-h-0 flex-1 overflow-y-auto">
          {/* Date Range Strip */}
          <div className="flex items-center justify-between border-b border-gray-200 px-6 py-3 dark:border-white/10">
            <div className="text-xs font-medium text-gray-700 dark:text-white/75">
              Phân tích chi phí thực tế theo ngày, Prototype và Model Route
            </div>
            <div className="flex items-center gap-1 rounded-lg border border-gray-200 bg-gray-100/70 p-0.5 text-xs dark:border-white/10 dark:bg-white/[0.04]">
              {[7, 14, 30, 90].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDays(d)}
                  className={`rounded-md px-2.5 py-1 transition ${
                    days === d
                      ? "bg-white font-medium text-gray-900 shadow-xs dark:bg-white/12 dark:text-white"
                      : "text-gray-500 hover:text-gray-900 dark:text-white/50"
                  }`}
                >
                  {d} ngày
                </button>
              ))}
            </div>
          </div>

          {/* Chart + Prototype Breakdown */}
          <div className="grid grid-cols-1 divide-y divide-gray-200 border-b border-gray-200 lg:grid-cols-12 lg:divide-x lg:divide-y-0 dark:divide-white/10 dark:border-white/10">
            <section className="p-6 lg:col-span-7">
              <DailyCostChart dailySeries={overview?.analytics.daily_series ?? []} />
            </section>

            <section className="p-6 lg:col-span-5">
              <h3 className="text-xs font-semibold text-gray-900 dark:text-white">
                Phân bổ chi phí theo trợ lý (5 Prototype)
              </h3>
              <p className="mt-0.5 text-[11px] text-gray-500 dark:text-white/45">
                Xếp hạng theo tổng chi phí USD thực tế trong {days} ngày
              </p>

              <div className="mt-4 space-y-3.5 text-xs">
                {!overview?.analytics.by_bot.length ? (
                  <div className="py-8 text-center text-gray-400 dark:text-white/35">
                    Chưa có dữ liệu tiêu thụ theo Prototype.
                  </div>
                ) : (
                  overview.analytics.by_bot.map((item) => {
                    const pct = Math.max(
                      4,
                      Math.round((item.cost_usd / maxBotCost) * 100),
                    );
                    return (
                      <div key={item.bot_id} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <BotMiniBadge botId={item.bot_id} />
                          <div className="font-mono text-[11.5px] text-gray-900 tabular-nums dark:text-white">
                            {formatUsd(item.cost_usd)}{" "}
                            <span className="text-gray-500 dark:text-white/50">
                              ({formatVnd(item.cost_usd)})
                            </span>
                            <span className="ml-2 text-gray-400 dark:text-white/40">
                              · {item.requests} lượt · {item.avg_ttft_ms}ms
                            </span>
                          </div>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-white/10">
                          <div
                            className="h-full rounded-full bg-[#3B5BDB] dark:bg-[#748FFC]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </div>

          {/* Model Breakdown Table */}
          <section>
            <div className="border-b border-gray-200 px-6 py-3 dark:border-white/10">
              <h3 className="text-xs font-semibold text-gray-900 dark:text-white">
                Chi tiết tiêu thụ theo Model Route
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                <thead className="border-b border-gray-200 bg-gray-50/70 text-gray-500 dark:border-white/10 dark:bg-white/[0.02] dark:text-white/45">
                  <tr>
                    <th className="py-3 pr-4 pl-6 font-medium">Model</th>
                    <th className="px-4 py-3 font-medium">Provider</th>
                    <th className="px-4 py-3 text-right font-medium">Lượt gọi</th>
                    <th className="px-4 py-3 text-right font-medium">Input Tokens</th>
                    <th className="px-4 py-3 text-right font-medium">Output Tokens</th>
                    <th className="px-4 py-3 text-right font-medium">TTFT TB</th>
                    <th className="py-3 pr-6 pl-4 text-right font-medium">Tổng chi phí</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200/80 font-mono tabular-nums dark:divide-white/[0.06]">
                  {!overview?.analytics.by_model.length ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-6 py-10 text-center font-sans text-gray-400 dark:text-white/35"
                      >
                        Chưa có dữ liệu tiêu thụ theo model.
                      </td>
                    </tr>
                  ) : (
                    overview.analytics.by_model.map((m) => (
                      <tr
                        key={`${m.model_name}-${m.provider}`}
                        className="hover:bg-gray-50/70 dark:hover:bg-white/[0.02]"
                      >
                        <td className="py-3 pr-4 pl-6 font-medium text-gray-900 dark:text-white">
                          {m.model_name}
                        </td>
                        <td className="px-4 py-3 font-sans text-gray-600 dark:text-white/65">
                          {m.provider}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-800 dark:text-white/85">
                          {m.requests.toLocaleString("vi-VN")}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-600 dark:text-white/65">
                          {formatCompactTokens(m.input_tokens)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-600 dark:text-white/65">
                          {formatCompactTokens(m.output_tokens)}
                        </td>
                        <td className="px-4 py-3 text-right text-gray-600 dark:text-white/65">
                          {m.avg_ttft_ms} ms
                        </td>
                        <td className="py-3 pr-6 pl-4 text-right font-semibold text-gray-900 dark:text-white">
                          <div>{formatUsd(m.cost_usd)}</div>
                          <div className="text-[10.5px] font-normal text-gray-500 dark:text-white/45">
                            {formatVnd(m.cost_usd)}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : (
        /* TAB 3: REAL RBAC & ENTERPRISE TOOL AUDIT LOGS */
        <div className="min-h-0 flex-1 overflow-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 border-b border-gray-200 bg-gray-50/90 text-gray-500 backdrop-blur-xs dark:border-white/10 dark:bg-[#0a0a0d]/95 dark:text-white/45">
              <tr>
                <th className="py-3 pr-4 pl-6 font-medium">Thời điểm</th>
                <th className="px-4 py-3 font-medium">Công cụ DB</th>
                <th className="px-4 py-3 font-medium">Trợ lý & Vai trò</th>
                <th className="px-4 py-3 font-medium">Trạng thái RBAC</th>
                <th className="px-4 py-3 text-right font-medium">Độ trễ</th>
                <th className="py-3 pr-6 pl-4 font-medium">Ghi chú</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200/80 dark:divide-white/[0.06]">
              {!overview?.analytics.recent_audits.length ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-12 text-center text-gray-500 dark:text-white/45"
                  >
                    Chưa ghi nhận lượt gọi công cụ DB nào trong {days} ngày gần đây.
                  </td>
                </tr>
              ) : (
                overview.analytics.recent_audits.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-gray-50/70 dark:hover:bg-white/[0.02]"
                  >
                    <td className="py-3 pr-4 pl-6 font-mono text-[11px] text-gray-500 tabular-nums dark:text-white/50">
                      {formatDateTimeVi(log.created_at)}
                    </td>
                    <td className="px-4 py-3 font-mono font-medium text-gray-900 dark:text-white">
                      {log.tool_name}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-mono text-gray-700 dark:text-white/80">
                        {log.bot_id}
                      </span>
                      <span className="mx-1.5 text-gray-300 dark:text-white/25">·</span>
                      <span className="text-gray-600 dark:text-white/60">
                        {ROLE_LABEL_MAP.get(log.user_role) ?? log.user_role}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                          log.result_status === "success"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300"
                            : log.result_status === "denied"
                              ? "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-300"
                              : "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-300"
                        }`}
                      >
                        {log.result_status === "success"
                          ? "Cho phép"
                          : log.result_status === "denied"
                            ? "Chặn RBAC"
                            : log.result_status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-gray-600 tabular-nums dark:text-white/65">
                      {log.latency_ms} ms
                    </td>
                    <td className="max-w-[300px] truncate py-3 pr-6 pl-4 text-gray-500 dark:text-white/50">
                      {log.error_message || "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Slide-over Result Inspector Drawer */}
      <EvalResultDrawer
        evalCase={drawerCase}
        result={drawerResult}
        onClose={() => setDrawerCaseId(null)}
      />

      {/* Add / Edit Case Modal */}
      <EvalCaseModal
        isOpen={caseModalOpen}
        initialCase={editingCase}
        isSubmitting={busyAction === "save_case"}
        onClose={() => {
          setCaseModalOpen(false);
          setEditingCase(null);
        }}
        onSubmit={handleSubmitCaseModal}
      />
    </div>
  );
}
