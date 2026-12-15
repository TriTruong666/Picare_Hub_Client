import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  FiArrowLeft,
  FiCheck,
  FiChevronRight,
  FiFileText,
  FiLock,
  FiSearch,
  FiTrash2,
  FiUpload,
  FiX,
} from "react-icons/fi";
import {
  getKnowledgeFileMeta,
  ROLE_OPTIONS,
  type CanonicalRole,
  type MockCollection,
  type MockDocument,
} from "./mockData";
import type { UpdateMockDocumentInput, UploadMockInput } from "./usePlayground";

const SAMPLE_FILES: Array<{
  title: string;
  fileName: string;
  fileExt: "pdf" | "docx" | "xlsx";
  fileSizeLabel: string;
  collectionSlug: string;
  docCode: string;
  forceOcr: boolean;
  sampleMarkdown: string;
}> = [
  {
    title: "Phụ lục livestream mỹ phẩm Q1/2027 (Bản ký tay)",
    fileName: "phu_luc_livestream_my_pham_q1_2027_ky_tay.pdf",
    fileExt: "pdf",
    fileSizeLabel: "1.4 MB",
    collectionSlug: "sales-ecom-playbook",
    docCode: "009/12/2026/PLCKTN/PIC",
    forceOcr: true,
    sampleMarkdown:
      "# Phụ lục Quy định Livestream Dược mỹ phẩm Q1/2027\n\n## 1. Danh mục từ cấm trên Shopee & TikTok Live\n- Tuyệt đối không cam kết \"trị dứt điểm\", \"chữa khỏi 100%\", \"tốt nhất thị trường\".\n- Thay bằng cách diễn đạt chuẩn da liễu: \"hỗ trợ giảm mụn\", \"làm dịu da nhạy cảm\", \"được kiểm nghiệm da liễu\".\n\n## 2. Chốt đơn & Minh bạch giá\n| Kênh | Hạn mức voucher tối đa | Tỷ lệ hoàn mục tiêu |\n| --- | --- | --- |\n| Shopee Live | 15% giá niêm yết | < 2,0% |\n| TikTok Shop | 18% giá niêm yết | < 2,5% |",
  },
  {
    title: "Bảng kê giá vốn COGS tháng 12/2026",
    fileName: "bang_ke_gia_von_cogs_thang_12_2026.xlsx",
    fileExt: "xlsx",
    fileSizeLabel: "640 KB",
    collectionSlug: "finance-internal",
    docCode: "FIN-COGS-2026-12",
    forceOcr: false,
    sampleMarkdown:
      "# Bảng kê Giá vốn hàng bán (COGS) Tháng 12/2026\n\n## Công thức tính chuẩn Picare\n- Giá vốn hàng bán = Tồn kho đầu kỳ + Giá trị nhập kho trong kỳ - Tồn kho cuối kỳ.\n- Giá xuất kho áp dụng phương pháp bình quân gia quyền cuối kỳ.\n\n## Biên lợi nhuận gộp theo nhóm nhãn hàng\n| Nhãn hàng | Biên gộp B2B (%) | Biên gộp Ecom (%) |\n| --- | --- | --- |\n| Sebamed | 34% | 46% |\n| Heliocare | 38% | 52% |\n| Easydew | 36% | 48% |",
  },
  {
    title: "Hợp đồng thử việc chuẩn Picare 2026",
    fileName: "hop_dong_thu_viec_chuan_2026.docx",
    fileExt: "docx",
    fileSizeLabel: "320 KB",
    collectionSlug: "hr-policies",
    docCode: "HR-HDTV-2026-04",
    forceOcr: false,
    sampleMarkdown:
      "# Quy chuẩn Hợp đồng Thử việc Picare Việt Nam 2026\n\n## 1. Thời gian thử việc & Thu nhập\n- Vị trí chuyên viên / đại học trở lên: tối đa 60 ngày thử việc, hưởng 85% lương chính thức.\n- Vị trí cao đẳng / kỹ thuật: tối đa 30 ngày thử việc, hưởng 85% lương chính thức.\n\n## 2. Đánh giá chuyển chính thức\n- Quản lý trực tiếp đánh giá trước ngày kết thúc thử việc tối thiểu 07 ngày làm việc và gửi Phòng Nhân sự phê duyệt.",
  },
];

function inferFileExt(fileName: string): "pdf" | "docx" | "xlsx" | "md" {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) return "xlsx";
  if (lower.endsWith(".docx") || lower.endsWith(".doc")) return "docx";
  if (lower.endsWith(".md") || lower.endsWith(".txt")) return "md";
  return "pdf";
}

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

type UploadStep = "choose" | "sample" | "form";

/**
 * Standardized Upload Modal modeled directly on Picare Office's ChatNewConversationModal
 * (2-card step picker -> searchable list / structured form with square checkmark rows).
 */
export function KnowledgeUploadModal({
  isOpen,
  collections,
  defaultCollectionSlug,
  onClose,
  onSubmit,
}: {
  isOpen: boolean;
  collections: MockCollection[];
  defaultCollectionSlug?: string;
  onClose: () => void;
  onSubmit: (input: UploadMockInput) => void;
}) {
  const [step, setStep] = useState<UploadStep>("choose");
  const [sampleSearch, setSampleSearch] = useState("");
  const [title, setTitle] = useState("");
  const [fileName, setFileName] = useState("");
  const [fileExt, setFileExt] = useState<"pdf" | "docx" | "xlsx" | "md">("pdf");
  const [fileSizeLabel, setFileSizeLabel] = useState("920 KB");
  const [collectionSlug, setCollectionSlug] = useState(
    defaultCollectionSlug && defaultCollectionSlug !== "all"
      ? defaultCollectionSlug
      : (collections[0]?.slug ?? "company-general"),
  );
  const [docCode, setDocCode] = useState("");
  const [effectiveFrom, setEffectiveFrom] = useState("08/12/2026");
  const [forceOcr, setForceOcr] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [sampleMarkdown, setSampleMarkdown] = useState<string>("");

  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetAndClose = () => {
    setStep("choose");
    setSampleSearch("");
    setTitle("");
    setFileName("");
    setFileExt("pdf");
    setFileSizeLabel("920 KB");
    setDocCode("");
    setEffectiveFrom("08/12/2026");
    setForceOcr(false);
    setSelectedFile(null);
    setSampleMarkdown("");
    setCollectionSlug(
      defaultCollectionSlug && defaultCollectionSlug !== "all"
        ? defaultCollectionSlug
        : (collections[0]?.slug ?? "company-general"),
    );
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const handleFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const ext = inferFileExt(file.name);
    const cleanedTitle = file.name
      .replace(/\.[^.]+$/, "")
      .replaceAll("_", " ")
      .replaceAll("-", " ");
    setSelectedFile(file);
    setSampleMarkdown("");
    setFileName(file.name);
    setFileExt(ext);
    setFileSizeLabel(formatByteSize(file.size));
    if (!title.trim()) {
      setTitle(cleanedTitle.charAt(0).toUpperCase() + cleanedTitle.slice(1));
    }
    if (ext === "pdf") {
      setForceOcr(false);
    }
  };

  const handlePickSample = (sample: (typeof SAMPLE_FILES)[number]) => {
    setSelectedFile(null);
    setSampleMarkdown(sample.sampleMarkdown);
    setTitle(sample.title);
    setFileName(sample.fileName);
    setFileExt(sample.fileExt);
    setFileSizeLabel(sample.fileSizeLabel);
    setCollectionSlug(sample.collectionSlug);
    setDocCode(sample.docCode);
    setForceOcr(sample.forceOcr);
    setStep("form");
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !fileName.trim()) return;
    const effectiveFileName =
      fileName.trim() ||
      `${title.trim().toLowerCase().replace(/\s+/g, "_")}.${fileExt}`;
    onSubmit({
      title: title.trim() || undefined,
      fileName: effectiveFileName,
      fileExt,
      fileSizeLabel,
      collectionSlug,
      docCode: docCode.trim(),
      effectiveFrom: effectiveFrom.trim(),
      forceOcr,
      file: selectedFile,
      sampleMarkdown: sampleMarkdown || undefined,
    });
    resetAndClose();
  };

  const filteredSamples = SAMPLE_FILES.filter((sample) => {
    const q = sampleSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      sample.title.toLowerCase().includes(q) ||
      sample.fileName.toLowerCase().includes(q) ||
      sample.docCode.toLowerCase().includes(q)
    );
  });

  if (typeof document === "undefined") return null;

  const fileMeta = getKnowledgeFileMeta(fileExt);

  return createPortal(
    <AnimatePresence>
      {isOpen ? (
        <div
          onClick={resetAndClose}
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[84vh] w-full max-w-md flex-col overflow-hidden rounded-xl border border-gray-300 bg-white shadow-2xl dark:border-white/15 dark:bg-[#101012]"
          >
            {/* Header matching ChatNewConversationModal */}
            <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3 dark:border-white/10">
              <div className="flex items-center gap-2">
                {step !== "choose" ? (
                  <button
                    type="button"
                    onClick={() => setStep("choose")}
                    aria-label="Quay lại"
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 dark:text-white/60 dark:hover:bg-white/10 dark:hover:text-white"
                  >
                    <FiArrowLeft className="h-4 w-4" />
                  </button>
                ) : null}
                <h3 className="text-sm font-medium text-gray-900 dark:text-white">
                  {step === "choose"
                    ? "Thêm tài liệu vào Kho tri thức"
                    : step === "sample"
                      ? "Chọn từ mẫu Picare"
                      : "Nạp tài liệu mới"}
                </h3>
              </div>

              <button
                type="button"
                onClick={resetAndClose}
                aria-label="Đóng"
                className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <FiX className="h-4 w-4" />
              </button>
            </div>

            {/* Step 1: 2-Card Picker (matching Cá nhân / Nhóm cards) */}
            {step === "choose" ? (
              <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setStep("form")}
                  className="group dark:hover:border-primary flex flex-col items-start justify-between gap-4 rounded-xl border border-gray-200 bg-gray-50/70 p-4 text-left transition hover:border-black hover:bg-white active:scale-[0.99] dark:border-white/12 dark:bg-white/[0.03] dark:hover:bg-white/[0.06]"
                >
                  <div className="flex w-full items-center justify-between">
                    <div className="dark:border-primary/30 dark:bg-primary/15 dark:text-primary flex h-10 w-10 items-center justify-center rounded-xl border border-gray-200 bg-white text-black transition group-hover:scale-105">
                      <FiUpload className="h-4.5 w-4.5" />
                    </div>
                    <FiChevronRight className="h-4 w-4 text-gray-400 transition group-hover:translate-x-0.5 group-hover:text-black dark:text-white/40 dark:group-hover:text-white" />
                  </div>
                  <div>
                    <p className="text-[13.5px] font-semibold text-gray-900 dark:text-white">
                      Tải tệp từ máy
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-gray-500 dark:text-white/55">
                      Chọn tệp PDF, Word, Excel hoặc Markdown để bóc tách và lập chỉ mục
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setStep("sample")}
                  className="group dark:hover:border-primary flex flex-col items-start justify-between gap-4 rounded-xl border border-gray-200 bg-gray-50/70 p-4 text-left transition hover:border-black hover:bg-white active:scale-[0.99] dark:border-white/12 dark:bg-white/[0.03] dark:hover:bg-white/[0.06]"
                >
                  <div className="flex w-full items-center justify-between">
                    <div className="dark:border-primary/30 dark:bg-primary/15 dark:text-primary flex h-10 w-10 items-center justify-center rounded-xl border border-gray-200 bg-white text-black transition group-hover:scale-105">
                      <FiFileText className="h-4.5 w-4.5" />
                    </div>
                    <FiChevronRight className="h-4 w-4 text-gray-400 transition group-hover:translate-x-0.5 group-hover:text-black dark:text-white/40 dark:group-hover:text-white" />
                  </div>
                  <div>
                    <p className="text-[13.5px] font-semibold text-gray-900 dark:text-white">
                      Mẫu tài liệu Picare
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-gray-500 dark:text-white/55">
                      Chọn nhanh bộ tài liệu chuẩn để kiểm thử luồng OCR và phân đoạn
                    </p>
                  </div>
                </button>
              </div>
            ) : null}

            {/* Step 2A: Searchable Sample List (matching Direct Member Picker) */}
            {step === "sample" ? (
              <>
                <div className="p-3">
                  <div className="relative">
                    <FiSearch className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-gray-400" />
                    <input
                      type="text"
                      value={sampleSearch}
                      onChange={(e) => setSampleSearch(e.target.value)}
                      placeholder="Tìm theo tên tài liệu hoặc mã hiệu..."
                      autoFocus
                      className="dark:focus:border-primary h-9 w-full rounded-lg border border-gray-300 bg-white pr-3 pl-9 text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/15 dark:bg-black dark:text-white"
                    />
                  </div>
                </div>

                <div className="flex-1 divide-y divide-gray-200 overflow-y-auto border-t border-gray-200 dark:divide-white/[0.07] dark:border-white/10">
                  {filteredSamples.length === 0 ? (
                    <div className="py-10 text-center text-xs text-gray-500 dark:text-white/45">
                      Không tìm thấy tài liệu mẫu phù hợp
                    </div>
                  ) : (
                    filteredSamples.map((sample) => {
                      const meta = getKnowledgeFileMeta(sample.fileExt);
                      return (
                        <button
                          key={sample.fileName}
                          type="button"
                          onClick={() => handlePickSample(sample)}
                          className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition hover:bg-gray-50 dark:hover:bg-white/[0.07]"
                        >
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border font-mono text-[10px] font-semibold ${meta.tileClass}`}
                          >
                            {meta.label}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-medium text-gray-900 dark:text-white">
                              {sample.title}
                            </p>
                            <p className="truncate font-mono text-[11px] font-normal text-gray-500 dark:text-white/45">
                              {sample.docCode} · {sample.fileSizeLabel}
                            </p>
                          </div>
                          <span className="dark:border-primary/40 dark:bg-primary/10 dark:text-primary shrink-0 rounded-lg border border-black/20 bg-black/5 px-2.5 py-1 text-xs font-normal text-black">
                            Chọn
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </>
            ) : null}

            {/* Step 2B: Form (matching Create Group Form layout & inputs) */}
            {step === "form" ? (
              <form
                onSubmit={handleFormSubmit}
                className="flex min-h-0 flex-1 flex-col overflow-hidden"
              >
                <div className="flex-1 space-y-3.5 overflow-y-auto p-4">
                  {/* File Picker Row (matching Group Avatar Picker Row) */}
                  <div>
                    <label className="mb-1.5 block text-xs font-normal text-gray-700 dark:text-white/70">
                      Tệp tài liệu
                    </label>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.docx,.doc,.xlsx,.xls,.md,.txt,.csv,.tsv,.json"
                      className="hidden"
                      onChange={handleFilePicked}
                    />
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border font-mono text-[11px] font-semibold transition hover:border-black dark:hover:border-primary ${
                          fileName
                            ? fileMeta.tileClass
                            : "border-gray-300 bg-gray-100 text-gray-500 dark:border-white/15 dark:bg-black dark:text-white/50"
                        }`}
                      >
                        {fileName ? fileMeta.label : <FiUpload className="h-4 w-4" />}
                      </button>

                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="dark:hover:border-primary dark:hover:text-primary inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs font-normal text-gray-800 transition hover:border-black hover:text-black dark:border-white/15 dark:bg-black dark:text-white/85"
                          >
                            <FiUpload className="h-3.5 w-3.5" />
                            <span>{fileName ? "Đổi tệp khác" : "Chọn tệp từ máy"}</span>
                          </button>
                          {fileName ? (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedFile(null);
                                setSampleMarkdown("");
                                setFileName("");
                              }}
                              className="rounded-lg px-2 py-1 text-xs text-gray-500 hover:bg-gray-100 hover:text-black dark:text-white/50 dark:hover:bg-white/10 dark:hover:text-white"
                            >
                              Xoá
                            </button>
                          ) : null}
                        </div>
                        <p className="truncate text-[11px] text-gray-400 dark:text-white/40">
                          {fileName
                            ? `${fileName} · ${fileSizeLabel}`
                            : "Hỗ trợ PDF, DOCX, XLSX, MD."}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Document Title / File Name */}
                  <div>
                    <label className="mb-1 block text-xs font-normal text-gray-700 dark:text-white/70">
                      Tên hiển thị tài liệu
                    </label>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Nhập tên tài liệu (vd: Quy chế chấm công 2026)..."
                      className="dark:focus:border-primary h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/15 dark:bg-black dark:text-white"
                    />
                  </div>

                  {/* Doc code & Effective date */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="mb-1 block text-xs font-normal text-gray-700 dark:text-white/70">
                        Mã hiệu văn bản
                      </label>
                      <input
                        type="text"
                        value={docCode}
                        onChange={(e) => setDocCode(e.target.value)}
                        placeholder="VD: PIC-2026-01"
                        className="dark:focus:border-primary h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/15 dark:bg-black dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-normal text-gray-700 dark:text-white/70">
                        Ngày hiệu lực
                      </label>
                      <input
                        type="text"
                        value={effectiveFrom}
                        onChange={(e) => setEffectiveFrom(e.target.value)}
                        placeholder="DD/MM/YYYY"
                        className="dark:focus:border-primary h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/15 dark:bg-black dark:text-white"
                      />
                    </div>
                  </div>

                  {/* Collection Picker List (matching Member Checklist style) */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label className="text-xs font-normal text-gray-700 dark:text-white/70">
                        Phân mục & Quyền truy cập
                      </label>
                      <span className="font-mono text-[11px] text-gray-500 dark:text-white/45">
                        {collections.length} phân mục
                      </span>
                    </div>

                    <div className="max-h-40 divide-y divide-gray-200 overflow-y-auto rounded-lg border border-gray-200 dark:divide-white/[0.07] dark:border-white/10">
                      {collections.map((col) => {
                        const checked = collectionSlug === col.slug;
                        return (
                          <button
                            key={col.slug}
                            type="button"
                            onClick={() => setCollectionSlug(col.slug)}
                            className={`flex w-full items-center gap-3 px-3 py-2 text-left transition ${
                              checked
                                ? "dark:bg-primary/[0.12] bg-black/5"
                                : "hover:bg-gray-50 dark:hover:bg-white/[0.07]"
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                {col.residency === "local_only" ? (
                                  <FiLock className="h-3 w-3 shrink-0 text-amber-600 dark:text-amber-400" />
                                ) : null}
                                <p className="truncate text-xs font-medium text-gray-900 dark:text-white">
                                  {col.name}
                                </p>
                              </div>
                              <p className="truncate text-[10.5px] font-normal text-gray-500 dark:text-white/45">
                                {col.residency === "local_only"
                                  ? "Nội bộ (Local Only)"
                                  : "Cloud Allowed"}{" "}
                                ·{" "}
                                {col.allowedRoles.length >= ROLE_OPTIONS.length
                                  ? "Toàn công ty"
                                  : `${col.allowedRoles.length} vai trò`}
                              </p>
                            </div>
                            <div
                              className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border transition ${
                                checked
                                  ? "dark:border-primary dark:bg-primary border-black bg-black text-white dark:text-black"
                                  : "border-gray-300 dark:border-white/25"
                              }`}
                            >
                              {checked ? <FiCheck className="h-3 w-3" /> : null}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Force OCR Option Row */}
                  <button
                    type="button"
                    onClick={() => setForceOcr((prev) => !prev)}
                    className="flex w-full items-center justify-between gap-3 rounded-lg border border-gray-200 px-3 py-2.5 text-left transition hover:bg-gray-50 dark:border-white/10 dark:hover:bg-white/[0.04]"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-gray-900 dark:text-white">
                        Bật Force OCR (Trang scan / Ký tay)
                      </p>
                      <p className="mt-0.5 text-[11px] text-gray-500 dark:text-white/45">
                        Dùng Gemini Vision hoặc core_ocr nội bộ khi là tài liệu Local Only
                      </p>
                    </div>
                    <div
                      className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border transition ${
                        forceOcr
                          ? "dark:border-primary dark:bg-primary border-black bg-black text-white dark:text-black"
                          : "border-gray-300 dark:border-white/25"
                      }`}
                    >
                      {forceOcr ? <FiCheck className="h-3 w-3" /> : null}
                    </div>
                  </button>
                </div>

                {/* Footer matching ChatNewConversationModal */}
                <div className="flex items-center justify-end gap-2 border-t border-gray-200 px-4 py-3 dark:border-white/10">
                  <button
                    type="button"
                    onClick={resetAndClose}
                    className="rounded-lg border border-gray-300 px-3.5 py-1.5 text-xs font-medium text-gray-700 transition hover:bg-gray-100 dark:border-white/15 dark:text-white/75 dark:hover:bg-white/10"
                  >
                    Huỷ
                  </button>
                  <button
                    type="submit"
                    disabled={!title.trim() && !fileName.trim()}
                    className="dark:bg-primary dark:hover:bg-primary/85 inline-flex items-center gap-1.5 rounded-lg bg-black px-4 py-1.5 text-xs font-medium text-white transition hover:bg-black/85 disabled:opacity-45 dark:text-black"
                  >
                    <span>Bắt đầu nạp</span>
                  </button>
                </div>
              </form>
            ) : null}
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}

/**
 * Standardized Edit Modal (same ChatNewConversationModal shell + searchable RBAC role checklist).
 */
export function KnowledgeEditModal({
  doc,
  collections,
  onClose,
  onSave,
}: {
  doc: MockDocument | null;
  collections: MockCollection[];
  onClose: () => void;
  onSave: (docId: string, patch: UpdateMockDocumentInput) => void;
}) {
  const [title, setTitle] = useState(doc?.title ?? "");
  const [docCode, setDocCode] = useState(doc?.docCode ?? "");
  const [effectiveFrom, setEffectiveFrom] = useState(doc?.effectiveFrom ?? "");
  const [collectionSlug, setCollectionSlug] = useState(
    doc?.collectionSlug ?? collections[0]?.slug ?? "company-general",
  );
  const [selectedRoles, setSelectedRoles] = useState<CanonicalRole[]>(
    doc?.allowedRoles ?? [],
  );
  const [roleSearch, setRoleSearch] = useState("");

  useEffect(() => {
    if (!doc) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [doc, onClose]);

  const toggleRole = (role: CanonicalRole) => {
    setSelectedRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role],
    );
  };

  const filteredRoles = ROLE_OPTIONS.filter((opt) => {
    const q = roleSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      opt.label.toLowerCase().includes(q) || opt.value.toLowerCase().includes(q)
    );
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!doc || !title.trim() || selectedRoles.length === 0) return;
    onSave(doc.id, {
      title: title.trim(),
      docCode: docCode.trim(),
      effectiveFrom: effectiveFrom.trim(),
      collectionSlug,
      allowedRoles: selectedRoles,
    });
    onClose();
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {doc ? (
        <div
          onClick={onClose}
          className="fixed inset-0 z-[125] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[84vh] w-full max-w-md flex-col overflow-hidden rounded-xl border border-gray-300 bg-white shadow-2xl dark:border-white/15 dark:bg-[#101012]"
          >
            <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3 dark:border-white/10">
              <h3 className="text-sm font-medium text-gray-900 dark:text-white">
                Chỉnh sửa thông tin tài liệu
              </h3>
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng"
                className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <FiX className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex min-h-0 flex-1 flex-col overflow-hidden"
            >
              <div className="flex-1 space-y-3.5 overflow-y-auto p-4">
                <div>
                  <label className="mb-1 block text-xs font-normal text-gray-700 dark:text-white/70">
                    Tên tài liệu
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="dark:focus:border-primary h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/15 dark:bg-black dark:text-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-xs font-normal text-gray-700 dark:text-white/70">
                      Mã hiệu văn bản
                    </label>
                    <input
                      type="text"
                      value={docCode}
                      onChange={(e) => setDocCode(e.target.value)}
                      className="dark:focus:border-primary h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/15 dark:bg-black dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-normal text-gray-700 dark:text-white/70">
                      Ngày hiệu lực
                    </label>
                    <input
                      type="text"
                      value={effectiveFrom}
                      onChange={(e) => setEffectiveFrom(e.target.value)}
                      className="dark:focus:border-primary h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/15 dark:bg-black dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-normal text-gray-700 dark:text-white/70">
                    Phân mục (Collection)
                  </label>
                  <select
                    value={collectionSlug}
                    onChange={(e) => setCollectionSlug(e.target.value)}
                    className="dark:focus:border-primary h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/15 dark:bg-black dark:text-white"
                  >
                    {collections.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.name} ({c.residency === "local_only" ? "Local Only" : "Cloud"})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Multi-select RBAC roles matching ChatNewConversationModal member picker */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-normal text-gray-700 dark:text-white/70">
                      Vai trò được phép truy cập
                    </label>
                    <span className="dark:text-primary font-mono text-xs text-gray-900">
                      {selectedRoles.length} vai trò được chọn
                    </span>
                  </div>

                  <div className="relative mb-2">
                    <FiSearch className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-xs text-gray-400" />
                    <input
                      type="text"
                      value={roleSearch}
                      onChange={(e) => setRoleSearch(e.target.value)}
                      placeholder="Lọc vai trò..."
                      className="dark:focus:border-primary h-8 w-full rounded-lg border border-gray-200 bg-white pr-2.5 pl-7.5 text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/15 dark:bg-black dark:text-white"
                    />
                  </div>

                  <div className="max-h-44 divide-y divide-gray-200 overflow-y-auto rounded-lg border border-gray-200 dark:divide-white/[0.07] dark:border-white/10">
                    {filteredRoles.map((opt) => {
                      const checked = selectedRoles.includes(opt.value);
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => toggleRole(opt.value)}
                          className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left transition ${
                            checked
                              ? "dark:bg-primary/[0.12] bg-black/5"
                              : "hover:bg-gray-50 dark:hover:bg-white/[0.07]"
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium text-gray-900 dark:text-white">
                              {opt.label}
                            </p>
                            <p className="font-mono text-[10.5px] text-gray-400 dark:text-white/40">
                              {opt.value}
                            </p>
                          </div>
                          <div
                            className={`flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border transition ${
                              checked
                                ? "dark:border-primary dark:bg-primary border-black bg-black text-white dark:text-black"
                                : "border-gray-300 dark:border-white/25"
                            }`}
                          >
                            {checked ? <FiCheck className="h-3 w-3" /> : null}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-gray-200 px-4 py-3 dark:border-white/10">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-gray-300 px-3.5 py-1.5 text-xs font-medium text-gray-700 transition hover:bg-gray-100 dark:border-white/15 dark:text-white/75 dark:hover:bg-white/10"
                >
                  Huỷ
                </button>
                <button
                  type="submit"
                  disabled={!title.trim() || selectedRoles.length === 0}
                  className="dark:bg-primary dark:hover:bg-primary/85 inline-flex items-center gap-1.5 rounded-lg bg-black px-4 py-1.5 text-xs font-medium text-white transition hover:bg-black/85 disabled:opacity-45 dark:text-black"
                >
                  <span>Lưu thay đổi</span>
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}

/**
 * Standardized Delete Confirmation Modal (zero native window.confirm).
 */
export function KnowledgeDeleteModal({
  doc,
  onClose,
  onConfirm,
}: {
  doc: MockDocument | null;
  onClose: () => void;
  onConfirm: (docId: string) => void;
}) {
  useEffect(() => {
    if (!doc) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [doc, onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {doc ? (
        <div
          onClick={onClose}
          className="fixed inset-0 z-[130] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm overflow-hidden rounded-xl border border-gray-300 bg-white shadow-2xl dark:border-white/15 dark:bg-[#101012]"
          >
            <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3 dark:border-white/10">
              <div className="flex items-center gap-2">
                <FiTrash2 className="h-4 w-4 text-red-600 dark:text-red-400" />
                <h3 className="text-sm font-medium text-gray-900 dark:text-white">
                  Xóa tài liệu khỏi Kho tri thức
                </h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng"
                className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <FiX className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2 p-4 text-xs leading-relaxed text-gray-600 dark:text-white/70">
              <p>
                Bạn có chắc muốn xóa tài liệu{" "}
                <span className="font-medium text-gray-900 dark:text-white">
                  {doc.title}
                </span>
                ?
              </p>
              <p className="text-[11px] text-gray-500 dark:text-white/45">
                Toàn bộ {doc.childCount} chunk và chỉ mục tìm kiếm liên quan sẽ bị gỡ khỏi
                trợ lý AI và không thể hoàn tác.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-gray-200 px-4 py-3 dark:border-white/10">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-gray-300 px-3.5 py-1.5 text-xs font-medium text-gray-700 transition hover:bg-gray-100 dark:border-white/15 dark:text-white/75 dark:hover:bg-white/10"
              >
                Huỷ
              </button>
              <button
                type="button"
                onClick={() => {
                  onConfirm(doc.id);
                  onClose();
                }}
                className="rounded-lg bg-red-600 px-4 py-1.5 text-xs font-medium text-white transition hover:bg-red-700"
              >
                Xóa tài liệu
              </button>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
