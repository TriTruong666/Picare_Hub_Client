import { useEffect, useRef } from "react";

interface AsciiPiLogoBackgroundProps {
  isDark: boolean;
}

const GLYPHS = [" ", ".", ":", "-", "+", "*", "x", "z", "Z", "%", "#"];

/**
 * Signed distance to the rounded "C" chest mark from pibot-welcome-3d.jpg.
 * Negative = inside stroke, 0 = boundary, positive = outside.
 */
function sdfRoundedC(nx: number, ny: number): number {
  const rMid = 0.78;
  const rCap = 0.215;
  const openHalfAngle = 0.74; // ~42 deg opening facing right (+X)

  const angle = Math.atan2(ny, nx);
  const absAngle = Math.abs(angle);
  const dist = Math.hypot(nx, ny);

  if (absAngle >= openHalfAngle) {
    return Math.abs(dist - rMid) - rCap;
  }

  const capX = rMid * Math.cos(openHalfAngle);
  const capY = rMid * Math.sin(openHalfAngle);
  const dTop = Math.hypot(nx - capX, ny - capY) - rCap;
  const dBot = Math.hypot(nx - capX, ny + capY) - rCap;
  return Math.min(dTop, dBot);
}

/**
 * Smooth implicit heart centered inside the "C" cavity (matching pibot-welcome-3d.jpg).
 * Negative = inside heart.
 */
function heartField(nx: number, ny: number): number {
  const scale = 0.27;
  const u = (nx - 0.04) / scale;
  const v = -(ny + 0.01) / scale + 0.14;
  const base = u * u + v * v - 1;
  return base * base * base - u * u * v * v * v;
}

export default function AsciiPiLogoBackground({
  isDark,
}: AsciiPiLogoBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      width = parent.clientWidth;
      height = parent.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    resize();
    const observer = new ResizeObserver(resize);
    if (canvas.parentElement) observer.observe(canvas.parentElement);

    const drawFrame = (nowMs: number) => {
      const t = prefersReducedMotion ? 0 : nowMs * 0.001;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const cell = 15;
      const cols = Math.ceil(width / cell);
      const rows = Math.ceil(height / cell);

      // 1. Ultra-subtle architectural graph grid (matching "Ask the pond.")
      ctx.strokeStyle = isDark
        ? "rgba(255, 255, 255, 0.036)"
        : "rgba(15, 23, 42, 0.042)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x <= width; x += cell) {
        const px = x + 0.5;
        ctx.moveTo(px, 0);
        ctx.lineTo(px, height);
      }
      for (let y = 0; y <= height; y += cell) {
        const py = y + 0.5;
        ctx.moveTo(0, py);
        ctx.lineTo(width, py);
      }
      ctx.stroke();

      // 2. Centered ASCII cell-grid mosaic of the PiBot chest logo (Emerald C + Pink Heart)
      const cx = width * 0.5;
      const cy = height * 0.48;
      const minDim = Math.min(width, height);
      const breath = 1 + Math.sin(t * 0.85) * 0.018;
      const logoRadius = Math.max(150, Math.min(250, minDim * 0.32)) * breath;

      // Very slight gentle float
      const driftX = Math.sin(t * 0.45) * 3.5;
      const driftY = Math.cos(t * 0.6) * 4.0;

      ctx.font = `500 10px "Google Sans Code", ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const startCol = Math.max(
        0,
        Math.floor((cx - logoRadius * 1.48) / cell),
      );
      const endCol = Math.min(
        cols,
        Math.ceil((cx + logoRadius * 1.48) / cell),
      );
      const startRow = Math.max(
        0,
        Math.floor((cy - logoRadius * 1.48) / cell),
      );
      const endRow = Math.min(
        rows,
        Math.ceil((cy + logoRadius * 1.48) / cell),
      );

      for (let row = startRow; row < endRow; row++) {
        const py = row * cell + cell * 0.5;
        const ny = (py - cy - driftY) / logoRadius;

        for (let col = startCol; col < endCol; col++) {
          const px = col * cell + cell * 0.5;
          const nx = (px - cx - driftX) / logoRadius;

          // Subtle organic wave ripple across grid cells
          const wave =
            Math.sin(col * 0.26 - t * 1.15 + row * 0.14) * 0.5 +
            Math.cos(row * 0.22 + t * 0.8 - col * 0.1) * 0.5;

          const dC = sdfRoundedC(nx, ny);
          const hVal = heartField(nx, ny);

          let kind: "c" | "heart" | "halo" | null = null;
          let strength = 0;

          if (hVal < 0.08) {
            kind = "heart";
            // Convert implicit value to smooth 0..1 intensity
            const core = Math.max(0, Math.min(1, (0.08 - hVal) / 0.55));
            const heartPulse = 0.08 * Math.sin(t * 1.7 + 0.6);
            strength = Math.max(0.18, Math.min(1, core * 0.85 + 0.15 + wave * 0.1 + heartPulse));
          } else if (dC < 0.06) {
            kind = "c";
            const core = Math.max(0, Math.min(1, (0.06 - dC) / 0.24));
            strength = Math.max(0.15, Math.min(1, core * 0.82 + 0.12 + wave * 0.12));
          } else if (dC < 0.34) {
            // Delicate scattered outer ripple cells (like koi edge pixels in "Ask the pond.")
            const hash = Math.sin(col * 12.9898 + row * 78.233) * 43758.5453;
            const rand = hash - Math.floor(hash);
            const falloff = 1 - (dC - 0.06) / 0.28;
            if (rand < falloff * 0.32 + wave * 0.04) {
              kind = "halo";
              strength = Math.max(0.08, falloff * 0.42 + wave * 0.06);
            }
          }

          if (!kind || strength <= 0.06) continue;

          // Map strength to ASCII glyph index
          const glyphIndex = Math.max(
            1,
            Math.min(
              GLYPHS.length - 1,
              Math.floor(strength * (GLYPHS.length - 1)),
            ),
          );
          const glyph = GLYPHS[glyphIndex];

          const tileX = col * cell + 1;
          const tileY = row * cell + 1;
          const tileSize = cell - 2;

          if (kind === "c") {
            // Emerald-teal palette directly sampled from pibot-welcome-3d.jpg chest "C"
            const bgAlpha = isDark
              ? strength * 0.28
              : strength * 0.26;
            const fgAlpha = isDark
              ? 0.28 + strength * 0.58
              : 0.26 + strength * 0.56;
            ctx.fillStyle = isDark
              ? `rgba(46, 178, 133, ${bgAlpha.toFixed(3)})`
              : `rgba(43, 158, 118, ${bgAlpha.toFixed(3)})`;
            ctx.fillRect(tileX, tileY, tileSize, tileSize);

            ctx.fillStyle = isDark
              ? `rgba(110, 231, 183, ${fgAlpha.toFixed(3)})`
              : `rgba(21, 108, 79, ${fgAlpha.toFixed(3)})`;
            ctx.fillText(glyph, px, py + 0.5);
          } else if (kind === "heart") {
            // Soft rose-pink heart sampled from pibot-welcome-3d.jpg
            const bgAlpha = isDark
              ? strength * 0.34
              : strength * 0.32;
            const fgAlpha = isDark
              ? 0.35 + strength * 0.55
              : 0.32 + strength * 0.56;
            ctx.fillStyle = isDark
              ? `rgba(236, 123, 163, ${bgAlpha.toFixed(3)})`
              : `rgba(232, 114, 156, ${bgAlpha.toFixed(3)})`;
            ctx.fillRect(tileX, tileY, tileSize, tileSize);

            ctx.fillStyle = isDark
              ? `rgba(251, 207, 232, ${fgAlpha.toFixed(3)})`
              : `rgba(173, 52, 98, ${fgAlpha.toFixed(3)})`;
            ctx.fillText(glyph, px, py + 0.5);
          } else {
            // Quiet neutral edge pixels
            const bgAlpha = isDark ? strength * 0.14 : strength * 0.13;
            const fgAlpha = isDark ? strength * 0.38 : strength * 0.34;
            ctx.fillStyle = isDark
              ? `rgba(255, 255, 255, ${bgAlpha.toFixed(3)})`
              : `rgba(100, 116, 139, ${bgAlpha.toFixed(3)})`;
            ctx.fillRect(tileX, tileY, tileSize, tileSize);

            ctx.fillStyle = isDark
              ? `rgba(255, 255, 255, ${fgAlpha.toFixed(3)})`
              : `rgba(71, 85, 105, ${fgAlpha.toFixed(3)})`;
            ctx.fillText(glyph, px, py + 0.5);
          }
        }
      }

      if (!prefersReducedMotion) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    rafId = window.requestAnimationFrame(drawFrame);

    return () => {
      observer.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isDark]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
      {/* Subtle radial clarity veil behind the central prompt for crisp readability */}
      <div
        className="absolute inset-0"
        style={{
          background: isDark
            ? "radial-gradient(ellipse 46% 32% at 50% 48%, rgba(19,19,20,0.68) 0%, rgba(19,19,20,0.22) 55%, rgba(19,19,20,0) 100%)"
            : "radial-gradient(ellipse 46% 32% at 50% 48%, rgba(255,255,255,0.72) 0%, rgba(255,255,255,0.24) 55%, rgba(255,255,255,0) 100%)",
        }}
      />
    </div>
  );
}
