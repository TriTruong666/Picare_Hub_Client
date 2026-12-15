import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { FiCheck, FiX } from "react-icons/fi";
import {
  MEMORY_CATEGORY_LABELS,
  type ApiMemoryAccessScope,
  type ApiMemoryCategory,
  type ApiMemoryFact,
  type ApiMemoryNamespace,
} from "./aiApi";

function MemoryFactFormBody({
  initialFact,
  namespace,
  isSubmitting,
  onClose,
  onSubmit,
}: {
  initialFact: ApiMemoryFact | null;
  namespace: ApiMemoryNamespace;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    category: ApiMemoryCategory;
    fact_text: string;
    access_scope: ApiMemoryAccessScope;
    confidence: number;
  }) => Promise<void>;
}) {
  const [category, setCategory] = useState<ApiMemoryCategory>(
    initialFact?.category ?? "preference",
  );
  const [factText, setFactText] = useState(initialFact?.fact_text ?? "");
  const [accessScope, setAccessScope] = useState<ApiMemoryAccessScope>(
    namespace === "ceo_private"
      ? "ceo_only"
      : (initialFact?.access_scope ?? "shared_squad"),
  );
  const [confidence, setConfidence] = useState(
    Math.round((initialFact?.confidence ?? 0.95) * 100),
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (factText.trim().length < 4) return;
    await onSubmit({
      category,
      fact_text: factText.trim(),
      access_scope: namespace === "ceo_private" ? "ceo_only" : accessScope,
      confidence: Math.max(0.1, Math.min(1, confidence / 100)),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col">
      <div className="space-y-4 px-5 py-4 text-xs">
        <label className="block space-y-1.5">
          <span className="font-medium text-gray-800 dark:text-white/80">
            Nội dung ghi nhớ (Semantic Fact)
          </span>
          <textarea
            rows={4}
            required
            minLength={4}
            maxLength={600}
            value={factText}
            onChange={(e) => setFactText(e.target.value)}
            placeholder="VD: Luôn mở đầu báo cáo OMS/SFA bằng bảng đối chiếu số liệu theo tháng, sau đó mới phân tích nguyên nhân."
            className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-xs leading-relaxed text-gray-900 placeholder:text-gray-400 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#141418] dark:text-white dark:placeholder:text-white/35 dark:focus:border-primary"
          />
          <div className="flex justify-between text-[11px] text-gray-400 dark:text-white/40">
            <span>Hệ thống sẽ tự tạo vector 1536 chiều và kiểm tra trùng lặp</span>
            <span className="font-mono tabular-nums">{factText.length}/600</span>
          </div>
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="font-medium text-gray-800 dark:text-white/80">
              Nhóm ghi nhớ
            </span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ApiMemoryCategory)}
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#141418] dark:text-white"
            >
              {(Object.entries(MEMORY_CATEGORY_LABELS) as Array<[ApiMemoryCategory, string]>).map(
                ([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ),
              )}
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="font-medium text-gray-800 dark:text-white/80">
              Phạm vi chia sẻ
            </span>
            <select
              value={namespace === "ceo_private" ? "ceo_only" : accessScope}
              disabled={namespace === "ceo_private"}
              onChange={(e) => setAccessScope(e.target.value as ApiMemoryAccessScope)}
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 focus:border-black focus:outline-none disabled:opacity-65 dark:border-white/12 dark:bg-[#141418] dark:text-white"
            >
              {namespace === "ceo_private" ? (
                <option value="ceo_only">Độc quyền CEO (Prototype-5)</option>
              ) : (
                <>
                  <option value="shared_squad">Dùng chung toàn đội (P1–P4)</option>
                  <option value="bot_only">Riêng 1 trợ lý nguồn</option>
                </>
              )}
            </select>
          </label>
        </div>

        <label className="block space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-medium text-gray-800 dark:text-white/80">
              Độ tin cậy (Confidence)
            </span>
            <span className="font-mono text-gray-700 tabular-nums dark:text-white/85">
              {confidence}%
            </span>
          </div>
          <input
            type="range"
            min={50}
            max={100}
            step={5}
            value={confidence}
            onChange={(e) => setConfidence(Number(e.target.value))}
            className="w-full accent-black dark:accent-primary"
          />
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
          disabled={isSubmitting || factText.trim().length < 4}
          className="inline-flex items-center gap-1.5 rounded-lg bg-black px-4 py-2 text-xs font-medium text-white transition hover:bg-black/85 disabled:opacity-50 dark:bg-primary dark:text-black dark:hover:bg-primary/90"
        >
          <FiCheck className="h-3.5 w-3.5" />
          <span>
            {isSubmitting
              ? "Đang lưu & nhúng vector..."
              : initialFact
                ? "Cập nhật ghi nhớ"
                : "Lưu vào Bộ nhớ"}
          </span>
        </button>
      </footer>
    </form>
  );
}

export function MemoryFactModal({
  isOpen,
  initialFact,
  namespace,
  isSubmitting,
  onClose,
  onSubmit,
}: {
  isOpen: boolean;
  initialFact: ApiMemoryFact | null;
  namespace: ApiMemoryNamespace;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    category: ApiMemoryCategory;
    fact_text: string;
    access_scope: ApiMemoryAccessScope;
    confidence: number;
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
            aria-label={initialFact ? "Chỉnh sửa ghi nhớ" : "Thêm ghi nhớ dài hạn"}
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.16 }}
            className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#0d0d10]"
          >
            <header className="flex items-center justify-between border-b border-gray-200 px-5 py-4 dark:border-white/10">
              <div>
                <h2 className="text-sm font-semibold text-gray-900 dark:text-white">
                  {initialFact ? "Chỉnh sửa ghi nhớ dài hạn" : "Thêm ghi nhớ vào Bộ nhớ dùng chung"}
                </h2>
                <p className="mt-0.5 text-xs text-gray-500 dark:text-white/50">
                  {namespace === "ceo_private"
                    ? "Không gian riêng ceo_private — chỉ áp dụng trên Prototype-5"
                    : "Không gian standard — đồng bộ tức thì cho Prototype-1 đến Prototype-4"}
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

            <MemoryFactFormBody
              key={initialFact ? `${initialFact.id}-${initialFact.updated_at}` : `new-${namespace}`}
              initialFact={initialFact}
              namespace={namespace}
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
