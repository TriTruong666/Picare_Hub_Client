import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  FiCheck,
  FiChevronLeft,
  FiChevronRight,
  FiEdit3,
  FiFileText,
  FiFolder,
  FiLock,
  FiPlus,
  FiRefreshCw,
  FiSearch,
  FiX,
} from "react-icons/fi";
import { usePlayground } from "./usePlayground";
import {
  getKnowledgeFileMeta,
  ROLE_OPTIONS,
  type MockChildChunk,
  type MockDocument,
} from "./mockData";
import { StyledDocumentMarkdown } from "./ChatAnalyticsCards";
import { KnowledgeDocumentDrawer } from "./KnowledgeDocumentDrawer";
import {
  KnowledgeDeleteModal,
  KnowledgeEditModal,
  KnowledgeUploadModal,
} from "./KnowledgeModals";

function DocumentInspectorView({
  doc,
  onClose,
}: {
  doc: MockDocument;
  onClose: () => void;
}) {
  const { updateMockChunk, reindexMockDocument } = usePlayground();
  const [markdownMode, setMarkdownMode] = useState<"rendered" | "raw">("rendered");
  const [activePage, setActivePage] = useState<number>(doc.pages[0]?.pageNumber ?? 1);
  const [editingKey, setEditingKey] = useState<{
    parentId: string;
    chunk: MockChildChunk;
  } | null>(null);
  const [editHeader, setEditHeader] = useState("");
  const [editRaw, setEditRaw] = useState("");
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const currentPageObj =
    doc.pages.find((p) => p.pageNumber === activePage) ?? doc.pages[0];

  const beginEdit = (parentId: string, chunk: MockChildChunk) => {
    setEditingKey({ parentId, chunk });
    setEditHeader(chunk.contextualHeader);
    setEditRaw(chunk.rawContent);
  };

  const commitEdit = () => {
    if (!editingKey) return;
    void updateMockChunk(doc.id, editingKey.parentId, editingKey.chunk.id, {
      contextualHeader: editHeader,
      rawContent: editRaw,
    });
    setEditingKey(null);
    setSavedNotice("Đã lưu thay đổi vào PostgreSQL & cập nhật chỉ mục.");
    window.setTimeout(() => setSavedNotice(null), 2800);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className="flex h-full w-full flex-col overflow-hidden bg-white dark:bg-[#050505]"
    >
      {/* Top Breadcrumb Bar matching Office Library header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-gray-200 bg-white px-6 py-3.5 dark:border-white/10 dark:bg-[#08080a]">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-gray-500 transition hover:bg-gray-100 hover:text-black dark:text-white/60 dark:hover:bg-white/[0.07] dark:hover:text-white"
          >
            <FiChevronLeft className="h-4 w-4" />
            <span>Kho tri thức</span>
          </button>
          <span className="text-gray-300 dark:text-white/20">/</span>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-medium text-black dark:text-white">
              {doc.title}
            </h1>
            <p className="truncate font-mono text-[11px] text-gray-500 dark:text-white/45">
              {doc.docCode} · v{doc.version} · {doc.parseEngine} · {doc.pageCount} trang
              {doc.ocrPagesCount > 0 ? ` (${doc.ocrPagesCount} trang OCR)` : ""}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {savedNotice ? (
            <span className="text-xs text-emerald-600 dark:text-emerald-400">
              {savedNotice}
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => reindexMockDocument(doc.id, true)}
            className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 text-xs font-medium text-gray-800 transition hover:border-black hover:text-black dark:border-white/15 dark:bg-[#111113] dark:text-white/80 dark:hover:border-primary dark:hover:text-primary"
          >
            <FiRefreshCw className="h-3.5 w-3.5" />
            <span>Nạp lại (Force OCR)</span>
          </button>
        </div>
      </header>

      {/* Split 50/50 Inspector (Flat Hairline Divider) */}
      <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-gray-200 lg:grid-cols-2 lg:divide-x lg:divide-y-0 dark:divide-white/10">
        {/* LEFT PANE: Parsed Markdown by Page */}
        <section className="flex min-h-0 flex-col overflow-hidden bg-white dark:bg-[#050505]">
          <div className="flex items-center justify-between border-b border-gray-200 px-5 py-2.5 dark:border-white/10">
            <div className="flex items-center gap-1 overflow-x-auto">
              {doc.pages.map((p) => (
                <button
                  key={p.pageNumber}
                  type="button"
                  onClick={() => setActivePage(p.pageNumber)}
                  className={`shrink-0 rounded-md px-2.5 py-1 text-xs transition ${
                    p.pageNumber === activePage
                      ? "bg-black font-medium text-white dark:bg-primary dark:text-black"
                      : "text-gray-500 hover:bg-gray-100 hover:text-black dark:text-white/55 dark:hover:bg-white/[0.06] dark:hover:text-white"
                  }`}
                >
                  Trang {p.pageNumber}
                  {p.usedOcr ? " (OCR)" : ""}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 text-xs">
              <button
                type="button"
                onClick={() => setMarkdownMode("rendered")}
                className={`rounded-md px-2 py-1 transition ${
                  markdownMode === "rendered"
                    ? "bg-gray-100 font-medium text-black dark:bg-white/12 dark:text-white"
                    : "text-gray-500 hover:text-black dark:text-white/50 dark:hover:text-white"
                }`}
              >
                Xem trước
              </button>
              <button
                type="button"
                onClick={() => setMarkdownMode("raw")}
                className={`rounded-md px-2 py-1 transition ${
                  markdownMode === "raw"
                    ? "bg-gray-100 font-medium text-black dark:bg-white/12 dark:text-white"
                    : "text-gray-500 hover:text-black dark:text-white/50 dark:hover:text-white"
                }`}
              >
                Markdown thô
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-5">
            {currentPageObj?.usedOcr ? (
              <div className="mb-4 rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-xs text-gray-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-white/75">
                Trang {currentPageObj.pageNumber} được nhận diện bản scan/ký tay và trích xuất bởi{" "}
                <span className="font-medium text-black dark:text-white">
                  {currentPageObj.ocrEngine}
                </span>
                .
              </div>
            ) : null}

            {currentPageObj ? (
              markdownMode === "rendered" ? (
                <div className="rounded-xl border border-gray-200/80 bg-white px-6 py-5 shadow-2xs dark:border-white/10 dark:bg-[#141518]">
                  <StyledDocumentMarkdown markdown={currentPageObj.markdown} />
                </div>
              ) : (
                <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-gray-800 dark:text-white/80">
                  {currentPageObj.markdown}
                </pre>
              )
            ) : (
              <div className="py-12 text-center text-xs text-gray-500 dark:text-white/45">
                Chưa có nội dung trang được trích xuất cho tài liệu này.
              </div>
            )}
          </div>
        </section>

        {/* RIGHT PANE: Parent -> Child Chunk Tree + Inline Edit */}
        <section className="flex min-h-0 flex-col overflow-hidden bg-gray-50/40 dark:bg-[#08080a]">
          <div className="flex items-center justify-between border-b border-gray-200 px-5 py-2.5 text-xs dark:border-white/10">
            <span className="font-medium text-gray-900 dark:text-white">
              Phân đoạn Parent → Child ({doc.parents.length} mục lớn)
            </span>
            <span className="font-mono text-[11px] text-gray-500 dark:text-white/45">
              Child ≤ 450 tokens · halfvec(1536)
            </span>
          </div>

          <div className="flex-1 divide-y divide-gray-200 overflow-y-auto dark:divide-white/[0.08]">
            {doc.parents.map((parent) => (
              <div key={parent.id} className="px-5 py-4">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="text-sm font-medium text-gray-900 dark:text-white">
                    {parent.heading}
                  </h3>
                  <span className="shrink-0 font-mono text-[11px] text-gray-500 tabular-nums dark:text-white/45">
                    Tr.{parent.pageStart}
                    {parent.pageEnd !== parent.pageStart ? `–${parent.pageEnd}` : ""} ·{" "}
                    {parent.tokenCount} tok{parent.hasTable ? " · Có bảng" : ""}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-gray-500 dark:text-white/40">
                  {parent.sectionPath}
                </p>

                <div className="mt-3 space-y-3 border-l border-gray-200 pl-4 dark:border-white/12">
                  {parent.children.map((chunk) => {
                    const isEditing = editingKey?.chunk.id === chunk.id;
                    return (
                      <div key={chunk.id} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs text-gray-500 tabular-nums dark:text-white/45">
                          <span className="font-mono text-[11px]">
                            Chunk #{chunk.chunkIndex + 1} · Tr.{chunk.pageNumber} ·{" "}
                            {chunk.tokenCount} tokens
                            {chunk.isManuallyEdited ? " · Đã sửa" : ""}
                          </span>
                          {!isEditing ? (
                            <button
                              type="button"
                              onClick={() => beginEdit(parent.id, chunk)}
                              className="inline-flex items-center gap-1 text-gray-600 transition hover:text-black dark:text-white/60 dark:hover:text-white"
                            >
                              <FiEdit3 className="h-3 w-3" />
                              <span>Sửa & Re-embed</span>
                            </button>
                          ) : null}
                        </div>

                        {isEditing ? (
                          <div className="space-y-2.5 pt-1">
                            <div>
                              <label className="mb-1 block text-[11px] text-gray-600 dark:text-white/60">
                                Ngữ cảnh đầu đoạn (Contextual Header)
                              </label>
                              <textarea
                                rows={2}
                                value={editHeader}
                                onChange={(e) => setEditHeader(e.target.value)}
                                className="dark:focus:border-primary w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs leading-relaxed text-gray-900 focus:border-black focus:outline-none dark:border-white/15 dark:bg-black dark:text-white"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-[11px] text-gray-600 dark:text-white/60">
                                Nội dung gốc
                              </label>
                              <textarea
                                rows={4}
                                value={editRaw}
                                onChange={(e) => setEditRaw(e.target.value)}
                                className="dark:focus:border-primary w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs leading-relaxed text-gray-900 focus:border-black focus:outline-none dark:border-white/15 dark:bg-black dark:text-white"
                              />
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={commitEdit}
                                className="dark:bg-primary dark:text-black inline-flex items-center gap-1.5 rounded-lg bg-black px-3 py-1.5 text-xs font-medium text-white hover:bg-black/85"
                              >
                                <FiCheck className="h-3.5 w-3.5" />
                                <span>Lưu & Re-embed</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingKey(null)}
                                className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs text-gray-600 hover:bg-gray-100 dark:border-white/15 dark:text-white/70 dark:hover:bg-white/10"
                              >
                                Huỷ
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <p className="text-xs leading-relaxed font-medium text-gray-700 dark:text-white/75">
                              {chunk.contextualHeader}
                            </p>
                            <p className="whitespace-pre-line text-xs leading-relaxed text-gray-600 dark:text-white/65">
                              {chunk.rawContent}
                            </p>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </motion.div>
  );
}

export default function KnowledgeStudioWorkspace() {
  const {
    collections,
    documents,
    kbLoading,
    kbError,
    clearKbError,
    loadDocumentDetail,
    selectedDocumentId,
    setSelectedDocumentId,
    startMockUpload,
    updateMockDocument,
    reindexMockDocument,
    deleteMockDocument,
  } = usePlayground();

  useEffect(() => {
    if (selectedDocumentId) {
      void loadDocumentDetail(selectedDocumentId);
    }
  }, [loadDocumentDetail, selectedDocumentId]);

  const [activeCollection, setActiveCollection] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [drawerDocId, setDrawerDocId] = useState<string | null>(null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<MockDocument | null>(null);
  const [deletingDoc, setDeletingDoc] = useState<MockDocument | null>(null);

  const inspectedDoc = useMemo(
    () => documents.find((d) => d.id === selectedDocumentId) ?? null,
    [documents, selectedDocumentId],
  );

  const drawerDoc = useMemo(
    () => documents.find((d) => d.id === drawerDocId) ?? null,
    [documents, drawerDocId],
  );

  const drawerCollection = useMemo(
    () =>
      drawerDoc
        ? (collections.find((c) => c.slug === drawerDoc.collectionSlug) ?? null)
        : null,
    [collections, drawerDoc],
  );

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((doc) => {
      if (activeCollection !== "all" && doc.collectionSlug !== activeCollection) {
        return false;
      }
      if (!q) return true;
      return (
        doc.title.toLowerCase().includes(q) ||
        doc.docCode.toLowerCase().includes(q) ||
        doc.fileName.toLowerCase().includes(q)
      );
    });
  }, [documents, activeCollection, search]);

  if (inspectedDoc) {
    return (
      <DocumentInspectorView
        doc={inspectedDoc}
        onClose={() => setSelectedDocumentId(null)}
      />
    );
  }

  const totalChunks = documents.reduce((acc, d) => acc + d.childCount, 0);
  const activeJobs = documents.filter(
    (d) => d.status !== "indexed" && d.status !== "failed",
  ).length;

  return (
    <motion.div
      key="knowledge-studio"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className="flex h-full w-full flex-col overflow-hidden bg-white dark:bg-[#050505]"
    >
      {/* Header đồng bộ 100% với screen Thư viện bên Picare Office Client */}
      <header className="shrink-0 border-b border-gray-200 bg-white px-6 pt-4 dark:border-white/10 dark:bg-[#08080a]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-base font-medium text-black dark:text-white">
              Kho tri thức
            </h1>
            <p className="mt-0.5 text-xs font-normal text-gray-500 tabular-nums dark:text-white/50">
              {documents.length} tài liệu · {totalChunks} phân đoạn tìm kiếm
              {activeJobs > 0 ? ` · ${activeJobs} đang xử lý` : ""}
            </p>
          </div>

          <div className="flex w-full items-center gap-2.5 sm:w-auto">
            <div className="relative flex-1 sm:w-72">
              <FiSearch className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-gray-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm tên tài liệu, mã hiệu..."
                aria-label="Tìm kiếm tài liệu kho tri thức"
                className="dark:focus:border-primary h-9 w-full rounded-lg border border-gray-300 bg-white pr-8 pl-9 text-xs text-black transition-all duration-150 placeholder:text-gray-400 focus:border-black focus:outline-none dark:border-white/15 dark:bg-[#111113] dark:text-white dark:placeholder:text-white/40"
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-gray-400 transition hover:text-black dark:hover:text-white"
                >
                  <FiX className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>

            <button
              type="button"
              onClick={() => setIsUploadOpen(true)}
              className="dark:bg-primary dark:hover:bg-primary/85 inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-black px-3.5 text-xs font-medium text-white transition hover:bg-black/85 active:scale-[0.98] dark:text-black"
            >
              <FiPlus className="h-3.5 w-3.5" />
              <span>Tải tài liệu</span>
            </button>
          </div>
        </div>

        {/* Underline Tabs đồng bộ Thư viện (layoutId animation) */}
        <div
          role="tablist"
          aria-label="Phân mục kho tri thức"
          className="mt-4 flex items-center gap-6 overflow-x-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeCollection === "all"}
            onClick={() => setActiveCollection("all")}
            className={`relative flex shrink-0 items-center gap-2 pb-2.5 text-xs font-normal transition-colors duration-150 ${
              activeCollection === "all"
                ? "text-black dark:text-white"
                : "text-gray-400 hover:text-black dark:text-white/45 dark:hover:text-white/85"
            }`}
          >
            <FiFolder className="h-3.5 w-3.5" />
            <span>Tất cả</span>
            <span className="font-mono text-[11px] opacity-70">
              ({documents.length})
            </span>
            {activeCollection === "all" ? (
              <motion.div
                layoutId="kb-collection-underline"
                className="dark:bg-primary absolute inset-x-0 bottom-0 h-[1.5px] bg-black"
              />
            ) : null}
          </button>

          {collections.map((col) => {
            const count = documents.filter(
              (d) => d.collectionSlug === col.slug,
            ).length;
            const isActive = activeCollection === col.slug;
            return (
              <button
                key={col.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveCollection(col.slug)}
                className={`relative flex shrink-0 items-center gap-1.5 pb-2.5 text-xs font-normal transition-colors duration-150 ${
                  isActive
                    ? "text-black dark:text-white"
                    : "text-gray-400 hover:text-black dark:text-white/45 dark:hover:text-white/85"
                }`}
              >
                {col.residency === "local_only" ? (
                  <FiLock className="h-3 w-3 text-amber-600 dark:text-amber-400" />
                ) : (
                  <FiFileText className="h-3.5 w-3.5" />
                )}
                <span>{col.name}</span>
                <span className="font-mono text-[11px] opacity-70">
                  ({count})
                </span>
                {isActive ? (
                  <motion.div
                    layoutId="kb-collection-underline"
                    className="dark:bg-primary absolute inset-x-0 bottom-0 h-[1.5px] bg-black"
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      </header>

      {/* Error notification banner (if upload/CRUD failed) */}
      {kbError ? (
        <div className="flex items-center justify-between gap-3 border-b border-rose-200 bg-rose-50 px-6 py-2.5 text-xs text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">
          <span>{kbError}</span>
          <button
            type="button"
            onClick={clearKbError}
            aria-label="Đóng thông báo lỗi"
            className="rounded p-0.5 hover:bg-rose-100 dark:hover:bg-rose-500/20"
          >
            <FiX className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {/* Compact Table — click bất kỳ hàng nào để mở Detail Drawer thao tác */}
      <div className="flex-1 overflow-auto">
        {kbLoading && documents.length === 0 ? (
          <div className="flex h-full min-h-[260px] items-center justify-center text-xs text-gray-500 dark:text-white/45">
            Đang tải danh sách tài liệu từ Kho tri thức...
          </div>
        ) : filteredDocs.length === 0 ? (
          <div className="flex h-full min-h-[280px] flex-col items-center justify-center px-6 text-center">
            <p className="text-sm font-medium text-gray-900 dark:text-white">
              Không tìm thấy tài liệu phù hợp
            </p>
            <p className="mt-1 max-w-sm text-xs text-gray-500 dark:text-white/45">
              {search
                ? "Thử đổi từ khóa tìm kiếm hoặc chuyển sang phân mục khác."
                : "Chưa có tài liệu nào trong phân mục này. Tải tệp mới để bắt đầu lập chỉ mục."}
            </p>
            {!search ? (
              <button
                type="button"
                onClick={() => setIsUploadOpen(true)}
                className="dark:bg-primary dark:text-black mt-4 inline-flex items-center gap-1.5 rounded-lg bg-black px-3.5 py-2 text-xs font-medium text-white transition hover:bg-black/85"
              >
                <FiPlus className="h-3.5 w-3.5" />
                <span>Tải tài liệu đầu tiên</span>
              </button>
            ) : null}
          </div>
        ) : (
          <table className="w-full min-w-[640px] border-collapse text-left">
            <thead className="sticky top-0 z-10 border-b border-gray-200 bg-white text-xs text-gray-500 dark:border-white/10 dark:bg-[#050505] dark:text-white/45">
              <tr>
                <th className="py-3 pr-4 pl-6 font-medium">Tài liệu</th>
                <th className="px-4 py-3 font-medium">Phân mục</th>
                <th className="px-4 py-3 font-medium">Trạng thái</th>
                <th className="py-3 pr-6 pl-4 text-right font-medium">Cập nhật</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 text-xs dark:divide-white/[0.07]">
              {filteredDocs.map((doc) => {
                const col = collections.find((c) => c.slug === doc.collectionSlug);
                const isProcessing =
                  doc.status !== "indexed" && doc.status !== "failed";
                const isSelected = drawerDocId === doc.id;
                const fileMeta = getKnowledgeFileMeta(doc.fileExt);

                return (
                  <tr
                    key={doc.id}
                    tabIndex={0}
                    role="button"
                    aria-label={`Xem chi tiết ${doc.title}`}
                    onClick={() => setDrawerDocId(doc.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setDrawerDocId(doc.id);
                      }
                    }}
                    className={`group cursor-pointer transition-colors focus:outline-none ${
                      isSelected
                        ? "bg-gray-50 dark:bg-white/[0.06]"
                        : "hover:bg-gray-50/80 dark:hover:bg-white/[0.035]"
                    }`}
                  >
                    <td className="py-3 pr-4 pl-6">
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-md border font-mono text-[10px] font-semibold ${fileMeta.tileClass}`}
                        >
                          {fileMeta.label}
                        </div>
                        <div className="min-w-0">
                          <div className="truncate font-medium text-gray-900 group-hover:text-black dark:text-white/95 dark:group-hover:text-white">
                            {doc.title}
                          </div>
                          <div className="mt-0.5 truncate font-mono text-[11px] text-gray-500 dark:text-white/45">
                            {doc.docCode} · v{doc.version} · {doc.fileSizeLabel}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 text-gray-800 dark:text-white/85">
                        {doc.residency === "local_only" ? (
                          <FiLock className="h-3 w-3 shrink-0 text-amber-600 dark:text-amber-400" />
                        ) : null}
                        <span className="truncate">{col?.name ?? doc.department}</span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-gray-500 dark:text-white/45">
                        {doc.allowedRoles.length >= ROLE_OPTIONS.length
                          ? "Toàn công ty"
                          : `${doc.allowedRoles.length} vai trò`}
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      {isProcessing ? (
                        <div className="w-40 space-y-1">
                          <div className="flex items-center justify-between text-[11px] text-gray-700 tabular-nums dark:text-primary">
                            <span className="truncate">{doc.stageLabel}</span>
                            <span className="font-mono">{doc.progress}%</span>
                          </div>
                          <div className="h-1 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-white/10">
                            <div
                              className="h-full bg-black transition-all duration-300 dark:bg-primary"
                              style={{ width: `${doc.progress}%` }}
                            />
                          </div>
                        </div>
                      ) : (
                        <div>
                          <div
                            className={
                              doc.status === "failed"
                                ? "text-red-600 dark:text-red-400"
                                : "text-emerald-600 dark:text-emerald-400"
                            }
                          >
                            {doc.stageLabel}
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] text-gray-400 tabular-nums dark:text-white/40">
                            {doc.childCount} chunks · {doc.pageCount} trang
                          </div>
                        </div>
                      )}
                    </td>

                    <td className="py-3 pr-6 pl-4 text-right">
                      <div className="inline-flex items-center gap-2 text-gray-500 dark:text-white/50">
                        <span className="text-[11px] tabular-nums">{doc.updatedAt}</span>
                        <FiChevronRight className="h-4 w-4 text-gray-300 transition group-hover:translate-x-0.5 group-hover:text-black dark:text-white/25 dark:group-hover:text-primary" />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Right Detail Drawer containing all item actions */}
      <KnowledgeDocumentDrawer
        doc={drawerDoc}
        collection={drawerCollection}
        onClose={() => setDrawerDocId(null)}
        onInspectChunks={(doc) => {
          setDrawerDocId(null);
          setSelectedDocumentId(doc.id);
        }}
        onReindex={(doc, forceOcr) => reindexMockDocument(doc.id, forceOcr)}
        onEdit={(doc) => setEditingDoc(doc)}
        onRequestDelete={(doc) => setDeletingDoc(doc)}
      />

      {/* Upload Modal (synced with ChatNewConversationModal) */}
      <KnowledgeUploadModal
        key={isUploadOpen ? `upload-${activeCollection}` : "upload-closed"}
        isOpen={isUploadOpen}
        collections={collections}
        defaultCollectionSlug={activeCollection}
        onClose={() => setIsUploadOpen(false)}
        onSubmit={(input) => {
          if (
            activeCollection !== "all" &&
            input.collectionSlug !== activeCollection
          ) {
            setActiveCollection(input.collectionSlug);
          }
          if (search.trim()) {
            setSearch("");
          }
          void startMockUpload(input);
        }}
      />

      {/* Edit Metadata & RBAC Modal (synced with ChatNewConversationModal) */}
      <KnowledgeEditModal
        key={editingDoc?.id ?? "edit-closed"}
        doc={editingDoc}
        collections={collections}
        onClose={() => setEditingDoc(null)}
        onSave={(docId, patch) => {
          void updateMockDocument(docId, patch);
        }}
      />

      {/* Delete Confirm Modal */}
      <KnowledgeDeleteModal
        doc={deletingDoc}
        onClose={() => setDeletingDoc(null)}
        onConfirm={(docId) => {
          void deleteMockDocument(docId);
          setDrawerDocId((curr) => (curr === docId ? null : curr));
        }}
      />
    </motion.div>
  );
}
