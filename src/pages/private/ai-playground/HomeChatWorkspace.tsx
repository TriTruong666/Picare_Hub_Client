import { useEffect, useRef, useState } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import {
  FiArrowDown,
  FiArrowUp,
  FiCheck,
  FiChevronDown,
  FiChevronUp,
  FiCopy,
  FiDatabase,
  FiExternalLink,
  FiInfo,
  FiPaperclip,
  FiSquare,
  FiThumbsDown,
  FiThumbsUp,
} from "react-icons/fi";
import { Tooltip } from "@/components/custom_ui/Tooltip";
import AsciiPiLogoBackground from "./AsciiPiLogoBackground";
import {
  cancelAiRunApi,
  parseAssistantRichCards,
  parseUserFileAttachments,
  streamAiChat,
  submitFeedbackApi,
  uploadChatAttachmentApi,
  type ApiBotHandoffCard,
  type ApiBotMetaCard,
  type ApiChatMessage,
  type ApiCitation,
  type ApiEntityCard,
  type ApiExportCard,
  type ApiInlineChartCard,
  type ApiKbSavePromptCard,
  type ApiKpiGridCard,
  type ApiThinkingTraceCard,
  type ApiThoughtStep,
  type ApiUserFileAttachment,
} from "./aiApi";
import {
  ComposerAttachmentBar,
  ExportAttachmentCardList,
  InlineMiniChartGrid,
  KbSavePromptCardList,
  KpiMetricGridCard,
  UserFileAttachmentList,
} from "./ChatAnalyticsCards";
import {
  BotHandoffCardView,
  DeepLinkEntityCardGrid,
} from "./ChatInteractiveCards";
import { usePlayground } from "./usePlayground";

const GLOBAL_TEST_PROMPTS: Array<{
  label: string;
  prompt: string;
}> = [
  {
    label: "Sản phẩm Picare vs Hasaki",
    prompt:
      "Tìm cho mình các dòng sản phẩm dược mỹ phẩm của Picare hiện có, đối chiếu với Hasaki và phân tích Pros/Cons cùng chiến lược cạnh tranh tối ưu.",
  },
  {
    label: "Tổng quan doanh thu OMS & SFA",
    prompt:
      "Tổng hợp nhanh tình hình doanh thu, đơn hàng và các kênh bán chính từ dữ liệu OMS, SFA và Office gần đây của Picare.",
  },
  {
    label: "Tồn kho & nhóm hàng chủ lực",
    prompt:
      "Kiểm tra tồn kho hiện tại theo các thương hiệu/nhóm hàng chủ lực của Picare và cảnh báo nhóm hàng cần ưu tiên đẩy bán hoặc nhập thêm.",
  },
];

function formatThinkingSeconds(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return "1 giây";
  const sec = ms / 1000;
  if (sec < 10) return `${sec.toFixed(1).replace(".", ",")} giây`;
  return `${Math.round(sec)} giây`;
}

function ThinkingProcessPanel({
  steps,
  isLive,
  durationMs,
  fallbackStatus,
  activeDbTools,
}: {
  steps: ApiThoughtStep[];
  isLive: boolean;
  durationMs: number;
  fallbackStatus?: string | null;
  activeDbTools?: string[];
}) {
  const [expanded, setExpanded] = useState(false);

  const orderedSteps = [...steps].sort((a, b) => a.index - b.index);
  const latestStep =
    orderedSteps.length > 0 ? orderedSteps[orderedSteps.length - 1] : null;

  // Completed / collapsed mode (above streamed or saved answer)
  if (!isLive) {
    if (orderedSteps.length === 0) return null;
    return (
      <div onClick={(e) => e.stopPropagation()} className="w-full">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-lg py-1 text-[12.5px] font-medium text-[#5F6368] transition hover:text-[#1F1F1F] dark:text-[#9AA0A6] dark:hover:text-[#E3E3E3]"
        >
          <span>
            Quá trình suy luận · {formatThinkingSeconds(durationMs)} ·{" "}
            {orderedSteps.length} bước
          </span>
          {expanded ? (
            <FiChevronUp className="h-3.5 w-3.5" />
          ) : (
            <FiChevronDown className="h-3.5 w-3.5" />
          )}
        </button>

        {expanded ? (
          <div className="mt-2 space-y-3 border-l-2 border-[#E3E7ED] pl-4 text-[13px] leading-[1.65] text-[#5F6368] dark:border-white/12 dark:text-[#9AA0A6]">
            {orderedSteps.map((step) => (
              <div key={`${step.index}-${step.title}`} className="space-y-0.5">
                <div className="flex items-baseline gap-2">
                  <span className="font-medium text-[#3C4043] dark:text-[#D1D5DB]">
                    {step.title}
                  </span>
                  {step.elapsed_ms ? (
                    <span className="font-mono text-[10.5px] text-[#8E918F] tabular-nums dark:text-white/35">
                      {(step.elapsed_ms / 1000).toFixed(1)}s
                    </span>
                  ) : null}
                </div>
                {step.body ? (
                  <p className="text-[12.5px] leading-[1.6] text-[#5F6368] dark:text-[#9AA0A6]">
                    {step.body}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  // Live thinking state (before first answer token arrives)
  const elapsedSec = Math.max(1, Math.floor(durationMs / 1000));
  const headline =
    latestStep?.title || fallbackStatus || "Đang xử lý yêu cầu...";

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="relative flex h-2.5 w-2.5 shrink-0">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#0B57D0]/50 dark:bg-[#A8C7FA]/50" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#0B57D0] dark:bg-[#A8C7FA]" />
        </span>

        <span className="text-[13.5px] font-medium text-[#1F1F1F] transition-opacity duration-300 dark:text-[#E3E3E3]">
          {headline}
        </span>

        <span className="font-mono text-[11.5px] text-[#8E918F] tabular-nums dark:text-white/40">
          {elapsedSec}s
        </span>

        {orderedSteps.length > 0 ? (
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11.5px] text-[#5F6368] transition hover:bg-[#F0F4F9] hover:text-[#1F1F1F] dark:text-[#9AA0A6] dark:hover:bg-white/[0.08] dark:hover:text-white"
          >
            <span>
              {expanded
                ? "Thu gọn"
                : orderedSteps.length === 1
                  ? "Xem suy luận"
                  : `Xem ${orderedSteps.length} bước`}
            </span>
            {expanded ? (
              <FiChevronUp className="h-3 w-3" />
            ) : (
              <FiChevronDown className="h-3 w-3" />
            )}
          </button>
        ) : null}
      </div>

      {/* Live body preview of current thought step (or full expanded reasoning timeline) */}
      {expanded && orderedSteps.length > 0 ? (
        <div className="space-y-3 border-l-2 border-[#D2E3FC] pl-4 text-[13px] leading-[1.65] text-[#5F6368] dark:border-[#A8C7FA]/25 dark:text-[#9AA0A6]">
          {orderedSteps.map((step, idx) => {
            const isActiveStep = idx === orderedSteps.length - 1;
            return (
              <div key={`${step.index}-${step.title}`} className="space-y-0.5">
                <div className="flex items-baseline gap-2">
                  <span
                    className={`font-medium ${
                      isActiveStep
                        ? "text-[#1F1F1F] dark:text-white"
                        : "text-[#444746] dark:text-[#C4C7C5]"
                    }`}
                  >
                    {step.title}
                  </span>
                  {step.elapsed_ms ? (
                    <span className="font-mono text-[10.5px] text-[#8E918F] tabular-nums dark:text-white/35">
                      {(step.elapsed_ms / 1000).toFixed(1)}s
                    </span>
                  ) : null}
                </div>
                {step.body ? (
                  <p className="text-[12.5px] leading-[1.6] text-[#5F6368] dark:text-[#9AA0A6]">
                    {step.body}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : latestStep?.body ? (
        <div className="border-l-2 border-[#E3E7ED] pl-3.5 text-[12.5px] leading-[1.6] text-[#5F6368] dark:border-white/12 dark:text-[#9AA0A6]">
          {latestStep.body}
        </div>
      ) : null}

      {activeDbTools && activeDbTools.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-[#747775] dark:text-white/45">
          <FiDatabase className="h-3 w-3 text-[#0B57D0] dark:text-[#A8C7FA]" />
          <span>Nguồn nội bộ đang đọc: {activeDbTools.join(" · ")}</span>
        </div>
      ) : null}
    </div>
  );
}

function needsWideLayout(content: string): boolean {
  if (!content) return false;
  if (
    /^\s*\|.+\|\s*$/m.test(content) ||
    content.includes("```") ||
    content.includes("$$") ||
    content.includes("\\[")
  ) {
    return true;
  }
  if (content.length > 520) return true;
  return content.split("\n").some((line) => line.length > 130);
}

/**
 * Normalizes LaTeX delimiters (`\[...\]` -> `$$...$$`, `\(...\)` -> `$...$`) and cleans
 * stray leading `<br>` tags outside code spans while keeping mid-line/table `<br>` for rehype.
 */
function normalizeMarkdownDisplay(markdown: string): string {
  const segments = markdown.split(/(```[\s\S]*?```|`[^`\n]+`)/g);
  return segments
    .map((segment, idx) => {
      // Odd indices are fenced or inline code blocks — leave untouched
      if (idx % 2 === 1) return segment;
      return segment
        .replace(
          /\\\[([\s\S]*?)\\\]/g,
          (_m, expr: string) => `\n\n$$\n${expr.trim()}\n$$\n\n`,
        )
        .replace(/\\\((.+?)\\\)/g, (_m, expr: string) => `$${expr.trim()}$`)
        .replace(
          /\$\$([^\n$]+?)\$\$/g,
          (_m, expr: string) => `\n\n$$\n${expr.trim()}\n$$\n\n`,
        )
        .replace(/<(?:b|strong)>(.*?)<\/(?:b|strong)>/gi, "**$1**")
        .replace(/<(?:i|em)>(.*?)<\/(?:i|em)>/gi, "*$1*")
        .replace(/^(?!\s*\|)\s*<br\s*\/?>\s*/gim, "");
    })
    .join("");
}

interface MdastNode {
  type: string;
  value?: string;
  children?: MdastNode[];
}

const BR_ONLY_RE = /^<br\s*\/?>$/i;
const BR_INLINE_RE = /<br\s*\/?>/gi;

/**
 * Safe remark plugin operating on MDAST before remark-rehype: converts `<br>` / `<br/>`
 * emitted by LLMs inside tables or paragraphs into native MDAST `break` nodes (`<br />`)
 * without enabling arbitrary raw HTML (zero XSS risk). Never touches code blocks.
 */
function remarkConvertBrTags() {
  const walk = (node: MdastNode) => {
    if (!node.children || node.type === "code" || node.type === "inlineCode") {
      return;
    }
    const nextChildren: MdastNode[] = [];
    for (const child of node.children) {
      if (child.type === "html" && typeof child.value === "string") {
        const trimmed = child.value.trim();
        if (BR_ONLY_RE.test(trimmed)) {
          nextChildren.push({ type: "break" });
          continue;
        }
        if (BR_INLINE_RE.test(child.value)) {
          BR_INLINE_RE.lastIndex = 0;
          const parts = child.value.split(BR_INLINE_RE);
          parts.forEach((part, idx) => {
            if (part) nextChildren.push({ type: "text", value: part });
            if (idx < parts.length - 1) nextChildren.push({ type: "break" });
          });
          continue;
        }
      }
      if (
        child.type === "text" &&
        typeof child.value === "string" &&
        BR_INLINE_RE.test(child.value)
      ) {
        BR_INLINE_RE.lastIndex = 0;
        const parts = child.value.split(BR_INLINE_RE);
        parts.forEach((part, idx) => {
          if (part) nextChildren.push({ type: "text", value: part });
          if (idx < parts.length - 1) nextChildren.push({ type: "break" });
        });
      } else {
        walk(child);
        nextChildren.push(child);
      }
    }
    node.children = nextChildren;
  };

  return (tree: MdastNode) => {
    walk(tree);
  };
}

const REMARK_PLUGINS = [remarkGfm, remarkMath, remarkConvertBrTags];
const REHYPE_PLUGINS: [
  typeof rehypeKatex,
  { strict: boolean; throwOnError: boolean },
][] = [[rehypeKatex, { strict: false, throwOnError: false }]];

function formatMessageTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Vừa xong";
  return d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
}

/**
 * Custom Google Gemini-grade Markdown renderer.
 * Avoids oversized defaults, eliminates left borders, and enforces
 * clean section gaps, crisp tables, and soft callout notes.
 */
const GEMINI_MARKDOWN_COMPONENTS: Components = {
  p: ({ children }) => (
    <p className="my-2.5 text-[14.5px] leading-[1.72] text-[#1F1F1F] first:mt-0 last:mb-0 dark:text-[#E3E3E3]">
      {children}
    </p>
  ),
  h1: ({ children }) => (
    <h1 className="mt-6 mb-2.5 text-[17.5px] leading-snug font-medium text-[#1F1F1F] first:mt-0 dark:text-white">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="mt-6 mb-2.5 border-t border-[#E3E7ED]/80 pt-5 text-[15.5px] leading-snug font-medium text-[#1F1F1F] first:mt-0 first:border-t-0 first:pt-0 dark:border-white/[0.08] dark:text-white">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="mt-6 mb-2.5 text-[14.5px] leading-snug font-semibold text-[#1F1F1F] first:mt-0 dark:text-white">
      {children}
    </h3>
  ),
  h4: ({ children }) => (
    <h4 className="mt-4 mb-1.5 text-[14px] leading-snug font-medium text-[#1F1F1F] first:mt-0 dark:text-white">
      {children}
    </h4>
  ),
  ul: ({ children }) => (
    <ul className="my-3 list-disc space-y-1.5 pl-5 text-[14.5px] leading-[1.7] text-[#1F1F1F] dark:text-[#E3E3E3]">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="my-3 list-decimal space-y-1.5 pl-5 text-[14.5px] leading-[1.7] text-[#1F1F1F] dark:text-[#E3E3E3]">
      {children}
    </ol>
  ),
  li: ({ children }) => (
    <li className="pl-0.5 marker:text-[#747775] dark:marker:text-white/40">
      {children}
    </li>
  ),
  strong: ({ children }) => (
    <strong className="font-semibold text-[#111111] dark:text-white">
      {children}
    </strong>
  ),
  em: ({ children }) => (
    <em className="text-[#3C4043] italic dark:text-[#C4C7C5]">{children}</em>
  ),
  hr: () => (
    <hr className="my-6 border-0 border-t border-[#E3E7ED] dark:border-white/[0.08]" />
  ),
  blockquote: ({ children }) => (
    <blockquote className="my-4 rounded-xl bg-[#F4F6F9] px-4 py-3 text-[13.5px] leading-[1.65] text-[#3C4043] dark:bg-[#1E1F20] dark:text-[#C4C7C5] [&_p]:my-0 [&_p]:text-[13.5px] [&_p]:leading-[1.65] [&_p]:text-inherit">
      {children}
    </blockquote>
  ),
  pre: ({ children }) => (
    <pre className="my-4 w-full overflow-x-auto rounded-xl border border-[#E3E7ED] bg-[#F8FAFD] px-4 py-3.5 font-mono text-[12.5px] leading-[1.65] text-[#1F1F1F] dark:border-white/[0.08] dark:bg-[#1E1F20] dark:text-[#E3E3E3] [&_code]:rounded-none [&_code]:bg-transparent [&_code]:p-0 [&_code]:text-inherit">
      {children}
    </pre>
  ),
  code: ({ children }) => (
    <code className="rounded-md bg-[#F0F4F9] px-1.5 py-0.5 font-mono text-[12.5px] text-[#1F1F1F] dark:bg-white/[0.08] dark:text-[#E3E3E3]">
      {children}
    </code>
  ),
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="text-[#0B57D0] underline decoration-[#0B57D0]/30 underline-offset-2 transition hover:decoration-[#0B57D0] dark:text-[#A8C7FA] dark:decoration-[#A8C7FA]/40"
    >
      {children}
    </a>
  ),
  table: ({ children }) => (
    <div className="my-4 w-full overflow-x-auto rounded-xl border border-[#E3E7ED] bg-white dark:border-white/[0.09] dark:bg-[#18191B]">
      <table className="w-full border-collapse text-left text-[13.5px] leading-[1.55]">
        {children}
      </table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="bg-[#F8FAFD] dark:bg-[#1E1F20]">{children}</thead>
  ),
  tbody: ({ children }) => (
    <tbody className="[&_tr:last-child_td]:border-b-0">{children}</tbody>
  ),
  tr: ({ children }) => (
    <tr className="transition-colors hover:bg-[#F8FAFD]/60 dark:hover:bg-white/[0.02]">
      {children}
    </tr>
  ),
  th: ({ children }) => (
    <th className="border-b border-[#E3E7ED] px-4 py-2.5 text-[12.5px] font-medium whitespace-nowrap text-[#444746] dark:border-white/[0.09] dark:text-[#C4C7C5]">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border-b border-[#EEF1F5] px-4 py-2.5 align-top text-[13.5px] text-[#1F1F1F] dark:border-white/[0.06] dark:text-[#E3E3E3]">
      {children}
    </td>
  ),
};

async function buildCompactImagePreview(
  file: File,
): Promise<string | undefined> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 420;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height, 1));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(undefined);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.onerror = () => resolve(undefined);
      img.src = String(reader.result || "");
    };
    reader.onerror = () => resolve(undefined);
    reader.readAsDataURL(file);
  });
}

function getGlobalWebCitations(
  citations: ApiCitation[] | undefined,
): ApiCitation[] {
  if (!citations || citations.length === 0) return [];
  return citations.filter((src) => {
    const url = (src.url ?? "").trim();
    return src.type === "web" && /^https?:\/\//i.test(url);
  });
}

function FloatingComposer({
  value,
  onChange,
  onSend,
  onStop,
  isStreaming,
  placeholder,
  maxWidthClass,
  attachedFiles = [],
  uploadingCount = 0,
  onAttachFiles,
  onRemoveFile,
}: {
  value: string;
  onChange: (next: string) => void;
  onSend: (textOverride?: string) => void;
  onStop?: () => void;
  isStreaming?: boolean;
  placeholder: string;
  maxWidthClass: string;
  attachedFiles?: ApiUserFileAttachment[];
  uploadingCount?: number;
  onAttachFiles?: (files: FileList | File[] | null) => void;
  onRemoveFile?: (idx: number) => void;
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const suppressInputUntilRef = useRef(0);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 148)}px`;
  }, [value]);

  const submitCurrentInput = () => {
    const el = textareaRef.current;
    const raw = (el?.value ?? value).trim();
    const hasImages = attachedFiles.some((f) => f.kind === "user_image");
    const effectiveText =
      raw ||
      (attachedFiles.length > 0
        ? hasImages
          ? `Hãy quan sát và phân tích chi tiết hình ảnh đính kèm (${attachedFiles.map((f) => f.name).join(", ")}).`
          : `Hãy đọc và tóm tắt chi tiết nội dung chính của tài liệu đính kèm (${attachedFiles.map((f) => f.name).join(", ")}).`
        : "");
    if (!effectiveText || isStreaming || uploadingCount > 0) return;

    // Terminate any active Vietnamese IME composition (Telex/VNI/OpenKey/EVKey) cleanly
    // so the browser does not flush a stray trailing character back into the cleared input.
    suppressInputUntilRef.current = performance.now() + 140;
    if (el) {
      el.blur();
      el.value = "";
      el.style.height = "auto";
    }
    onChange("");
    onSend(effectiveText);

    window.requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.value = "";
        textareaRef.current.style.height = "auto";
        textareaRef.current.focus();
      }
    });
  };

  const canSend =
    uploadingCount === 0 && Boolean(value.trim() || attachedFiles.length > 0);

  return (
    <div
      className={`mx-auto flex w-full flex-col rounded-[26px] border border-[#DDE3EA] bg-white/95 py-2 pr-2.5 pl-3.5 shadow-[0_6px_26px_rgba(15,23,42,0.07)] backdrop-blur-md transition focus-within:border-[#C2CAD6] focus-within:shadow-[0_8px_32px_rgba(15,23,42,0.1)] dark:border-white/12 dark:bg-[#1E1F20]/95 dark:shadow-[0_10px_32px_rgba(0,0,0,0.45)] dark:focus-within:border-white/25 ${maxWidthClass}`}
    >
      {(attachedFiles.length > 0 || uploadingCount > 0) && onRemoveFile ? (
        <ComposerAttachmentBar
          files={attachedFiles}
          uploadingCount={uploadingCount}
          onRemove={onRemoveFile}
        />
      ) : null}

      <div className="flex items-end gap-2">
        {onAttachFiles ? (
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,.pdf,.docx,.doc,.xlsx,.xls,.csv,.tsv,.txt,.md,.json"
              multiple
              onChange={(e) => {
                onAttachFiles(e.target.files);
                e.target.value = "";
              }}
              className="hidden"
            />
            <button
              type="button"
              disabled={isStreaming}
              onClick={() => fileInputRef.current?.click()}
              title="Đính kèm ảnh (PNG/JPG) hoặc tài liệu (PDF/DOCX/XLSX/CSV/MD)"
              aria-label="Đính kèm ảnh hoặc tài liệu"
              className="mb-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#5F6368] transition hover:bg-[#F0F4F9] hover:text-[#1F1F1F] disabled:opacity-40 dark:text-white/55 dark:hover:bg-white/[0.08] dark:hover:text-white"
            >
              <FiPaperclip className="h-4 w-4" />
            </button>
          </>
        ) : null}

        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          onPaste={(e) => {
            if (!onAttachFiles) return;
            const pastedFiles: File[] = [];
            for (const item of Array.from(e.clipboardData?.items ?? [])) {
              if (item.kind === "file") {
                const f = item.getAsFile();
                if (f) pastedFiles.push(f);
              }
            }
            if (pastedFiles.length > 0) {
              e.preventDefault();
              onAttachFiles(pastedFiles);
            }
          }}
          onChange={(e) => {
            if (performance.now() < suppressInputUntilRef.current) {
              e.currentTarget.value = "";
              onChange("");
              return;
            }
            onChange(e.target.value);
          }}
          onCompositionEnd={(e) => {
            if (performance.now() < suppressInputUntilRef.current) {
              e.currentTarget.value = "";
              onChange("");
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              suppressInputUntilRef.current = performance.now() + 80;
              e.currentTarget.value = "";
              onChange("");
            } else if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submitCurrentInput();
            }
          }}
          placeholder={placeholder}
          className="max-h-[148px] min-h-[32px] flex-1 resize-none overflow-y-auto bg-transparent py-1 text-[14.5px] leading-6 text-[#1F1F1F] placeholder:text-[#747775] focus:outline-none dark:text-[#E3E3E3] dark:placeholder:text-[#8E918F]"
        />

        <div className="flex shrink-0 items-center gap-2.5 pb-0.5">
          <span className="hidden font-mono text-[11px] text-[#8E918F] select-none sm:inline dark:text-white/35">
            esc · ↵
          </span>

          {isStreaming && onStop ? (
            <button
              type="button"
              onClick={onStop}
              aria-label="Dừng phản hồi"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1F1F1F] text-white transition hover:bg-black dark:bg-[#E3E3E3] dark:text-[#131314]"
            >
              <FiSquare className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={submitCurrentInput}
              disabled={!canSend}
              aria-label="Gửi câu hỏi"
              className={`flex h-8 w-8 items-center justify-center rounded-full transition ${
                canSend
                  ? "bg-[#1F1F1F] text-white hover:bg-black dark:bg-[#E3E3E3] dark:text-[#131314] dark:hover:bg-white"
                  : "bg-[#F0F4F9] text-[#9AA0A6] dark:bg-white/[0.08] dark:text-white/35"
              }`}
            >
              <FiArrowUp className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function HomeChatWorkspace({ isDark }: { isDark: boolean }) {
  const {
    isPlaygroundAdmin,
    apiBots,
    activeBotId,
    setActiveBotId,
    simulatedRole,
    activeModelOverride,
    webSearchEnabled,
    deepThinkingMode,
    activeConversationId,
    setActiveConversationId,
    liveConversations,
    messagesByConvId,
    setMessagesForConversation,
    upsertLiveConversation,
    setTraceForMessage,
    loadMessageTrace,
    loadingMessages,
    apiError,
    clearApiError,
    isInfoOpen,
    setIsInfoOpen,
    setSelectedMessageId,
    collections,
    refreshKnowledgeBase,
  } = usePlayground();

  const [draft, setDraft] = useState("");
  const [attachedFiles, setAttachedFiles] = useState<ApiUserFileAttachment[]>(
    [],
  );
  const [uploadingCount, setUploadingCount] = useState(0);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingStatus, setStreamingStatus] = useState<string | null>(null);
  const [streamingThoughts, setStreamingThoughts] = useState<ApiThoughtStep[]>(
    [],
  );
  const [thinkingElapsedMs, setThinkingElapsedMs] = useState(0);
  const [activeDbTools, setActiveDbTools] = useState<string[]>([]);
  const [streamingMessageId, setStreamingMessageId] = useState<string>("");
  const [streamingBotMeta, setStreamingBotMeta] =
    useState<ApiBotMetaCard | null>(null);
  const [streamingText, setStreamingText] = useState("");
  const [streamingSources, setStreamingSources] = useState<ApiCitation[]>([]);
  const [streamingKpiGrid, setStreamingKpiGrid] =
    useState<ApiKpiGridCard | null>(null);
  const [streamingCharts, setStreamingCharts] = useState<ApiInlineChartCard[]>(
    [],
  );
  const [streamingExports, setStreamingExports] = useState<ApiExportCard[]>([]);
  const [streamingKbSavePrompts, setStreamingKbSavePrompts] = useState<
    ApiKbSavePromptCard[]
  >([]);
  const [streamingEntityCards, setStreamingEntityCards] = useState<
    ApiEntityCard[]
  >([]);
  const [streamingHandoff, setStreamingHandoff] =
    useState<ApiBotHandoffCard | null>(null);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [pendingUserPrompt, setPendingUserPrompt] = useState<string | null>(
    null,
  );
  const [pendingUserAttachments, setPendingUserAttachments] = useState<
    ApiUserFileAttachment[]
  >([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const activeRunIdRef = useRef<string | null>(null);
  const tempSeqRef = useRef(0);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const userScrolledAwayRef = useRef(false);

  const activeBot =
    apiBots.find((b) => b.id === activeBotId) ?? apiBots[0] ?? null;
  const activeBotLabel = activeBot?.display_name ?? activeBotId;

  const currentMessages: ApiChatMessage[] = activeConversationId
    ? (messagesByConvId[activeConversationId] ?? [])
    : [];

  const thinkingStartMsRef = useRef<number>(0);

  // Live 1s elapsed timer while model is reasoning before first streamed answer token
  useEffect(() => {
    if (!isStreaming || streamingText.length > 0) return;
    const timer = window.setInterval(() => {
      if (thinkingStartMsRef.current > 0) {
        setThinkingElapsedMs(Date.now() - thinkingStartMsRef.current);
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, [isStreaming, streamingText.length]);

  const scrollToBottom = (smooth = false) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    userScrolledAwayRef.current = false;
    setShowScrollToBottom(false);
    el.scrollTo({
      top: el.scrollHeight,
      behavior: smooth ? "smooth" : "auto",
    });
  };

  // Scroll cleanly ONCE when switching conversations or sending a brand-new prompt —
  // NEVER lock or yank scroll when user scrolls up during streaming!
  useEffect(() => {
    if (!userScrolledAwayRef.current) {
      const el = scrollContainerRef.current;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    }
  }, [currentMessages.length, pendingUserPrompt]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleContainerScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const away = distanceFromBottom > 64;
    userScrolledAwayRef.current = away;
    setShowScrollToBottom(away);
  };

  const handleContainerWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.deltaY < 0) {
      userScrolledAwayRef.current = true;
    }
  };

  const handleStopStream = () => {
    if (activeRunIdRef.current) {
      void cancelAiRunApi(activeRunIdRef.current);
      activeRunIdRef.current = null;
    }
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsStreaming(false);
    setStreamingStatus(null);
    setActiveDbTools([]);
  };

  const handleCopy = (msgId: string, text: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedId(msgId);
    window.setTimeout(() => {
      setCopiedId((current) => (current === msgId ? null : current));
    }, 1500);
  };

  const handleFeedback = async (
    convId: string,
    msgId: string,
    nextScore: -1 | 0 | 1,
  ) => {
    setMessagesForConversation(convId, (prev) =>
      prev.map((m) =>
        m.id === msgId ? { ...m, feedback_score: nextScore } : m,
      ),
    );
    try {
      await submitFeedbackApi(msgId, nextScore);
    } catch {
      // Keep UI responsive even if feedback fails transiently
    }
  };

  const handleAttachFiles = async (fileList: FileList | File[] | null) => {
    if (!fileList || fileList.length === 0) return;
    const filesArr = Array.from(fileList).slice(0, 3);
    setStreamError(null);
    setUploadingCount((c) => c + filesArr.length);

    const stagedResults: ApiUserFileAttachment[] = [];
    for (const file of filesArr) {
      const isImage =
        file.type.startsWith("image/") ||
        /\.(png|jpe?g|webp|gif)$/i.test(file.name);
      const maxBytes = isImage ? 8 * 1024 * 1024 : 20 * 1024 * 1024;
      if (file.size > maxBytes) {
        setStreamError(
          `Tệp "${file.name}" vượt quá giới hạn ${isImage ? "8 MB" : "20 MB"}.`,
        );
        continue;
      }

      try {
        const [staged, previewDataUrl] = await Promise.all([
          uploadChatAttachmentApi(file),
          isImage ? buildCompactImagePreview(file) : Promise.resolve(undefined),
        ]);
        stagedResults.push({
          kind: staged.kind,
          upload_id: staged.upload_id,
          name: staged.name,
          extension: staged.extension,
          mime_type: staged.mime_type,
          size_bytes: staged.size_bytes,
          page_count: staged.page_count,
          preview: staged.preview,
          preview_data_url: previewDataUrl,
          can_save_to_kb: staged.can_save_to_kb,
        });
      } catch (err: unknown) {
        setStreamError(
          err instanceof Error
            ? err.message
            : `Không thể tải lên tệp "${file.name}".`,
        );
      }
    }

    setUploadingCount((c) => Math.max(0, c - filesArr.length));
    if (stagedResults.length > 0) {
      setAttachedFiles((prev) => [...prev, ...stagedResults].slice(0, 3));
    }
  };

  const handleRemoveAttachedFile = (idx: number) => {
    setAttachedFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSend = async (
    overrideText?: string,
    sendOpts?: { botIdOverride?: string; forceNewConversation?: boolean },
  ) => {
    const text = (overrideText ?? draft).trim();
    if (!text || isStreaming) return;

    const requestedBotId = sendOpts?.botIdOverride ?? activeBotId;
    const isRequestedAllowed =
      apiBots.length === 0 || apiBots.some((b) => b.id === requestedBotId);
    const targetBotId = isRequestedAllowed
      ? requestedBotId
      : simulatedRole === "ceo" && apiBots.some((b) => b.id === "prototype-5")
        ? "prototype-5"
        : (apiBots[0]?.id ?? "prototype-1");
    if (targetBotId !== activeBotId) {
      setActiveBotId(targetBotId);
    }
    const existingConvId = sendOpts?.forceNewConversation
      ? null
      : activeConversationId;
    const filesToSend = sendOpts?.forceNewConversation ? [] : attachedFiles;

    clearApiError();
    setStreamError(null);
    setDraft("");
    setAttachedFiles([]);
    setIsStreaming(true);
    setStreamingStatus("Đang phân tích yêu cầu...");
    setStreamingThoughts([]);
    thinkingStartMsRef.current = Date.now();
    setThinkingElapsedMs(0);
    setActiveDbTools([]);
    setStreamingMessageId("");
    setStreamingBotMeta(null);
    setStreamingText("");
    setStreamingSources([]);
    setStreamingKpiGrid(null);
    setStreamingCharts([]);
    setStreamingExports([]);
    setStreamingKbSavePrompts([]);
    setStreamingEntityCards([]);
    setStreamingHandoff(null);
    userScrolledAwayRef.current = false;
    setShowScrollToBottom(false);

    tempSeqRef.current += 1;
    const tempUserId = `temp-user-${tempSeqRef.current}`;
    const nowIso = new Date().toISOString();

    if (existingConvId) {
      const optimisticUser: ApiChatMessage = {
        id: tempUserId,
        conversation_id: existingConvId,
        turn_index: currentMessages.length + 1,
        role: "user",
        content: text,
        mood: null,
        citations: [],
        attachments: filesToSend as unknown as Array<Record<string, unknown>>,
        model_used: null,
        provider: null,
        prompt_version_id: null,
        input_tokens: 0,
        output_tokens: 0,
        cached_tokens: 0,
        ttft_ms: null,
        total_ms: null,
        cost_usd: 0,
        feedback_score: 0,
        feedback_note: null,
        created_at: nowIso,
      };
      setMessagesForConversation(existingConvId, (prev) => [
        ...prev,
        optimisticUser,
      ]);
    } else {
      setPendingUserPrompt(text);
      setPendingUserAttachments(filesToSend);
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;

    let resolvedConvId: string | null = existingConvId;
    let resolvedUserMsgId: string = tempUserId;
    let accumulated = "";
    let collectedBotMeta: ApiBotMetaCard | null = null;
    const collectedThoughts: ApiThoughtStep[] = [];
    let thinkingFinalMs = 0;
    let collectedSources: ApiCitation[] = [];
    let collectedKpiGrid: ApiKpiGridCard | null = null;
    let collectedCharts: ApiInlineChartCard[] = [];
    let collectedExports: ApiExportCard[] = [];
    let collectedKbSavePrompts: ApiKbSavePromptCard[] = [];
    let collectedEntityCards: ApiEntityCard[] = [];
    let collectedHandoff: ApiBotHandoffCard | null = null;
    let detectedMood: string | null = null;

    try {
      await streamAiChat(
        {
          bot_id: targetBotId,
          conversation_id: existingConvId,
          message: text,
          source_channel: "hub_playground",
          attachments:
            filesToSend.length > 0
              ? (filesToSend as unknown as Array<Record<string, unknown>>)
              : undefined,
          playground_options: {
            include_trace: isPlaygroundAdmin,
            ...(isPlaygroundAdmin ? { simulate_role: simulatedRole } : {}),
            ...(isPlaygroundAdmin && activeModelOverride
              ? { model_route_override: activeModelOverride }
              : {}),
            enable_web_search: webSearchEnabled,
            deep_thinking: deepThinkingMode,
          },
        },
        {
          onMeta: (meta) => {
            activeRunIdRef.current = meta.run_id;
            resolvedConvId = meta.conversation_id;
            resolvedUserMsgId = meta.user_message_id;
            setStreamingMessageId(meta.assistant_message_id);

            const matchedBot = apiBots.find((b) => b.id === meta.bot_id);
            const metaCard: ApiBotMetaCard = {
              kind: "bot_meta",
              bot_id: meta.bot_id,
              display_name:
                meta.bot_display_name ||
                matchedBot?.display_name ||
                meta.bot_id,
              specialty: meta.bot_specialty || matchedBot?.specialty,
              routed_from_bot_id: meta.routed_from_bot_id ?? null,
              routed_from_display_name: meta.routed_from_display_name ?? null,
              auto_route_reason: meta.auto_route_reason ?? null,
            };
            collectedBotMeta = metaCard;
            setStreamingBotMeta(metaCard);

            // Synchronize UI active bot when backend auto-switched to a specialist Prototype
            if (meta.bot_id && meta.bot_id !== activeBotId) {
              setActiveBotId(meta.bot_id);
            }

            const userMessage: ApiChatMessage = {
              id: meta.user_message_id,
              conversation_id: meta.conversation_id,
              turn_index: existingConvId ? currentMessages.length + 1 : 1,
              role: "user",
              content: text,
              mood: null,
              citations: [],
              attachments: filesToSend as unknown as Array<
                Record<string, unknown>
              >,
              model_used: null,
              provider: null,
              prompt_version_id: null,
              input_tokens: 0,
              output_tokens: 0,
              cached_tokens: 0,
              ttft_ms: null,
              total_ms: null,
              cost_usd: 0,
              feedback_score: 0,
              feedback_note: null,
              created_at: nowIso,
            };

            if (!existingConvId) {
              setPendingUserPrompt(null);
              setPendingUserAttachments([]);
              setActiveConversationId(meta.conversation_id);
              setMessagesForConversation(meta.conversation_id, () => [
                userMessage,
              ]);
              upsertLiveConversation({
                id: meta.conversation_id,
                bot_id: meta.bot_id,
                title:
                  meta.title ||
                  (text.length > 60 ? `${text.slice(0, 57)}...` : text),
                source_channel: "hub_playground",
                simulated_role: isPlaygroundAdmin ? simulatedRole : null,
                message_count: 1,
                last_message_at: nowIso,
                created_at: nowIso,
                updated_at: nowIso,
              });
            } else {
              setMessagesForConversation(meta.conversation_id, (prev) =>
                prev.map((m) =>
                  m.id === tempUserId ? { ...m, id: resolvedUserMsgId } : m,
                ),
              );
              const existingSummary = liveConversations.find(
                (c) => c.id === meta.conversation_id,
              );
              if (existingSummary && existingSummary.bot_id !== meta.bot_id) {
                upsertLiveConversation({
                  ...existingSummary,
                  bot_id: meta.bot_id,
                  last_message_at: nowIso,
                  updated_at: nowIso,
                });
              }
            }
          },
          onStatus: (st) => {
            setStreamingStatus(st.message);
          },
          onThought: (step) => {
            const exists = collectedThoughts.some(
              (t) => t.index === step.index,
            );
            if (!exists) {
              collectedThoughts.push(step);
              collectedThoughts.sort((a, b) => a.index - b.index);
              setStreamingThoughts([...collectedThoughts]);
            }
          },
          onToolCall: (tool) => {
            const label = tool.label || tool.source_db.toUpperCase();
            setActiveDbTools((prev) =>
              prev.includes(label) ? prev : [...prev, label],
            );
          },
          onBotState: (st) => {
            detectedMood = st.mood;
          },
          onChunk: (delta) => {
            if (!accumulated && thinkingStartMsRef.current > 0) {
              thinkingFinalMs = Date.now() - thinkingStartMsRef.current;
              setThinkingElapsedMs(thinkingFinalMs);
            }
            accumulated += delta;
            setStreamingText(accumulated);
          },
          onSources: (items) => {
            collectedSources = items;
            setStreamingSources(items);
          },
          onKpiCards: (card) => {
            collectedKpiGrid = card;
            setStreamingKpiGrid(card);
          },
          onInlineCharts: (items) => {
            collectedCharts = items;
            setStreamingCharts(items);
          },
          onExportCards: (items) => {
            collectedExports = items;
            setStreamingExports(items);
          },
          onKbSavePrompt: (items) => {
            collectedKbSavePrompts = items;
            setStreamingKbSavePrompts(items);
          },
          onEntityCards: (items) => {
            collectedEntityCards = items;
            setStreamingEntityCards(items);
          },
          onHandoff: (card) => {
            collectedHandoff = card;
            setStreamingHandoff(card);
          },
          onTrace: (trace) => {
            setTraceForMessage(trace.message_id, trace);
          },
          onDone: (done) => {
            const targetConvId = done.conversation_id || resolvedConvId;
            if (targetConvId) {
              const thinkingTraceCard: ApiThinkingTraceCard | null =
                collectedThoughts.length > 0
                  ? {
                      kind: "thinking_trace",
                      duration_ms:
                        thinkingFinalMs ||
                        done.usage.ttft_ms ||
                        thinkingElapsedMs,
                      steps: [...collectedThoughts],
                    }
                  : null;
              const richAttachments: Array<Record<string, unknown>> = [
                ...(collectedBotMeta
                  ? [collectedBotMeta as unknown as Record<string, unknown>]
                  : []),
                ...(thinkingTraceCard
                  ? [thinkingTraceCard as unknown as Record<string, unknown>]
                  : []),
                ...(collectedKpiGrid
                  ? [collectedKpiGrid as unknown as Record<string, unknown>]
                  : []),
                ...(collectedCharts as unknown as Array<
                  Record<string, unknown>
                >),
                ...(collectedEntityCards as unknown as Array<
                  Record<string, unknown>
                >),
                ...(collectedExports as unknown as Array<
                  Record<string, unknown>
                >),
                ...(collectedKbSavePrompts as unknown as Array<
                  Record<string, unknown>
                >),
                ...(collectedHandoff
                  ? [collectedHandoff as unknown as Record<string, unknown>]
                  : []),
              ];
              const assistantMsg: ApiChatMessage = {
                id: done.message_id,
                conversation_id: targetConvId,
                turn_index: currentMessages.length + 2,
                role: "assistant",
                content: accumulated.trim() || "(Không có nội dung phản hồi)",
                mood: done.mood || detectedMood,
                citations: collectedSources,
                attachments: richAttachments,
                model_used: done.model,
                provider: done.provider,
                prompt_version_id: null,
                input_tokens: done.usage.input_tokens,
                output_tokens: done.usage.output_tokens,
                cached_tokens: done.usage.cached_tokens,
                ttft_ms: done.usage.ttft_ms,
                total_ms: done.usage.total_ms,
                cost_usd: done.usage.cost_usd,
                feedback_score: 0,
                feedback_note: null,
                created_at: new Date().toISOString(),
              };

              setMessagesForConversation(targetConvId, (prev) => [
                ...prev,
                assistantMsg,
              ]);
              setSelectedMessageId(assistantMsg.id);
            }
          },
          onError: (err) => {
            setStreamError(err.message);
          },
        },
        controller.signal,
      );
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") {
        if (resolvedConvId && accumulated.trim()) {
          const stoppedMsg: ApiChatMessage = {
            id: `stopped-${tempSeqRef.current}`,
            conversation_id: resolvedConvId,
            turn_index: currentMessages.length + 2,
            role: "assistant",
            content: accumulated.trim(),
            mood: detectedMood,
            citations: collectedSources,
            attachments: [
              ...(collectedKpiGrid
                ? [collectedKpiGrid as unknown as Record<string, unknown>]
                : []),
              ...(collectedCharts as unknown as Array<Record<string, unknown>>),
              ...(collectedEntityCards as unknown as Array<
                Record<string, unknown>
              >),
              ...(collectedExports as unknown as Array<
                Record<string, unknown>
              >),
            ],
            model_used: activeModelOverride,
            provider: "google_genai",
            prompt_version_id: null,
            input_tokens: 0,
            output_tokens: 0,
            cached_tokens: 0,
            ttft_ms: null,
            total_ms: null,
            cost_usd: 0,
            feedback_score: 0,
            feedback_note: null,
            created_at: new Date().toISOString(),
          };
          setMessagesForConversation(resolvedConvId, (prev) => [
            ...prev,
            stoppedMsg,
          ]);
        }
      } else {
        setStreamError(
          err instanceof Error
            ? err.message
            : "Mất kết nối luồng SSE tới Picare Core AI.",
        );
      }
    } finally {
      activeRunIdRef.current = null;
      abortControllerRef.current = null;
      setIsStreaming(false);
      setStreamingStatus(null);
      setStreamingThoughts([]);
      thinkingStartMsRef.current = 0;
      setThinkingElapsedMs(0);
      setActiveDbTools([]);
      setStreamingMessageId("");
      setStreamingBotMeta(null);
      setStreamingText("");
      setStreamingSources([]);
      setStreamingKpiGrid(null);
      setStreamingCharts([]);
      setStreamingExports([]);
      setStreamingKbSavePrompts([]);
      setStreamingEntityCards([]);
      setStreamingHandoff(null);
      setPendingUserPrompt(null);
      setPendingUserAttachments([]);
    }
  };

  const handleBotHandoff = (card: ApiBotHandoffCard) => {
    if (isStreaming) return;
    setActiveBotId(card.target_bot_id);
    setActiveConversationId(null);
    setSelectedMessageId(null);
    void handleSend(card.handoff_prompt, {
      botIdOverride: card.target_bot_id,
      forceNewConversation: true,
    });
  };

  // =========================================================================
  // VIEW A: Minimalist New Chat Canvas (Gemini-clean + Animated ASCII Pi Logo)
  // =========================================================================
  if (!activeConversationId && !pendingUserPrompt) {
    const displayedError = streamError || apiError;

    return (
      <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-white dark:bg-[#131314]">
        <AsciiPiLogoBackground isDark={isDark} />

        <div className="relative z-10 flex w-full max-w-[820px] flex-col items-center px-5">
          <h1 className="mb-5 text-center text-[32px] leading-tight font-normal text-[#1F1F1F] sm:text-[38px] dark:text-[#E3E3E3]">
            Hỏi Picare AI.
          </h1>

          {/* Single-row Compact Floating Welcome Composer */}
          <FloatingComposer
            value={draft}
            onChange={setDraft}
            onSend={(text) => void handleSend(text)}
            placeholder="Hỏi Picare Intelligence"
            maxWidthClass="max-w-[640px]"
            attachedFiles={attachedFiles}
            uploadingCount={uploadingCount}
            onAttachFiles={(files) => void handleAttachFiles(files)}
            onRemoveFile={handleRemoveAttachedFile}
          />

          {/* 3 Global Prompt Suggestions — Single Row without Wrapping */}
          <div className="mt-3.5 flex w-full flex-wrap items-center justify-center gap-2 md:flex-nowrap">
            {GLOBAL_TEST_PROMPTS.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => void handleSend(item.prompt)}
                className="shrink-0 rounded-full border border-[#DDE3EA] bg-white/90 px-3.5 py-1.5 text-[13px] font-normal whitespace-nowrap text-[#444746] backdrop-blur-sm transition hover:border-[#BFC7D1] hover:bg-[#F8FAFD] hover:text-[#1F1F1F] dark:border-white/10 dark:bg-[#1E1F20]/90 dark:text-[#C4C7C5] dark:hover:border-white/25 dark:hover:text-white"
              >
                {item.label}
              </button>
            ))}
          </div>

          <p className="mt-4 text-center text-[11.5px] text-[#747775] dark:text-[#8E918F]">
            Dữ liệu Picare AI đưa ra có thể sai sót.
          </p>

          {displayedError ? (
            <div className="mt-4 max-w-[640px] rounded-xl bg-rose-50 px-4 py-2 text-center text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
              {displayedError}
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW B: Headerless Gemini-style Active Chat Stream + Floating Input
  // =========================================================================
  const hasWideContent =
    currentMessages.some((m) => {
      if (m.role !== "assistant") return false;
      if (needsWideLayout(m.content)) return true;
      const cards = parseAssistantRichCards(m.attachments);
      return Boolean(
        cards.kpiGrid ||
        cards.charts.length > 0 ||
        cards.exportCards.length > 0,
      );
    }) ||
    needsWideLayout(streamingText) ||
    Boolean(
      streamingKpiGrid ||
      streamingCharts.length > 0 ||
      streamingExports.length > 0,
    );

  const streamWidthClass = hasWideContent ? "max-w-[960px]" : "max-w-[740px]";

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-white dark:bg-[#131314]">
      {/* Subtle Borderless Floating X-Ray Toggle (Admin only) */}
      {isPlaygroundAdmin ? (
        <div className="absolute top-3.5 right-4 z-20">
          <Tooltip content="Chi tiết phản hồi & X-Ray (Alt+I)" position="left">
            <button
              type="button"
              onClick={() => setIsInfoOpen(!isInfoOpen)}
              aria-label="Bật tắt bảng chi tiết X-Ray"
              aria-pressed={isInfoOpen}
              className={`flex h-8 w-8 items-center justify-center rounded-full transition ${
                isInfoOpen
                  ? "bg-[#1F1F1F] text-white dark:bg-[#E3E3E3] dark:text-[#131314]"
                  : "text-[#5F6368] hover:bg-[#F0F4F9] hover:text-[#1F1F1F] dark:text-white/50 dark:hover:bg-white/[0.08] dark:hover:text-white"
              }`}
            >
              <FiInfo className="h-4 w-4" />
            </button>
          </Tooltip>
        </div>
      ) : null}

      {/* Headerless Full-Height Message Stream (Free-scrolling during streaming!) */}
      <div
        ref={scrollContainerRef}
        onScroll={handleContainerScroll}
        onWheel={handleContainerWheel}
        onTouchStart={() => {
          userScrolledAwayRef.current = true;
        }}
        className="flex-1 overflow-y-auto px-5 pt-8 pb-32 sm:px-8 sm:pt-10"
      >
        <div
          className={`mx-auto w-full space-y-8 transition-[max-width] duration-200 ${streamWidthClass}`}
        >
          {loadingMessages && currentMessages.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#747775] dark:text-white/45">
              Đang tải lịch sử hội thoại...
            </div>
          ) : null}

          {currentMessages.map((msg, index) => {
            if (msg.role === "user") {
              const userFiles = parseUserFileAttachments(msg.attachments);
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col items-end ${index > 0 ? "pt-2" : ""}`}
                >
                  <UserFileAttachmentList files={userFiles} />
                  <div className="max-w-[80%] rounded-[22px] rounded-tr-[6px] bg-[#F0F4F9] px-4.5 py-2.5 text-[14.5px] leading-[1.6] text-[#1F1F1F] dark:bg-[#282A2C] dark:text-[#E3E3E3]">
                    {msg.content}
                  </div>
                </div>
              );
            }

            const fb = msg.feedback_score;
            const {
              botMeta,
              thinkingTrace,
              kpiGrid,
              charts,
              entityCards,
              exportCards,
              kbSavePrompts,
              handoffCard,
            } = parseAssistantRichCards(msg.attachments);
            const msgBotLabel = botMeta?.display_name || activeBotLabel;

            return (
              <article
                key={msg.id}
                onClick={
                  isPlaygroundAdmin
                    ? () => {
                        setSelectedMessageId(msg.id);
                        void loadMessageTrace(msg.id);
                      }
                    : undefined
                }
                className="space-y-4"
              >
                <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-[#5F6368] dark:text-[#9AA0A6]">
                  <span className="font-medium text-[#1F1F1F] dark:text-[#E3E3E3]">
                    {msgBotLabel}
                  </span>
                  {botMeta?.routed_from_display_name ? (
                    <span className="text-[11px] text-[#747775] dark:text-white/45">
                      (chuyển từ {botMeta.routed_from_display_name})
                    </span>
                  ) : null}
                  <span>·</span>
                  <span className="font-mono text-[11.5px]">
                    {formatMessageTime(msg.created_at)}
                  </span>
                </div>

                {thinkingTrace && thinkingTrace.steps.length > 0 ? (
                  <ThinkingProcessPanel
                    steps={thinkingTrace.steps}
                    isLive={false}
                    durationMs={thinkingTrace.duration_ms || msg.ttft_ms || 0}
                  />
                ) : null}

                {/* Natural reading flow: AI narrative answer FIRST, then structured visuals BELOW */}
                <div className="ai-markdown-math">
                  <ReactMarkdown
                    remarkPlugins={REMARK_PLUGINS}
                    rehypePlugins={REHYPE_PLUGINS}
                    components={GEMINI_MARKDOWN_COMPONENTS}
                  >
                    {normalizeMarkdownDisplay(msg.content)}
                  </ReactMarkdown>
                </div>

                {kpiGrid ? (
                  <div onClick={(e) => e.stopPropagation()}>
                    <KpiMetricGridCard card={kpiGrid} />
                  </div>
                ) : null}

                {charts.length > 0 ? (
                  <div onClick={(e) => e.stopPropagation()}>
                    <InlineMiniChartGrid charts={charts} isDark={isDark} />
                  </div>
                ) : null}

                {entityCards.length > 0 ? (
                  <div onClick={(e) => e.stopPropagation()}>
                    <DeepLinkEntityCardGrid cards={entityCards} />
                  </div>
                ) : null}

                {exportCards.length > 0 ? (
                  <div onClick={(e) => e.stopPropagation()}>
                    <ExportAttachmentCardList
                      cards={exportCards}
                      messageId={msg.id}
                      assistantContent={msg.content}
                    />
                  </div>
                ) : null}

                {isPlaygroundAdmin && kbSavePrompts.length > 0 ? (
                  <div onClick={(e) => e.stopPropagation()}>
                    <KbSavePromptCardList
                      prompts={kbSavePrompts}
                      collections={collections}
                      messageId={msg.id}
                      disabled={isStreaming}
                      onSaved={(uploadId, savedDoc) => {
                        if (activeConversationId) {
                          setMessagesForConversation(
                            activeConversationId,
                            (prev) =>
                              prev.map((m) =>
                                m.id !== msg.id
                                  ? m
                                  : {
                                      ...m,
                                      attachments: (m.attachments ?? []).map(
                                        (att) =>
                                          att.kind === "kb_save_prompt" &&
                                          att.upload_id === uploadId
                                            ? {
                                                ...att,
                                                saved: true,
                                                saved_document_id: savedDoc.id,
                                                saved_title: savedDoc.title,
                                                saved_collection_slug:
                                                  savedDoc.collectionSlug,
                                                saved_chunk_count:
                                                  savedDoc.childCount,
                                              }
                                            : att,
                                      ),
                                    },
                              ),
                          );
                        }
                        void refreshKnowledgeBase();
                      }}
                    />
                  </div>
                ) : null}

                {handoffCard ? (
                  <div onClick={(e) => e.stopPropagation()}>
                    <BotHandoffCardView
                      card={handoffCard}
                      isDark={isDark}
                      disabled={isStreaming}
                      onHandoff={handleBotHandoff}
                    />
                  </div>
                ) : null}

                {(() => {
                  const webCitations = getGlobalWebCitations(msg.citations);
                  if (webCitations.length === 0) return null;
                  return (
                    <div className="flex flex-wrap gap-x-5 gap-y-1.5 border-t border-[#EEF1F5] pt-3 text-[12px] text-[#5F6368] dark:border-white/[0.07] dark:text-[#9AA0A6]">
                      {webCitations.map((src, idx) => (
                        <a
                          key={`${src.type}-${src.id}-${src.url}`}
                          href={src.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 transition hover:text-[#0B57D0] dark:hover:text-[#A8C7FA]"
                        >
                          <FiExternalLink className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          <span className="font-mono text-[11px] text-[#747775] dark:text-white/40">
                            [{idx + 1}]
                          </span>
                          <span className="max-w-[280px] truncate">
                            {src.title}
                          </span>
                        </a>
                      ))}
                    </div>
                  );
                })()}

                <div className="flex items-center gap-1 pt-0.5 text-[#5F6368] dark:text-[#9AA0A6]">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (activeConversationId) {
                        void handleFeedback(
                          activeConversationId,
                          msg.id,
                          fb === 1 ? 0 : 1,
                        );
                      }
                    }}
                    aria-label="Hữu ích"
                    className={`flex h-7 w-7 items-center justify-center rounded-full transition hover:bg-[#F0F4F9] hover:text-[#1F1F1F] dark:hover:bg-white/[0.08] dark:hover:text-white ${
                      fb === 1 ? "text-emerald-600 dark:text-emerald-400" : ""
                    }`}
                  >
                    <FiThumbsUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (activeConversationId) {
                        void handleFeedback(
                          activeConversationId,
                          msg.id,
                          fb === -1 ? 0 : -1,
                        );
                      }
                    }}
                    aria-label="Chưa chính xác"
                    className={`flex h-7 w-7 items-center justify-center rounded-full transition hover:bg-[#F0F4F9] hover:text-[#1F1F1F] dark:hover:bg-white/[0.08] dark:hover:text-white ${
                      fb === -1 ? "text-rose-600 dark:text-rose-400" : ""
                    }`}
                  >
                    <FiThumbsDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCopy(msg.id, msg.content);
                    }}
                    aria-label="Sao chép phản hồi"
                    className="flex h-7 w-7 items-center justify-center rounded-full transition hover:bg-[#F0F4F9] hover:text-[#1F1F1F] dark:hover:bg-white/[0.08] dark:hover:text-white"
                  >
                    {copiedId === msg.id ? (
                      <FiCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <FiCopy className="h-3.5 w-3.5" />
                    )}
                  </button>

                  {isPlaygroundAdmin ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedMessageId(msg.id);
                        void loadMessageTrace(msg.id);
                        setIsInfoOpen(true);
                      }}
                      className="ml-auto rounded-full px-2.5 py-1 font-mono text-[11px] text-[#747775] transition hover:bg-[#F0F4F9] hover:text-[#1F1F1F] dark:text-white/45 dark:hover:bg-white/[0.08] dark:hover:text-white"
                    >
                      {msg.ttft_ms ? `${msg.ttft_ms}ms · ` : ""}
                      {msg.model_used ? `${msg.model_used} · ` : ""}
                      X-Ray
                    </button>
                  ) : null}
                </div>
              </article>
            );
          })}

          {/* Optimistic user prompt while waiting for first meta event of a brand-new conversation */}
          {pendingUserPrompt ? (
            <div className="flex flex-col items-end">
              <UserFileAttachmentList files={pendingUserAttachments} />
              <div className="max-w-[80%] rounded-[22px] rounded-tr-[6px] bg-[#F0F4F9] px-4.5 py-2.5 text-[14.5px] leading-[1.6] text-[#1F1F1F] dark:bg-[#282A2C] dark:text-[#E3E3E3]">
                {pendingUserPrompt}
              </div>
            </div>
          ) : null}

          {/* Live Streaming Assistant Response */}
          {isStreaming ? (
            <div className="space-y-4">
              {streamingBotMeta ? (
                <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-[#5F6368] dark:text-[#9AA0A6]">
                  <span className="font-medium text-[#1F1F1F] dark:text-[#E3E3E3]">
                    {streamingBotMeta.display_name}
                  </span>
                  {streamingBotMeta.routed_from_display_name ? (
                    <span className="text-[11px] text-[#747775] dark:text-white/45">
                      (chuyển từ {streamingBotMeta.routed_from_display_name})
                    </span>
                  ) : null}
                </div>
              ) : null}

              {!streamingText ? (
                <ThinkingProcessPanel
                  steps={streamingThoughts}
                  isLive={true}
                  durationMs={thinkingElapsedMs}
                  fallbackStatus={streamingStatus}
                  activeDbTools={activeDbTools}
                />
              ) : streamingThoughts.length > 0 ? (
                <ThinkingProcessPanel
                  steps={streamingThoughts}
                  isLive={false}
                  durationMs={thinkingElapsedMs}
                />
              ) : null}

              {streamingText ? (
                <div className="ai-markdown-math">
                  <ReactMarkdown
                    remarkPlugins={REMARK_PLUGINS}
                    rehypePlugins={REHYPE_PLUGINS}
                    components={GEMINI_MARKDOWN_COMPONENTS}
                  >
                    {normalizeMarkdownDisplay(streamingText)}
                  </ReactMarkdown>
                </div>
              ) : null}

              {/* Cards only arrive AFTER streamingText finishes, rendered cleanly BELOW text */}
              {streamingKpiGrid ? (
                <KpiMetricGridCard card={streamingKpiGrid} />
              ) : null}
              {streamingCharts.length > 0 ? (
                <InlineMiniChartGrid charts={streamingCharts} isDark={isDark} />
              ) : null}
              {streamingEntityCards.length > 0 ? (
                <DeepLinkEntityCardGrid cards={streamingEntityCards} />
              ) : null}
              {streamingExports.length > 0 ? (
                <ExportAttachmentCardList
                  cards={streamingExports}
                  messageId={streamingMessageId}
                  assistantContent={streamingText}
                  disabled={isStreaming}
                />
              ) : null}
              {isPlaygroundAdmin && streamingKbSavePrompts.length > 0 ? (
                <KbSavePromptCardList
                  prompts={streamingKbSavePrompts}
                  collections={collections}
                  messageId={streamingMessageId}
                  disabled={isStreaming}
                />
              ) : null}
              {streamingHandoff ? (
                <BotHandoffCardView
                  card={streamingHandoff}
                  isDark={isDark}
                  disabled={isStreaming}
                  onHandoff={handleBotHandoff}
                />
              ) : null}
              {(() => {
                const streamingWebSources =
                  getGlobalWebCitations(streamingSources);
                if (streamingWebSources.length === 0) return null;
                return (
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-[#5F6368] dark:text-[#9AA0A6]">
                    {streamingWebSources.map((src, idx) => (
                      <a
                        key={`${src.id}-${src.url}`}
                        href={src.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 transition hover:text-[#0B57D0] dark:hover:text-[#A8C7FA]"
                      >
                        <FiExternalLink className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span className="font-mono text-[11px] text-[#747775] dark:text-white/40">
                          [{idx + 1}]
                        </span>
                        <span className="max-w-[280px] truncate">
                          {src.title}
                        </span>
                      </a>
                    ))}
                  </div>
                );
              })()}
            </div>
          ) : null}

          {streamError ? (
            <div className="rounded-xl bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
              {streamError}
            </div>
          ) : null}
        </div>
      </div>

      {/* Floating Scroll-to-Bottom Button (appears only when user scrolled up) */}
      {showScrollToBottom ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-24 z-20 flex justify-center">
          <button
            type="button"
            onClick={() => scrollToBottom(true)}
            aria-label="Cuộn xuống cuối"
            className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full border border-[#DDE3EA] bg-white/95 text-[#444746] shadow-md backdrop-blur-sm transition hover:bg-[#F8FAFD] hover:text-[#1F1F1F] dark:border-white/15 dark:bg-[#1E1F20]/95 dark:text-[#E3E3E3] dark:hover:bg-[#282A2C]"
          >
            <FiArrowDown className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      {/* Floating Compact Bottom Composer */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-white via-white/95 to-transparent px-4 pt-8 pb-3 sm:px-8 dark:from-[#131314] dark:via-[#131314]/95 dark:to-transparent">
        <div className="pointer-events-auto">
          <FloatingComposer
            value={draft}
            onChange={setDraft}
            onSend={(text) => void handleSend(text)}
            onStop={handleStopStream}
            isStreaming={isStreaming}
            placeholder="Hỏi tiếp Picare AI, dán ảnh hoặc đính kèm PDF/DOCX/XLSX..."
            maxWidthClass={hasWideContent ? "max-w-[780px]" : "max-w-[740px]"}
            attachedFiles={attachedFiles}
            uploadingCount={uploadingCount}
            onAttachFiles={(files) => void handleAttachFiles(files)}
            onRemoveFile={handleRemoveAttachedFile}
          />
          <p className="mt-2 text-center text-[11.5px] text-[#747775] dark:text-[#8E918F]">
            Dữ liệu Picare AI đưa ra có thể sai sót.
          </p>
        </div>
      </div>
    </div>
  );
}
