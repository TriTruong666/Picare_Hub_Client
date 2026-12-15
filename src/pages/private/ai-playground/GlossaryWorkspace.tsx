import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FiAlertCircle,
  FiBookOpen,
  FiCheckCircle,
  FiPlus,
  FiRefreshCw,
  FiSearch,
  FiTrash2,
} from "react-icons/fi";
import {
  createGlossaryTermApi,
  deleteGlossaryTermApi,
  fetchGlossaryTermsApi,
  patchGlossaryTermApi,
  type ApiGlossaryTerm,
} from "./aiApi";

const DEPT_LABELS: Record<string, string> = {
  general: "Chung",
  sales: "Kinh doanh",
  ecom: "E-commerce & MKT",
  finance: "Tài chính",
  hr: "Nhân sự",
  warehouse: "Kho vận",
};

export default function GlossaryWorkspace() {
  const [terms, setTerms] = useState<ApiGlossaryTerm[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);

  const [deptFilter, setDeptFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Add form state
  const [term, setTerm] = useState("");
  const [expansion, setExpansion] = useState("");
  const [synonymsText, setSynonymsText] = useState("");
  const [department, setDepartment] = useState("general");

  const showFeedback = useCallback((tone: "success" | "error", text: string) => {
    setFeedback({ tone, text });
  }, []);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 4200);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const reloadTerms = useCallback(async () => {
    const items = await fetchGlossaryTermsApi();
    setTerms(items);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchGlossaryTermsApi()
      .then((items) => {
        if (!cancelled) setTerms(items);
      })
      .catch((err) => {
        if (!cancelled) {
          showFeedback(
            "error",
            err instanceof Error ? err.message : "Không thể tải từ điển thuật ngữ.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [showFeedback]);

  const filteredTerms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return terms.filter((item) => {
      if (deptFilter !== "all" && item.department !== deptFilter) return false;
      if (!q) return true;
      return (
        item.term.toLowerCase().includes(q) ||
        item.expansion.toLowerCase().includes(q) ||
        item.synonyms.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [terms, deptFilter, searchQuery]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!term.trim() || !expansion.trim()) return;
    setBusyId("create");
    try {
      const created = await createGlossaryTermApi({
        term: term.trim().toUpperCase(),
        expansion: expansion.trim(),
        synonyms: synonymsText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        department,
      });
      setTerms((prev) => [created, ...prev]);
      setTerm("");
      setExpansion("");
      setSynonymsText("");
      showFeedback(
        "success",
        `Đã thêm thuật ngữ ${created.term} — tự động kích hoạt mở rộng truy vấn RAG.`,
      );
    } catch (err) {
      showFeedback(
        "error",
        err instanceof Error ? err.message : "Thêm thuật ngữ thất bại.",
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleActive = async (item: ApiGlossaryTerm) => {
    setBusyId(`toggle:${item.id}`);
    try {
      const updated = await patchGlossaryTermApi(item.id, {
        is_active: !item.is_active,
      });
      setTerms((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    } catch (err) {
      showFeedback(
        "error",
        err instanceof Error ? err.message : "Cập nhật trạng thái thất bại.",
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: ApiGlossaryTerm) => {
    setBusyId(`del:${item.id}`);
    try {
      await deleteGlossaryTermApi(item.id);
      setTerms((prev) => prev.filter((t) => t.id !== item.id));
      showFeedback("success", `Đã xóa thuật ngữ ${item.term}.`);
    } catch (err) {
      showFeedback(
        "error",
        err instanceof Error ? err.message : "Xóa thuật ngữ thất bại.",
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleRefresh = async () => {
    setBusyId("refresh");
    try {
      await reloadTerms();
      showFeedback("success", "Đã đồng bộ từ điển mới nhất từ PostgreSQL.");
    } catch (err) {
      showFeedback(
        "error",
        err instanceof Error ? err.message : "Đồng bộ từ điển thất bại.",
      );
    } finally {
      setBusyId(null);
    }
  };

  const activeCount = terms.filter((t) => t.is_active).length;

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-white dark:bg-[#050505]">
      {/* Header matching all redesigned workspaces */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-gray-200 bg-white px-6 py-4 dark:border-white/10 dark:bg-[#08080a]">
        <div className="min-w-0 pl-8 lg:pl-0">
          <h1 className="text-base font-semibold text-gray-900 dark:text-white">
            Từ điển thuật ngữ & Viết tắt nội bộ (Glossary Query Expansion)
          </h1>
          <p className="mt-0.5 text-xs text-gray-500 dark:text-white/50">
            {activeCount}/{terms.length} thuật ngữ đang bật · Tự động mở rộng từ viết tắt & tên nhãn hàng khi truy xuất Hybrid RAG
          </p>
        </div>

        <button
          type="button"
          disabled={busyId === "refresh"}
          onClick={() => void handleRefresh()}
          className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 text-xs font-medium text-gray-700 transition hover:border-gray-400 hover:text-gray-900 disabled:opacity-50 dark:border-white/12 dark:bg-[#111113] dark:text-white/75 dark:hover:border-white/30"
        >
          <FiRefreshCw
            className={`h-3.5 w-3.5 ${busyId === "refresh" ? "animate-spin" : ""}`}
          />
          <span>Đồng bộ</span>
        </button>
      </header>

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

      {/* Inline Add Bar */}
      <form
        onSubmit={handleAdd}
        className="grid shrink-0 grid-cols-1 gap-2.5 border-b border-gray-200 bg-gray-50/60 px-6 py-3.5 text-xs md:grid-cols-12 dark:border-white/10 dark:bg-[#08080a]"
      >
        <input
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder="Viết tắt / Brand (VD: PLCKTN)"
          className="rounded-lg border border-gray-200 bg-white px-3 py-2 font-mono text-gray-900 placeholder:text-gray-400 focus:border-black focus:outline-none md:col-span-2 dark:border-white/12 dark:bg-[#111114] dark:text-white dark:placeholder:text-white/35 dark:focus:border-primary"
        />
        <input
          value={expansion}
          onChange={(e) => setExpansion(e.target.value)}
          placeholder="Giải nghĩa đầy đủ để mở rộng truy vấn"
          className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-gray-900 placeholder:text-gray-400 focus:border-black focus:outline-none md:col-span-4 dark:border-white/12 dark:bg-[#111114] dark:text-white dark:placeholder:text-white/35 dark:focus:border-primary"
        />
        <input
          value={synonymsText}
          onChange={(e) => setSynonymsText(e.target.value)}
          placeholder="Từ đồng nghĩa / không dấu (cách nhau dấu phẩy)"
          className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-gray-900 placeholder:text-gray-400 focus:border-black focus:outline-none md:col-span-3 dark:border-white/12 dark:bg-[#111114] dark:text-white dark:placeholder:text-white/35 dark:focus:border-primary"
        />
        <select
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          className="rounded-lg border border-gray-200 bg-white px-2.5 py-2 text-gray-900 focus:border-black focus:outline-none md:col-span-2 dark:border-white/12 dark:bg-[#111114] dark:text-white"
        >
          {Object.entries(DEPT_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={busyId === "create" || !term.trim() || !expansion.trim()}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-black px-3 py-2 font-medium text-white transition hover:bg-black/85 disabled:opacity-45 md:col-span-1 dark:bg-primary dark:text-black dark:hover:bg-primary/90"
        >
          <FiPlus className="h-3.5 w-3.5" />
          <span>Thêm</span>
        </button>
      </form>

      {/* Filter Toolbar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-gray-200 px-6 py-2.5 dark:border-white/10">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setDeptFilter("all")}
            className={`rounded-lg px-2.5 py-1 transition ${
              deptFilter === "all"
                ? "bg-black font-medium text-white dark:bg-primary dark:text-black"
                : "text-gray-600 hover:bg-gray-100 dark:text-white/55 dark:hover:bg-white/[0.06]"
            }`}
          >
            Tất cả ({terms.length})
          </button>
          {Object.entries(DEPT_LABELS).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setDeptFilter(k)}
              className={`rounded-lg px-2.5 py-1 transition ${
                deptFilter === k
                  ? "bg-black font-medium text-white dark:bg-primary dark:text-black"
                  : "text-gray-600 hover:bg-gray-100 dark:text-white/55 dark:hover:bg-white/[0.06]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-56 sm:w-64">
          <FiSearch className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm thuật ngữ, giải nghĩa..."
            className="h-8 w-full rounded-lg border border-gray-200 bg-white pr-3 pl-8.5 text-xs text-gray-900 placeholder:text-gray-400 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#111114] dark:text-white dark:placeholder:text-white/35 dark:focus:border-primary"
          />
        </div>
      </div>

      {/* Table */}
      <div className="min-h-0 flex-1 overflow-auto">
        {loading ? (
          <div className="flex h-40 items-center justify-center text-xs text-gray-500 dark:text-white/45">
            Đang tải từ điển từ PostgreSQL...
          </div>
        ) : filteredTerms.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 text-center">
            <FiBookOpen className="h-5 w-5 text-gray-300 dark:text-white/20" />
            <p className="mt-2 text-xs text-gray-500 dark:text-white/45">
              Không tìm thấy thuật ngữ nào khớp bộ lọc.
            </p>
          </div>
        ) : (
          <table className="w-full min-w-[720px] border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 border-b border-gray-200 bg-gray-50/90 text-gray-500 backdrop-blur-xs dark:border-white/10 dark:bg-[#0a0a0d]/95 dark:text-white/45">
              <tr>
                <th className="py-3 pr-4 pl-6 font-medium">Thuật ngữ</th>
                <th className="px-4 py-3 font-medium">Giải nghĩa chuẩn</th>
                <th className="px-4 py-3 font-medium">Từ đồng nghĩa mở rộng</th>
                <th className="px-4 py-3 font-medium">Phòng ban</th>
                <th className="py-3 pr-6 pl-4 text-right font-medium">
                  Kích hoạt & Xóa
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200/80 dark:divide-white/[0.06]">
              {filteredTerms.map((item) => (
                <tr
                  key={item.id}
                  className={`transition hover:bg-gray-50/70 dark:hover:bg-white/[0.025] ${
                    item.is_active ? "" : "opacity-50"
                  }`}
                >
                  <td className="py-3.5 pr-4 pl-6 font-mono font-semibold text-gray-900 dark:text-white">
                    {item.term}
                  </td>
                  <td className="max-w-[340px] px-4 py-3.5 leading-relaxed text-gray-800 dark:text-white/85">
                    {item.expansion}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex flex-wrap gap-1">
                      {item.synonyms.length === 0 ? (
                        <span className="text-gray-400">—</span>
                      ) : (
                        item.synonyms.map((syn) => (
                          <span
                            key={syn}
                            className="rounded border border-gray-200 bg-gray-50 px-1.5 py-0.2 text-[11px] text-gray-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-white/65"
                          >
                            {syn}
                          </span>
                        ))
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="inline-flex rounded-md border border-gray-200 bg-gray-50 px-2 py-0.5 text-[11px] text-gray-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-white/75">
                      {DEPT_LABELS[item.department] ?? item.department}
                    </span>
                  </td>
                  <td className="py-3.5 pr-6 pl-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={item.is_active}
                        disabled={busyId === `toggle:${item.id}`}
                        onClick={() => void handleToggleActive(item)}
                        className={`relative inline-flex h-4.5 w-8 items-center rounded-full transition ${
                          item.is_active
                            ? "bg-black dark:bg-primary"
                            : "bg-gray-200 dark:bg-white/15"
                        }`}
                      >
                        <span
                          className={`inline-block h-3 w-3 transform rounded-full bg-white transition dark:bg-black ${
                            item.is_active ? "translate-x-4" : "translate-x-0.5"
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        disabled={busyId === `del:${item.id}`}
                        onClick={() => void handleDelete(item)}
                        className="rounded-md p-1.5 text-gray-400 transition hover:bg-rose-50 hover:text-rose-600 dark:text-white/45 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                        aria-label={`Xóa ${item.term}`}
                      >
                        <FiTrash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
