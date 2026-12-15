import { Fragment, useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  FiCheck,
  FiChevronRight,
  FiColumns,
  FiFileText,
  FiLayers,
  FiList,
  FiPlay,
  FiSearch,
  FiShield,
  FiSliders,
  FiX,
} from "react-icons/fi";
import {
  testKbRetrievalApi,
  type ApiRetrievalHit,
  type ApiRetrievalTestResponse,
} from "./aiApi";
import { ROLE_OPTIONS, type CanonicalRole } from "./mockData";
import { ResizableDrawer } from "./ResizableDrawer";
import { usePlayground } from "./usePlayground";

const CHUNK_MARKDOWN_COMPONENTS: Components = {
  p: ({ children }) => (
    <p className="my-2 text-[13px] leading-[1.68] text-gray-800 first:mt-0 last:mb-0 dark:text-[#E3E3E3]">
      {children}
    </p>
  ),
  h1: ({ children }) => (
    <h1 className="mt-4 mb-2 text-[15px] font-semibold text-gray-950 first:mt-0 dark:text-white">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="mt-4 mb-1.5 text-[14px] font-semibold text-gray-950 first:mt-0 dark:text-white">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="mt-3.5 mb-1.5 text-[13px] font-semibold text-gray-950 first:mt-0 dark:text-white">
      {children}
    </h3>
  ),
  ul: ({ children }) => (
    <ul className="my-2 list-disc space-y-1 pl-5 text-[13px] leading-[1.65] text-gray-800 dark:text-[#E3E3E3]">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="my-2 list-decimal space-y-1 pl-5 text-[13px] leading-[1.65] text-gray-800 dark:text-[#E3E3E3]">
      {children}
    </ol>
  ),
  strong: ({ children }) => (
    <strong className="font-semibold text-gray-950 dark:text-white">{children}</strong>
  ),
  table: ({ children }) => (
    <div className="my-3 w-full overflow-x-auto rounded-lg border border-gray-200 bg-white dark:border-white/10 dark:bg-[#141418]">
      <table className="w-full border-collapse text-left text-[12px] leading-[1.5]">
        {children}
      </table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="bg-gray-50 dark:bg-white/[0.04]">{children}</thead>
  ),
  th: ({ children }) => (
    <th className="border-b border-gray-200 px-3 py-2 font-semibold whitespace-nowrap text-gray-700 dark:border-white/10 dark:text-white/80">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border-b border-gray-100 px-3 py-2 align-top text-gray-800 dark:border-white/[0.06] dark:text-[#E3E3E3]">
      {children}
    </td>
  ),
};

function formatScore(val: number, digits = 2): string {
  if (!Number.isFinite(val)) return "0.00";
  return val.toFixed(digits);
}

function ScoreBar({
  value,
  accent = "primary",
}: {
  value: number;
  accent?: "primary" | "teal" | "ochre";
}) {
  const pct = Math.max(0, Math.min(100, Math.round(value * 100)));
  const fillClass =
    accent === "teal"
      ? "bg-[#0F766E] dark:bg-[#2DD4BF]"
      : accent === "ochre"
        ? "bg-[#C97A2B] dark:bg-[#E8A855]"
        : "bg-[#3B5BDB] dark:bg-[#748FFC]";

  return (
    <div className="h-1.5 w-16 overflow-hidden rounded-full bg-gray-200 dark:bg-white/10">
      <div
        className={`h-full rounded-full transition-all duration-200 ${fillClass}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

function ChunkDetailDrawer({
  hit,
  minScore,
  onClose,
}: {
  hit: ApiRetrievalHit | null;
  minScore: number;
  onClose: () => void;
}) {
  const [viewMode, setViewMode] = useState<"rendered" | "raw">("rendered");

  return (
    <ResizableDrawer
      open={Boolean(hit)}
      onClose={onClose}
      ariaLabel="Chi tiết phân đoạn truy xuất"
      defaultWidth={580}
      minWidth={420}
      storageKey="retrieval-chunk"
    >
      {hit ? (
        <>
            <header className="flex items-start justify-between gap-3 border-b border-gray-200 px-5 py-4 dark:border-white/10">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-white/50">
                  <FiFileText className="h-3.5 w-3.5" />
                  <span className="truncate">{hit.doc_title}</span>
                  <span>·</span>
                  <span className="font-mono">Tr.{hit.page_number}</span>
                </div>
                <h2 className="mt-1 truncate text-sm font-semibold text-gray-900 dark:text-white">
                  {hit.section_path || hit.doc_title}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng chi tiết"
                className="rounded-lg p-1.5 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 dark:text-white/55 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <FiX className="h-4.5 w-4.5" />
              </button>
            </header>

            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
              {/* 4-Signal Score Strip */}
              <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-xl border border-gray-200 bg-gray-50/70 px-3 py-2.5 dark:border-white/10 dark:bg-white/[0.03]">
                  <p className="text-[11px] text-gray-500 dark:text-white/45">Vector Cosine</p>
                  <p className="mt-1 font-mono text-sm font-semibold text-[#3B5BDB] tabular-nums dark:text-[#748FFC]">
                    {formatScore(hit.vector_score, 3)}
                  </p>
                </div>
                <div className="rounded-xl border border-gray-200 bg-gray-50/70 px-3 py-2.5 dark:border-white/10 dark:bg-white/[0.03]">
                  <p className="text-[11px] text-gray-500 dark:text-white/45">Dual FTS</p>
                  <p className="mt-1 font-mono text-sm font-semibold text-[#0F766E] tabular-nums dark:text-[#2DD4BF]">
                    {formatScore(hit.fts_score, 3)}
                  </p>
                </div>
                <div className="rounded-xl border border-gray-200 bg-gray-50/70 px-3 py-2.5 dark:border-white/10 dark:bg-white/[0.03]">
                  <p className="text-[11px] text-gray-500 dark:text-white/45">Trigram</p>
                  <p className="mt-1 font-mono text-sm font-semibold text-[#C97A2B] tabular-nums dark:text-[#E8A855]">
                    {formatScore(hit.trgm_score, 3)}
                  </p>
                </div>
                <div className="rounded-xl border border-gray-200 bg-gray-50/70 px-3 py-2.5 dark:border-white/10 dark:bg-white/[0.03]">
                  <p className="text-[11px] text-gray-500 dark:text-white/45">Tổng điểm</p>
                  <p
                    className={`mt-1 font-mono text-sm font-semibold tabular-nums ${
                      hit.final_score >= minScore
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-gray-500 dark:text-white/50"
                    }`}
                  >
                    {formatScore(hit.final_score, 3)}
                  </p>
                </div>
              </section>

              {/* Metadata */}
              <section className="space-y-2 border-b border-gray-200 pb-4 text-xs dark:border-white/10">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-gray-500 dark:text-white/45">Trạng thái cổng lọc</span>
                  <span
                    className={
                      hit.final_score >= minScore
                        ? "font-medium text-emerald-600 dark:text-emerald-400"
                        : "text-gray-500 dark:text-white/45"
                    }
                  >
                    {hit.final_score >= minScore
                      ? `Đạt ngưỡng (≥ ${minScore.toFixed(2)}) · Đưa vào LLM`
                      : `Dưới ngưỡng (< ${minScore.toFixed(2)}) · Bị loại`}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-gray-500 dark:text-white/45">Phân mục</span>
                  <span className="font-mono text-gray-800 dark:text-white/85">
                    {hit.collection_slug}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-gray-500 dark:text-white/45">Quyền truy cập (RBAC)</span>
                  <span className="text-right text-gray-800 dark:text-white/85">
                    {hit.allowed_roles.join(", ")}
                  </span>
                </div>
              </section>

              {/* Contextual Header */}
              {hit.contextual_header ? (
                <section>
                  <p className="mb-1.5 text-xs font-medium text-gray-900 dark:text-white">
                    Ngữ cảnh đầu đoạn (Contextual Header)
                  </p>
                  <div className="rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2.5 font-mono text-[11.5px] text-gray-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-white/75">
                    {hit.contextual_header}
                  </div>
                </section>
              ) : null}

              {/* Raw Content */}
              <section>
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-xs font-medium text-gray-900 dark:text-white">
                    Nội dung phân đoạn gửi vào ngữ cảnh AI
                  </p>
                  <div className="flex items-center gap-1 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setViewMode("rendered")}
                      className={`rounded-md px-2 py-0.5 transition ${
                        viewMode === "rendered"
                          ? "bg-gray-200 font-medium text-black dark:bg-white/15 dark:text-white"
                          : "text-gray-500 hover:text-black dark:text-white/50 dark:hover:text-white"
                      }`}
                    >
                      Hiển thị
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode("raw")}
                      className={`rounded-md px-2 py-0.5 transition ${
                        viewMode === "raw"
                          ? "bg-gray-200 font-medium text-black dark:bg-white/15 dark:text-white"
                          : "text-gray-500 hover:text-black dark:text-white/50 dark:hover:text-white"
                      }`}
                    >
                      Markdown thô
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-gray-200 bg-white p-4 dark:border-white/10 dark:bg-[#111113]">
                  {viewMode === "rendered" ? (
                    <div className="min-w-0 break-words">
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={CHUNK_MARKDOWN_COMPONENTS}
                      >
                        {hit.raw_content}
                      </ReactMarkdown>
                    </div>
                  ) : (
                    <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-gray-800 dark:text-white/80">
                      {hit.raw_content}
                    </pre>
                  )}
                </div>
              </section>
            </div>
        </>
      ) : null}
    </ResizableDrawer>
  );
}

function StreamComparisonColumn({
  title,
  subtitle,
  items,
  scoreKey,
  accent,
  cutoff,
  onSelect,
}: {
  title: string;
  subtitle: string;
  items: ApiRetrievalHit[];
  scoreKey: "vector_score" | "fts_score" | "final_score";
  accent: "primary" | "teal" | "ochre";
  cutoff?: number;
  onSelect: (hit: ApiRetrievalHit) => void;
}) {
  return (
    <section className="flex min-h-0 flex-col overflow-hidden bg-white dark:bg-[#050505]">
      <div className="border-b border-gray-200 px-5 py-3 dark:border-white/10">
        <h3 className="text-xs font-semibold text-gray-900 dark:text-white">{title}</h3>
        <p className="mt-0.5 text-[11px] text-gray-500 dark:text-white/45">{subtitle}</p>
      </div>

      <div className="flex-1 divide-y divide-gray-200 overflow-y-auto dark:divide-white/[0.07]">
        {items.length === 0 ? (
          <div className="px-5 py-12 text-center text-xs text-gray-400 dark:text-white/40">
            Chưa có đoạn khớp với bộ lọc hiện tại.
          </div>
        ) : (
          items.map((item, idx) => {
            const score = item[scoreKey];
            const passed = cutoff === undefined ? true : score >= cutoff;
            const prevPassed =
              cutoff === undefined || idx === 0
                ? true
                : items[idx - 1][scoreKey] >= cutoff;
            const showDivider = cutoff !== undefined && !passed && prevPassed;

            return (
              <div key={`${scoreKey}-${item.chunk_id}`}>
                {showDivider ? (
                  <div className="flex items-center gap-2 bg-gray-50 px-5 py-1.5 text-[11px] text-gray-500 dark:bg-white/[0.03] dark:text-white/45">
                    <span className="h-px flex-1 bg-gray-300 dark:bg-white/15" />
                    <span>Dưới ngưỡng {cutoff.toFixed(2)}</span>
                    <span className="h-px flex-1 bg-gray-300 dark:bg-white/15" />
                  </div>
                ) : null}

                <button
                  type="button"
                  onClick={() => onSelect(item)}
                  className={`flex w-full flex-col gap-1.5 px-5 py-3.5 text-left transition hover:bg-gray-50 dark:hover:bg-white/[0.03] ${
                    passed ? "opacity-100" : "opacity-45"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-medium text-gray-900 dark:text-white">
                      #{idx + 1} · {item.doc_title}
                    </span>
                    <span className="shrink-0 font-mono text-xs font-semibold text-gray-900 tabular-nums dark:text-white">
                      {formatScore(score, 3)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px] text-gray-500 dark:text-white/45">
                    <span className="truncate">
                      Tr.{item.page_number} · {item.collection_slug}
                    </span>
                    <ScoreBar value={score} accent={accent} />
                  </div>

                  <p className="line-clamp-2 text-xs leading-relaxed text-gray-600 dark:text-white/65">
                    {item.snippet}
                  </p>
                </button>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}

export default function RetrievalLabWorkspace() {
  const { collections, documents, simulatedRole, setSimulatedRole } = usePlayground();

  const [query, setQuery] = useState("phần 2 bài tập tình huống phỏng vấn marketing");
  const [collectionSlug, setCollectionSlug] = useState<string>("all");
  const [vectorWeight, setVectorWeight] = useState<number>(0.65);
  const [minScore, setMinScore] = useState<number>(0.14);
  const [viewMode, setViewMode] = useState<"ranked" | "columns">("ranked");
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ApiRetrievalTestResponse | null>(null);
  const [selectedHit, setSelectedHit] = useState<ApiRetrievalHit | null>(null);

  const runSearch = useCallback(
    async (overrideQuery?: string) => {
      const q = (overrideQuery ?? query).trim();
      if (!q) return;
      setLoading(true);
      setError(null);
      try {
        const resp = await testKbRetrievalApi({
          query: q,
          simulate_role: simulatedRole,
          collection_slug: collectionSlug === "all" ? null : collectionSlug,
          vector_weight: vectorWeight,
          min_score: minScore,
          limit: 15,
        });
        setResult(resp);
      } catch (err: unknown) {
        setError(
          err instanceof Error
            ? err.message
            : "Không thể chạy kiểm thử truy xuất lúc này.",
        );
      } finally {
        setLoading(false);
      }
    },
    [collectionSlug, minScore, query, simulatedRole, vectorWeight],
  );

  // Auto-run smoothly on role/filter/weight change (debounced 220ms)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (query.trim().length >= 2) {
        void runSearch();
      }
    }, 220);
    return () => window.clearTimeout(timer);
  }, [query, simulatedRole, collectionSlug, vectorWeight, minScore, runSearch]);

  const ftsWeight = Number((1 - vectorWeight).toFixed(2));
  const rankedItems = result?.rrf_hits ?? [];

  return (
    <motion.div
      key="retrieval-lab"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className="flex h-full w-full flex-col overflow-hidden bg-white dark:bg-[#050505]"
    >
      {/* Clean Light/Dark Header synced with Knowledge Studio */}
      <header className="shrink-0 border-b border-gray-200 bg-white px-6 py-4 dark:border-white/10 dark:bg-[#08080a]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-base font-medium text-black dark:text-white">
                Retrieval Lab
              </h1>
              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300">
                <FiCheck className="h-3 w-3" />
                <span>0 đ · Không gọi LLM</span>
              </span>
            </div>
            <p className="mt-0.5 text-xs text-gray-500 dark:text-white/50">
              Kiểm thử trực tiếp Hybrid Vector (1536-dim), Dual FTS không dấu, Trigram & RBAC trên {documents.length} tài liệu thật
            </p>
          </div>

          {/* View Switcher */}
          <div className="flex items-center rounded-lg border border-gray-200 bg-gray-50 p-0.5 text-xs dark:border-white/12 dark:bg-[#111113]">
            <button
              type="button"
              onClick={() => setViewMode("ranked")}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium transition ${
                viewMode === "ranked"
                  ? "bg-white text-black shadow-xs dark:bg-white/12 dark:text-white"
                  : "text-gray-500 hover:text-black dark:text-white/50 dark:hover:text-white"
              }`}
            >
              <FiList className="h-3.5 w-3.5" />
              <span>Bảng xếp hạng</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("columns")}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-medium transition ${
                viewMode === "columns"
                  ? "bg-white text-black shadow-xs dark:bg-white/12 dark:text-white"
                  : "text-gray-500 hover:text-black dark:text-white/50 dark:hover:text-white"
              }`}
            >
              <FiColumns className="h-3.5 w-3.5" />
              <span>So sánh 3 luồng</span>
            </button>
          </div>
        </div>

        {/* Search Input + Role & Collection Controls */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runSearch();
          }}
          className="mt-4 flex flex-wrap items-center gap-2.5"
        >
          <div className="relative min-w-[260px] flex-1">
            <FiSearch className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-gray-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Nhập câu hỏi có dấu, không dấu hoặc ý nghĩa gần giống nội dung tài liệu..."
              aria-label="Câu truy vấn kiểm thử Retrieval Lab"
              className="dark:focus:border-primary h-9.5 w-full rounded-lg border border-gray-300 bg-white pr-8 pl-9 text-xs text-black transition placeholder:text-gray-400 focus:border-black focus:outline-none dark:border-white/15 dark:bg-[#111113] dark:text-white dark:placeholder:text-white/40"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Xóa truy vấn"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-gray-400 hover:text-black dark:hover:text-white"
              >
                <FiX className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>

          <select
            aria-label="Phân mục kiểm thử"
            value={collectionSlug}
            onChange={(e) => setCollectionSlug(e.target.value)}
            className="h-9.5 rounded-lg border border-gray-300 bg-white px-3 text-xs text-gray-800 focus:border-black focus:outline-none dark:border-white/15 dark:bg-[#111113] dark:text-white"
          >
            <option value="all">Tất cả phân mục</option>
            {collections.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Giả lập vai trò RBAC"
            value={simulatedRole}
            onChange={(e) => setSimulatedRole(e.target.value as CanonicalRole)}
            className="h-9.5 rounded-lg border border-gray-300 bg-white px-3 text-xs text-gray-800 focus:border-black focus:outline-none dark:border-white/15 dark:bg-[#111113] dark:text-white"
          >
            {ROLE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                RBAC: {opt.label}
              </option>
            ))}
          </select>

          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="dark:bg-primary dark:hover:bg-primary/85 inline-flex h-9.5 shrink-0 items-center gap-1.5 rounded-lg bg-black px-3.5 text-xs font-medium text-white transition hover:bg-black/85 disabled:opacity-45 dark:text-black"
          >
            <FiPlay className="h-3.5 w-3.5" />
            <span>{loading ? "Đang dò..." : "Kiểm thử"}</span>
          </button>
        </form>

        {/* Compact Tuning & Live Telemetry Bar */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs text-gray-500 tabular-nums dark:text-white/55">
          <div className="flex flex-wrap items-center gap-5">
            <label className="inline-flex items-center gap-2">
              <FiSliders className="h-3.5 w-3.5 text-gray-400" />
              <span>Vector / FTS:</span>
              <input
                type="range"
                min={0.1}
                max={0.9}
                step={0.05}
                value={vectorWeight}
                onChange={(e) => setVectorWeight(Number(e.target.value))}
                className="w-24 accent-black dark:accent-white"
              />
              <span className="font-mono text-gray-900 dark:text-white">
                {vectorWeight.toFixed(2)} / {ftsWeight.toFixed(2)}
              </span>
            </label>

            <label className="inline-flex items-center gap-2">
              <span>Ngưỡng cắt:</span>
              <input
                type="range"
                min={0.05}
                max={0.75}
                step={0.01}
                value={minScore}
                onChange={(e) => setMinScore(Number(e.target.value))}
                className="w-24 accent-black dark:accent-white"
              />
              <span className="font-mono text-gray-900 dark:text-white">
                {minScore.toFixed(2)}
              </span>
            </label>
          </div>

          {result ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px]">
              <span className="inline-flex items-center gap-1 text-gray-700 dark:text-white/80">
                <FiLayers className="h-3 w-3" />
                {result.stats.passed_cutoff} / {result.stats.authorized_chunks} đoạn đạt ngưỡng
              </span>
              {result.stats.blocked_by_rbac > 0 ? (
                <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                  <FiShield className="h-3 w-3" />
                  Chặn RBAC: {result.stats.blocked_by_rbac}
                </span>
              ) : null}
              <span className="text-gray-400 dark:text-white/40">
                {result.latency_ms.total}ms (Embed {result.latency_ms.embed}ms · SQL {result.latency_ms.sql}ms)
              </span>
            </div>
          ) : null}
        </div>

        {/* Extracted OR-FTS keywords preview */}
        {result && result.keywords_extracted.length > 0 ? (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-gray-500 dark:text-white/45">
            <span>Từ khóa OR-FTS đã lọc bỏ hư từ:</span>
            {result.keywords_extracted.map((kw) => (
              <span
                key={kw}
                className="rounded-md border border-gray-200 bg-gray-50 px-1.5 py-0.5 font-mono text-[10.5px] text-gray-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-white/75"
              >
                {kw}
              </span>
            ))}
            {result.has_vector_embedding ? (
              <span className="ml-auto font-mono text-[10.5px] text-[#3B5BDB] dark:text-[#748FFC]">
                gemini-embedding-001 (1536d)
              </span>
            ) : null}
          </div>
        ) : null}
      </header>

      {error ? (
        <div className="border-b border-rose-200 bg-rose-50 px-6 py-2.5 text-xs text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="min-h-0 flex-1 overflow-auto">
        {result && result.stats.total_chunks_in_kb === 0 ? (
          <div className="flex h-full min-h-[260px] flex-col items-center justify-center px-6 text-center">
            <p className="text-sm font-medium text-gray-900 dark:text-white">
              Kho tri thức chưa có tài liệu nào
            </p>
            <p className="mt-1 max-w-sm text-xs text-gray-500 dark:text-white/45">
              Hãy tải ít nhất 1 tài liệu PDF, Word hoặc Excel ở mục Kho tri thức để bắt đầu kiểm thử truy xuất.
            </p>
          </div>
        ) : viewMode === "ranked" ? (
          rankedItems.length === 0 ? (
            <div className="flex h-full min-h-[260px] flex-col items-center justify-center px-6 text-center">
              <p className="text-sm font-medium text-gray-900 dark:text-white">
                {loading ? "Đang quét vector & chỉ mục toàn văn..." : "Không có đoạn nào vượt qua bộ lọc RBAC"}
              </p>
              <p className="mt-1 max-w-sm text-xs text-gray-500 dark:text-white/45">
                Thử đổi vai trò RBAC hoặc chọn phân mục &quot;Tất cả phân mục&quot; để kiểm tra độ phủ tài liệu.
              </p>
            </div>
          ) : (
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead className="sticky top-0 z-10 border-b border-gray-200 bg-white text-xs text-gray-500 dark:border-white/10 dark:bg-[#050505] dark:text-white/45">
                <tr>
                  <th className="py-3 pr-3 pl-6 font-medium">Phân đoạn & Tài liệu</th>
                  <th className="px-3 py-3 font-medium">Vector</th>
                  <th className="px-3 py-3 font-medium">FTS / Trigram</th>
                  <th className="py-3 pr-6 pl-3 text-right font-medium">Điểm Hybrid</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 text-xs dark:divide-white/[0.07]">
                {rankedItems.map((hit, idx) => {
                  const passed = hit.final_score >= minScore;
                  const prevPassed =
                    idx === 0 ? true : rankedItems[idx - 1].final_score >= minScore;
                  const showCutoff = !passed && prevPassed;

                  return (
                    <Fragment key={hit.chunk_id}>
                      {showCutoff ? (
                        <tr className="bg-gray-50/80 dark:bg-white/[0.025]">
                          <td
                            colSpan={4}
                            className="px-6 py-1.5 font-mono text-[11px] text-gray-500 dark:text-white/45"
                          >
                            Ngưỡng cắt đưa vào LLM ({minScore.toFixed(2)}) — các đoạn bên dưới sẽ bị loại
                          </td>
                        </tr>
                      ) : null}
                      <tr
                        tabIndex={0}
                        role="button"
                        onClick={() => setSelectedHit(hit)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setSelectedHit(hit);
                          }
                        }}
                        className={`group cursor-pointer transition hover:bg-gray-50/80 dark:hover:bg-white/[0.03] ${
                          passed ? "opacity-100" : "opacity-45"
                        }`}
                      >
                        <td className="max-w-[440px] py-3.5 pr-4 pl-6 align-top">
                          <div className="flex items-baseline gap-2">
                            <span className="font-mono text-[11px] text-gray-400 dark:text-white/40">
                              #{idx + 1}
                            </span>
                            <span className="truncate font-medium text-gray-900 dark:text-white">
                              {hit.doc_title}
                            </span>
                            <span className="shrink-0 font-mono text-[11px] text-gray-400 dark:text-white/40">
                              Tr.{hit.page_number}
                            </span>
                          </div>
                          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-gray-600 dark:text-white/65">
                            {hit.snippet}
                          </p>
                          <p className="mt-1 truncate font-mono text-[10.5px] text-gray-400 dark:text-white/35">
                            {hit.collection_slug} · {hit.section_path}
                          </p>
                        </td>

                        <td className="px-3 py-3.5 align-top">
                          <div className="font-mono text-xs font-medium text-[#3B5BDB] tabular-nums dark:text-[#748FFC]">
                            {formatScore(hit.vector_score, 3)}
                          </div>
                          <div className="mt-1.5">
                            <ScoreBar value={hit.vector_score} accent="primary" />
                          </div>
                        </td>

                        <td className="px-3 py-3.5 align-top">
                          <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
                            <span className="font-medium text-[#0F766E] dark:text-[#2DD4BF]">
                              {formatScore(hit.fts_score, 2)}
                            </span>
                            <span className="text-gray-300 dark:text-white/20">/</span>
                            <span className="text-[#C97A2B] dark:text-[#E8A855]">
                              {formatScore(hit.trgm_score, 2)}
                            </span>
                          </div>
                          <div className="mt-1.5">
                            <ScoreBar
                              value={Math.max(hit.fts_score, hit.trgm_score)}
                              accent="teal"
                            />
                          </div>
                        </td>

                        <td className="py-3.5 pr-6 pl-3 text-right align-top">
                          <div className="inline-flex items-center gap-2">
                            <div>
                              <div
                                className={`font-mono text-sm font-semibold tabular-nums ${
                                  passed
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : "text-gray-500 dark:text-white/45"
                                }`}
                              >
                                {formatScore(hit.final_score, 3)}
                              </div>
                              <div className="font-mono text-[10.5px] text-gray-400 dark:text-white/35">
                                RRF {formatScore(hit.rrf_score, 4)}
                              </div>
                            </div>
                            <FiChevronRight className="h-4 w-4 text-gray-300 transition group-hover:translate-x-0.5 group-hover:text-black dark:text-white/25 dark:group-hover:text-white" />
                          </div>
                        </td>
                      </tr>
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          )
        ) : (
          <div className="grid h-full min-h-[380px] grid-cols-1 divide-y divide-gray-200 lg:grid-cols-3 lg:divide-x lg:divide-y-0 dark:divide-white/10">
            <StreamComparisonColumn
              title="1. Vector Semantic"
              subtitle="gemini-embedding-001 · halfvec(1536) cosine"
              items={result?.vector_hits ?? []}
              scoreKey="vector_score"
              accent="primary"
              onSelect={setSelectedHit}
            />
            <StreamComparisonColumn
              title="2. Dual FTS không dấu & Trigram"
              subtitle="OR-tsquery lọc hư từ + word_similarity"
              items={result?.fts_hits ?? []}
              scoreKey="fts_score"
              accent="teal"
              onSelect={setSelectedHit}
            />
            <StreamComparisonColumn
              title="3. Hybrid RRF + Ngưỡng lọc"
              subtitle={`w_vec=${vectorWeight.toFixed(2)} · w_fts=${ftsWeight.toFixed(2)} · cutoff=${minScore.toFixed(2)}`}
              items={result?.rrf_hits ?? []}
              scoreKey="final_score"
              accent="ochre"
              cutoff={minScore}
              onSelect={setSelectedHit}
            />
          </div>
        )}
      </div>

      <ChunkDetailDrawer
        hit={selectedHit}
        minScore={minScore}
        onClose={() => setSelectedHit(null)}
      />
    </motion.div>
  );
}
