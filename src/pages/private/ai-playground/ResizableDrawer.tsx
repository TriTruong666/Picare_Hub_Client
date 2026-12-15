import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
} from "framer-motion";

const STORAGE_PREFIX = "picare_ai_drawer_w:";

function readStoredWidth(
  storageKey: string | undefined,
  defaultWidth: number,
  minWidth: number,
  maxWidth: number,
): number {
  if (typeof window === "undefined") return defaultWidth;
  const maxAllowed = Math.max(minWidth, Math.min(maxWidth, window.innerWidth - 48));
  if (!storageKey) return Math.min(defaultWidth, maxAllowed);
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${storageKey}`);
    const parsed = raw ? Number(raw) : Number.NaN;
    if (Number.isFinite(parsed) && parsed >= minWidth) {
      return Math.max(minWidth, Math.min(parsed, maxAllowed));
    }
  } catch {
    // Ignore storage read errors in restricted environments
  }
  return Math.max(minWidth, Math.min(defaultWidth, maxAllowed));
}

export interface ResizableDrawerProps {
  open: boolean;
  onClose: () => void;
  ariaLabel: string;
  /** Default desktop width in pixels */
  defaultWidth?: number;
  /** Minimum draggable width in pixels */
  minWidth?: number;
  /** Maximum draggable width in pixels */
  maxWidth?: number;
  /** Optional localStorage key suffix to remember user's preferred width */
  storageKey?: string;
  children: ReactNode;
}

/**
 * Smooth 60fps/120fps right-side slide-over drawer with a tactile left-edge drag handle.
 *
 * Uses a Framer Motion `MotionValue` updated directly via `requestAnimationFrame` during
 * pointer drags (zero React re-renders per frame) and spring physics for open/close,
 * double-click expand/reset, and keyboard step resizing.
 */
export function ResizableDrawer({
  open,
  onClose,
  ariaLabel,
  defaultWidth = 560,
  minWidth = 380,
  maxWidth = 1280,
  storageKey,
  children,
}: ResizableDrawerProps) {
  const [isDragging, setIsDragging] = useState(false);

  const widthMv = useMotionValue<number>(
    readStoredWidth(storageKey, defaultWidth, minWidth, maxWidth),
  );
  const badgeTextRef = useRef<HTMLSpanElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const animStopRef = useRef<(() => void) | null>(null);

  const clampWidth = useCallback(
    (candidate: number): number => {
      if (typeof window === "undefined") return candidate;
      const viewportCap = Math.max(minWidth, Math.min(maxWidth, window.innerWidth - 48));
      return Math.round(Math.max(minWidth, Math.min(candidate, viewportCap)));
    },
    [minWidth, maxWidth],
  );

  const persistWidth = useCallback(
    (px: number) => {
      if (!storageKey || typeof window === "undefined") return;
      try {
        window.localStorage.setItem(`${STORAGE_PREFIX}${storageKey}`, String(Math.round(px)));
      } catch {
        // Ignore storage write errors
      }
    },
    [storageKey],
  );

  const springToWidth = useCallback(
    (target: number) => {
      animStopRef.current?.();
      const clamped = clampWidth(target);
      const controls = animate(widthMv, clamped, {
        type: "spring",
        stiffness: 380,
        damping: 34,
        mass: 0.7,
      });
      animStopRef.current = () => controls.stop();
      if (badgeTextRef.current) {
        badgeTextRef.current.textContent = `${clamped}px`;
      }
      persistWidth(clamped);
    },
    [clampWidth, persistWidth, widthMv],
  );

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  // Keep width clamped smoothly if the browser window resizes
  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    const onResize = () => {
      const curr = widthMv.get();
      const clamped = clampWidth(curr);
      if (clamped !== curr) {
        widthMv.set(clamped);
      }
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [open, clampWidth, widthMv]);

  // Clean up any pending animation frame or spring on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      animStopRef.current?.();
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Only primary mouse button or touch/pen
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();

    animStopRef.current?.();
    const startX = e.clientX;
    const startWidth = widthMv.get();
    let latestWidth = startWidth;

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Some synthetic environments don't support pointer capture
    }

    setIsDragging(true);
    const prevCursor = document.body.style.cursor;
    const prevUserSelect = document.body.style.userSelect;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    if (badgeTextRef.current) {
      badgeTextRef.current.textContent = `${Math.round(startWidth)}px`;
    }

    const onPointerMove = (moveEv: PointerEvent) => {
      // Dragging left (smaller clientX) expands the right-anchored drawer
      const deltaX = startX - moveEv.clientX;
      latestWidth = clampWidth(startWidth + deltaX);

      if (rafRef.current === null) {
        rafRef.current = window.requestAnimationFrame(() => {
          rafRef.current = null;
          widthMv.set(latestWidth);
          if (badgeTextRef.current) {
            badgeTextRef.current.textContent = `${latestWidth}px`;
          }
        });
      }
    };

    const finishDrag = () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", finishDrag);
      window.removeEventListener("pointercancel", finishDrag);

      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      widthMv.set(latestWidth);
      persistWidth(latestWidth);

      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevUserSelect;
      setIsDragging(false);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", finishDrag);
    window.addEventListener("pointercancel", finishDrag);
  };

  const handleDoubleClick = () => {
    const curr = widthMv.get();
    const safeDefault = clampWidth(defaultWidth);
    const wideTarget = clampWidth(
      Math.max(safeDefault + 240, Math.round(window.innerWidth * 0.74)),
    );
    // Toggle smoothly between default width and wide reading mode
    if (Math.abs(curr - safeDefault) <= 36 && wideTarget > safeDefault + 40) {
      springToWidth(wideTarget);
    } else {
      springToWidth(safeDefault);
    }
  };

  const handleHandleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      springToWidth(widthMv.get() + 56);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      springToWidth(widthMv.get() - 56);
    } else if (e.key === "Home") {
      e.preventDefault();
      springToWidth(defaultWidth);
    }
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open ? (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={onClose}
            className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-[1.5px]"
          />

          <motion.aside
            aria-label={ariaLabel}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 340, damping: 34, mass: 0.85 }}
            style={{ width: widthMv }}
            className="fixed inset-y-0 right-0 z-[110] flex h-full max-w-[100vw] flex-col border-l border-gray-200 bg-white shadow-2xl will-change-transform dark:border-white/10 dark:bg-[#0a0a0a]"
          >
            {/* Tactile Left-Edge Resize Handle (hidden on narrow mobile screens) */}
            <div
              role="separator"
              tabIndex={0}
              aria-orientation="vertical"
              aria-label="Kéo cạnh trái để mở rộng hoặc thu gọn ngăn kéo"
              title="Kéo để thay đổi độ rộng · Nhấp đúp để phóng rộng / đặt lại"
              onPointerDown={handlePointerDown}
              onDoubleClick={handleDoubleClick}
              onKeyDown={handleHandleKeyDown}
              className="group absolute inset-y-0 -left-2 z-30 hidden w-4 cursor-col-resize touch-none items-center justify-center focus:outline-none sm:flex"
            >
              {/* Full-height subtle accent rail */}
              <div
                className={`h-full w-[2px] transition-all duration-150 ${
                  isDragging
                    ? "bg-gray-900/75 dark:bg-primary"
                    : "bg-transparent group-hover:bg-gray-400/70 group-focus-visible:bg-gray-900 dark:group-hover:bg-white/30 dark:group-focus-visible:bg-primary"
                }`}
              />

              {/* Centered ergonomic grip pill */}
              <div
                className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border transition-all duration-150 ${
                  isDragging
                    ? "h-14 w-2 scale-y-105 border-gray-900 bg-gray-900 shadow-md dark:border-primary dark:bg-primary"
                    : "h-10 w-1.5 border-gray-300/90 bg-white/95 shadow-xs group-hover:h-12 group-hover:w-2 group-hover:border-gray-500 group-hover:bg-gray-100 dark:border-white/20 dark:bg-[#1a1a1f] dark:group-hover:border-white/45 dark:group-hover:bg-[#26262e]"
                }`}
              />

              {/* Live pixel-width HUD pill while actively resizing */}
              <AnimatePresence>
                {isDragging ? (
                  <motion.div
                    initial={{ opacity: 0, x: 6, scale: 0.94 }}
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    exit={{ opacity: 0, x: 4, scale: 0.94 }}
                    transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                    className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 rounded-lg border border-gray-900/15 bg-gray-900/90 px-2 py-1 font-mono text-[11px] font-medium whitespace-nowrap text-white shadow-lg backdrop-blur-md tabular-nums dark:border-white/15 dark:bg-white/95 dark:text-black"
                  >
                    <span ref={badgeTextRef}>{Math.round(widthMv.get())}px</span>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>

            {children}
          </motion.aside>
        </>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
