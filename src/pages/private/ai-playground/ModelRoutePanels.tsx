import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  FiActivity,
  FiAlertCircle,
  FiCheck,
  FiCheckCircle,
  FiCloud,
  FiCpu,
  FiKey,
  FiLink2,
  FiSave,
  FiX,
} from "react-icons/fi";
import {
  applyThinkingLevelToParams,
  extractRouteThinkingLevel,
  MODEL_CAPABILITY_LABELS,
  MODEL_PROVIDER_LABELS,
  THINKING_LEVEL_OPTIONS,
  type ApiModelRoute,
  type ApiModelRouteCreatePayload,
  type ApiModelRoutePatchPayload,
  type ApiRouteHealthResult,
  type ModelThinkingLevelOption,
} from "./aiApi";
import { ResizableDrawer } from "./ResizableDrawer";

function ModelRouteDrawerForm({
  route,
  allRoutes,
  health,
  isPinging,
  isSaving,
  onClose,
  onPing,
  onSave,
}: {
  route: ApiModelRoute;
  allRoutes: ApiModelRoute[];
  health?: ApiRouteHealthResult;
  isPinging: boolean;
  isSaving: boolean;
  onClose: () => void;
  onPing: (routeId: string) => void;
  onSave: (routeId: string, payload: ApiModelRoutePatchPayload) => Promise<void>;
}) {
  const [modelName, setModelName] = useState(route.model_name);
  const [baseUrl, setBaseUrl] = useState(route.base_url ?? "");
  const [secretEnvKey, setSecretEnvKey] = useState(route.secret_env_key ?? "");
  const [residencyPolicy, setResidencyPolicy] = useState<"cloud_allowed" | "local_only">(
    route.residency_policy === "local_only" ? "local_only" : "cloud_allowed",
  );
  const [fallbackRouteId, setFallbackRouteId] = useState<string>(
    route.fallback_route_id ?? "",
  );
  const [maxContextTokens, setMaxContextTokens] = useState(route.max_context_tokens);
  const [maxOutputTokens, setMaxOutputTokens] = useState(route.max_output_tokens);
  const [priceIn, setPriceIn] = useState(String(route.price_input_per_1m ?? 0));
  const [priceOut, setPriceOut] = useState(String(route.price_output_per_1m ?? 0));
  const [priceCached, setPriceCached] = useState(String(route.price_cached_per_1m ?? 0));
  const [thinkingLevel, setThinkingLevel] = useState<ModelThinkingLevelOption>(() =>
    extractRouteThinkingLevel(route),
  );
  const [isActive, setIsActive] = useState(route.is_active);

  const fallbackCandidates = allRoutes.filter(
    (r) => r.id !== route.id && r.capability === route.capability,
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const updatedParams =
      route.capability === "chat"
        ? applyThinkingLevelToParams(route.default_params, thinkingLevel)
        : { ...(route.default_params ?? {}) };

    await onSave(route.id, {
      model_name: modelName.trim(),
      base_url: baseUrl.trim() ? baseUrl.trim() : null,
      secret_env_key: secretEnvKey.trim() ? secretEnvKey.trim() : null,
      residency_policy: residencyPolicy,
      fallback_route_id: fallbackRouteId || null,
      max_context_tokens: Number(maxContextTokens) || 128000,
      max_output_tokens: Math.max(0, Number(maxOutputTokens) || 0),
      default_params: updatedParams,
      price_input_per_1m: Number(priceIn) || 0,
      price_output_per_1m: Number(priceOut) || 0,
      price_cached_per_1m: Number(priceCached) || 0,
      is_active: isActive,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 text-xs">
        {/* Status + Live Health Check Strip */}
        <section className="rounded-xl border border-gray-200 bg-gray-50/70 p-3.5 dark:border-white/10 dark:bg-white/[0.03]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FiKey
                className={`h-3.5 w-3.5 ${
                  route.has_secret_configured
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-amber-600 dark:text-amber-400"
                }`}
              />
              <span className="font-medium text-gray-800 dark:text-white/85">
                {route.has_secret_configured
                  ? `Biến môi trường ${route.secret_env_key || "mặc định"} đã cấu hình`
                  : route.secret_env_key
                    ? `Chưa có giá trị cho ${route.secret_env_key}`
                    : "Không yêu cầu API Key"}
              </span>
            </div>
            <button
              type="button"
              disabled={isPinging}
              onClick={() => onPing(route.id)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-2.5 py-1 text-xs font-medium text-gray-800 transition hover:border-black hover:text-black disabled:opacity-50 dark:border-white/15 dark:bg-[#111113] dark:text-white/85 dark:hover:border-white/35"
            >
              <FiActivity className={`h-3.5 w-3.5 ${isPinging ? "animate-spin" : ""}`} />
              <span>{isPinging ? "Đang ping..." : "Kiểm tra kết nối"}</span>
            </button>
          </div>

          {health ? (
            <div
              className={`mt-3 flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                health.ok
                  ? "border-emerald-200 bg-emerald-50/80 text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300"
                  : "border-rose-200 bg-rose-50/80 text-rose-800 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-300"
              }`}
            >
              {health.ok ? (
                <FiCheckCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              ) : (
                <FiAlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              )}
              <div className="min-w-0">
                <div className="font-medium">
                  {health.ok
                    ? `Kết nối thành công · ${health.latency_ms}ms`
                    : `Lỗi kết nối · ${health.latency_ms}ms`}
                </div>
                {health.detail ? (
                  <p className="mt-0.5 break-words opacity-85">{health.detail}</p>
                ) : null}
              </div>
            </div>
          ) : null}
        </section>

        {/* Active Toggle */}
        <div className="flex items-center justify-between rounded-xl border border-gray-200 px-3.5 py-3 dark:border-white/10">
          <div>
            <div className="font-medium text-gray-900 dark:text-white">
              Trạng thái kích hoạt
            </div>
            <p className="mt-0.5 text-[11px] text-gray-500 dark:text-white/45">
              Route đang bật mới được đưa vào chuỗi định tuyến & dự phòng
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={isActive}
            onClick={() => setIsActive((v) => !v)}
            className={`relative inline-flex h-5.5 w-10 shrink-0 items-center rounded-full transition ${
              isActive ? "bg-black dark:bg-primary" : "bg-gray-200 dark:bg-white/15"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition dark:bg-black ${
                isActive ? "translate-x-5" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        {/* Model & Endpoint Fields */}
        <div className="space-y-3.5">
          <label className="block space-y-1.5">
            <span className="font-medium text-gray-700 dark:text-white/75">
              Mã Model (model_name)
            </span>
            <input
              type="text"
              required
              value={modelName}
              onChange={(e) => setModelName(e.target.value)}
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 font-mono text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#111114] dark:text-white dark:focus:border-primary"
            />
          </label>

          {route.capability === "chat" ? (
            <label className="block space-y-1.5">
              <span className="font-medium text-gray-700 dark:text-white/75">
                Thinking Level (Mức độ suy luận)
              </span>
              <select
                value={thinkingLevel}
                onChange={(e) =>
                  setThinkingLevel(e.target.value as ModelThinkingLevelOption)
                }
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#111114] dark:text-white dark:focus:border-primary"
              >
                {THINKING_LEVEL_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-gray-500 dark:text-white/45">
                {THINKING_LEVEL_OPTIONS.find((o) => o.value === thinkingLevel)?.hint}
              </p>
            </label>
          ) : null}

          <label className="block space-y-1.5">
            <span className="flex items-center gap-1.5 font-medium text-gray-700 dark:text-white/75">
              <FiLink2 className="h-3.5 w-3.5 text-gray-400" />
              <span>Route dự phòng khi hết quota / lỗi (Failover)</span>
            </span>
            <select
              value={fallbackRouteId}
              onChange={(e) => setFallbackRouteId(e.target.value)}
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#111114] dark:text-white dark:focus:border-primary"
            >
              <option value="">Không cấu hình fallback riêng</option>
              {fallbackCandidates.map((cand) => (
                <option key={cand.id} value={cand.id}>
                  {cand.name} ({cand.model_name})
                  {cand.is_active ? "" : " [Đang tắt]"}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="font-medium text-gray-700 dark:text-white/75">
                Chính sách dữ liệu
              </span>
              <select
                value={residencyPolicy}
                onChange={(e) =>
                  setResidencyPolicy(e.target.value as "cloud_allowed" | "local_only")
                }
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#111114] dark:text-white dark:focus:border-primary"
              >
                <option value="cloud_allowed">Cloud Allowed</option>
                <option value="local_only">Local Only (On-Prem)</option>
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="font-medium text-gray-700 dark:text-white/75">
                Tên biến API Key (env)
              </span>
              <input
                type="text"
                placeholder="VD: GEMINI_API_KEY"
                value={secretEnvKey}
                onChange={(e) => setSecretEnvKey(e.target.value)}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 font-mono text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#111114] dark:text-white dark:focus:border-primary"
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="font-medium text-gray-700 dark:text-white/75">
              Base URL (tùy chọn cho OpenAI Compat / vLLM / Ollama)
            </span>
            <input
              type="text"
              placeholder="https://api.openai.com/v1 hoặc http://localhost:8000/v1"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 font-mono text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#111114] dark:text-white dark:focus:border-primary"
            />
          </label>
        </div>

        {/* Token Limits & Pricing */}
        <div className="space-y-3 border-t border-gray-200 pt-4 dark:border-white/10">
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="font-medium text-gray-700 dark:text-white/75">
                Max Context Tokens
              </span>
              <input
                type="number"
                min={1024}
                value={maxContextTokens}
                onChange={(e) => setMaxContextTokens(Number(e.target.value))}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 font-mono text-xs text-gray-900 tabular-nums focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#111114] dark:text-white"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="font-medium text-gray-700 dark:text-white/75">
                Max Output Tokens
              </span>
              <input
                type="number"
                min={0}
                value={maxOutputTokens}
                onChange={(e) => setMaxOutputTokens(Number(e.target.value))}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 font-mono text-xs text-gray-900 tabular-nums focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#111114] dark:text-white"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <label className="block space-y-1">
              <span className="text-[11px] text-gray-500 dark:text-white/50">
                Input ($/1M)
              </span>
              <input
                type="number"
                step="0.01"
                min={0}
                value={priceIn}
                onChange={(e) => setPriceIn(e.target.value)}
                className="w-full rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 font-mono text-xs text-gray-900 tabular-nums focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#111114] dark:text-white"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-gray-500 dark:text-white/50">
                Output ($/1M)
              </span>
              <input
                type="number"
                step="0.01"
                min={0}
                value={priceOut}
                onChange={(e) => setPriceOut(e.target.value)}
                className="w-full rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 font-mono text-xs text-gray-900 tabular-nums focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#111114] dark:text-white"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-gray-500 dark:text-white/50">
                Cached ($/1M)
              </span>
              <input
                type="number"
                step="0.005"
                min={0}
                value={priceCached}
                onChange={(e) => setPriceCached(e.target.value)}
                className="w-full rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 font-mono text-xs text-gray-900 tabular-nums focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#111114] dark:text-white"
              />
            </label>
          </div>
        </div>
      </div>

      <footer className="flex items-center justify-end gap-2 border-t border-gray-200 px-5 py-3.5 dark:border-white/10">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-xs font-medium text-gray-700 transition hover:bg-gray-50 dark:border-white/15 dark:bg-transparent dark:text-white/75 dark:hover:bg-white/[0.06]"
        >
          Đóng
        </button>
        <button
          type="submit"
          disabled={isSaving || !modelName.trim()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-black px-4 py-2 text-xs font-medium text-white transition hover:bg-black/85 disabled:opacity-50 dark:bg-primary dark:text-black dark:hover:bg-primary/90"
        >
          <FiSave className="h-3.5 w-3.5" />
          <span>{isSaving ? "Đang lưu..." : "Lưu cấu hình"}</span>
        </button>
      </footer>
    </form>
  );
}

export function ModelRouteDrawer({
  route,
  allRoutes,
  health,
  isPinging,
  isSaving,
  onClose,
  onPing,
  onSave,
}: {
  route: ApiModelRoute | null;
  allRoutes: ApiModelRoute[];
  health?: ApiRouteHealthResult;
  isPinging: boolean;
  isSaving: boolean;
  onClose: () => void;
  onPing: (routeId: string) => void;
  onSave: (routeId: string, payload: ApiModelRoutePatchPayload) => Promise<void>;
}) {
  return (
    <ResizableDrawer
      open={Boolean(route)}
      onClose={onClose}
      ariaLabel="Chi tiết Model Route"
      defaultWidth={520}
      minWidth={400}
      storageKey="model-route"
    >
      {route ? (
        <>
            <header className="flex items-start justify-between gap-3 border-b border-gray-200 px-5 py-4 dark:border-white/10">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-white/50">
                  <span>{MODEL_PROVIDER_LABELS[route.provider] ?? route.provider}</span>
                  <span>·</span>
                  <span>
                    {MODEL_CAPABILITY_LABELS[route.capability] ?? route.capability}
                  </span>
                </div>
                <h2 className="mt-1 truncate font-mono text-sm font-semibold text-gray-900 dark:text-white">
                  {route.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng chi tiết route"
                className="rounded-lg p-1.5 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900 dark:text-white/55 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <FiX className="h-4.5 w-4.5" />
              </button>
            </header>

            <ModelRouteDrawerForm
              key={`${route.id}-${route.model_name}-${route.is_active}-${route.fallback_route_id ?? ""}-${extractRouteThinkingLevel(route)}`}
              route={route}
              allRoutes={allRoutes}
              health={health}
              isPinging={isPinging}
              isSaving={isSaving}
              onClose={onClose}
              onPing={onPing}
              onSave={onSave}
            />
        </>
      ) : null}
    </ResizableDrawer>
  );
}

export function CreateModelRouteModal({
  isOpen,
  allRoutes,
  isSubmitting,
  onClose,
  onCreate,
}: {
  isOpen: boolean;
  allRoutes: ApiModelRoute[];
  isSubmitting: boolean;
  onClose: () => void;
  onCreate: (payload: ApiModelRouteCreatePayload) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [provider, setProvider] =
    useState<ApiModelRouteCreatePayload["provider"]>("google_genai");
  const [capability, setCapability] =
    useState<ApiModelRouteCreatePayload["capability"]>("chat");
  const [modelName, setModelName] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [secretEnvKey, setSecretEnvKey] = useState("GEMINI_API_KEY");
  const [residencyPolicy, setResidencyPolicy] = useState<"cloud_allowed" | "local_only">(
    "cloud_allowed",
  );
  const [fallbackRouteId, setFallbackRouteId] = useState("");
  const [thinkingLevel, setThinkingLevel] = useState<ModelThinkingLevelOption>("LOW");
  const [priceIn, setPriceIn] = useState("0");
  const [priceOut, setPriceOut] = useState("0");
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (typeof document === "undefined") return null;

  const fallbackCandidates = allRoutes.filter((r) => r.capability === capability);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !modelName.trim()) return;
    await onCreate({
      name: name.trim(),
      provider,
      capability,
      model_name: modelName.trim(),
      base_url: baseUrl.trim() || null,
      secret_env_key: secretEnvKey.trim() || null,
      residency_policy: residencyPolicy,
      fallback_route_id: fallbackRouteId || null,
      default_params:
        capability === "chat"
          ? applyThinkingLevelToParams({ timeout_s: 60 }, thinkingLevel)
          : { timeout_s: 30 },
      price_input_per_1m: Number(priceIn) || 0,
      price_output_per_1m: Number(priceOut) || 0,
      is_active: isActive,
    });
    setName("");
    setModelName("");
    setBaseUrl("");
    setFallbackRouteId("");
    setPriceIn("0");
    setPriceOut("0");
  };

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
            aria-label="Thêm Model Route mới"
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.16 }}
            className="relative z-10 flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#0d0d10]"
          >
            <header className="flex items-center justify-between border-b border-gray-200 px-5 py-4 dark:border-white/10">
              <div>
                <h2 className="text-sm font-semibold text-gray-900 dark:text-white">
                  Thêm Model Route mới
                </h2>
                <p className="mt-0.5 text-xs text-gray-500 dark:text-white/50">
                  Khai báo model Cloud API hoặc GPU nội bộ để đưa vào bộ định tuyến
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

            <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
              <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 text-xs">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block space-y-1.5">
                    <span className="font-medium text-gray-700 dark:text-white/75">
                      Tên Route (định danh duy nhất)
                    </span>
                    <input
                      type="text"
                      required
                      placeholder="VD: openai-gpt-4.1-mini"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 font-mono text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#141418] dark:text-white dark:focus:border-primary"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="font-medium text-gray-700 dark:text-white/75">
                      Mã Model (model_name)
                    </span>
                    <input
                      type="text"
                      required
                      placeholder="VD: gpt-6-luna hoặc gemini-4-carbon"
                      value={modelName}
                      onChange={(e) => setModelName(e.target.value)}
                      className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 font-mono text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#141418] dark:text-white dark:focus:border-primary"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1.5">
                    <span className="font-medium text-gray-700 dark:text-white/75">
                      Provider
                    </span>
                    <select
                      value={provider}
                      onChange={(e) => {
                        const next = e.target.value as ApiModelRouteCreatePayload["provider"];
                        setProvider(next);
                        if (next === "google_genai") {
                          setSecretEnvKey("GEMINI_API_KEY");
                        } else if (next === "openai_compat") {
                          setSecretEnvKey("OPENAI_API_KEY");
                          if (!baseUrl.trim()) setBaseUrl("https://api.openai.com/v1");
                          setResidencyPolicy("cloud_allowed");
                        } else if (next === "jina") setSecretEnvKey("JINA_API_KEY");
                        else if (next === "cohere") setSecretEnvKey("COHERE_API_KEY");
                        else setSecretEnvKey("");
                        if (
                          next === "vllm" ||
                          next === "ollama" ||
                          next === "local_reranker"
                        ) {
                          setResidencyPolicy("local_only");
                        }
                      }}
                      className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#141418] dark:text-white"
                    >
                      {Object.entries(MODEL_PROVIDER_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1.5">
                    <span className="font-medium text-gray-700 dark:text-white/75">
                      Năng lực
                    </span>
                    <select
                      value={capability}
                      onChange={(e) =>
                        setCapability(
                          e.target.value as ApiModelRouteCreatePayload["capability"],
                        )
                      }
                      className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#141418] dark:text-white"
                    >
                      {Object.entries(MODEL_CAPABILITY_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {/* Residency Cards */}
                <div className="space-y-1.5">
                  <span className="font-medium text-gray-700 dark:text-white/75">
                    Chính sách lưu trú dữ liệu
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setResidencyPolicy("cloud_allowed")}
                      className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition ${
                        residencyPolicy === "cloud_allowed"
                          ? "border-black bg-gray-50 text-gray-900 dark:border-primary dark:bg-primary/10 dark:text-white"
                          : "border-gray-200 text-gray-600 hover:border-gray-300 dark:border-white/10 dark:text-white/60"
                      }`}
                    >
                      <FiCloud className="h-4 w-4 shrink-0" />
                      <div className="min-w-0">
                        <div className="font-medium">Cloud API</div>
                        <div className="text-[11px] opacity-70">Gemini / OpenAI</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setResidencyPolicy("local_only")}
                      className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition ${
                        residencyPolicy === "local_only"
                          ? "border-black bg-gray-50 text-gray-900 dark:border-primary dark:bg-primary/10 dark:text-white"
                          : "border-gray-200 text-gray-600 hover:border-gray-300 dark:border-white/10 dark:text-white/60"
                      }`}
                    >
                      <FiCpu className="h-4 w-4 shrink-0" />
                      <div className="min-w-0">
                        <div className="font-medium">Local Only</div>
                        <div className="text-[11px] opacity-70">GPU Nội bộ</div>
                      </div>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block space-y-1.5">
                    <span className="font-medium text-gray-700 dark:text-white/75">
                      Biến môi trường API Key
                    </span>
                    <input
                      type="text"
                      placeholder="GEMINI_API_KEY"
                      value={secretEnvKey}
                      onChange={(e) => setSecretEnvKey(e.target.value)}
                      className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 font-mono text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#141418] dark:text-white"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="font-medium text-gray-700 dark:text-white/75">
                      Route dự phòng (Failover)
                    </span>
                    <select
                      value={fallbackRouteId}
                      onChange={(e) => setFallbackRouteId(e.target.value)}
                      className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#141418] dark:text-white"
                    >
                      <option value="">Không chọn</option>
                      {fallbackCandidates.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {capability === "chat" ? (
                  <label className="block space-y-1.5">
                    <span className="font-medium text-gray-700 dark:text-white/75">
                      Thinking Level (Mức độ suy luận)
                    </span>
                    <select
                      value={thinkingLevel}
                      onChange={(e) =>
                        setThinkingLevel(e.target.value as ModelThinkingLevelOption)
                      }
                      className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#141418] dark:text-white"
                    >
                      {THINKING_LEVEL_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}

                <label className="block space-y-1.5">
                  <span className="font-medium text-gray-700 dark:text-white/75">
                    Base URL (nếu không dùng mặc định)
                  </span>
                  <input
                    type="text"
                    placeholder="https://api.openai.com/v1"
                    value={baseUrl}
                    onChange={(e) => setBaseUrl(e.target.value)}
                    className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 font-mono text-xs text-gray-900 focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#141418] dark:text-white"
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1.5">
                    <span className="font-medium text-gray-700 dark:text-white/75">
                      Giá Input ($/1M token)
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      value={priceIn}
                      onChange={(e) => setPriceIn(e.target.value)}
                      className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 font-mono text-xs text-gray-900 tabular-nums focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#141418] dark:text-white"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="font-medium text-gray-700 dark:text-white/75">
                      Giá Output ($/1M token)
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      value={priceOut}
                      onChange={(e) => setPriceOut(e.target.value)}
                      className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 font-mono text-xs text-gray-900 tabular-nums focus:border-black focus:outline-none dark:border-white/12 dark:bg-[#141418] dark:text-white"
                    />
                  </label>
                </div>

                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-gray-200 px-3 py-2.5 dark:border-white/10">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 accent-black dark:accent-primary"
                  />
                  <span className="text-gray-800 dark:text-white/85">
                    Kích hoạt route này ngay sau khi tạo
                  </span>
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
                  disabled={isSubmitting || !name.trim() || !modelName.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-black px-4 py-2 text-xs font-medium text-white transition hover:bg-black/85 disabled:opacity-50 dark:bg-primary dark:text-black dark:hover:bg-primary/90"
                >
                  <FiCheck className="h-3.5 w-3.5" />
                  <span>{isSubmitting ? "Đang tạo..." : "Tạo Model Route"}</span>
                </button>
              </footer>
            </form>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
