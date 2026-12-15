import {
  FiArrowRight,
  FiEdit3,
  FiEye,
  FiLock,
  FiRefreshCw,
  FiShield,
  FiTrash2,
  FiX,
} from "react-icons/fi";
import {
  getKnowledgeFileMeta,
  ROLE_OPTIONS,
  type MockCollection,
  type MockDocument,
} from "./mockData";
import { ResizableDrawer } from "./ResizableDrawer";

interface KnowledgeDocumentDrawerProps {
  doc: MockDocument | null;
  collection: MockCollection | null;
  onClose: () => void;
  onInspectChunks: (doc: MockDocument) => void;
  onReindex: (doc: MockDocument, forceOcr: boolean) => void;
  onEdit: (doc: MockDocument) => void;
  onRequestDelete: (doc: MockDocument) => void;
}

export function KnowledgeDocumentDrawer({
  doc,
  collection,
  onClose,
  onInspectChunks,
  onReindex,
  onEdit,
  onRequestDelete,
}: KnowledgeDocumentDrawerProps) {
  const isProcessing =
    doc !== null && doc.status !== "indexed" && doc.status !== "failed";
  const fileMeta = doc ? getKnowledgeFileMeta(doc.fileExt) : null;
  const roleLabelMap = Object.fromEntries(
    ROLE_OPTIONS.map((opt) => [opt.value, opt.label]),
  );

  return (
    <ResizableDrawer
      open={Boolean(doc)}
      onClose={onClose}
      ariaLabel="Chi tiết tài liệu kho tri thức"
      defaultWidth={540}
      minWidth={420}
      storageKey="kb-document"
    >
      {doc ? (
        <>
            {/* Header matching DetailDrawerShell */}
            <header className="flex items-start justify-between gap-4 border-b border-gray-200 bg-white/95 px-5 py-4 backdrop-blur-md sm:px-6 dark:border-white/10 dark:bg-[#0a0a0a]/95">
              <div className="flex min-w-0 items-start gap-3">
                {fileMeta ? (
                  <div
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border font-mono text-[10px] font-semibold ${fileMeta.tileClass}`}
                  >
                    {fileMeta.label}
                  </div>
                ) : null}
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-semibold text-gray-900 dark:text-white">
                    {doc.title}
                  </h2>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-gray-500 dark:text-white/45">
                    {doc.docCode} · v{doc.version} · {doc.fileSizeLabel}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng chi tiết tài liệu"
                className="rounded-lg p-1.5 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 dark:text-white/55 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <FiX className="h-4.5 w-4.5" />
              </button>
            </header>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
              {/* Status bar */}
              <div className="mb-4 flex items-center justify-between gap-3">
                <span className="text-xs text-gray-500 dark:text-white/45">
                  Cập nhật: {doc.updatedAt}
                </span>
                <span
                  className={`text-xs font-medium ${
                    isProcessing
                      ? "text-gray-900 dark:text-primary"
                      : doc.status === "failed"
                        ? "text-red-600 dark:text-red-400"
                        : "text-emerald-600 dark:text-emerald-400"
                  }`}
                >
                  {isProcessing ? `${doc.stageLabel} (${doc.progress}%)` : doc.stageLabel}
                </span>
              </div>

              {/* Live progress hairline when processing */}
              {isProcessing ? (
                <div className="mb-5 h-1.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-white/10">
                  <div
                    className="h-full bg-black transition-all duration-300 dark:bg-primary"
                    style={{ width: `${doc.progress}%` }}
                  />
                </div>
              ) : null}

              {/* Action Grid (4 crisp buttons matching DrawerActionGrid / DrawerActionCard) */}
              <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => onInspectChunks(doc)}
                  className="dark:border-primary/35 dark:bg-primary/10 dark:hover:border-primary/60 flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-xl border border-black/25 bg-black/[0.04] p-3 text-center transition hover:-translate-y-0.5 hover:border-black hover:bg-black/[0.07] disabled:pointer-events-none disabled:opacity-45"
                >
                  <FiEye className="dark:text-primary h-4 w-4 text-black" />
                  <span className="dark:text-primary text-[11px] font-medium text-black">
                    Soi Chunk
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => onReindex(doc, false)}
                  className="flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-gray-50/70 p-3 text-center transition hover:-translate-y-0.5 hover:border-gray-400 hover:bg-white disabled:pointer-events-none disabled:opacity-45 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-white/25 dark:hover:bg-white/[0.06]"
                >
                  <FiRefreshCw className="h-4 w-4 text-gray-600 dark:text-white/70" />
                  <span className="text-[11px] font-medium text-gray-700 dark:text-white/80">
                    Nạp lại
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onEdit(doc)}
                  className="flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-gray-50/70 p-3 text-center transition hover:-translate-y-0.5 hover:border-gray-400 hover:bg-white dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-white/25 dark:hover:bg-white/[0.06]"
                >
                  <FiEdit3 className="h-4 w-4 text-gray-600 dark:text-white/70" />
                  <span className="text-[11px] font-medium text-gray-700 dark:text-white/80">
                    Chỉnh sửa
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onRequestDelete(doc)}
                  className="flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50/60 p-3 text-center transition hover:-translate-y-0.5 hover:border-red-400 hover:bg-red-50 dark:border-red-500/25 dark:bg-red-500/10 dark:hover:border-red-500/45 dark:hover:bg-red-500/15"
                >
                  <FiTrash2 className="h-4 w-4 text-red-600 dark:text-red-400" />
                  <span className="text-[11px] font-medium text-red-600 dark:text-red-400">
                    Xóa tài liệu
                  </span>
                </button>
              </div>

              {/* Compact Summary Strip (Single flat hairline container) */}
              <div className="mb-1 grid grid-cols-3 divide-x divide-gray-200 overflow-hidden rounded-xl border border-gray-200 bg-gray-50/60 dark:divide-white/10 dark:border-white/10 dark:bg-white/[0.025]">
                <div className="px-3.5 py-3">
                  <p className="text-[11px] text-gray-500 dark:text-white/45">Số trang</p>
                  <p className="mt-1 text-xs font-semibold text-gray-900 tabular-nums dark:text-white">
                    {doc.pageCount} trang
                    {doc.ocrPagesCount > 0 ? ` (${doc.ocrPagesCount} OCR)` : ""}
                  </p>
                </div>
                <div className="px-3.5 py-3">
                  <p className="text-[11px] text-gray-500 dark:text-white/45">Phân đoạn</p>
                  <p className="mt-1 text-xs font-semibold text-gray-900 tabular-nums dark:text-white">
                    {isProcessing
                      ? "Đang tách..."
                      : `${doc.parentCount} mục · ${doc.childCount} chunk`}
                  </p>
                </div>
                <div className="px-3.5 py-3">
                  <p className="text-[11px] text-gray-500 dark:text-white/45">Hiệu lực</p>
                  <p className="mt-1 text-xs font-semibold text-gray-900 tabular-nums dark:text-white">
                    {doc.effectiveFrom}
                  </p>
                </div>
              </div>

              {/* Section 1: Thông tin tệp & xử lý */}
              <section className="border-b border-gray-200 py-5 dark:border-white/10">
                <h3 className="mb-3.5 text-xs font-semibold text-gray-900 dark:text-white">
                  Thông tin tài liệu
                </h3>
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-4">
                    <span className="shrink-0 text-gray-500 dark:text-white/45">Tên tệp</span>
                    <span className="break-all text-right font-mono text-gray-800 dark:text-white/85">
                      {doc.fileName}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-4">
                    <span className="shrink-0 text-gray-500 dark:text-white/45">Mã hiệu</span>
                    <span className="text-right font-mono text-gray-800 dark:text-white/85">
                      {doc.docCode}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-4">
                    <span className="shrink-0 text-gray-500 dark:text-white/45">Phiên bản</span>
                    <span className="text-right text-gray-800 dark:text-white/85">
                      v{doc.version} {doc.isLatest ? "(Bản mới nhất)" : ""}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-4">
                    <span className="shrink-0 text-gray-500 dark:text-white/45">Bộ bóc tách</span>
                    <span className="text-right text-gray-800 dark:text-white/85">
                      {doc.parseEngine}
                    </span>
                  </div>
                </div>
              </section>

              {/* Section 2: Phân mục & Quyền truy cập */}
              <section className="border-b border-gray-200 py-5 dark:border-white/10">
                <h3 className="mb-3.5 text-xs font-semibold text-gray-900 dark:text-white">
                  Phân mục & Quyền truy cập
                </h3>
                <div className="space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-4">
                    <span className="shrink-0 text-gray-500 dark:text-white/45">Phân mục</span>
                    <span className="text-right font-medium text-gray-900 dark:text-white">
                      {collection?.name ?? doc.department}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-4">
                    <span className="shrink-0 text-gray-500 dark:text-white/45">Vùng xử lý</span>
                    <span className="inline-flex items-center gap-1.5 text-right text-gray-800 dark:text-white/85">
                      {doc.residency === "local_only" ? (
                        <>
                          <FiLock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                          <span>Nội bộ (Local Only)</span>
                        </>
                      ) : (
                        <>
                          <FiShield className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>Cloud Allowed</span>
                        </>
                      )}
                    </span>
                  </div>
                  <div className="flex items-start justify-between gap-4">
                    <span className="shrink-0 text-gray-500 dark:text-white/45">
                      Vai trò được đọc
                    </span>
                    <span className="text-right text-gray-800 dark:text-white/85">
                      {doc.allowedRoles.length >= ROLE_OPTIONS.length
                        ? "Toàn bộ nhân sự"
                        : doc.allowedRoles
                            .map((r) => roleLabelMap[r] ?? r)
                            .join(", ")}
                    </span>
                  </div>
                </div>
              </section>

              {/* Section 3: Quick Structure Preview + Force OCR Action */}
              <section className="py-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-gray-900 dark:text-white">
                    Mục lục đã tách ({doc.parents.length})
                  </h3>
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => onReindex(doc, true)}
                    className="text-[11px] font-medium text-gray-500 transition hover:text-black disabled:opacity-40 dark:text-white/50 dark:hover:text-white"
                  >
                    Nạp lại (Force OCR)
                  </button>
                </div>

                {doc.parents.length === 0 ? (
                  <p className="text-xs text-gray-500 dark:text-white/45">
                    {isProcessing
                      ? "Tài liệu đang được phân tách và lập chỉ mục..."
                      : "Chưa có mục lục phân đoạn cho tài liệu này."}
                  </p>
                ) : (
                  <div className="divide-y divide-gray-200 rounded-xl border border-gray-200 dark:divide-white/[0.08] dark:border-white/10">
                    {doc.parents.slice(0, 4).map((parent) => (
                      <div
                        key={parent.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-gray-900 dark:text-white">
                            {parent.heading}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-gray-500 dark:text-white/45">
                            {parent.children.length} chunk · {parent.tokenCount} tokens
                            {parent.hasTable ? " · Có bảng" : ""}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] text-gray-400 tabular-nums dark:text-white/40">
                          Tr.{parent.pageStart}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {doc.parents.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => onInspectChunks(doc)}
                    className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-xs font-medium text-gray-900 transition hover:border-black hover:bg-gray-50 dark:border-white/15 dark:bg-white/[0.03] dark:text-white dark:hover:border-white/35 dark:hover:bg-white/[0.07]"
                  >
                    <span>Mở trình soi toàn bộ Markdown & Chunk</span>
                    <FiArrowRight className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </section>
            </div>
        </>
      ) : null}
    </ResizableDrawer>
  );
}
