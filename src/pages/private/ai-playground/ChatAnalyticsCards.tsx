import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip as ChartTooltip,
  type ChartData,
  type ChartOptions,
} from "chart.js";
import { Bar, Doughnut, Line } from "react-chartjs-2";
import ReactMarkdown, { type Components } from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import {
  FiArrowDownRight,
  FiArrowUpRight,
  FiCheck,
  FiDatabase,
  FiDownload,
  FiExternalLink,
  FiEye,
  FiFile,
  FiFileText,
  FiImage,
  FiMaximize2,
  FiPaperclip,
  FiX,
} from "react-icons/fi";
import {
  downloadMessageExportApi,
  getMessageExportUrl,
  promoteChatUploadToKbApi,
  type ApiExportCard,
  type ApiExportFormat,
  type ApiInlineChartCard,
  type ApiKbSavePromptCard,
  type ApiKpiGridCard,
  type ApiKpiMetricItem,
  type ApiUserFileAttachment,
} from "./aiApi";
import type { MockCollection } from "./mockData";
import { ResizableDrawer } from "./ResizableDrawer";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Filler,
  ChartTooltip,
  Legend,
);

const SOURCE_LABELS: Record<string, string> = {
  SFA: "Picare SFA",
  OMS: "Picare OMS",
  WMS: "Picare WMS",
  OFFICE: "Picare Office",
  MULTI: "Đa hệ thống",
  AI: "Picare AI",
};

// Curated editorial executive palette (refined cobalt, clinical teal, burnished ochre, muted iris, dusty rose)
const EDITORIAL_LIGHT_PALETTE = [
  "#3B5BDB", // Swiss Cobalt Indigo
  "#0F766E", // Deep Clinical Teal
  "#C97A2B", // Burnished Warm Ochre
  "#6D5BD0", // Muted Iris Violet
  "#BE4B6A", // Editorial Rose
  "#475569", // Cool Slate
];

const EDITORIAL_DARK_PALETTE = [
  "#748FFC", // Soft Cobalt
  "#2DD4BF", // Refined Mint Teal
  "#E8A855", // Warm Champagne Amber
  "#A78BFA", // Soft Lavender
  "#F07F9C", // Dusty Coral Rose
  "#94A3B8", // Silver Slate
];

function getEditorialSeriesColors(isDark: boolean): string[] {
  return isDark ? EDITORIAL_DARK_PALETTE : EDITORIAL_LIGHT_PALETTE;
}

function formatChartValue(
  val: number,
  format: ApiInlineChartCard["value_format"],
  unit: string,
): string {
  if (!Number.isFinite(val)) return "0";
  const formatted = new Intl.NumberFormat("vi-VN", {
    maximumFractionDigits: format === "count" ? 0 : 2,
  }).format(val);
  return unit ? `${formatted} ${unit}` : formatted;
}

function formatTableCell(val: string | number | null | undefined): string {
  if (val === null || val === undefined || val === "") return "—";
  if (typeof val === "number") {
    return new Intl.NumberFormat("vi-VN", {
      maximumFractionDigits: 2,
    }).format(val);
  }
  return String(val);
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getDeltaTextClass(tone: ApiKpiMetricItem["delta_tone"]): string {
  switch (tone) {
    case "positive":
      return "text-emerald-600 dark:text-emerald-400";
    case "negative":
      return "text-rose-600 dark:text-rose-400";
    case "warning":
      return "text-amber-600 dark:text-amber-400";
    default:
      return "text-[#5F6368] dark:text-white/55";
  }
}

/** Compact single-token delta for top-right alignment (strips verbose 'vs T10' suffix into clean row 3). */
function splitDeltaText(deltaText?: string | null): {
  compactDelta: string | null;
  comparisonNote: string | null;
} {
  if (!deltaText) return { compactDelta: null, comparisonNote: null };
  const parts = deltaText.split(" vs ");
  if (parts.length === 2) {
    return { compactDelta: parts[0].trim(), comparisonNote: `so với ${parts[1].trim()}` };
  }
  return { compactDelta: deltaText.trim(), comparisonNote: null };
}

// ============================================================================
// 1. KPI / Metric Cards Grid — Uniform 3-Row Minimalist Alignment (Zero Clutter)
// ============================================================================
export function KpiMetricGridCard({ card }: { card: ApiKpiGridCard }) {
  if (!card.metrics || card.metrics.length === 0) return null;

  const gridColsClass =
    card.metrics.length <= 2
      ? "grid-cols-1 sm:grid-cols-2"
      : card.metrics.length === 3
        ? "grid-cols-1 sm:grid-cols-3"
        : "grid-cols-2 lg:grid-cols-4";

  return (
    <motion.section
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className="space-y-2"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h4 className="truncate text-[12.5px] font-medium text-[#1F1F1F] dark:text-[#E3E3E3]">
          {card.title}
        </h4>
        <span className="shrink-0 font-mono text-[11px] text-[#747775] dark:text-white/40">
          {SOURCE_LABELS[card.source_system] ?? card.source_system}
        </span>
      </div>

      <div className={`grid gap-2.5 ${gridColsClass}`}>
        {card.metrics.map((metric) => {
          const { compactDelta, comparisonNote } = splitDeltaText(metric.delta_text);
          const footerText =
            metric.caption?.trim() ||
            comparisonNote ||
            "Số liệu chuẩn hệ thống";

          return (
            <div
              key={metric.id}
              className="flex flex-col justify-between rounded-xl border border-[#E3E7ED] bg-[#FAFBFD] px-3.5 py-3 dark:border-white/10 dark:bg-[#191A1C]"
            >
              {/* Row 1: Label + Clean inline trend indicator (no bulky badge wrap) */}
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[11.5px] text-[#5F6368] dark:text-[#9AA0A6]">
                  {metric.label}
                </span>
                {compactDelta ? (
                  <span
                    className={`inline-flex shrink-0 items-center gap-0.5 font-mono text-[11px] font-medium tabular-nums ${getDeltaTextClass(metric.delta_tone)}`}
                  >
                    {metric.delta_direction === "up" ? (
                      <FiArrowUpRight className="h-3 w-3" />
                    ) : metric.delta_direction === "down" ? (
                      <FiArrowDownRight className="h-3 w-3" />
                    ) : null}
                    <span>{compactDelta}</span>
                  </span>
                ) : null}
              </div>

              {/* Row 2: Crisp primary figure */}
              <p className="mt-1.5 font-mono text-[19px] leading-tight font-semibold text-[#111111] tabular-nums dark:text-white">
                {metric.value_formatted}
              </p>

              {/* Row 3: Fixed single-line footer for identical card alignment */}
              <p className="mt-1.5 truncate text-[11px] text-[#747775] dark:text-white/45">
                {footerText}
              </p>
            </div>
          );
        })}
      </div>
    </motion.section>
  );
}

// ============================================================================
// 2. Inline Minimalist Monochrome Chart (Legend BELOW + Full Detail on Expand)
// ============================================================================
function ChartCanvasRenderer({
  card,
  activeType,
  isDark,
  expanded = false,
  onChartInstance,
}: {
  card: ApiInlineChartCard;
  activeType: ApiInlineChartCard["chart_type"];
  isDark: boolean;
  expanded?: boolean;
  onChartInstance?: (chart: ChartJS | null) => void;
}) {
  const barRef = useRef<ChartJS<"bar"> | null>(null);
  const lineRef = useRef<ChartJS<"line"> | null>(null);
  const doughnutRef = useRef<ChartJS<"doughnut"> | null>(null);

  useEffect(() => {
    if (!onChartInstance) return;
    if (activeType === "doughnut") onChartInstance(doughnutRef.current);
    else if (activeType === "line") onChartInstance(lineRef.current);
    else onChartInstance(barRef.current);
  }, [activeType, card, isDark, onChartInstance]);

  const palette = getEditorialSeriesColors(isDark);
  const gridColor = isDark ? "rgba(255,255,255,0.06)" : "rgba(24,24,27,0.06)";
  const tickColor = isDark ? "#8E8E93" : "#71717A";
  const tooltipBg = isDark ? "#09090B" : "#18181B";

  const isHorizontal = activeType === "horizontal_bar";
  const isDoughnut = activeType === "doughnut";

  const barOrLineData = useMemo(() => {
    return {
      labels: card.labels,
      datasets: card.datasets.map((ds, idx) => {
        const seriesColor = palette[idx % palette.length];
        if (activeType === "line") {
          return {
            label: ds.label,
            data: ds.data,
            borderColor: seriesColor,
            backgroundColor: `${seriesColor}1A`,
            borderWidth: 2,
            pointRadius: expanded ? 3.5 : 2.5,
            pointHoverRadius: 5,
            pointBackgroundColor: seriesColor,
            pointBorderColor: isDark ? "#191A1C" : "#FAFBFD",
            pointBorderWidth: 1.5,
            tension: 0.28,
            fill: card.datasets.length === 1,
          };
        }
        return {
          label: ds.label,
          data: ds.data,
          backgroundColor: isDark ? `${seriesColor}E0` : `${seriesColor}EB`,
          hoverBackgroundColor: seriesColor,
          borderRadius: 4,
          borderSkipped: false as const,
          maxBarThickness: isHorizontal ? (expanded ? 22 : 14) : expanded ? 32 : 20,
        };
      }),
    };
  }, [activeType, card.datasets, card.labels, expanded, isDark, isHorizontal, palette]);

  const doughnutData: ChartData<"doughnut"> = useMemo(() => {
    const first = card.datasets[0];
    return {
      labels: card.labels,
      datasets: [
        {
          label: first?.label ?? card.title,
          data: first?.data ?? [],
          backgroundColor: card.labels.map((_, i) => palette[i % palette.length]),
          borderColor: isDark ? "#191A1C" : "#FAFBFD",
          borderWidth: 2,
          hoverOffset: 4,
        },
      ],
    };
  }, [card.datasets, card.labels, card.title, isDark, palette]);

  const cartesianOptions = useMemo(() => {
    return {
      responsive: true,
      maintainAspectRatio: false,
      indexAxis: (isHorizontal ? "y" : "x") as "x" | "y",
      interaction: {
        mode: "index" as const,
        intersect: false,
      },
      plugins: {
        // Always disable Chart.js top legend; render clean monochrome legend BELOW canvas!
        legend: { display: false },
        tooltip: {
          backgroundColor: tooltipBg,
          titleColor: "#FAFAFA",
          bodyColor: "#E4E4E7",
          padding: 10,
          cornerRadius: 8,
          displayColors: true,
          callbacks: {
            label: (ctx: {
              dataset: { label?: string };
              parsed: { x?: number | null; y?: number | null };
            }) => {
              const rawVal = isHorizontal ? ctx.parsed.x : ctx.parsed.y;
              return ` ${ctx.dataset.label || ""}: ${formatChartValue(Number(rawVal ?? 0), card.value_format, card.unit)}`;
            },
          },
        },
      },
      scales: {
        x: {
          grid: {
            display: expanded && isHorizontal,
            color: gridColor,
          },
          border: { display: false },
          ticks: {
            color: tickColor,
            font: { size: expanded ? 11 : 10.5 },
            maxRotation: 0,
            autoSkip: true,
          },
        },
        y: {
          beginAtZero: true,
          grid: {
            display: !isHorizontal,
            color: gridColor,
          },
          border: { display: false },
          ticks: {
            color: tickColor,
            font: { size: expanded ? 11 : 10.5 },
            maxTicksLimit: expanded ? 7 : 4,
          },
        },
      },
    };
  }, [card.unit, card.value_format, expanded, gridColor, isHorizontal, tickColor, tooltipBg]);

  const doughnutOptions: ChartOptions<"doughnut"> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      cutout: "68%",
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: tooltipBg,
          titleColor: "#FAFAFA",
          bodyColor: "#E4E4E7",
          padding: 10,
          cornerRadius: 8,
          callbacks: {
            label: (ctx) => {
              const val = Number(ctx.parsed ?? 0);
              return ` ${ctx.label}: ${formatChartValue(val, card.value_format, card.unit)}`;
            },
          },
        },
      },
    }),
    [card.unit, card.value_format, tooltipBg],
  );

  if (isDoughnut) {
    return (
      <Doughnut
        ref={doughnutRef}
        data={doughnutData}
        options={doughnutOptions}
      />
    );
  }
  if (activeType === "line") {
    return (
      <Line
        ref={lineRef}
        data={barOrLineData as ChartData<"line">}
        options={cartesianOptions as ChartOptions<"line">}
      />
    );
  }
  return (
    <Bar
      ref={barRef}
      data={barOrLineData as ChartData<"bar">}
      options={cartesianOptions as ChartOptions<"bar">}
    />
  );
}

/** Clean bottom legend strip placed strictly BELOW the chart canvas. */
function BottomMonochromeLegend({
  card,
  isDark,
}: {
  card: ApiInlineChartCard;
  isDark: boolean;
}) {
  const palette = getEditorialSeriesColors(isDark);
  const items =
    card.chart_type === "doughnut"
      ? card.labels.map((label, idx) => ({
          label,
          color: palette[idx % palette.length],
        }))
      : card.datasets.map((ds, idx) => ({
          label: ds.label,
          color: palette[idx % palette.length],
        }));

  if (items.length === 0) return null;

  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[#E3E7ED]/80 pt-2.5 dark:border-white/[0.08]">
      {items.map((item) => (
        <span
          key={item.label}
          className="inline-flex items-center gap-1.5 text-[11px] text-[#5F6368] dark:text-[#A1A1AA]"
        >
          <span
            className="h-2 w-2 shrink-0 rounded-[2px] border border-black/15 dark:border-white/15"
            style={{ backgroundColor: item.color }}
          />
          <span>{item.label}</span>
        </span>
      ))}
      {card.unit ? (
        <span className="ml-auto font-mono text-[10.5px] text-[#8E918F] dark:text-white/35">
          Đơn vị: {card.unit}
        </span>
      ) : null}
    </div>
  );
}

function SingleInlineChartCard({
  card,
  isDark,
}: {
  card: ApiInlineChartCard;
  isDark: boolean;
}) {
  const [activeType, setActiveType] = useState<ApiInlineChartCard["chart_type"]>(
    card.chart_type,
  );
  const [isExpanded, setIsExpanded] = useState(false);
  const expandedChartRef = useRef<ChartJS | null>(null);

  useEffect(() => {
    if (!isExpanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsExpanded(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isExpanded]);

  const canSwitchBarLine =
    Array.isArray(card.switchable_types) &&
    card.switchable_types.includes("bar") &&
    card.switchable_types.includes("line");

  const handleDownloadPng = () => {
    const chart = expandedChartRef.current;
    if (!chart) return;
    const url = chart.toBase64Image("image/png", 1);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${card.chart_id}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const inlineHeightClass =
    card.chart_type === "horizontal_bar" && card.labels.length >= 6
      ? "h-[210px]"
      : "h-[175px]";

  return (
    <>
      {/* Minimalist Inline Preview Card (clean monochrome, expand for details) */}
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: "easeOut" }}
        className="flex flex-col rounded-xl border border-[#E3E7ED] bg-[#FAFBFD] p-4 dark:border-white/10 dark:bg-[#191A1C]"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <h4 className="truncate text-[12.5px] font-medium text-[#1F1F1F] dark:text-[#E3E3E3]">
            {card.title}
          </h4>
          <button
            type="button"
            onClick={() => setIsExpanded(true)}
            title="Mở rộng xem chi tiết"
            aria-label="Mở rộng xem chi tiết biểu đồ"
            className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] text-[#5F6368] transition hover:bg-[#ECEFF4] hover:text-[#111111] dark:text-white/50 dark:hover:bg-white/[0.08] dark:hover:text-white"
          >
            <FiMaximize2 className="h-3 w-3" />
            <span>Chi tiết</span>
          </button>
        </div>

        <div className={`relative w-full ${inlineHeightClass}`}>
          <ChartCanvasRenderer
            card={card}
            activeType={activeType}
            isDark={isDark}
          />
        </div>

        <BottomMonochromeLegend card={card} isDark={isDark} />
      </motion.div>

      {/* Expanded Detail Modal: Chart + Bar/Line Switcher + PNG Export + Data Breakdown Table */}
      {typeof document !== "undefined"
        ? createPortal(
            <AnimatePresence>
              {isExpanded ? (
                <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 sm:p-6">
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => setIsExpanded(false)}
                    className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
                  />
                  <motion.div
                    initial={{ opacity: 0, scale: 0.97, y: 8 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.97, y: 8 }}
                    transition={{ duration: 0.16 }}
                    className="relative z-10 flex max-h-[88vh] w-full max-w-[880px] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl dark:border-white/12 dark:bg-[#121315]"
                  >
                    <header className="flex items-start justify-between gap-4 border-b border-gray-200 px-6 py-4 dark:border-white/10">
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                          {card.title}
                        </h3>
                        {card.subtitle ? (
                          <p className="mt-0.5 text-xs text-gray-500 dark:text-white/50">
                            {card.subtitle}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {canSwitchBarLine ? (
                          <div className="flex items-center rounded-lg border border-gray-200 bg-gray-50 p-0.5 dark:border-white/12 dark:bg-white/[0.04]">
                            <button
                              type="button"
                              onClick={() => setActiveType("bar")}
                              className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                                activeType === "bar"
                                  ? "bg-black text-white dark:bg-white dark:text-black"
                                  : "text-gray-500 hover:text-black dark:text-white/55 dark:hover:text-white"
                              }`}
                            >
                              Cột
                            </button>
                            <button
                              type="button"
                              onClick={() => setActiveType("line")}
                              className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                                activeType === "line"
                                  ? "bg-black text-white dark:bg-white dark:text-black"
                                  : "text-gray-500 hover:text-black dark:text-white/55 dark:hover:text-white"
                              }`}
                            >
                              Đường
                            </button>
                          </div>
                        ) : null}

                        <button
                          type="button"
                          onClick={handleDownloadPng}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 transition hover:border-black hover:text-black dark:border-white/12 dark:bg-white/[0.04] dark:text-white/80 dark:hover:border-white/30"
                        >
                          <FiImage className="h-3.5 w-3.5" />
                          <span>Tải PNG</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setIsExpanded(false)}
                          aria-label="Đóng biểu đồ"
                          className="rounded-lg p-1.5 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 dark:text-white/55 dark:hover:bg-white/10 dark:hover:text-white"
                        >
                          <FiX className="h-4.5 w-4.5" />
                        </button>
                      </div>
                    </header>

                    <div className="flex-1 overflow-y-auto px-6 py-5">
                      <div className="relative h-[300px] w-full">
                        <ChartCanvasRenderer
                          card={card}
                          activeType={activeType}
                          isDark={isDark}
                          expanded
                          onChartInstance={(inst) => {
                            expandedChartRef.current = inst;
                          }}
                        />
                      </div>

                      <BottomMonochromeLegend card={card} isDark={isDark} />

                      {card.footnote ? (
                        <p className="mt-2 text-xs text-gray-500 dark:text-white/45">
                          {card.footnote}
                        </p>
                      ) : null}

                      {/* Detailed Data Table revealed only in Expanded Mode */}
                      <div className="mt-5 overflow-x-auto rounded-xl border border-gray-200 dark:border-white/10">
                        <table className="w-full border-collapse text-left text-xs">
                          <thead className="bg-gray-50 dark:bg-white/[0.04]">
                            <tr>
                              <th className="border-b border-gray-200 px-3.5 py-2.5 font-medium text-gray-600 dark:border-white/10 dark:text-white/70">
                                Phân mục
                              </th>
                              {card.datasets.map((ds) => (
                                <th
                                  key={ds.label}
                                  className="border-b border-gray-200 px-3.5 py-2.5 text-right font-medium text-gray-600 dark:border-white/10 dark:text-white/70"
                                >
                                  {ds.label}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100 dark:divide-white/[0.06]">
                            {card.labels.map((lbl, rowIdx) => (
                              <tr
                                key={`${lbl}-${rowIdx}`}
                                className="hover:bg-gray-50/70 dark:hover:bg-white/[0.02]"
                              >
                                <td className="px-3.5 py-2 font-medium text-gray-900 dark:text-white">
                                  {lbl}
                                </td>
                                {card.datasets.map((ds) => (
                                  <td
                                    key={`${ds.label}-${rowIdx}`}
                                    className="px-3.5 py-2 text-right font-mono text-gray-800 tabular-nums dark:text-white/85"
                                  >
                                    {formatChartValue(
                                      Number(ds.data[rowIdx] ?? 0),
                                      card.value_format,
                                      card.unit,
                                    )}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </motion.div>
                </div>
              ) : null}
            </AnimatePresence>,
            document.body,
          )
        : null}
    </>
  );
}

export function InlineMiniChartGrid({
  charts,
  isDark,
}: {
  charts: ApiInlineChartCard[];
  isDark: boolean;
}) {
  if (!charts || charts.length === 0) return null;

  return (
    <div
      className={`grid gap-3 ${
        charts.length === 1 ? "grid-cols-1" : "grid-cols-1 lg:grid-cols-2"
      }`}
    >
      {charts.map((chart) => (
        <SingleInlineChartCard
          key={chart.chart_id}
          card={chart}
          isDark={isDark}
        />
      ))}
    </div>
  );
}

// ============================================================================
// 3. File Attachment / Export Card + Slide-over Table Preview Drawer
// ============================================================================
const EXPORT_FORMAT_META: Record<
  ApiExportFormat,
  { short: string; buttonLabel: string; badgeClass: string }
> = {
  docx: {
    short: "DOCX",
    buttonLabel: "Word (.docx)",
    badgeClass:
      "border-blue-200/90 bg-blue-50/80 text-blue-700 dark:border-blue-500/25 dark:bg-blue-500/12 dark:text-blue-300",
  },
  pdf: {
    short: "PDF",
    buttonLabel: "PDF (.pdf)",
    badgeClass:
      "border-rose-200/90 bg-rose-50/80 text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/12 dark:text-rose-300",
  },
  xlsx: {
    short: "XLSX",
    buttonLabel: "Excel (.xlsx)",
    badgeClass:
      "border-emerald-200/90 bg-emerald-50/80 text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/12 dark:text-emerald-300",
  },
  csv: {
    short: "CSV",
    buttonLabel: "CSV",
    badgeClass:
      "border-[#DDE3EA] bg-white text-[#444746] dark:border-white/12 dark:bg-white/[0.05] dark:text-white/75",
  },
  md: {
    short: "MD",
    buttonLabel: "Markdown",
    badgeClass:
      "border-[#DDE3EA] bg-white text-[#444746] dark:border-white/12 dark:bg-white/[0.05] dark:text-white/75",
  },
};

const PREVIEW_REMARK_PLUGINS = [remarkGfm, remarkMath];
const PREVIEW_REHYPE_PLUGINS = [rehypeKatex];

const DOCUMENT_PREVIEW_MARKDOWN_COMPONENTS: Components = {
  h1: ({ children }) => (
    <h1 className="mt-5 mb-3 text-[18px] leading-snug font-bold text-[#111827] first:mt-0 dark:text-white">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="mt-6 mb-2.5 border-b border-[#E5E7EB] pb-1.5 text-[15px] leading-snug font-semibold text-[#111827] first:mt-0 dark:border-white/10 dark:text-white">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="mt-4.5 mb-2 text-[14px] leading-snug font-semibold text-[#1F2937] first:mt-0 dark:text-white/95">
      {children}
    </h3>
  ),
  h4: ({ children }) => (
    <h4 className="mt-3.5 mb-1.5 text-[13.5px] leading-snug font-medium text-[#1F2937] first:mt-0 dark:text-white/90">
      {children}
    </h4>
  ),
  p: ({ children }) => (
    <p className="my-2.5 text-[13.5px] leading-[1.75] text-[#1F2937] first:mt-0 last:mb-0 dark:text-[#E3E3E3]">
      {children}
    </p>
  ),
  ul: ({ children }) => (
    <ul className="my-2.5 list-disc space-y-1.5 pl-5 text-[13.5px] leading-[1.7] text-[#1F2937] dark:text-[#E3E3E3]">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="my-2.5 list-decimal space-y-1.5 pl-5 text-[13.5px] leading-[1.7] text-[#1F2937] dark:text-[#E3E3E3]">
      {children}
    </ol>
  ),
  li: ({ children }) => (
    <li className="pl-0.5 marker:text-[#6B7280] dark:marker:text-white/40">
      {children}
    </li>
  ),
  strong: ({ children }) => (
    <strong className="font-semibold text-[#111827] dark:text-white">
      {children}
    </strong>
  ),
  em: ({ children }) => (
    <em className="italic text-[#374151] dark:text-[#C4C7C5]">{children}</em>
  ),
  hr: () => (
    <hr className="my-5 border-0 border-t border-[#E5E7EB] dark:border-white/10" />
  ),
  blockquote: ({ children }) => (
    <blockquote className="my-3.5 rounded-r-lg border-l-2 border-[#111827] bg-[#F8FAFC] px-4 py-2.5 text-[13px] leading-[1.65] text-[#374151] [&_p]:my-0 [&_p]:text-inherit dark:border-white/40 dark:bg-white/[0.04] dark:text-[#C4C7C5]">
      {children}
    </blockquote>
  ),
  pre: ({ children }) => (
    <pre className="my-3.5 w-full overflow-x-auto rounded-lg border border-[#E5E7EB] bg-[#F8FAFC] px-3.5 py-3 font-mono text-[12px] leading-relaxed text-[#1F2937] [&_code]:bg-transparent [&_code]:p-0 dark:border-white/10 dark:bg-white/[0.04] dark:text-[#E3E3E3]">
      {children}
    </pre>
  ),
  code: ({ children }) => (
    <code className="rounded bg-[#F3F4F6] px-1.5 py-0.5 font-mono text-[12px] text-[#111827] dark:bg-white/10 dark:text-[#E3E3E3]">
      {children}
    </code>
  ),
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="text-[#0B57D0] underline decoration-[#0B57D0]/35 underline-offset-2 transition hover:decoration-[#0B57D0] dark:text-[#A8C7FA]"
    >
      {children}
    </a>
  ),
  table: ({ children }) => (
    <div className="my-4 w-full overflow-x-auto rounded-lg border border-[#E5E7EB] bg-white dark:border-white/10 dark:bg-[#18191C]">
      <table className="w-full border-collapse text-left text-[12.5px] leading-[1.55]">
        {children}
      </table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="bg-[#F8FAFC] dark:bg-white/[0.05]">{children}</thead>
  ),
  tbody: ({ children }) => (
    <tbody className="divide-y divide-[#EEF2F6] dark:divide-white/[0.07]">
      {children}
    </tbody>
  ),
  tr: ({ children }) => (
    <tr className="transition-colors hover:bg-[#F9FAFB] dark:hover:bg-white/[0.025]">
      {children}
    </tr>
  ),
  th: ({ children }) => (
    <th className="border-b border-[#E5E7EB] px-3.5 py-2.5 text-[12px] font-semibold whitespace-nowrap text-[#374151] dark:border-white/10 dark:text-white/85">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="px-3.5 py-2 align-top text-[12.5px] text-[#1F2937] dark:text-[#E3E3E3]">
      {children}
    </td>
  ),
};

export function StyledDocumentMarkdown({
  markdown,
  className = "",
}: {
  markdown: string;
  className?: string;
}) {
  return (
    <div className={`ai-markdown-math ${className}`.trim()}>
      <ReactMarkdown
        remarkPlugins={PREVIEW_REMARK_PLUGINS}
        rehypePlugins={PREVIEW_REHYPE_PLUGINS}
        components={DOCUMENT_PREVIEW_MARKDOWN_COMPONENTS}
      >
        {markdown}
      </ReactMarkdown>
    </div>
  );
}

function stripLeadingMottoLines(markdown: string, documentTitle?: string): string {
  const lines = (markdown || "").split("\n");
  const out: string[] = [];
  let budget = 8;
  const normTitle = (documentTitle ?? "").trim().toLowerCase();
  let removedDupTitle = false;

  for (const line of lines) {
    const trimmed = line.trim();
    const low = trimmed.toLowerCase();
    if (
      budget > 0 &&
      (low.includes("cộng hòa xã hội chủ nghĩa việt nam") ||
        low.includes("cộng hoà xã hội chủ nghĩa việt nam") ||
        low.includes("độc lập - tự do - hạnh phúc") ||
        low.includes("độc lập – tự do – hạnh phúc"))
    ) {
      budget -= 1;
      continue;
    }
    if (
      !removedDupTitle &&
      out.every((prev) => !prev.trim()) &&
      normTitle &&
      trimmed.startsWith("#")
    ) {
      const headingText = trimmed.replace(/^#+\s*/, "").replace(/^\*+|\*+$/g, "").trim().toLowerCase();
      if (headingText === normTitle) {
        removedDupTitle = true;
        continue;
      }
    }
    if (trimmed) budget = Math.max(0, budget - 1);
    out.push(line);
  }
  return out.join("\n").trim();
}

function sanitizeExportSubtitle(card: ApiExportCard): string {
  const raw = (card.description ?? "").trim();
  const cleaned = raw
    .replace(/·?\s*quốc hiệu\s*&\s*tiêu ngữ\s*picare/gi, "")
    .replace(/quốc hiệu\s*&\s*tiêu ngữ\s*picare\s*·?/gi, "")
    .replace(/^·\s*|\s*·$/g, "")
    .trim();
  if (cleaned) return cleaned;
  const docType = card.doc_meta?.document_type;
  if (docType === "administrative") return "Văn bản hành chính";
  if (docType === "spreadsheet") return "Bảng tính Excel";
  return "Tài liệu xuất file";
}

function shouldShowDocumentSubtitle(desc: string): boolean {
  const low = desc.trim().toLowerCase();
  if (!low) return false;
  return !(
    low.includes("quốc hiệu") ||
    low.includes("tiêu ngữ") ||
    low.includes("word / pdf") ||
    low.includes("bảng tính excel") ||
    low === "văn bản hành chính" ||
    low === "tài liệu & báo cáo" ||
    low === "báo cáo & tài liệu"
  );
}

function ExportTablePreviewDrawer({
  card,
  messageId,
  assistantContent,
  onClose,
}: {
  card: ApiExportCard | null;
  messageId: string;
  assistantContent: string;
  onClose: () => void;
}) {
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const [previewTab, setPreviewTab] = useState<"document" | "pdf" | "sheets">("document");
  const [downloadingFmt, setDownloadingFmt] = useState<ApiExportFormat | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const safeSheetIdx = card
    ? Math.min(activeSheetIdx, Math.max(0, card.sheets.length - 1))
    : 0;
  const activeSheet = card?.sheets[safeSheetIdx] ?? null;

  const pdfInlineUrl = card
    ? getMessageExportUrl({
        messageId,
        exportId: card.export_id,
        format: "pdf",
        inline: true,
      })
    : null;
  const hasSheets = Boolean(card && card.sheets.length > 0);
  const hasPdfTab = Boolean(card && card.formats.includes("pdf") && pdfInlineUrl);

  const effectiveTab =
    previewTab === "sheets" && !hasSheets
      ? "document"
      : previewTab === "pdf" && !hasPdfTab
        ? "document"
        : previewTab;

  const triggerDownload = async (format: ApiExportFormat) => {
    if (!card) return;
    setDownloadingFmt(format);
    setDownloadError(null);
    try {
      await downloadMessageExportApi({
        messageId,
        exportId: card.export_id,
        format,
        filenameBase: card.filename_base,
        sheetIndex: safeSheetIdx,
        fallbackCard: card,
        fallbackMarkdown: assistantContent,
      });
    } catch (err: unknown) {
      setDownloadError(
        err instanceof Error ? err.message : `Không thể tải tệp .${format}.`,
      );
    } finally {
      window.setTimeout(() => setDownloadingFmt(null), 400);
    }
  };

  const primaryFormat: ApiExportFormat =
    card?.primary_format ??
    (card?.formats.includes("docx")
      ? "docx"
      : card?.formats.includes("xlsx")
        ? "xlsx"
        : card?.formats[0] ?? "docx");

  const docMeta = card?.doc_meta;
  const cleanPreviewMarkdown = stripLeadingMottoLines(
    assistantContent,
    card?.title,
  );
  const cleanedDocSubtitle = card ? sanitizeExportSubtitle(card) : "";
  const showDocSubtitle = shouldShowDocumentSubtitle(cleanedDocSubtitle);

  return (
    <ResizableDrawer
      open={Boolean(card)}
      onClose={onClose}
      ariaLabel="Xem trước tài liệu xuất"
      defaultWidth={820}
      minWidth={520}
      storageKey="chat-export"
    >
      {card ? (
        <>
          <header className="flex items-start justify-between gap-3 border-b border-gray-200 px-5 py-4 dark:border-white/10">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500 dark:text-white/50">
                <FiFileText className="h-3.5 w-3.5" />
                <span>{SOURCE_LABELS[card.source_system] ?? card.source_system}</span>
                <span>·</span>
                <span className="font-mono">
                  {card.filename_base}.{primaryFormat}
                </span>
              </div>
              <h2 className="mt-1 truncate text-sm font-semibold text-gray-900 dark:text-white">
                {card.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng xem trước"
              className="rounded-lg p-1.5 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 dark:text-white/55 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <FiX className="h-4.5 w-4.5" />
            </button>
          </header>

          {/* View Mode + Download Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-gray-200 px-5 py-3 dark:border-white/10">
            <div className="flex items-center gap-1 rounded-lg border border-gray-200 bg-gray-100/80 p-0.5 text-xs dark:border-white/10 dark:bg-white/[0.04]">
              <button
                type="button"
                onClick={() => setPreviewTab("document")}
                className={`rounded-md px-2.5 py-1 transition ${
                  effectiveTab === "document"
                    ? "bg-white font-medium text-gray-900 shadow-xs dark:bg-white/12 dark:text-white"
                    : "text-gray-600 hover:text-gray-900 dark:text-white/55 dark:hover:text-white"
                }`}
              >
                Bản văn bản
              </button>
              {hasPdfTab ? (
                <button
                  type="button"
                  onClick={() => setPreviewTab("pdf")}
                  className={`rounded-md px-2.5 py-1 transition ${
                    effectiveTab === "pdf"
                      ? "bg-white font-medium text-gray-900 shadow-xs dark:bg-white/12 dark:text-white"
                      : "text-gray-600 hover:text-gray-900 dark:text-white/55 dark:hover:text-white"
                  }`}
                >
                  PDF thật
                </button>
              ) : null}
              {hasSheets ? (
                <button
                  type="button"
                  onClick={() => setPreviewTab("sheets")}
                  className={`rounded-md px-2.5 py-1 transition ${
                    effectiveTab === "sheets"
                      ? "bg-white font-medium text-gray-900 shadow-xs dark:bg-white/12 dark:text-white"
                      : "text-gray-600 hover:text-gray-900 dark:text-white/55 dark:hover:text-white"
                  }`}
                >
                  Bảng Excel ({card.sheets.length})
                </button>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {card.formats.map((fmt) => {
                const isPrimary = fmt === primaryFormat;
                const meta = EXPORT_FORMAT_META[fmt];
                return (
                  <button
                    key={fmt}
                    type="button"
                    disabled={downloadingFmt !== null}
                    onClick={() => void triggerDownload(fmt)}
                    className={
                      isPrimary
                        ? "dark:bg-primary dark:hover:bg-primary/85 inline-flex items-center gap-1.5 rounded-lg bg-black px-3 py-1.5 text-xs font-medium text-white transition hover:bg-black/85 disabled:opacity-50 dark:text-black"
                        : "inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-800 transition hover:border-black disabled:opacity-50 dark:border-white/15 dark:bg-white/[0.04] dark:text-white/85 dark:hover:border-white/35"
                    }
                  >
                    {isPrimary ? <FiDownload className="h-3.5 w-3.5" /> : null}
                    <span>
                      {downloadingFmt === fmt ? "Đang tạo..." : meta.buttonLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {downloadError ? (
            <div className="border-b border-rose-200 bg-rose-50/80 px-5 py-2 text-xs text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-300">
              {downloadError}
            </div>
          ) : null}

          {/* Drawer Body */}
          <div className="min-h-0 flex-1 overflow-auto bg-[#F1F5F9]/80 p-5 sm:p-7 dark:bg-[#090A0D]">
            {effectiveTab === "document" ? (
              <div className="mx-auto max-w-[740px] rounded-2xl border border-[#E2E8F0] bg-white px-7 py-8 shadow-[0_1px_3px_rgba(15,23,42,0.06),0_8px_24px_rgba(15,23,42,0.04)] sm:px-12 sm:py-11 dark:border-white/10 dark:bg-[#141518] dark:shadow-none">
                {/* Official 2-column administrative header */}
                {docMeta?.include_motto !== false ? (
                  <div className="mb-7 grid grid-cols-1 gap-5 border-b border-[#E5E7EB] pb-6 text-center sm:grid-cols-12 dark:border-white/10">
                    <div className="sm:col-span-5">
                      <p className="text-[12px] leading-snug font-bold text-[#111827] dark:text-white">
                        {docMeta?.organization ?? "CÔNG TY TNHH PICARE VIỆT NAM"}
                      </p>
                      <div className="mx-auto my-2 h-px w-20 bg-[#9CA3AF] dark:bg-white/30" />
                      <p className="text-[11.5px] italic text-[#4B5563] dark:text-white/55">
                        {docMeta?.doc_number ?? "Số: .../PIC"}
                      </p>
                    </div>
                    <div className="sm:col-span-7">
                      <p className="text-[12px] leading-snug font-bold text-[#111827] dark:text-white">
                        {docMeta?.national_motto_top ??
                          "CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM"}
                      </p>
                      <p className="mt-0.5 text-[12px] font-semibold text-[#111827] dark:text-white">
                        {docMeta?.national_motto_bottom ??
                          "Độc lập - Tự do - Hạnh phúc"}
                      </p>
                      <div className="mx-auto my-2 h-px w-28 bg-[#9CA3AF] dark:bg-white/30" />
                      <p className="text-[11.5px] italic text-[#4B5563] dark:text-white/55">
                        {docMeta?.issue_place_date ?? "TP. Hồ Chí Minh"}
                      </p>
                    </div>
                  </div>
                ) : null}

                <div className="mb-6 text-center">
                  <h3 className="text-[18px] leading-snug font-bold text-[#111827] dark:text-white">
                    {card.title}
                  </h3>
                  {showDocSubtitle ? (
                    <p className="mt-1.5 text-[12.5px] italic text-[#6B7280] dark:text-white/50">
                      {cleanedDocSubtitle}
                    </p>
                  ) : null}
                </div>

                <StyledDocumentMarkdown
                  markdown={
                    cleanPreviewMarkdown || "Nội dung tài liệu sẵn sàng xuất file."
                  }
                />

                {docMeta?.include_signature ? (
                  <div className="mt-10 grid grid-cols-2 gap-8 border-t border-[#E5E7EB] pt-7 text-center text-[12.5px] dark:border-white/10">
                    <div>
                      <p className="font-semibold text-[#111827] dark:text-white">
                        {docMeta.signer_left}
                      </p>
                      <p className="mt-1 text-[11.5px] italic text-[#6B7280] dark:text-white/45">
                        (Ký, ghi rõ họ tên)
                      </p>
                      <div className="h-14" />
                    </div>
                    <div>
                      <p className="font-semibold text-[#111827] dark:text-white">
                        {docMeta.signer_right}
                      </p>
                      <p className="mt-1 text-[11.5px] italic text-[#6B7280] dark:text-white/45">
                        (Ký, ghi rõ họ tên)
                      </p>
                      <div className="h-14" />
                    </div>
                  </div>
                ) : null}
              </div>
            ) : effectiveTab === "pdf" && pdfInlineUrl ? (
              <div className="flex h-full min-h-[540px] flex-col gap-2.5">
                <div className="flex items-center justify-between text-xs text-gray-500 dark:text-white/55">
                  <span>Bản PDF kết xuất trực tiếp từ máy chủ Picare AI</span>
                  <a
                    href={pdfInlineUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-gray-900 hover:underline dark:text-white"
                  >
                    <span>Mở PDF tab mới</span>
                    <FiExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
                <iframe
                  title={card.title}
                  src={pdfInlineUrl}
                  className="h-full min-h-[540px] w-full flex-1 rounded-xl border border-[#E2E8F0] bg-white shadow-xs dark:border-white/10"
                />
              </div>
            ) : activeSheet && activeSheet.columns.length > 0 ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {card.sheets.length > 1 ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {card.sheets.map((sheet, idx) => (
                        <button
                          key={sheet.name}
                          type="button"
                          onClick={() => setActiveSheetIdx(idx)}
                          className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                            idx === safeSheetIdx
                              ? "bg-black text-white dark:bg-white dark:text-black"
                              : "bg-white text-gray-700 hover:bg-gray-100 dark:bg-white/[0.06] dark:text-white/70 dark:hover:bg-white/[0.12]"
                          }`}
                        >
                          {sheet.name} ({sheet.rows.length})
                        </button>
                      ))}
                    </div>
                  ) : (
                    <span className="text-xs font-medium text-gray-700 dark:text-white/75">
                      {activeSheet.name}
                    </span>
                  )}
                  <span className="font-mono text-[11px] text-gray-500 tabular-nums dark:text-white/45">
                    {activeSheet.columns.length} cột · {activeSheet.rows.length} dòng
                  </span>
                </div>

                <div className="overflow-x-auto rounded-xl border border-[#E2E8F0] bg-white shadow-xs dark:border-white/10 dark:bg-[#141518]">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="bg-[#F8FAFC] dark:bg-white/[0.05]">
                      <tr>
                        {activeSheet.columns.map((col) => (
                          <th
                            key={col}
                            className="border-b border-[#E2E8F0] px-3.5 py-2.5 font-semibold whitespace-nowrap text-[#374151] dark:border-white/10 dark:text-white/85"
                          >
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF2F6] dark:divide-white/[0.06]">
                      {activeSheet.rows.map((row, rIdx) => (
                        <tr
                          key={rIdx}
                          className="odd:bg-white even:bg-[#FAFBFD] hover:bg-[#F1F5F9]/70 dark:odd:bg-transparent dark:even:bg-white/[0.015] dark:hover:bg-white/[0.04]"
                        >
                          {activeSheet.columns.map((col, cIdx) => {
                            const cell = row[cIdx];
                            const isNum = typeof cell === "number";
                            return (
                              <td
                                key={`${rIdx}-${col}`}
                                className={`px-3.5 py-2 text-[#1F2937] dark:text-white/85 ${
                                  isNum ? "text-right font-mono whitespace-nowrap tabular-nums" : ""
                                }`}
                              >
                                {formatTableCell(cell)}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
          </div>
        </>
      ) : null}
    </ResizableDrawer>
  );
}

export function ExportAttachmentCardList({
  cards,
  messageId,
  assistantContent = "",
  disabled = false,
}: {
  cards: ApiExportCard[];
  messageId: string;
  assistantContent?: string;
  disabled?: boolean;
}) {
  const [previewCard, setPreviewCard] = useState<ApiExportCard | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [doneKey, setDoneKey] = useState<string | null>(null);
  const [cardError, setCardError] = useState<Record<string, string>>({});

  if (!cards || cards.length === 0) return null;

  const handleDownload = async (card: ApiExportCard, format: ApiExportFormat) => {
    const key = `${card.export_id}:${format}`;
    setBusyKey(key);
    setCardError((prev) => ({ ...prev, [card.export_id]: "" }));
    try {
      await downloadMessageExportApi({
        messageId,
        exportId: card.export_id,
        format,
        filenameBase: card.filename_base,
        fallbackCard: card,
        fallbackMarkdown: assistantContent,
      });
      setDoneKey(key);
      window.setTimeout(() => {
        setDoneKey((curr) => (curr === key ? null : curr));
      }, 1800);
    } catch (err: unknown) {
      setCardError((prev) => ({
        ...prev,
        [card.export_id]:
          err instanceof Error ? err.message : `Không thể tải tệp .${format}.`,
      }));
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <>
      <div className="space-y-2.5">
        {cards.map((card) => {
          const primaryFmt: ApiExportFormat =
            card.primary_format ??
            (card.formats.includes("docx")
              ? "docx"
              : card.formats.includes("xlsx")
                ? "xlsx"
                : card.formats[0] ?? "docx");
          const primaryMeta = EXPORT_FORMAT_META[primaryFmt];
          const secondaryFmts = card.formats.filter((f) => f !== primaryFmt);
          const errText = cardError[card.export_id];

          return (
            <motion.div
              key={card.export_id}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16 }}
              className="rounded-xl border border-[#E3E7ED] bg-[#FAFBFD] p-3.5 dark:border-white/10 dark:bg-[#191A1C]"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`flex h-9 w-11 shrink-0 items-center justify-center rounded-lg border font-mono text-[10.5px] font-semibold ${primaryMeta.badgeClass}`}
                  >
                    {primaryMeta.short}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-[#1F1F1F] dark:text-white">
                      {card.title}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-[#747775] dark:text-white/50">
                      {sanitizeExportSubtitle(card)}
                      {card.sheet_count > 0
                        ? ` · ${card.sheet_count} bảng (${card.row_count} dòng)`
                        : ""}
                      {` · ~${card.estimated_size_kb} KB`}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
                  <button
                    type="button"
                    onClick={() => setPreviewCard(card)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDE3EA] bg-white px-2.5 py-1.5 text-[11.5px] font-medium text-[#1F1F1F] transition hover:border-[#9AA0A6] dark:border-white/12 dark:bg-white/[0.04] dark:text-[#E3E3E3] dark:hover:bg-white/[0.08]"
                  >
                    <FiEye className="h-3.5 w-3.5" />
                    <span>Xem trước</span>
                  </button>

                  <button
                    type="button"
                    disabled={disabled || busyKey !== null}
                    onClick={() => void handleDownload(card, primaryFmt)}
                    className="dark:bg-primary dark:hover:bg-primary/85 inline-flex items-center gap-1.5 rounded-lg bg-[#1F1F1F] px-3 py-1.5 text-[11.5px] font-medium text-white transition hover:bg-black disabled:opacity-45 dark:text-black"
                  >
                    {doneKey === `${card.export_id}:${primaryFmt}` ? (
                      <FiCheck className="h-3.5 w-3.5" />
                    ) : (
                      <FiDownload className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {busyKey === `${card.export_id}:${primaryFmt}`
                        ? "Đang tạo..."
                        : doneKey === `${card.export_id}:${primaryFmt}`
                          ? "Đã tải"
                          : primaryMeta.buttonLabel}
                    </span>
                  </button>

                  {secondaryFmts.map((fmt) => {
                    const meta = EXPORT_FORMAT_META[fmt];
                    const k = `${card.export_id}:${fmt}`;
                    return (
                      <button
                        key={fmt}
                        type="button"
                        disabled={disabled || busyKey !== null}
                        onClick={() => void handleDownload(card, fmt)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#DDE3EA] bg-white px-2.5 py-1.5 text-[11.5px] font-medium text-[#444746] transition hover:border-[#9AA0A6] hover:text-[#1F1F1F] disabled:opacity-45 dark:border-white/12 dark:bg-white/[0.04] dark:text-[#C4C7C5] dark:hover:text-white"
                      >
                        <span>
                          {busyKey === k
                            ? "..."
                            : doneKey === k
                              ? "Đã tải"
                              : meta.short}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {errText ? (
                <p className="mt-2 text-[11px] text-rose-600 dark:text-rose-400">
                  {errText}
                </p>
              ) : null}
            </motion.div>
          );
        })}
      </div>

      <ExportTablePreviewDrawer
        card={previewCard}
        messageId={messageId}
        assistantContent={assistantContent}
        onClose={() => setPreviewCard(null)}
      />
    </>
  );
}

// ============================================================================
// 4. Save-to-Company-Brain (Kho tri thức) Prompt Card for Chat-Uploaded Docs
// ============================================================================
export function KbSavePromptCardList({
  prompts,
  collections,
  messageId,
  disabled = false,
  onSaved,
}: {
  prompts: ApiKbSavePromptCard[];
  collections: MockCollection[];
  messageId: string;
  disabled?: boolean;
  onSaved?: (uploadId: string, savedDoc: { id: string; title: string; collectionSlug: string; childCount: number }) => void;
}) {
  const [titles, setTitles] = useState<Record<string, string>>({});
  const [colSlugs, setColSlugs] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [localSaved, setLocalSaved] = useState<
    Record<string, { title: string; chunkCount: number; collectionSlug: string }>
  >({});
  const [errorById, setErrorById] = useState<Record<string, string>>({});

  if (!prompts || prompts.length === 0) return null;

  const handleSave = async (item: ApiKbSavePromptCard) => {
    const chosenTitle = (titles[item.upload_id] ?? item.suggested_title).trim() || item.file_name;
    const chosenSlug =
      colSlugs[item.upload_id] ?? item.suggested_collection_slug ?? "company-general";

    setSavingId(item.upload_id);
    setErrorById((prev) => ({ ...prev, [item.upload_id]: "" }));
    try {
      const isUuid = /^[0-9a-f-]{32,36}$/i.test(messageId);
      const doc = await promoteChatUploadToKbApi({
        upload_id: item.upload_id,
        title: chosenTitle,
        collection_slug: chosenSlug,
        message_id: isUuid ? messageId : undefined,
      });
      setLocalSaved((prev) => ({
        ...prev,
        [item.upload_id]: {
          title: doc.title,
          chunkCount: doc.childCount,
          collectionSlug: doc.collectionSlug,
        },
      }));
      onSaved?.(item.upload_id, {
        id: doc.id,
        title: doc.title,
        collectionSlug: doc.collectionSlug,
        childCount: doc.childCount,
      });
    } catch (err: unknown) {
      setErrorById((prev) => ({
        ...prev,
        [item.upload_id]:
          err instanceof Error ? err.message : "Chưa nạp được tài liệu vào Kho tri thức.",
      }));
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-2.5">
      {prompts.map((item) => {
        const savedInfo = localSaved[item.upload_id];
        const isSaved = Boolean(item.saved || savedInfo);
        const savedTitle = savedInfo?.title ?? item.saved_title ?? item.suggested_title;
        const savedChunks = savedInfo?.chunkCount ?? item.saved_chunk_count ?? 0;
        const currentTitle = titles[item.upload_id] ?? item.suggested_title;
        const currentCol =
          colSlugs[item.upload_id] ?? item.suggested_collection_slug ?? "company-general";
        const isSaving = savingId === item.upload_id;
        const errText = errorById[item.upload_id];

        if (isSaved) {
          return (
            <div
              key={item.upload_id}
              className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200/80 bg-emerald-50/50 px-3.5 py-2.5 text-xs dark:border-emerald-500/20 dark:bg-emerald-500/10"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <FiCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div className="min-w-0">
                  <p className="truncate font-medium text-emerald-900 dark:text-emerald-200">
                    Đã nạp vào Bộ não Công ty: {savedTitle}
                  </p>
                  <p className="text-[11px] text-emerald-700/80 dark:text-emerald-300/75">
                    Lưu S3 & lập chỉ mục {savedChunks > 0 ? `${savedChunks} phân đoạn vector` : "hoàn tất"} — cả đội có thể tra cứu kể cả khi tắt Web.
                  </p>
                </div>
              </div>
            </div>
          );
        }

        return (
          <motion.div
            key={item.upload_id}
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
            className="rounded-xl border border-[#E3E7ED] bg-[#FAFBFD] p-3.5 dark:border-white/10 dark:bg-[#191A1C]"
          >
            <div className="flex items-start gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DDE3EA] bg-white text-[#1F1F1F] dark:border-white/12 dark:bg-white/[0.05] dark:text-white/80">
                <FiDatabase className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] font-medium text-[#1F1F1F] dark:text-white">
                  Nạp tài liệu này vào Bộ não Công ty (Kho tri thức)?
                </p>
                <p className="mt-0.5 text-[11px] text-[#5F6368] dark:text-[#9AA0A6]">
                  Tệp gốc <span className="font-mono">{item.file_name}</span> ({formatFileSize(item.size_bytes)}
                  {item.page_count ? ` · ${item.page_count} trang` : ""}) sẽ được lưu S3, tách chunk & nhúng vector để AI nhớ kể cả khi tắt Web.
                </p>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-12">
              <input
                type="text"
                value={currentTitle}
                onChange={(e) =>
                  setTitles((prev) => ({ ...prev, [item.upload_id]: e.target.value }))
                }
                placeholder="Đặt tên chuẩn dễ tìm..."
                aria-label="Tên chuẩn lưu vào Kho tri thức"
                className="h-8.5 rounded-lg border border-[#DDE3EA] bg-white px-2.5 text-xs text-[#1F1F1F] focus:border-black focus:outline-none sm:col-span-5 dark:border-white/12 dark:bg-[#111214] dark:text-white dark:focus:border-white/40"
              />
              <select
                value={currentCol}
                onChange={(e) =>
                  setColSlugs((prev) => ({ ...prev, [item.upload_id]: e.target.value }))
                }
                aria-label="Phân mục Kho tri thức"
                className="h-8.5 rounded-lg border border-[#DDE3EA] bg-white px-2.5 text-xs text-[#1F1F1F] focus:border-black focus:outline-none sm:col-span-4 dark:border-white/12 dark:bg-[#111214] dark:text-white"
              >
                {collections.map((col) => (
                  <option key={col.slug} value={col.slug}>
                    {col.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={disabled || isSaving}
                onClick={() => void handleSave(item)}
                className="dark:bg-primary dark:hover:bg-primary/85 inline-flex h-8.5 items-center justify-center gap-1.5 rounded-lg bg-[#1F1F1F] px-3 text-xs font-medium text-white transition hover:bg-black disabled:opacity-45 sm:col-span-3 dark:text-black"
              >
                <span>{isSaving ? "Đang nạp..." : "Nạp Kho tri thức"}</span>
              </button>
            </div>

            {errText ? (
              <p className="mt-2 text-[11px] text-rose-600 dark:text-rose-400">
                {errText}
              </p>
            ) : null}
          </motion.div>
        );
      })}
    </div>
  );
}

// ============================================================================
// 5. User Attached Image & Document Cards (rendered cleanly above User Bubbles)
// ============================================================================
export function UserFileAttachmentList({
  files,
}: {
  files: ApiUserFileAttachment[];
}) {
  const [lightboxSrc, setLightboxSrc] = useState<{ src: string; name: string } | null>(null);

  if (!files || files.length === 0) return null;

  return (
    <>
      <div className="mb-1.5 flex flex-wrap justify-end gap-2">
        {files.map((file, idx) =>
          file.kind === "user_image" ? (
            <button
              key={`${file.name}-${idx}`}
              type="button"
              onClick={() => {
                if (file.preview_data_url) {
                  setLightboxSrc({ src: file.preview_data_url, name: file.name });
                }
              }}
              className="group overflow-hidden rounded-xl border border-[#E3E7ED] bg-white text-left transition hover:border-[#9AA0A6] dark:border-white/12 dark:bg-[#1E1F20]"
            >
              {file.preview_data_url ? (
                <img
                  src={file.preview_data_url}
                  alt={file.name}
                  className="h-28 max-w-[220px] object-cover"
                />
              ) : (
                <div className="flex items-center gap-2 px-3 py-2">
                  <FiImage className="h-4 w-4 text-[#5F6368] dark:text-white/60" />
                  <span className="max-w-[180px] truncate text-xs text-[#1F1F1F] dark:text-white">
                    {file.name}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2 px-2.5 py-1 text-[10.5px] text-[#5F6368] dark:text-white/50">
                <span className="max-w-[150px] truncate">{file.name}</span>
                <span className="font-mono">{formatFileSize(file.size_bytes)}</span>
              </div>
            </button>
          ) : (
            <div
              key={`${file.name}-${idx}`}
              className="inline-flex max-w-[270px] items-center gap-2 rounded-xl border border-[#E3E7ED] bg-white px-3 py-2 text-left dark:border-white/12 dark:bg-[#1E1F20]"
            >
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F0F4F9] text-[#444746] dark:bg-white/[0.08] dark:text-white/75">
                {file.extension === "pdf" || file.extension === "csv" || file.extension === "xlsx" ? (
                  <FiFileText className="h-3.5 w-3.5" />
                ) : (
                  <FiFile className="h-3.5 w-3.5" />
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate text-[12px] font-medium text-[#1F1F1F] dark:text-white">
                  {file.name}
                </p>
                <p className="font-mono text-[10.5px] text-[#747775] dark:text-white/45">
                  {file.extension.toUpperCase() || "FILE"} · {formatFileSize(file.size_bytes)}
                  {typeof file.page_count === "number" && file.page_count > 0
                    ? ` · ${file.page_count} trang`
                    : typeof file.row_count === "number"
                      ? ` · ${file.row_count} dòng`
                      : ""}
                </p>
              </div>
            </div>
          ),
        )}
      </div>

      {typeof document !== "undefined"
        ? createPortal(
            <AnimatePresence>
              {lightboxSrc ? (
                <div
                  onClick={() => setLightboxSrc(null)}
                  className="fixed inset-0 z-[130] flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
                >
                  <motion.div
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    onClick={(e) => e.stopPropagation()}
                    className="relative max-h-[90vh] max-w-[90vw] overflow-hidden rounded-2xl bg-black shadow-2xl"
                  >
                    <button
                      type="button"
                      onClick={() => setLightboxSrc(null)}
                      aria-label="Đóng ảnh"
                      className="absolute top-3 right-3 rounded-full bg-black/60 p-2 text-white hover:bg-black/85"
                    >
                      <FiX className="h-4 w-4" />
                    </button>
                    <img
                      src={lightboxSrc.src}
                      alt={lightboxSrc.name}
                      className="max-h-[84vh] max-w-[88vw] object-contain"
                    />
                  </motion.div>
                </div>
              ) : null}
            </AnimatePresence>,
            document.body,
          )
        : null}
    </>
  );
}

export function ComposerAttachmentBar({
  files,
  uploadingCount = 0,
  onRemove,
}: {
  files: ApiUserFileAttachment[];
  uploadingCount?: number;
  onRemove: (idx: number) => void;
}) {
  if (files.length === 0 && uploadingCount === 0) return null;
  return (
    <div className="mb-1.5 flex flex-wrap items-center gap-1.5 px-1">
      {files.map((file, idx) => (
        <span
          key={`${file.upload_id ?? file.name}-${idx}`}
          className="inline-flex max-w-[240px] items-center gap-1.5 rounded-lg border border-[#DDE3EA] bg-[#F8FAFD] py-1 pr-1.5 pl-2 text-[11.5px] text-[#1F1F1F] dark:border-white/12 dark:bg-white/[0.06] dark:text-[#E3E3E3]"
        >
          {file.kind === "user_image" && file.preview_data_url ? (
            <img
              src={file.preview_data_url}
              alt={file.name}
              className="h-5 w-5 shrink-0 rounded object-cover"
            />
          ) : (
            <FiPaperclip className="h-3 w-3 shrink-0 text-[#5F6368] dark:text-white/55" />
          )}
          <span className="truncate font-medium">{file.name}</span>
          <span className="shrink-0 font-mono text-[10px] text-[#747775] dark:text-white/45">
            {file.page_count ? `${file.page_count}tr` : formatFileSize(file.size_bytes)}
          </span>
          <button
            type="button"
            onClick={() => onRemove(idx)}
            aria-label={`Gỡ ${file.name}`}
            className="rounded p-0.5 text-[#747775] transition hover:bg-[#E3E7ED] hover:text-[#1F1F1F] dark:text-white/50 dark:hover:bg-white/15 dark:hover:text-white"
          >
            <FiX className="h-3 w-3" />
          </button>
        </span>
      ))}
      {uploadingCount > 0 ? (
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#DDE3EA] bg-[#F8FAFD] px-2.5 py-1 text-[11px] text-[#5F6368] dark:border-white/12 dark:bg-white/[0.04] dark:text-white/60">
          Đang tải & đọc {uploadingCount} tệp...
        </span>
      ) : null}
    </div>
  );
}
