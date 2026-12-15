import { useState } from "react";
import { motion } from "framer-motion";
import {
  FiArrowRight,
  FiCheck,
  FiCopy,
  FiExternalLink,
  FiFileText,
  FiPackage,
  FiShoppingBag,
  FiX,
} from "react-icons/fi";
import type { ApiBotHandoffCard, ApiEntityCard } from "./aiApi";
import { ResizableDrawer } from "./ResizableDrawer";

const SYSTEM_BASE_URLS: Record<ApiEntityCard["system"], string> = {
  OMS:
    (import.meta.env.VITE_OMS_CLIENT_URL as string | undefined) ||
    (import.meta.env.PROD ? "https://oms.picare.vn" : "http://localhost:5174"),
  SFA:
    (import.meta.env.VITE_SFA_CLIENT_URL as string | undefined) ||
    (import.meta.env.PROD ? "https://sfa.picare.vn" : "http://localhost:5175"),
  OFFICE:
    (import.meta.env.VITE_OFFICE_CLIENT_URL as string | undefined) ||
    (import.meta.env.PROD ? "https://office.picare.vn" : "http://localhost:5176"),
};

const SYSTEM_META: Record<
  ApiEntityCard["system"],
  { name: string; actionLabel: string }
> = {
  OMS: { name: "Picare OMS", actionLabel: "Mở trên OMS" },
  SFA: { name: "Picare Saleforce", actionLabel: "Mở trên SFA" },
  OFFICE: { name: "Picare Office", actionLabel: "Mở trên Office" },
};

function resolveExternalDeepLink(card: ApiEntityCard): string {
  const base = SYSTEM_BASE_URLS[card.system].replace(/\/+$/, "");
  const path = card.deep_link_path.startsWith("/")
    ? card.deep_link_path
    : `/${card.deep_link_path}`;
  return `${base}${path}`;
}

function getStatusToneClass(tone: ApiEntityCard["status_tone"]): string {
  switch (tone) {
    case "success":
      return "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300";
    case "warning":
      return "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-300";
    case "danger":
      return "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-300";
    case "info":
      return "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/25 dark:bg-blue-500/10 dark:text-blue-300";
    default:
      return "border-gray-200 bg-gray-100 text-gray-700 dark:border-white/12 dark:bg-white/[0.06] dark:text-white/75";
  }
}

function SystemGlyph({ system }: { system: ApiEntityCard["system"] }) {
  if (system === "OMS") return <FiShoppingBag className="h-3.5 w-3.5" />;
  if (system === "SFA") return <FiPackage className="h-3.5 w-3.5" />;
  return <FiFileText className="h-3.5 w-3.5" />;
}

/**
 * Bot Handoff Card — Signature 5-Prototype collaboration card with real 3D avatar
 * and one-click context transfer to the target specialist Prototype.
 */
export function BotHandoffCardView({
  card,
  isDark,
  disabled = false,
  onHandoff,
}: {
  card: ApiBotHandoffCard;
  isDark: boolean;
  disabled?: boolean;
  onHandoff: (card: ApiBotHandoffCard) => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const avatarSrc = `/ai-bots/${card.target_bot_id}-${isDark ? "dark" : "pastel"}.png`;
  const initials = card.target_display_name.replace("Prototype-", "P");

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className="flex flex-col gap-3 rounded-xl border border-[#DDE3EA] bg-[#F8FAFD] p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-white/12 dark:bg-[#1B1C1E]"
    >
      <div className="flex min-w-0 items-start gap-3 sm:items-center">
        <div
          className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-black/10 dark:border-white/15"
          style={{ backgroundColor: `${card.target_theme_color}22` }}
        >
          {!imgFailed ? (
            <img
              src={avatarSrc}
              alt={card.target_display_name}
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div
              className="flex h-full w-full items-center justify-center font-mono text-xs font-semibold text-white"
              style={{ backgroundColor: card.target_theme_color }}
            >
              {initials}
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-[13px] font-semibold text-[#1F1F1F] dark:text-white">
              {card.target_display_name}
            </span>
            <span className="text-[11.5px] text-[#5F6368] dark:text-white/50">
              {card.target_specialty}
            </span>
          </div>
          <p className="mt-0.5 text-[12px] leading-relaxed text-[#444746] dark:text-[#C4C7C5]">
            {card.reason}
          </p>
        </div>
      </div>

      <button
        type="button"
        disabled={disabled}
        onClick={() => onHandoff(card)}
        className="dark:bg-primary dark:hover:bg-primary/85 inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#1F1F1F] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-black active:scale-[0.98] disabled:opacity-45 dark:text-black"
      >
        <span>{card.cta_label}</span>
        <FiArrowRight className="h-3.5 w-3.5" />
      </button>
    </motion.div>
  );
}

/**
 * Quick-Inspect Slide-over Drawer when clicking an Entity Card inside AI Playground.
 */
function EntityQuickInspectDrawer({
  card,
  onClose,
}: {
  card: ApiEntityCard | null;
  onClose: () => void;
}) {
  const [copiedKey, setCopiedKey] = useState<"code" | "link" | null>(null);

  const copyText = (key: "code" | "link", text: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((curr) => (curr === key ? null : curr));
    }, 1500);
  };

  return (
    <ResizableDrawer
      open={Boolean(card)}
      onClose={onClose}
      ariaLabel="Chi tiết chứng từ"
      defaultWidth={480}
      minWidth={380}
      storageKey="chat-entity"
    >
      {card ? (
        <>
            <header className="flex items-start justify-between gap-3 border-b border-gray-200 px-5 py-4 dark:border-white/10">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-white/50">
                  <SystemGlyph system={card.system} />
                  <span>{SYSTEM_META[card.system].name}</span>
                  <span>·</span>
                  <span className="font-mono">#{card.code}</span>
                </div>
                <h2 className="mt-1 truncate text-sm font-semibold text-gray-900 dark:text-white">
                  {card.title}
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

            <div className="flex-1 overflow-y-auto px-5 py-5">
              {/* Primary action row */}
              <div className="mb-5 flex items-center gap-2">
                <a
                  href={resolveExternalDeepLink(card)}
                  target="_blank"
                  rel="noreferrer"
                  className="dark:bg-primary dark:hover:bg-primary/85 inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-black px-3.5 py-2 text-xs font-medium text-white transition hover:bg-black/85 dark:text-black"
                >
                  <span>{SYSTEM_META[card.system].actionLabel}</span>
                  <FiExternalLink className="h-3.5 w-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => copyText("code", card.code)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-medium text-gray-800 transition hover:border-black dark:border-white/15 dark:bg-white/[0.03] dark:text-white/85 dark:hover:border-white/35"
                >
                  {copiedKey === "code" ? (
                    <FiCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <FiCopy className="h-3.5 w-3.5" />
                  )}
                  <span>Sao chép mã</span>
                </button>
              </div>

              {/* Amount & Status summary strip */}
              <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-gray-200 bg-gray-50/70 px-4 py-3.5 dark:border-white/10 dark:bg-white/[0.03]">
                <div>
                  <p className="text-[11px] text-gray-500 dark:text-white/45">
                    Giá trị chứng từ
                  </p>
                  <p className="mt-0.5 font-mono text-base font-semibold text-gray-900 tabular-nums dark:text-white">
                    {card.amount_formatted}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${getStatusToneClass(card.status_tone)}`}
                  >
                    {card.status_label}
                  </span>
                  {card.extra_badge ? (
                    <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                      {card.extra_badge}
                    </span>
                  ) : null}
                </div>
              </div>

              {/* Detail fields */}
              <section className="space-y-2.5 border-b border-gray-200 pb-5 text-xs dark:border-white/10">
                <div className="flex items-start justify-between gap-4">
                  <span className="shrink-0 text-gray-500 dark:text-white/45">Đơn vị / Đối tượng</span>
                  <span className="text-right font-medium text-gray-900 dark:text-white">
                    {card.subtitle}
                  </span>
                </div>
                {card.created_at ? (
                  <div className="flex items-start justify-between gap-4">
                    <span className="shrink-0 text-gray-500 dark:text-white/45">Thời gian tạo</span>
                    <span className="font-mono text-right text-gray-800 dark:text-white/85">
                      {card.created_at}
                    </span>
                  </div>
                ) : null}
                {card.meta_rows.map((row) => (
                  <div
                    key={row.label}
                    className="flex items-start justify-between gap-4"
                  >
                    <span className="shrink-0 text-gray-500 dark:text-white/45">
                      {row.label}
                    </span>
                    <span className="text-right font-medium text-gray-800 dark:text-white/85">
                      {row.value}
                    </span>
                  </div>
                ))}
              </section>

              {/* Line Items (for OMS / SFA orders) */}
              {card.line_items.length > 0 ? (
                <section className="border-b border-gray-200 py-5 dark:border-white/10">
                  <h3 className="mb-3 text-xs font-semibold text-gray-900 dark:text-white">
                    Sản phẩm trong đơn ({card.total_items_count ?? card.line_items.length})
                  </h3>
                  <div className="divide-y divide-gray-200 rounded-xl border border-gray-200 dark:divide-white/[0.08] dark:border-white/10">
                    {card.line_items.map((item, idx) => (
                      <div
                        key={`${item.sku || item.name}-${idx}`}
                        className="flex items-start justify-between gap-3 px-3.5 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-gray-900 dark:text-white">
                            {item.name}
                          </p>
                          {item.sku ? (
                            <p className="mt-0.5 font-mono text-[11px] text-gray-500 dark:text-white/45">
                              SKU {item.sku}
                            </p>
                          ) : null}
                        </div>
                        <span className="shrink-0 font-mono font-semibold text-gray-900 tabular-nums dark:text-white">
                          ×{item.qty}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}

              {/* Deep-link route preview */}
              <section className="pt-5 text-xs">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-gray-500 dark:text-white/45">
                    Đường dẫn Deep-link
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText("link", resolveExternalDeepLink(card))}
                    className="text-[11px] font-medium text-gray-700 hover:text-black dark:text-white/70 dark:hover:text-white"
                  >
                    {copiedKey === "link" ? "Đã sao chép" : "Sao chép link"}
                  </button>
                </div>
                <div className="truncate rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 font-mono text-[11px] text-gray-700 dark:border-white/10 dark:bg-white/[0.03] dark:text-white/70">
                  {card.deep_link_path}
                </div>
              </section>
            </div>
        </>
      ) : null}
    </ResizableDrawer>
  );
}

/**
 * Deep-link Entity Cards Strip (OMS Orders, SFA Orders, Office Expense Requests)
 * modeled directly on Picare Office's native chatEntityCardRegistry.tsx.
 */
export function DeepLinkEntityCardGrid({
  cards,
}: {
  cards: ApiEntityCard[];
}) {
  const [inspectingCard, setInspectingCard] = useState<ApiEntityCard | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  if (cards.length === 0) return null;

  const handleCopyCode = (e: React.MouseEvent, code: string) => {
    e.stopPropagation();
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedCode(code);
    window.setTimeout(() => {
      setCopiedCode((curr) => (curr === code ? null : curr));
    }, 1400);
  };

  return (
    <>
      <div
        className={`grid gap-3 pt-1 ${
          cards.length === 1 ? "grid-cols-1 max-w-[380px]" : "grid-cols-1 sm:grid-cols-2"
        }`}
      >
        {cards.map((card) => {
          const remainingItems = Math.max(
            0,
            (card.total_items_count ?? card.line_items.length) -
              card.line_items.length,
          );
          return (
            <motion.div
              key={`${card.system}-${card.entity_id}-${card.code}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
              onClick={() => setInspectingCard(card)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setInspectingCard(card);
                }
              }}
              className="group flex cursor-pointer flex-col justify-between rounded-xl border border-[#DDE3EA] bg-[#F8FAFD] p-3.5 text-left transition hover:border-[#9AA0A6] hover:bg-white dark:border-white/12 dark:bg-[#1B1C1E] dark:hover:border-white/25 dark:hover:bg-[#202124]"
            >
              <div>
                {/* Top code + status row */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-1.5 font-mono text-[11.5px] text-[#5F6368] dark:text-[#9AA0A6]">
                    <SystemGlyph system={card.system} />
                    <span>{card.system}</span>
                    <span>·</span>
                    <span className="truncate font-medium text-[#1F1F1F] dark:text-[#E3E3E3]">
                      #{card.code}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => handleCopyCode(e, card.code)}
                      title="Sao chép mã"
                      aria-label={`Sao chép mã ${card.code}`}
                      className="rounded p-0.5 text-[#8E918F] opacity-0 transition group-hover:opacity-100 hover:text-[#1F1F1F] dark:hover:text-white"
                    >
                      {copiedCode === card.code ? (
                        <FiCheck className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <FiCopy className="h-3 w-3" />
                      )}
                    </button>
                  </div>

                  <span
                    className={`shrink-0 rounded-md border px-2 py-0.5 text-[10.5px] font-medium ${getStatusToneClass(card.status_tone)}`}
                  >
                    {card.status_label}
                  </span>
                </div>

                {/* Title & Subtitle */}
                <p className="mt-2 line-clamp-1 text-[13px] font-semibold text-[#1F1F1F] dark:text-white">
                  {card.title}
                </p>
                <div className="mt-0.5 flex items-center justify-between gap-2 text-[11.5px] text-[#5F6368] dark:text-[#9AA0A6]">
                  <span className="truncate">{card.subtitle}</span>
                  {card.extra_badge ? (
                    <span className="shrink-0 font-medium text-amber-600 dark:text-amber-400">
                      {card.extra_badge}
                    </span>
                  ) : null}
                </div>

                {/* Compact Line Items (OMS / SFA) */}
                {card.line_items.length > 0 ? (
                  <div className="mt-2.5 divide-y divide-[#E3E7ED] border-t border-[#E3E7ED] pt-2 dark:divide-white/[0.07] dark:border-white/[0.08]">
                    {card.line_items.slice(0, 2).map((item, idx) => (
                      <div
                        key={`${item.sku || item.name}-${idx}`}
                        className="flex items-center justify-between gap-2 py-1 text-[11.5px] first:pt-0 last:pb-0"
                      >
                        <span className="truncate text-[#444746] dark:text-[#C4C7C5]">
                          {item.name}
                        </span>
                        <span className="shrink-0 font-mono font-medium text-[#1F1F1F] tabular-nums dark:text-white">
                          ×{item.qty}
                        </span>
                      </div>
                    ))}
                    {remainingItems > 0 ? (
                      <p className="pt-1 text-[10.5px] text-[#747775] dark:text-white/40">
                        +{remainingItems} sản phẩm khác
                      </p>
                    ) : null}
                  </div>
                ) : null}

                {/* Key Metadata & Total Amount */}
                <div className="mt-2.5 space-y-1 border-t border-[#E3E7ED] pt-2.5 text-[11.5px] dark:border-white/[0.08]">
                  {card.meta_rows.slice(0, 2).map((row) => (
                    <div
                      key={row.label}
                      className="flex items-center justify-between gap-3"
                    >
                      <span className="shrink-0 text-[#5F6368] dark:text-[#9AA0A6]">
                        {row.label}
                      </span>
                      <span className="truncate text-right font-medium text-[#1F1F1F] dark:text-[#E3E3E3]">
                        {row.value}
                      </span>
                    </div>
                  ))}
                  <div className="flex items-baseline justify-between gap-3 pt-0.5">
                    <span className="shrink-0 text-[#5F6368] dark:text-[#9AA0A6]">
                      Giá trị
                    </span>
                    <span className="font-mono text-[13px] font-semibold text-[#1F1F1F] tabular-nums dark:text-white">
                      {card.amount_formatted}
                    </span>
                  </div>
                </div>
              </div>

              {/* Footer Action Bar */}
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setInspectingCard(card);
                  }}
                  className="flex-1 rounded-lg border border-[#DDE3EA] bg-white px-2.5 py-1.5 text-center text-[11.5px] font-medium text-[#1F1F1F] transition hover:border-[#9AA0A6] dark:border-white/12 dark:bg-white/[0.04] dark:text-[#E3E3E3] dark:hover:bg-white/[0.08]"
                >
                  Xem nhanh
                </button>
                <a
                  href={resolveExternalDeepLink(card)}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="dark:bg-primary dark:hover:bg-primary/85 inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#1F1F1F] px-2.5 py-1.5 text-[11.5px] font-medium text-white transition hover:bg-black dark:text-black"
                >
                  <span>{SYSTEM_META[card.system].actionLabel}</span>
                  <FiExternalLink className="h-3 w-3" />
                </a>
              </div>
            </motion.div>
          );
        })}
      </div>

      <EntityQuickInspectDrawer
        card={inspectingCard}
        onClose={() => setInspectingCard(null)}
      />
    </>
  );
}
