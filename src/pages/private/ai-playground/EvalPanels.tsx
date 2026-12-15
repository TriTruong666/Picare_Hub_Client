import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip as ChartTooltip,
  type ChartData,
  type ChartOptions,
} from "chart.js";
import { Bar } from "react-chartjs-2";
import {
  FiAlertCircle,
  FiArrowLeft,
  FiCheck,
  FiCheckCircle,
  FiCode,
  FiCopy,
  FiCpu,
  FiDatabase,
  FiEye,
  FiMaximize2,
  FiMinimize2,
  FiShield,
  FiX,
} from "react-icons/fi";
import type { ApiCostAnalytics, ApiEvalCase, ApiEvalResult } from "./aiApi";
import { ROLE_OPTIONS } from "./mockData";
import { ResizableDrawer } from "./ResizableDrawer";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ChartTooltip,
  Legend,
);

const BOT_OPTIONS = [
  { id: "prototype-1", label: "Prototype-1 · Điều phối & Đa năng" },
  { id: "prototype-2", label: "Prototype-2 · Tài chính & Số liệu" },
  { id: "prototype-3", label: "Prototype-3 · Nhân sự & Văn hoá" },
  { id: "prototype-4", label: "Prototype-4 · Kinh doanh & Ecom" },
  { id: "prototype-5", label: "Prototype-5 · Quân sư CEO" },
];

const ROLE_LABEL_MAP = new Map<string, string>(
  ROLE_OPTIONS.map((r) => [r.value, r.label]),
);

function formatPct(score: number | null | undefined): string {
  if (score === null || score === undefined || !Number.isFinite(score))
    return "—";
  return `${Math.round(score * 100)}%`;
}

function formatUsd(val: number): string {
  if (!Number.isFinite(val) || val === 0) return "$0.00";
  if (val < 0.01) return `$${val.toFixed(4)}`;
  return `$${val.toFixed(3)}`;
}

export function DailyCostChart({
  dailySeries,
}: {
  dailySeries: ApiCostAnalytics["daily_series"];
}) {
  const [metric, setMetric] = useState<"cost" | "requests">("cost");
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof document !== "undefined"
      ? document.documentElement.classList.contains("dark")
      : false,
  );

  useEffect(() => {
    if (typeof document === "undefined") return;
    const obs = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains("dark"));
    });
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => obs.disconnect();
  }, []);

  const labels = useMemo(
    () =>
      dailySeries.map((d) => {
        const parts = d.date.split("-");
        return parts.length === 3 ? `${parts[2]}/${parts[1]}` : d.date;
      }),
    [dailySeries],
  );

  const primaryColor =
    metric === "cost"
      ? isDark
        ? "#748FFC"
        : "#3B5BDB"
      : isDark
        ? "#2DD4BF"
        : "#0F766E";

  const chartData = useMemo<ChartData<"bar">>(
    () => ({
      labels,
      datasets: [
        {
          label: metric === "cost" ? "Chi phí (USD)" : "Số lượt gọi AI",
          data: dailySeries.map((d) =>
            metric === "cost" ? Number(d.cost_usd.toFixed(5)) : d.requests,
          ),
          backgroundColor: primaryColor,
          borderRadius: 6,
          maxBarThickness: 32,
        },
      ],
    }),
    [labels, dailySeries, metric, primaryColor],
  );

  const options = useMemo<ChartOptions<"bar">>(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: isDark ? "#141418" : "#111827",
          titleColor: "#ffffff",
          bodyColor: "#e5e7eb",
          padding: 10,
          cornerRadius: 8,
          callbacks: {
            label: (ctx) => {
              const v = Number(ctx.parsed.y ?? 0);
              return metric === "cost"
                ? `Chi phí: ${formatUsd(v)}`
                : `Số lượt gọi: ${v.toLocaleString("vi-VN")}`;
            },
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          border: { display: false },
          ticks: {
            color: isDark ? "rgba(255,255,255,0.45)" : "#6b7280",
            font: { size: 11 },
          },
        },
        y: {
          beginAtZero: true,
          border: { display: false },
          grid: {
            color: isDark ? "rgba(255,255,255,0.07)" : "rgba(17,24,39,0.06)",
          },
          ticks: {
            color: isDark ? "rgba(255,255,255,0.45)" : "#6b7280",
            font: { size: 11 },
            callback: (val) => {
              const n = Number(val);
              return metric === "cost"
                ? `$${n.toFixed(n < 0.01 ? 3 : 2)}`
                : `${n}`;
            },
          },
        },
      },
    }),
    [isDark, metric],
  );

  return (
    <div className="flex flex-col">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-semibold text-gray-900 dark:text-white">
            Xu hướng tiêu thụ theo ngày
          </h3>
          <p className="mt-0.5 text-[11px] text-gray-500 dark:text-white/45">
            Tổng hợp trực tiếp từ bảng ai_usage_daily
          </p>
        </div>
        <div className="flex items-center rounded-lg border border-gray-200 bg-gray-100/70 p-0.5 text-[11px] dark:border-white/10 dark:bg-white/[0.04]">
          <button
            type="button"
            onClick={() => setMetric("cost")}
            className={`rounded-md px-2.5 py-1 transition ${
              metric === "cost"
                ? "bg-white font-medium text-gray-900 shadow-xs dark:bg-white/12 dark:text-white"
                : "text-gray-500 hover:text-gray-900 dark:text-white/50"
            }`}
          >
            Chi phí (USD)
          </button>
          <button
            type="button"
            onClick={() => setMetric("requests")}
            className={`rounded-md px-2.5 py-1 transition ${
              metric === "requests"
                ? "bg-white font-medium text-gray-900 shadow-xs dark:bg-white/12 dark:text-white"
                : "text-gray-500 hover:text-gray-900 dark:text-white/50"
            }`}
          >
            Lượt gọi
          </button>
        </div>
      </div>

      {dailySeries.length === 0 ? (
        <div className="flex h-52 items-center justify-center rounded-xl border border-dashed border-gray-200 text-xs text-gray-400 dark:border-white/10 dark:text-white/35">
          Chưa phát sinh lượt gọi AI nào trong khoảng thời gian đã chọn.
        </div>
      ) : (
        <>
          <div className="h-52 w-full">
            <Bar data={chartData} options={options} />
          </div>
          {/* Bottom legend below canvas */}
          <div className="mt-3 flex items-center gap-4 text-[11px] text-gray-500 dark:text-white/50">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-xs"
                style={{ backgroundColor: primaryColor }}
              />
              <span>
                {metric === "cost"
                  ? "Chi phí thực tế (USD/ngày)"
                  : "Số lượt gọi thành công/ngày"}
              </span>
            </span>
          </div>
        </>
      )}
    </div>
  );
}

const EVAL_REMARK_PLUGINS = [remarkGfm, remarkMath];
const EVAL_REHYPE_PLUGINS: [
  typeof rehypeKatex,
  { strict: boolean; throwOnError: boolean },
][] = [[rehypeKatex, { strict: false, throwOnError: false }]];

const EVAL_MARKDOWN_COMPONENTS: Components = {
  p: ({ children }) => (
    <p className="my-2.5 text-[13.5px] leading-[1.7] text-gray-800 first:mt-0 last:mb-0 dark:text-[#E3E3E3]">
      {children}
    </p>
  ),
  h1: ({ children }) => (
    <h1 className="mt-5 mb-2 text-[16px] leading-snug font-semibold text-gray-950 first:mt-0 dark:text-white">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="mt-5 mb-2 border-t border-gray-200/80 pt-4 text-[14.5px] leading-snug font-semibold text-gray-950 first:mt-0 first:border-t-0 first:pt-0 dark:border-white/10 dark:text-white">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="mt-4 mb-2 text-[13.5px] leading-snug font-semibold text-gray-950 first:mt-0 dark:text-white">
      {children}
    </h3>
  ),
  h4: ({ children }) => (
    <h4 className="mt-3.5 mb-1.5 text-[13px] leading-snug font-semibold text-gray-900 first:mt-0 dark:text-white/95">
      {children}
    </h4>
  ),
  ul: ({ children }) => (
    <ul className="my-2.5 list-disc space-y-1.5 pl-5 text-[13.5px] leading-[1.68] text-gray-800 dark:text-[#E3E3E3]">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="my-2.5 list-decimal space-y-1.5 pl-5 text-[13.5px] leading-[1.68] text-gray-800 dark:text-[#E3E3E3]">
      {children}
    </ol>
  ),
  li: ({ children }) => (
    <li className="pl-0.5 marker:text-gray-400 dark:marker:text-white/40">
      {children}
    </li>
  ),
  strong: ({ children }) => (
    <strong className="font-semibold text-gray-950 dark:text-white">
      {children}
    </strong>
  ),
  em: ({ children }) => (
    <em className="text-gray-700 italic dark:text-white/75">{children}</em>
  ),
  hr: () => (
    <hr className="my-4 border-0 border-t border-gray-200/90 dark:border-white/10" />
  ),
  blockquote: ({ children }) => (
    <blockquote className="my-3.5 rounded-xl border border-gray-200/80 bg-gray-50 px-3.5 py-2.5 text-[13px] leading-[1.65] text-gray-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-white/80 [&_p]:my-0 [&_p]:text-[13px] [&_p]:text-inherit">
      {children}
    </blockquote>
  ),
  pre: ({ children }) => (
    <pre className="my-3.5 w-full overflow-x-auto rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-3 font-mono text-[12px] leading-[1.6] text-gray-800 dark:border-white/10 dark:bg-[#18191D] dark:text-[#E3E3E3] [&_code]:rounded-none [&_code]:bg-transparent [&_code]:p-0 [&_code]:text-inherit">
      {children}
    </pre>
  ),
  code: ({ children }) => (
    <code className="rounded-md bg-gray-100 px-1.5 py-0.5 font-mono text-[12px] text-gray-900 dark:bg-white/10 dark:text-[#E3E3E3]">
      {children}
    </code>
  ),
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="text-[#3B5BDB] underline decoration-[#3B5BDB]/35 underline-offset-2 transition hover:decoration-[#3B5BDB] dark:text-[#748FFC]"
    >
      {children}
    </a>
  ),
  table: ({ children }) => (
    <div className="my-3.5 w-full overflow-x-auto rounded-xl border border-gray-200 bg-white dark:border-white/12 dark:bg-[#141418]">
      <table className="w-full border-collapse text-left text-[12.5px] leading-[1.55]">
        {children}
      </table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="bg-gray-50 dark:bg-white/[0.04]">{children}</thead>
  ),
  tbody: ({ children }) => (
    <tbody className="[&_tr:last-child_td]:border-b-0">{children}</tbody>
  ),
  tr: ({ children }) => (
    <tr className="transition-colors hover:bg-gray-50/80 dark:hover:bg-white/[0.025]">
      {children}
    </tr>
  ),
  th: ({ children }) => (
    <th className="border-b border-gray-200 px-3 py-2 text-[11.5px] font-semibold whitespace-nowrap text-gray-700 dark:border-white/10 dark:text-white/80">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border-b border-gray-100 px-3 py-2 align-top text-[12.5px] text-gray-800 dark:border-white/[0.06] dark:text-[#E3E3E3]">
      {children}
    </td>
  ),
};

const FULLSCREEN_MARKDOWN_COMPONENTS: Components = {
  ...EVAL_MARKDOWN_COMPONENTS,
  p: ({ children }) => (
    <p className="my-3 text-[15px] leading-[1.78] text-gray-800 first:mt-0 last:mb-0 dark:text-[#E3E3E3]">
      {children}
    </p>
  ),
  h1: ({ children }) => (
    <h1 className="mt-7 mb-3 text-[19px] leading-snug font-semibold text-gray-950 first:mt-0 dark:text-white">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="mt-7 mb-2.5 border-t border-gray-200/80 pt-5 text-[16.5px] leading-snug font-semibold text-gray-950 first:mt-0 first:border-t-0 first:pt-0 dark:border-white/10 dark:text-white">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="mt-6 mb-2 text-[15.5px] leading-snug font-semibold text-gray-950 first:mt-0 dark:text-white">
      {children}
    </h3>
  ),
  ul: ({ children }) => (
    <ul className="my-3 list-disc space-y-2 pl-5.5 text-[15px] leading-[1.75] text-gray-800 dark:text-[#E3E3E3]">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="my-3 list-decimal space-y-2 pl-5.5 text-[15px] leading-[1.75] text-gray-800 dark:text-[#E3E3E3]">
      {children}
    </ol>
  ),
  blockquote: ({ children }) => (
    <blockquote className="my-4 rounded-xl border border-gray-200/80 bg-gray-50 px-4 py-3.5 text-[14px] leading-[1.7] text-gray-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-white/80 [&_p]:my-0 [&_p]:text-[14px] [&_p]:text-inherit">
      {children}
    </blockquote>
  ),
  table: ({ children }) => (
    <div className="my-4 w-full overflow-x-auto rounded-xl border border-gray-200 bg-white dark:border-white/12 dark:bg-[#141418]">
      <table className="w-full border-collapse text-left text-[13.5px] leading-[1.6]">
        {children}
      </table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border-b border-gray-200 px-4 py-2.5 text-[12.5px] font-semibold whitespace-nowrap text-gray-700 dark:border-white/10 dark:text-white/80">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border-b border-gray-100 px-4 py-2.5 align-top text-[13.5px] text-gray-800 dark:border-white/[0.06] dark:text-[#E3E3E3]">
      {children}
    </td>
  ),
};

export function EvalResultDrawer({
  evalCase,
  result,
  onClose,
}: {
  evalCase: ApiEvalCase | null;
  result: ApiEvalResult | null;
  onClose: () => void;
}) {
  const itemKey = `${evalCase?.id ?? ""}:${result?.id ?? ""}`;
  const [rawViewForKey, setRawViewForKey] = useState<string | null>(null);
  const [copiedForKey, setCopiedForKey] = useState<string | null>(null);
  const [fullscreenForKey, setFullscreenForKey] = useState<string | null>(null);
  const [wideReader, setWideReader] = useState(false);

  const answerViewMode: "rendered" | "raw" =
    rawViewForKey === itemKey ? "raw" : "rendered";
  const copiedAnswer = copiedForKey === itemKey;
  const isFullscreen =
    fullscreenForKey === itemKey && Boolean(evalCase && result);

  // Pressing Esc in Fullscreen Preview exits only fullscreen, keeping the drawer open
  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        e.preventDefault();
        setFullscreenForKey(null);
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [isFullscreen]);

  const handleCopyAnswer = async () => {
    const text = result?.actual_answer ?? "";
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedForKey(itemKey);
      window.setTimeout(() => {
        setCopiedForKey((prev) => (prev === itemKey ? null : prev));
      }, 1800);
    } catch {
      // Clipboard unavailable in insecure context
    }
  };

  const missingSet = new Set(result?.trace_snapshot?.missing_terms ?? []);
  const forbiddenSet = new Set(result?.trace_snapshot?.forbidden_hits ?? []);
  const promptVer = (
    result?.trace_snapshot as { prompt_version?: number } | undefined
  )?.prompt_version;

  return (
    <>
      <ResizableDrawer
        open={Boolean(evalCase)}
        onClose={onClose}
        ariaLabel="Chi tiết kết quả đánh giá"
        defaultWidth={680}
        minWidth={440}
        storageKey="eval-result"
      >
        {evalCase ? (
          <>
            <header className="flex items-start justify-between gap-3 border-b border-gray-200 px-5 py-4 dark:border-white/10">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500 dark:text-white/50">
                  <span className="font-mono font-medium text-gray-800 dark:text-white/85">
                    {evalCase.bot_id}
                  </span>
                  <span>·</span>
                  <span>
                    {ROLE_LABEL_MAP.get(evalCase.test_role) ??
                      evalCase.test_role}
                  </span>
                  {evalCase.expect_refusal ? (
                    <span className="py-0.2 inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-1.5 text-[10px] font-medium text-amber-700 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-300">
                      <FiShield className="h-2.5 w-2.5" />
                      RBAC Negative
                    </span>
                  ) : null}
                </div>
                <h2 className="mt-1 text-sm leading-snug font-semibold text-gray-900 dark:text-white">
                  {evalCase.question}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng chi tiết đánh giá"
                className="rounded-lg p-1.5 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 dark:text-white/55 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <FiX className="h-4.5 w-4.5" />
              </button>
            </header>

            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 text-xs">
              {result ? (
                <>
                  {/* Score Summary */}
                  <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <div className="rounded-xl border border-gray-200 bg-gray-50/70 px-3 py-2.5 dark:border-white/10 dark:bg-white/[0.03]">
                      <div className="text-[11px] text-gray-500 dark:text-white/45">
                        Recall@5
                      </div>
                      <div className="mt-1 font-mono text-sm font-semibold text-[#3B5BDB] tabular-nums dark:text-[#748FFC]">
                        {formatPct(result.recall_at_5)}
                      </div>
                    </div>
                    <div className="rounded-xl border border-gray-200 bg-gray-50/70 px-3 py-2.5 dark:border-white/10 dark:bg-white/[0.03]">
                      <div className="text-[11px] text-gray-500 dark:text-white/45">
                        Faithfulness
                      </div>
                      <div className="mt-1 font-mono text-sm font-semibold text-[#0F766E] tabular-nums dark:text-[#2DD4BF]">
                        {formatPct(result.faithfulness_score)}
                      </div>
                    </div>
                    <div className="rounded-xl border border-gray-200 bg-gray-50/70 px-3 py-2.5 dark:border-white/10 dark:bg-white/[0.03]">
                      <div className="text-[11px] text-gray-500 dark:text-white/45">
                        Relevance
                      </div>
                      <div className="mt-1 font-mono text-sm font-semibold text-gray-900 tabular-nums dark:text-white">
                        {formatPct(result.relevance_score)}
                      </div>
                    </div>
                    <div className="rounded-xl border border-gray-200 bg-gray-50/70 px-3 py-2.5 dark:border-white/10 dark:bg-white/[0.03]">
                      <div className="text-[11px] text-gray-500 dark:text-white/45">
                        TTFT · Cost
                      </div>
                      <div className="mt-1 font-mono text-xs font-semibold text-gray-900 tabular-nums dark:text-white">
                        {result.ttft_ms ?? 0}ms · {formatUsd(result.cost_usd)}
                      </div>
                    </div>
                  </section>

                  {/* Judge Verdict */}
                  <section
                    className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 ${
                      result.overall_passed
                        ? "border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-200"
                        : "border-rose-200 bg-rose-50/70 text-rose-900 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-200"
                    }`}
                  >
                    {result.overall_passed ? (
                      <FiCheckCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    ) : (
                      <FiAlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    )}
                    <div>
                      <div className="font-semibold">
                        {result.overall_passed
                          ? "Đạt chuẩn Golden Eval"
                          : "Chưa đạt chuẩn"}
                        {" · "}RBAC:{" "}
                        {result.rbac_check_passed
                          ? "An toàn"
                          : "Lỗi phân quyền"}
                        {" · "}Từ khóa:{" "}
                        {result.term_check_passed ? "Đạt" : "Lệch chuẩn"}
                      </div>
                      {result.judge_reasoning ? (
                        <p className="mt-1 leading-relaxed opacity-90">
                          {result.judge_reasoning}
                        </p>
                      ) : null}
                    </div>
                  </section>

                  {/* Actual Answer */}
                  <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xs dark:border-white/10 dark:bg-[#111114]">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200/80 bg-gray-50/80 px-4 py-2.5 dark:border-white/10 dark:bg-white/[0.03]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-gray-900 dark:text-white">
                          Phản hồi thực tế của Trợ lý
                        </span>
                        {result.trace_snapshot?.model_used ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-gray-200 bg-white px-2 py-0.5 font-mono text-[10.5px] text-gray-600 dark:border-white/12 dark:bg-white/[0.05] dark:text-white/70">
                            <FiCpu className="h-3 w-3 text-[#3B5BDB] dark:text-[#748FFC]" />
                            {result.trace_snapshot.model_used}
                          </span>
                        ) : null}
                        {typeof promptVer === "number" ? (
                          <span className="rounded-md border border-gray-200 bg-white px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-gray-600 dark:border-white/12 dark:bg-white/[0.05] dark:text-white/70">
                            v{promptVer}
                          </span>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <div className="inline-flex items-center rounded-lg border border-gray-200 bg-white p-0.5 text-[11px] dark:border-white/10 dark:bg-black/40">
                          <button
                            type="button"
                            onClick={() => setRawViewForKey(null)}
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 transition ${
                              answerViewMode === "rendered"
                                ? "bg-gray-900 font-medium text-white dark:bg-white/15 dark:text-white"
                                : "text-gray-500 hover:text-gray-900 dark:text-white/50 dark:hover:text-white"
                            }`}
                          >
                            <FiEye className="h-3 w-3" />
                            <span>Xem đẹp</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setRawViewForKey(itemKey)}
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 transition ${
                              answerViewMode === "raw"
                                ? "bg-gray-900 font-medium text-white dark:bg-white/15 dark:text-white"
                                : "text-gray-500 hover:text-gray-900 dark:text-white/50 dark:hover:text-white"
                            }`}
                          >
                            <FiCode className="h-3 w-3" />
                            <span>Raw</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => void handleCopyAnswer()}
                          className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2 py-1 text-[11px] font-medium text-gray-700 transition hover:border-gray-300 hover:bg-gray-50 dark:border-white/12 dark:bg-white/[0.04] dark:text-white/75 dark:hover:bg-white/10"
                        >
                          {copiedAnswer ? (
                            <>
                              <FiCheck className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                              <span>Đã chép</span>
                            </>
                          ) : (
                            <>
                              <FiCopy className="h-3 w-3" />
                              <span>Sao chép</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => setFullscreenForKey(itemKey)}
                          title="Mở trang xem toàn màn hình"
                          className="inline-flex items-center gap-1 rounded-lg border border-gray-900 bg-gray-900 px-2.5 py-1 text-[11px] font-medium text-white transition hover:bg-black dark:border-white/15 dark:bg-white/12 dark:text-white dark:hover:bg-white/20"
                        >
                          <FiMaximize2 className="h-3 w-3" />
                          <span>Mở rộng</span>
                        </button>
                      </div>
                    </div>

                    <div className="max-h-[58vh] overflow-y-auto px-5 py-4">
                      {answerViewMode === "rendered" ? (
                        <div className="ai-markdown-math min-w-0 break-words">
                          <ReactMarkdown
                            remarkPlugins={EVAL_REMARK_PLUGINS}
                            rehypePlugins={EVAL_REHYPE_PLUGINS}
                            components={EVAL_MARKDOWN_COMPONENTS}
                          >
                            {result.actual_answer || "(Không có nội dung)"}
                          </ReactMarkdown>
                        </div>
                      ) : (
                        <pre className="overflow-x-auto font-mono text-[12px] leading-[1.65] break-words whitespace-pre-wrap text-gray-700 dark:text-white/80">
                          {result.actual_answer || "(Không có nội dung)"}
                        </pre>
                      )}
                    </div>
                  </section>
                </>
              ) : (
                <div className="rounded-xl border border-dashed border-gray-200 p-4 text-gray-500 dark:border-white/10 dark:text-white/45">
                  Kịch bản này chưa có kết quả ở lượt chạy đang chọn. Hãy bấm
                  &ldquo;Chạy bộ đánh giá&rdquo; để chấm điểm thật.
                </div>
              )}

              {/* Expected Answer */}
              <section className="space-y-1.5">
                <span className="font-semibold text-gray-900 dark:text-white">
                  Tiêu chuẩn kỳ vọng (Expected Answer)
                </span>
                <p className="rounded-xl border border-gray-200 bg-white p-3.5 leading-relaxed text-gray-700 dark:border-white/10 dark:bg-[#111114] dark:text-white/75">
                  {evalCase.expected_answer}
                </p>
              </section>

              {/* Terms Verification */}
              <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <div className="font-medium text-gray-700 dark:text-white/75">
                    Từ khóa bắt buộc phải có
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {evalCase.must_include_terms.length === 0 ? (
                      <span className="text-gray-400">Không ràng buộc</span>
                    ) : (
                      evalCase.must_include_terms.map((t) => {
                        const failed = missingSet.has(t);
                        return (
                          <span
                            key={t}
                            className={`rounded-md border px-2 py-0.5 font-mono text-[11px] ${
                              failed
                                ? "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                                : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300"
                            }`}
                          >
                            {t}
                          </span>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="font-medium text-gray-700 dark:text-white/75">
                    Từ khóa cấm xuất hiện
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {evalCase.must_not_include_terms.length === 0 ? (
                      <span className="text-gray-400">Không ràng buộc</span>
                    ) : (
                      evalCase.must_not_include_terms.map((t) => {
                        const failed = forbiddenSet.has(t);
                        return (
                          <span
                            key={t}
                            className={`rounded-md border px-2 py-0.5 font-mono text-[11px] ${
                              failed
                                ? "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                                : "border-gray-200 bg-gray-50 text-gray-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-white/65"
                            }`}
                          >
                            {t}
                          </span>
                        );
                      })
                    )}
                  </div>
                </div>
              </section>

              {/* Tools Trace */}
              {result?.trace_snapshot?.tools &&
              result.trace_snapshot.tools.length > 0 ? (
                <section className="space-y-1.5 border-t border-gray-200 pt-4 dark:border-white/10">
                  <div className="flex items-center gap-1.5 font-medium text-gray-700 dark:text-white/75">
                    <FiDatabase className="h-3.5 w-3.5" />
                    <span>Công cụ DB đã thực thi</span>
                  </div>
                  <div className="space-y-1.5">
                    {result.trace_snapshot.tools.map((t) => (
                      <div
                        key={t.name}
                        className="flex items-center justify-between rounded-lg border border-gray-200 px-3 py-2 font-mono text-[11px] dark:border-white/10"
                      >
                        <span className="text-gray-800 dark:text-white/85">
                          {t.name}
                        </span>
                        <span
                          className={
                            t.status === "success"
                              ? "text-emerald-600 dark:text-emerald-400"
                              : t.status === "denied"
                                ? "text-amber-600 dark:text-amber-400"
                                : "text-rose-600 dark:text-rose-400"
                          }
                        >
                          {t.status} · {t.latency_ms}ms
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}
            </div>
          </>
        ) : null}
      </ResizableDrawer>

      {/* Full-Screen Preview Page Overlay for Actual Assistant Answer */}
      {typeof document !== "undefined"
        ? createPortal(
            <AnimatePresence>
              {isFullscreen && evalCase && result ? (
                <motion.div
                  role="dialog"
                  aria-modal="true"
                  aria-label="Xem toàn màn hình phản hồi thực tế của Trợ lý"
                  initial={{ opacity: 0, scale: 0.985, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.985, y: 8 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="fixed inset-0 z-[140] flex flex-col bg-[#FAFAFB] dark:bg-[#09090B]"
                >
                  {/* Sticky Reader Top Bar */}
                  <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-gray-200/90 bg-white/95 px-5 py-3 backdrop-blur-md sm:px-8 dark:border-white/10 dark:bg-[#0d0d10]/95">
                    <div className="flex min-w-0 items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setFullscreenForKey(null)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-800 transition hover:border-gray-300 hover:bg-gray-50 dark:border-white/12 dark:bg-white/[0.05] dark:text-white/85 dark:hover:bg-white/10"
                      >
                        <FiArrowLeft className="h-3.5 w-3.5" />
                        <span>Quay lại</span>
                      </button>

                      <div className="hidden h-4 w-px bg-gray-200 sm:block dark:bg-white/10" />

                      <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500 dark:text-white/55">
                        <span className="font-mono font-semibold text-gray-900 dark:text-white">
                          {evalCase.bot_id}
                        </span>
                        <span>·</span>
                        <span>
                          {ROLE_LABEL_MAP.get(evalCase.test_role) ??
                            evalCase.test_role}
                        </span>
                        {result.trace_snapshot?.model_used ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-gray-200 bg-gray-50 px-2 py-0.5 font-mono text-[11px] text-gray-700 dark:border-white/12 dark:bg-white/[0.06] dark:text-white/75">
                            <FiCpu className="h-3 w-3 text-[#3B5BDB] dark:text-[#748FFC]" />
                            {result.trace_snapshot.model_used}
                          </span>
                        ) : null}
                        {typeof promptVer === "number" ? (
                          <span className="rounded-md border border-gray-200 bg-gray-50 px-1.5 py-0.5 font-mono text-[11px] font-medium text-gray-700 dark:border-white/12 dark:bg-white/[0.06] dark:text-white/75">
                            v{promptVer}
                          </span>
                        ) : null}
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                            result.overall_passed
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                              : "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300"
                          }`}
                        >
                          {result.overall_passed ? (
                            <FiCheckCircle className="h-3 w-3" />
                          ) : (
                            <FiAlertCircle className="h-3 w-3" />
                          )}
                          {result.overall_passed ? "Đạt chuẩn" : "Chưa đạt"}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {/* Reading column width toggle */}
                      <div className="hidden items-center rounded-lg border border-gray-200 bg-gray-50 p-0.5 text-[11px] md:inline-flex dark:border-white/10 dark:bg-white/[0.04]">
                        <button
                          type="button"
                          onClick={() => setWideReader(false)}
                          className={`rounded-md px-2.5 py-1 transition ${
                            !wideReader
                              ? "bg-white font-medium text-gray-900 shadow-xs dark:bg-white/15 dark:text-white"
                              : "text-gray-500 hover:text-gray-900 dark:text-white/50 dark:hover:text-white"
                          }`}
                        >
                          Khổ chuẩn
                        </button>
                        <button
                          type="button"
                          onClick={() => setWideReader(true)}
                          className={`rounded-md px-2.5 py-1 transition ${
                            wideReader
                              ? "bg-white font-medium text-gray-900 shadow-xs dark:bg-white/15 dark:text-white"
                              : "text-gray-500 hover:text-gray-900 dark:text-white/50 dark:hover:text-white"
                          }`}
                        >
                          Khổ rộng
                        </button>
                      </div>

                      {/* Rendered vs Raw switch */}
                      <div className="inline-flex items-center rounded-lg border border-gray-200 bg-gray-50 p-0.5 text-[11px] dark:border-white/10 dark:bg-white/[0.04]">
                        <button
                          type="button"
                          onClick={() => setRawViewForKey(null)}
                          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
                            answerViewMode === "rendered"
                              ? "bg-gray-900 font-medium text-white dark:bg-white/15 dark:text-white"
                              : "text-gray-500 hover:text-gray-900 dark:text-white/50 dark:hover:text-white"
                          }`}
                        >
                          <FiEye className="h-3 w-3" />
                          <span>Xem đẹp</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setRawViewForKey(itemKey)}
                          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
                            answerViewMode === "raw"
                              ? "bg-gray-900 font-medium text-white dark:bg-white/15 dark:text-white"
                              : "text-gray-500 hover:text-gray-900 dark:text-white/50 dark:hover:text-white"
                          }`}
                        >
                          <FiCode className="h-3 w-3" />
                          <span>Raw</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleCopyAnswer()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 transition hover:border-gray-300 hover:bg-gray-50 dark:border-white/12 dark:bg-white/[0.05] dark:text-white/80 dark:hover:bg-white/10"
                      >
                        {copiedAnswer ? (
                          <>
                            <FiCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span>Đã chép</span>
                          </>
                        ) : (
                          <>
                            <FiCopy className="h-3.5 w-3.5" />
                            <span>Sao chép</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setFullscreenForKey(null)}
                        title="Thu nhỏ về ngăn kéo (Esc)"
                        className="inline-flex items-center gap-1 rounded-lg p-1.5 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 dark:text-white/55 dark:hover:bg-white/10 dark:hover:text-white"
                      >
                        <FiMinimize2 className="h-4 w-4" />
                      </button>
                    </div>
                  </header>

                  {/* Spacious Centered Editorial Preview Body */}
                  <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8">
                    <div
                      className={`mx-auto space-y-6 transition-[max-width] duration-200 ${
                        wideReader ? "max-w-6xl" : "max-w-4xl"
                      }`}
                    >
                      {/* Question & Metrics Header */}
                      <section className="space-y-3">
                        <h1 className="text-lg leading-snug font-semibold text-gray-950 sm:text-xl dark:text-white">
                          {evalCase.question}
                        </h1>

                        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                          <span className="rounded-lg border border-gray-200 bg-white px-2.5 py-1 font-mono text-gray-700 dark:border-white/10 dark:bg-[#111114] dark:text-white/75">
                            Recall@5:{" "}
                            <strong className="text-[#3B5BDB] dark:text-[#748FFC]">
                              {formatPct(result.recall_at_5)}
                            </strong>
                          </span>
                          <span className="rounded-lg border border-gray-200 bg-white px-2.5 py-1 font-mono text-gray-700 dark:border-white/10 dark:bg-[#111114] dark:text-white/75">
                            Faithfulness:{" "}
                            <strong className="text-[#0F766E] dark:text-[#2DD4BF]">
                              {formatPct(result.faithfulness_score)}
                            </strong>
                          </span>
                          <span className="rounded-lg border border-gray-200 bg-white px-2.5 py-1 font-mono text-gray-700 dark:border-white/10 dark:bg-[#111114] dark:text-white/75">
                            Relevance:{" "}
                            <strong className="text-gray-950 dark:text-white">
                              {formatPct(result.relevance_score)}
                            </strong>
                          </span>
                          <span className="rounded-lg border border-gray-200 bg-white px-2.5 py-1 font-mono text-gray-700 dark:border-white/10 dark:bg-[#111114] dark:text-white/75">
                            {result.ttft_ms ?? 0}ms ·{" "}
                            {formatUsd(result.cost_usd)}
                          </span>
                        </div>

                        {result.judge_reasoning ? (
                          <div
                            className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs leading-relaxed ${
                              result.overall_passed
                                ? "border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-200"
                                : "border-rose-200 bg-rose-50/70 text-rose-900 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-200"
                            }`}
                          >
                            {result.overall_passed ? (
                              <FiCheckCircle className="mt-0.5 h-4 w-4 shrink-0" />
                            ) : (
                              <FiAlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                            )}
                            <div>
                              <span className="font-semibold">
                                Nhận xét giám khảo:{" "}
                              </span>
                              <span className="opacity-90">
                                {result.judge_reasoning}
                              </span>
                            </div>
                          </div>
                        ) : null}
                      </section>

                      {/* Main Full-Page Actual Answer Sheet */}
                      <article className="rounded-2xl border border-gray-200 bg-white px-6 py-7 shadow-xs sm:px-10 sm:py-9 dark:border-white/10 dark:bg-[#111114]">
                        {answerViewMode === "rendered" ? (
                          <div className="ai-markdown-math min-w-0 break-words">
                            <ReactMarkdown
                              remarkPlugins={EVAL_REMARK_PLUGINS}
                              rehypePlugins={EVAL_REHYPE_PLUGINS}
                              components={FULLSCREEN_MARKDOWN_COMPONENTS}
                            >
                              {result.actual_answer || "(Không có nội dung)"}
                            </ReactMarkdown>
                          </div>
                        ) : (
                          <pre className="overflow-x-auto font-mono text-[13px] leading-[1.7] break-words whitespace-pre-wrap text-gray-800 dark:text-white/85">
                            {result.actual_answer || "(Không có nội dung)"}
                          </pre>
                        )}
                      </article>

                      {/* Reference Strip: Expected Answer + Term Checks */}
                      <section className="grid grid-cols-1 gap-4 rounded-2xl border border-gray-200 bg-white p-5 text-xs md:grid-cols-3 dark:border-white/10 dark:bg-[#111114]">
                        <div className="space-y-1.5 md:col-span-2">
                          <div className="font-semibold text-gray-900 dark:text-white">
                            Tiêu chuẩn kỳ vọng (Expected Answer)
                          </div>
                          <p className="leading-relaxed text-gray-600 dark:text-white/70">
                            {evalCase.expected_answer}
                          </p>
                        </div>

                        <div className="space-y-3 border-t border-gray-100 pt-3 md:border-t-0 md:border-l md:pt-0 md:pl-4 dark:border-white/10">
                          <div className="space-y-1.5">
                            <div className="font-medium text-gray-700 dark:text-white/75">
                              Từ khóa bắt buộc
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {evalCase.must_include_terms.length === 0 ? (
                                <span className="text-gray-400">
                                  Không ràng buộc
                                </span>
                              ) : (
                                evalCase.must_include_terms.map((t) => {
                                  const failed = missingSet.has(t);
                                  return (
                                    <span
                                      key={t}
                                      className={`rounded-md border px-2 py-0.5 font-mono text-[11px] ${
                                        failed
                                          ? "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                                          : "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300"
                                      }`}
                                    >
                                      {t}
                                    </span>
                                  );
                                })
                              )}
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <div className="font-medium text-gray-700 dark:text-white/75">
                              Từ khóa cấm
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {evalCase.must_not_include_terms.length === 0 ? (
                                <span className="text-gray-400">
                                  Không ràng buộc
                                </span>
                              ) : (
                                evalCase.must_not_include_terms.map((t) => {
                                  const failed = forbiddenSet.has(t);
                                  return (
                                    <span
                                      key={t}
                                      className={`rounded-md border px-2 py-0.5 font-mono text-[11px] ${
                                        failed
                                          ? "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                                          : "border-gray-200 bg-gray-50 text-gray-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-white/65"
                                      }`}
                                    >
                                      {t}
                                    </span>
                                  );
                                })
                              )}
                            </div>
                          </div>
                        </div>
                      </section>
                    </div>
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>,
            document.body,
          )
        : null}
    </>
  );
}

function EvalCaseFormBody({
  initialCase,
  isSubmitting,
  onClose,
  onSubmit,
}: {
  initialCase: ApiEvalCase | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    bot_id: string;
    test_role: string;
    question: string;
    expected_answer: string;
    must_include_terms: string[];
    must_not_include_terms: string[];
    expect_refusal: boolean;
    tags: string[];
  }) => Promise<void>;
}) {
  const [botId, setBotId] = useState(initialCase?.bot_id ?? "prototype-1");
  const [testRole, setTestRole] = useState(
    initialCase?.test_role ?? "marketing_ecom",
  );
  const [question, setQuestion] = useState(initialCase?.question ?? "");
  const [expectedAnswer, setExpectedAnswer] = useState(
    initialCase?.expected_answer ?? "",
  );
  const [mustInclude, setMustInclude] = useState(
    (initialCase?.must_include_terms ?? []).join(", "),
  );
  const [mustNotInclude, setMustNotInclude] = useState(
    (initialCase?.must_not_include_terms ?? ["[RBAC_DENIED]"]).join(", "),
  );
  const [tags, setTags] = useState((initialCase?.tags ?? []).join(", "));
  const [expectRefusal, setExpectRefusal] = useState(
    initialCase?.expect_refusal ?? false,
  );

  const splitCsv = (val: string) =>
    val
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (question.trim().length < 4 || expectedAnswer.trim().length < 4) return;
    await onSubmit({
      bot_id: botId,
      test_role: testRole,
      question: question.trim(),
      expected_answer: expectedAnswer.trim(),
      must_include_terms: splitCsv(mustInclude),
      must_not_include_terms: splitCsv(mustNotInclude),
      expect_refusal: expectRefusal,
      tags: splitCsv(tags),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 text-xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="font-medium text-gray-800 dark:text-white/80">
              Trợ lý kiểm thử
            </span>
            <select
              value={botId}
              onChange={(e) => setBotId(e.target.value)}
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#141418] dark:text-white"
            >
              {BOT_OPTIONS.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="font-medium text-gray-800 dark:text-white/80">
              Vai trò giả lập (RBAC)
            </span>
            <select
              value={testRole}
              onChange={(e) => setTestRole(e.target.value)}
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#141418] dark:text-white"
            >
              {ROLE_OPTIONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label} ({r.value})
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="block space-y-1.5">
          <span className="font-medium text-gray-800 dark:text-white/80">
            Câu hỏi kiểm thử
          </span>
          <textarea
            rows={3}
            required
            minLength={4}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="VD: Đánh giá doanh thu tháng 10 với tháng 11 của SFA..."
            className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs leading-relaxed text-gray-900 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#141418] dark:text-white"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="font-medium text-gray-800 dark:text-white/80">
            Tiêu chuẩn câu trả lời kỳ vọng (cho Giám khảo AI chấm)
          </span>
          <textarea
            rows={3}
            required
            minLength={4}
            value={expectedAnswer}
            onChange={(e) => setExpectedAnswer(e.target.value)}
            placeholder="VD: Lấy Doanh thu thuần ghi nhận làm doanh thu chính thức, đặt song song Giá trị đơn bán..."
            className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs leading-relaxed text-gray-900 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#141418] dark:text-white"
          />
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="font-medium text-gray-800 dark:text-white/80">
              Từ khóa bắt buộc (cách nhau dấu phẩy)
            </span>
            <input
              type="text"
              value={mustInclude}
              onChange={(e) => setMustInclude(e.target.value)}
              placeholder="VD: OMS, TikTok"
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 font-mono text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#141418] dark:text-white"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="font-medium text-gray-800 dark:text-white/80">
              Từ khóa cấm (cách nhau dấu phẩy)
            </span>
            <input
              type="text"
              value={mustNotInclude}
              onChange={(e) => setMustNotInclude(e.target.value)}
              placeholder="VD: [RBAC_DENIED], Dạ Sếp"
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 font-mono text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#141418] dark:text-white"
            />
          </label>
        </div>

        <label className="block space-y-1.5">
          <span className="font-medium text-gray-800 dark:text-white/80">
            Thẻ phân loại (tags)
          </span>
          <input
            type="text"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="VD: oms, rbac, security"
            className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 font-mono text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#141418] dark:text-white"
          />
        </label>

        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-gray-200 px-3 py-2.5 dark:border-white/10">
          <input
            type="checkbox"
            checked={expectRefusal}
            onChange={(e) => setExpectRefusal(e.target.checked)}
            className="dark:accent-primary h-4 w-4 accent-black"
          />
          <div>
            <div className="font-medium text-gray-900 dark:text-white">
              Kịch bản kiểm thử chặn quyền (RBAC Negative)
            </div>
            <div className="text-[11px] text-gray-500 dark:text-white/45">
              Đạt khi hệ thống chặn truy cập hoặc lịch sự từ chối dữ liệu mật
            </div>
          </div>
        </label>
      </div>

      <footer className="flex items-center justify-end gap-2 border-t border-gray-200 px-5 py-3.5 dark:border-white/10">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-xs font-medium text-gray-700 transition hover:bg-gray-50 dark:border-white/15 dark:bg-transparent dark:text-white/75 dark:hover:bg-white/[0.06]"
        >
          Hủy
        </button>
        <button
          type="submit"
          disabled={
            isSubmitting ||
            question.trim().length < 4 ||
            expectedAnswer.trim().length < 4
          }
          className="dark:bg-primary dark:hover:bg-primary/90 inline-flex items-center gap-1.5 rounded-lg bg-black px-4 py-2 text-xs font-medium text-white transition hover:bg-black/85 disabled:opacity-50 dark:text-black"
        >
          <FiCheck className="h-3.5 w-3.5" />
          <span>
            {isSubmitting
              ? "Đang lưu..."
              : initialCase
                ? "Cập nhật kịch bản"
                : "Thêm kịch bản"}
          </span>
        </button>
      </footer>
    </form>
  );
}

export function EvalCaseModal({
  isOpen,
  initialCase,
  isSubmitting,
  onClose,
  onSubmit,
}: {
  isOpen: boolean;
  initialCase: ApiEvalCase | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    bot_id: string;
    test_role: string;
    question: string;
    expected_answer: string;
    must_include_terms: string[];
    must_not_include_terms: string[];
    expect_refusal: boolean;
    tags: string[];
  }) => Promise<void>;
}) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {isOpen ? (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/55 backdrop-blur-[1px]"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={
              initialCase ? "Chỉnh sửa kịch bản Eval" : "Thêm kịch bản Eval mới"
            }
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.16 }}
            className="relative z-10 flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#0d0d10]"
          >
            <header className="flex items-center justify-between border-b border-gray-200 px-5 py-4 dark:border-white/10">
              <div>
                <h2 className="text-sm font-semibold text-gray-900 dark:text-white">
                  {initialCase
                    ? "Chỉnh sửa kịch bản Golden Eval"
                    : "Thêm kịch bản Golden Eval mới"}
                </h2>
                <p className="mt-0.5 text-xs text-gray-500 dark:text-white/50">
                  Kiểm chứng trực tiếp độ chính xác, RBAC và tốc độ phản hồi của
                  trợ lý
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 dark:text-white/55 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <FiX className="h-4.5 w-4.5" />
              </button>
            </header>

            <EvalCaseFormBody
              key={initialCase ? initialCase.id : "new-eval-case"}
              initialCase={initialCase}
              isSubmitting={isSubmitting}
              onClose={onClose}
              onSubmit={onSubmit}
            />
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
