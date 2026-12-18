import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { FiCheck, FiChevronDown } from "react-icons/fi";

export interface AiSelectOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface AiCustomSelectProps {
  value: string;
  options: AiSelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  ariaLabel?: string;
  /** Visual preset: "field" for form/toolbar selects, "ghost" for compact inline sidebar controls */
  variant?: "field" | "ghost";
  /** Render trigger and option labels in monospace font (useful for model routes) */
  mono?: boolean;
  /** Horizontal alignment of the popup menu relative to the trigger */
  menuAlign?: "left" | "right";
  /** Minimum width (px) of the popup menu so long labels remain legible even on narrow triggers */
  menuMinWidth?: number;
  /** Maximum width (px) of the popup menu */
  menuMaxWidth?: number;
  /** Class applied to the outer wrapper (e.g. grid col-span, width constraints) */
  className?: string;
  /** Class applied to the trigger button (e.g. h-8.5, h-9, h-9.5, bg overrides) */
  triggerClassName?: string;
}

interface MenuCoords {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  maxHeight: number;
  placement: "bottom" | "top";
}

const VIEWPORT_PADDING = 10;
const MENU_GAP = 6;
const MAX_MENU_HEIGHT = 260;

export default function AiCustomSelect({
  value,
  options,
  onChange,
  placeholder = "Chọn...",
  disabled = false,
  ariaLabel,
  variant = "field",
  mono = false,
  menuAlign = "left",
  menuMinWidth,
  menuMaxWidth = 380,
  className = "",
  triggerClassName = "",
}: AiCustomSelectProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<MenuCoords | null>(null);
  const [highlightedIdx, setHighlightedIdx] = useState<number>(-1);

  const listboxId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selectedIndex = useMemo(
    () => options.findIndex((o) => o.value === value),
    [options, value],
  );
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : undefined;

  const updateCoords = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const desiredMin = Math.max(rect.width, menuMinWidth ?? 0);
    const maxAllowedWidth = Math.max(160, Math.min(menuMaxWidth, vw - VIEWPORT_PADDING * 2));
    const width = Math.min(Math.max(rect.width, desiredMin), maxAllowedWidth);

    let left = menuAlign === "right" ? rect.right - width : rect.left;
    if (left + width > vw - VIEWPORT_PADDING) {
      left = vw - VIEWPORT_PADDING - width;
    }
    if (left < VIEWPORT_PADDING) {
      left = VIEWPORT_PADDING;
    }

    const spaceBelow = vh - rect.bottom - VIEWPORT_PADDING - MENU_GAP;
    const spaceAbove = rect.top - VIEWPORT_PADDING - MENU_GAP;
    const estimatedHeight = Math.min(MAX_MENU_HEIGHT, options.length * 36 + 12);

    const openUpward = spaceBelow < Math.min(estimatedHeight, 160) && spaceAbove > spaceBelow;
    const availableSpace = openUpward ? spaceAbove : spaceBelow;
    const maxHeight = Math.max(110, Math.min(MAX_MENU_HEIGHT, availableSpace));

    setCoords({
      ...(openUpward
        ? { bottom: Math.max(VIEWPORT_PADDING, vh - rect.top + MENU_GAP) }
        : { top: rect.bottom + MENU_GAP }),
      left,
      width,
      maxHeight,
      placement: openUpward ? "top" : "bottom",
    });
  }, [menuAlign, menuMaxWidth, menuMinWidth, options.length]);

  useLayoutEffect(() => {
    if (!open) return;
    updateCoords();
  }, [open, updateCoords]);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const onScroll = (e: Event) => {
      const target = e.target as Node | null;
      if (target && menuRef.current?.contains(target)) {
        return;
      }
      updateCoords();
    };

    const onResize = () => updateCoords();

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onResize);

    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);
    };
  }, [open, updateCoords]);

  const moveHighlight = (delta: 1 | -1) => {
    if (options.length === 0) return;
    let next = highlightedIdx;
    for (let step = 0; step < options.length; step++) {
      next = (next + delta + options.length) % options.length;
      if (!options[next]?.disabled) {
        setHighlightedIdx(next);
        return;
      }
    }
  };

  const handleOpenToggle = () => {
    if (disabled) return;
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        setHighlightedIdx(selectedIndex >= 0 ? selectedIndex : 0);
      }
      return next;
    });
  };

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) {
        setHighlightedIdx(selectedIndex >= 0 ? selectedIndex : 0);
        setOpen(true);
      } else {
        moveHighlight(1);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        setHighlightedIdx(selectedIndex >= 0 ? selectedIndex : options.length - 1);
        setOpen(true);
      } else {
        moveHighlight(-1);
      }
    } else if (e.key === "Enter" || e.key === " ") {
      if (open && highlightedIdx >= 0 && options[highlightedIdx] && !options[highlightedIdx].disabled) {
        e.preventDefault();
        onChange(options[highlightedIdx].value);
        setOpen(false);
      }
    } else if (e.key === "Home" && open) {
      e.preventDefault();
      const firstEnabled = options.findIndex((o) => !o.disabled);
      if (firstEnabled >= 0) setHighlightedIdx(firstEnabled);
    } else if (e.key === "End" && open) {
      e.preventDefault();
      for (let i = options.length - 1; i >= 0; i--) {
        if (!options[i].disabled) {
          setHighlightedIdx(i);
          break;
        }
      }
    }
  };

  const handleSelectOption = (opt: AiSelectOption) => {
    if (opt.disabled) return;
    onChange(opt.value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const baseTriggerClasses =
    variant === "ghost"
      ? `inline-flex items-center justify-end gap-1 rounded-md px-1.5 py-0.5 text-[11.5px] transition focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 ${
          open
            ? "bg-black/[0.06] text-[#1F1F1F] dark:bg-white/[0.1] dark:text-white"
            : "bg-transparent text-[#5F6368] hover:bg-black/[0.04] hover:text-[#1F1F1F] dark:text-white/55 dark:hover:bg-white/[0.07] dark:hover:text-white"
        }`
      : `flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 ${
          open
            ? "border-black bg-white text-gray-900 ring-2 ring-black/5 dark:border-white/35 dark:bg-[#141418] dark:text-white dark:ring-white/10"
            : "border-gray-200 bg-white text-gray-900 hover:border-gray-300 dark:border-white/12 dark:bg-[#111114] dark:text-white dark:hover:border-white/22"
        }`;

  return (
    <div className={`relative ${variant === "field" ? "w-full" : "inline-flex max-w-full"} ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={handleOpenToggle}
        onKeyDown={handleTriggerKeyDown}
        className={`${baseTriggerClasses} ${mono ? "font-mono" : ""} ${triggerClassName}`}
      >
        <span
          className={`min-w-0 truncate ${
            selectedOption
              ? ""
              : "text-gray-400 dark:text-white/40"
          }`}
        >
          {selectedOption?.label ?? placeholder}
        </span>
        <FiChevronDown
          className={`shrink-0 transition-transform duration-150 ${
            variant === "ghost"
              ? "h-3 w-3 opacity-65"
              : "h-3.5 w-3.5 text-gray-400 dark:text-white/45"
          } ${open ? "rotate-180" : ""}`}
        />
      </button>

      {typeof document !== "undefined"
        ? createPortal(
            <AnimatePresence>
              {open && coords ? (
                <motion.div
                  ref={menuRef}
                  id={listboxId}
                  role="listbox"
                  aria-label={ariaLabel}
                  initial={{
                    opacity: 0,
                    y: coords.placement === "top" ? 4 : -4,
                    scale: 0.985,
                  }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{
                    opacity: 0,
                    y: coords.placement === "top" ? 3 : -3,
                    scale: 0.985,
                  }}
                  transition={{ duration: 0.13, ease: [0.22, 1, 0.36, 1] }}
                  style={{
                    position: "fixed",
                    top: coords.top,
                    bottom: coords.bottom,
                    left: coords.left,
                    width: coords.width,
                  }}
                  className="z-[160] overflow-hidden rounded-xl border border-gray-200/95 bg-white/98 p-1 shadow-[0_14px_38px_-10px_rgba(15,23,42,0.18),0_2px_8px_rgba(15,23,42,0.06)] backdrop-blur-xl dark:border-white/14 dark:bg-[#1B1C20]/98 dark:shadow-[0_18px_46px_-10px_rgba(0,0,0,0.75)]"
                >
                  <div
                    style={{ maxHeight: coords.maxHeight }}
                    className="overflow-y-auto overscroll-contain"
                  >
                    {options.length === 0 ? (
                      <div className="px-3 py-2.5 text-center text-xs text-gray-400 dark:text-white/40">
                        Không có lựa chọn
                      </div>
                    ) : (
                      options.map((opt, idx) => {
                        const isSelected = opt.value === value;
                        const isHighlighted = idx === highlightedIdx;
                        return (
                          <button
                            key={`${opt.value}-${idx}`}
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            disabled={opt.disabled}
                            onMouseEnter={() => {
                              if (!opt.disabled) setHighlightedIdx(idx);
                            }}
                            onClick={() => handleSelectOption(opt)}
                            className={`flex w-full items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                              mono ? "font-mono text-[11.5px]" : ""
                            } ${
                              isSelected
                                ? "bg-gray-100 font-medium text-gray-950 dark:bg-white/[0.11] dark:text-white"
                                : isHighlighted
                                  ? "bg-gray-50 text-gray-900 dark:bg-white/[0.06] dark:text-white"
                                  : "text-gray-700 hover:bg-gray-50 hover:text-gray-950 dark:text-white/75 dark:hover:bg-white/[0.06] dark:hover:text-white"
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="truncate leading-snug">
                                {opt.label}
                              </div>
                              {opt.description ? (
                                <div className="mt-0.5 line-clamp-2 font-sans text-[11px] font-normal text-gray-500 dark:text-white/45">
                                  {opt.description}
                                </div>
                              ) : null}
                            </div>
                            {isSelected ? (
                              <FiCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gray-900 dark:text-white" />
                            ) : null}
                          </button>
                        );
                      })
                    )}
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>,
            document.body,
          )
        : null}
    </div>
  );
}
