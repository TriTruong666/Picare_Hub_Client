import { useState, useRef, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  FiChevronDown,
  FiCpu,
  FiLogOut,
  FiLayout,
  FiGrid,
  FiSettings,
  FiArrowRight,
  FiX,
} from "react-icons/fi";
import logoPicareNewBlack from "@/assets/images/logo_picare_new_black.png";
import { useAuth } from "@/hooks/useAuth";
import { useLogout } from "@/hooks/data/useAuthHooks";
import {
  canAccessAiPlayground,
  canAccessDashboard,
  getDashboardHomePath,
} from "@/config/dashboardAccess";
import { ROLE_LABELS } from "@/types/User";
import { PATHS } from "@/config/paths";
import { useCurveTransition } from "@/components/custom_ui/CurvePageTransition";
import {
  LANDING_PRODUCTS,
  type LandingProductItem,
} from "@/constants/landingProducts";
import GradualBlur from "@/components/reactbit/GradialBlur";
import gsap from "gsap";

import type { User } from "@/types/User";

export interface PublicLandingNavbarProps {
  onOpenLogin?: () => void;
  onOpenClientSelect?: () => void;
  onLogoClick?: () => void;
  onCatalogueClick?: () => void;
  onNewsClick?: () => void;
  className?: string;
  isDarkBg?: boolean;
  isAuthenticated?: boolean;
  user?: User | null;
  showNoticeBanner?: boolean;
}

export function PublicLandingNavbar({
  onOpenLogin,
  onOpenClientSelect,
  onLogoClick,
  onCatalogueClick,
  onNewsClick,
  className = "",
  isDarkBg = false,
  isAuthenticated: propIsAuth,
  user: propUser,
  showNoticeBanner = true,
}: PublicLandingNavbarProps) {
  const [isBannerVisible, setIsBannerVisible] = useState(showNoticeBanner);
  const [isProductMenuOpen, setIsProductMenuOpen] = useState(false);
  const [currentMenuPage, setCurrentMenuPage] = useState(0);
  const menuContainerRef = useRef<HTMLDivElement>(null);
  const navbarBgRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!navbarBgRef.current) return;
    if (isDarkBg) {
      gsap.to(navbarBgRef.current, {
        opacity: 1,
        y: 0,
        duration: 0.6,
        ease: "power2.out",
        overwrite: "auto",
      });
    } else {
      gsap.to(navbarBgRef.current, {
        opacity: 0,
        y: -4,
        duration: 0.5,
        ease: "power2.out",
        overwrite: "auto",
      });
    }
  }, [isDarkBg]);

  const auth = useAuth();
  const isAuthenticated =
    propIsAuth !== undefined ? propIsAuth : auth.isAuthenticated;
  const user = propUser !== undefined ? propUser : auth.user;
  const { mutate: logout } = useLogout();
  const canUseDashboard = canAccessDashboard(user?.role);
  const canUseAiPlayground = canAccessAiPlayground(user?.role);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const userMenuContainerRef = useRef<HTMLDivElement>(null);

  const navigate = useNavigate();
  const { navigateWithTransition } = useCurveTransition();

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(target)
      ) {
        setIsProductMenuOpen(false);
      }
      if (
        userMenuContainerRef.current &&
        !userMenuContainerRef.current.contains(target)
      ) {
        setIsUserMenuOpen(false);
      }
    };
    if (isProductMenuOpen || isUserMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isProductMenuOpen, isUserMenuOpen]);

  const totalMenuPages = Math.max(1, Math.ceil(LANDING_PRODUCTS.length / 3));
  const normalizedMenuPage = currentMenuPage % totalMenuPages;
  const displayedMenuItems = LANDING_PRODUCTS.slice(
    normalizedMenuPage * 3,
    normalizedMenuPage * 3 + 3,
  );

  const location = useLocation();

  const handleNextMenuPage = () => {
    setCurrentMenuPage((prev) => (prev + 1) % totalMenuPages);
  };

  const handleLogoClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (onLogoClick) {
      onLogoClick();
    } else {
      const isFromCatalogue = location.pathname.startsWith("/catalogue");
      navigate(PATHS.HOME, { state: { fromCatalogue: isFromCatalogue } });
    }
  };

  const handleCatalogueClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (onCatalogueClick) {
      onCatalogueClick();
    } else {
      navigate("/catalogue/public/gallery");
    }
  };

  const handleNewsClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (onNewsClick) {
      onNewsClick();
    } else {
      if (location.pathname === PATHS.CHANGES) {
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      navigateWithTransition(PATHS.CHANGES, {
        text: "Tin tức",
        subtext: "Tổng hợp các thông tin mới nhất",
      });
    }
  };

  const handlePimoryClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (location.pathname === PATHS.PIMORY) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    navigateWithTransition(PATHS.PIMORY, {
      text: "Pimory",
      subtext: "Bộ sưu tập khoảnh khắc Picare",
    });
  };

  const handleDefaultLoginClick = (e?: React.MouseEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    if (onOpenLogin) {
      onOpenLogin();
    } else {
      navigate(PATHS.LOGIN);
    }
  };

  const handleStartClick = (e?: React.MouseEvent) => {
    e?.preventDefault();
    e?.stopPropagation();
    if (onOpenClientSelect) {
      onOpenClientSelect();
    } else {
      navigate(PATHS.LOGIN_CLIENT);
    }
  };

  return (
    <div
      className={`pointer-events-none fixed inset-x-0 top-0 z-50 flex flex-col items-center ${className}`}
    >
      {/* 0. Top Upgrade Notice Banner - Tách biệt hoàn toàn, không bị ảnh hưởng bởi lớp GradualBlur */}
      <AnimatePresence>
        {isBannerVisible && (
          <motion.aside
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            aria-label="Thông báo tính năng mới Picare Office"
            style={{
              backgroundImage:
                "linear-gradient(120deg, #ffffff 0%, #fbcfe8 32%, #bbf7d0 68%, #bae6fd 100%)",
            }}
            className="pointer-events-auto relative z-20 w-full overflow-hidden border-b border-pink-200/80 shadow-[0_4px_20px_rgba(251,207,232,0.3)] backdrop-blur-md"
          >
            <div className="flex min-h-[36px] items-center justify-between px-3.5 py-1.5 sm:px-6">
              <div className="mx-auto flex flex-1 items-center justify-center gap-2 text-center">
                <p className="font-haffer text-[11px] font-medium text-gray-900 sm:text-[12px]">
                  <span>
                    Tích hợp{" "}
                    <strong className="font-semibold">Picare Chat</strong> vào
                    Saleforce nhằm phục vụ thông tin xử lý đơn hàng thuận tiện
                    hơn - Đọc kỹ thông tin
                  </span>
                  <Link
                    to={PATHS.OFFICE_CHAT_UPDATE}
                    className="ml-1 inline-flex items-center gap-1 font-semibold text-gray-950 underline underline-offset-4 transition-opacity hover:opacity-75"
                  >
                    Tại đây
                    <FiArrowRight size={12} className="inline-block" />
                  </Link>
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsBannerVisible(false)}
                title="Đóng thông báo"
                aria-label="Đóng thông báo"
                className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-gray-700 transition-all hover:bg-black/10 hover:text-gray-950"
              >
                <FiX size={15} />
              </button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Full-width Gradual Blur background layer (ở phía sau navbar, làm mờ nội dung cuộn bên dưới) */}
      <GradualBlur
        position="top"
        height="6rem"
        strength={3}
        layers={8}
        curve="linear"
        exponential
        tint="rgba(18, 15, 23, 0.6)"
        target="parent"
        opacity={isDarkBg ? 1 : 0}
        saturation={1}
        hoverIntensity={1}
        zIndex={0}
      />

      <motion.header
        initial={{ opacity: 0, y: -22, filter: "blur(6px)" }}
        animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
        transition={{
          duration: 0.75,
          delay: 0.1,
          ease: [0.16, 1, 0.3, 1],
        }}
        className="pointer-events-none relative z-10 w-full px-3 pt-1 sm:px-6 sm:pt-1.5"
      >
        <div
          ref={menuContainerRef}
          className="pointer-events-auto relative flex h-12 w-full items-center justify-between px-6 sm:h-13 sm:px-8 lg:px-10"
        >
          {/* Logo */}
          <a
            href={PATHS.HOME}
            onClick={handleLogoClick}
            aria-label="Picare Client"
            className="flex cursor-pointer items-center drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]"
          >
            <img
              src={logoPicareNewBlack}
              alt="Picare Client"
              className="-my-4 h-10 w-auto object-contain mix-blend-screen sm:-my-6 sm:h-14"
            />
          </a>

          {/* Navigation Items: No background + Left-to-right smooth width expanding underline animation */}
          <nav className="font-haffer absolute left-1/2 hidden -translate-x-1/2 items-center gap-7 text-[13px] font-normal tracking-normal lg:flex">
            {/* 1. Sản phẩm (Active & Dropdown trigger) */}
            <button
              type="button"
              onClick={() => setIsProductMenuOpen((prev) => !prev)}
              className="group relative flex cursor-pointer items-center gap-1.5 px-0.5 py-1.5 font-normal text-white/75 transition-colors duration-200 hover:text-white"
            >
              <span
                className={`nav-link-underline ${
                  isProductMenuOpen ? "active text-white" : ""
                }`}
              >
                Sản phẩm
              </span>
              <FiChevronDown
                size={14}
                className={`transition-transform duration-300 ease-out ${
                  isProductMenuOpen
                    ? "rotate-180 text-white"
                    : "text-white/50 group-hover:translate-y-0.5 group-hover:text-white"
                }`}
              />
            </button>

            {/* 2. Doanh nghiệp */}
            <a
              href="/test#enterprise"
              className="group relative flex cursor-pointer items-center px-0.5 py-1.5 font-normal text-white/75 drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)] transition-colors duration-200 hover:text-white"
            >
              <span className="nav-link-underline">Picare Vietnam</span>
            </a>

            {/* 3. Pimory (trước là Liên hệ) */}
            <a
              href={PATHS.PIMORY}
              onClick={handlePimoryClick}
              className="group relative flex cursor-pointer items-center px-0.5 py-1.5 font-normal text-white/75 drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)] transition-colors duration-200 hover:text-white"
            >
              <span
                className={`nav-link-underline ${
                  location.pathname === PATHS.PIMORY ? "active text-white" : ""
                }`}
              >
                Pimory
              </span>
            </a>

            {/* 4. Tài nguyên */}
            <a
              href="/catalogue/public/gallery"
              onClick={handleCatalogueClick}
              className="group relative flex cursor-pointer items-center px-0.5 py-1.5 font-normal text-white/75 drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)] transition-colors duration-200 hover:text-white"
            >
              <span className="nav-link-underline">Catalogues</span>
            </a>
            {/* 5. Tin tức */}
            <a
              href={PATHS.CHANGES}
              onClick={handleNewsClick}
              className="group relative flex cursor-pointer items-center px-0.5 py-1.5 font-normal text-white/75 drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)] transition-colors duration-200 hover:text-white"
            >
              <span className="nav-link-underline">Tin tức</span>
            </a>
          </nav>

          {/* Right: Actions */}
          <div className="font-haffer flex items-center gap-2 sm:gap-4">
            {isAuthenticated ? (
              <div className="relative" ref={userMenuContainerRef}>
                {/* User menu trigger: Name only with hover underline, size matching items */}
                <button
                  type="button"
                  onClick={() => setIsUserMenuOpen((prev) => !prev)}
                  className="group relative flex cursor-pointer items-center gap-1.5 px-0.5 py-1.5 text-[13px] font-normal tracking-normal text-white/75 transition-colors duration-200 hover:text-white"
                >
                  <span
                    className={`nav-link-underline ${
                      isUserMenuOpen ? "active text-white" : ""
                    }`}
                  >
                    {user?.name || "Tài khoản"}
                  </span>
                  <FiChevronDown
                    size={13}
                    className={`transition-transform duration-300 ease-out ${
                      isUserMenuOpen
                        ? "rotate-180 text-white"
                        : "text-white/50 group-hover:translate-y-0.5 group-hover:text-white"
                    }`}
                  />
                </button>

                {/* Minimalist User Menu Dropdown (Đồng bộ style với menu sản phẩm) */}
                <AnimatePresence>
                  {isUserMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 8, scale: 0.96 }}
                      transition={{
                        duration: 0.2,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      className="absolute top-full right-0 mt-3 w-56 overflow-hidden rounded-xl border border-[#303030] bg-[#000000]/95 p-1.5 shadow-[0_20px_50px_-10px_rgba(0,0,0,0.95),0_0_30px_-15px_rgba(248,109,43,0.2)] backdrop-blur-2xl"
                    >
                      {/* Top ambient glow line đồng bộ menu sản phẩm */}
                      <div className="absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-[#F86D2B]/50 to-transparent" />

                      {/* Compact User Header */}
                      <div className="border-b border-white/[0.07] px-3 py-2">
                        <p className="truncate text-[12px] font-normal text-white">
                          {user?.name || "Tài khoản"}
                        </p>
                        <p className="truncate text-[10.5px] font-light text-zinc-400">
                          {user?.email ||
                            (user?.role
                              ? ROLE_LABELS[user.role] || user.role
                              : "")}
                        </p>
                      </div>

                      {/* Menu Items */}
                      <div className="font-haffer space-y-0.5 pt-1 text-[12px]">
                        {canUseDashboard && (
                          <Link
                            to={getDashboardHomePath(user?.role)}
                            onClick={() => setIsUserMenuOpen(false)}
                            className="group flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-zinc-300 transition-colors hover:bg-white/[0.06] hover:text-[#FFA336]"
                          >
                            <FiLayout
                              size={14}
                              className="text-zinc-500 transition-colors group-hover:text-[#FFA336]"
                            />
                            <span>Bảng điều khiển Hub</span>
                          </Link>
                        )}

                        {canUseAiPlayground && (
                          <Link
                            to={PATHS.DASHBOARD.AI_PLAYGROUND.ROOT}
                            onClick={() => setIsUserMenuOpen(false)}
                            className="group flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-zinc-300 transition-colors hover:bg-white/[0.06] hover:text-[#FFA336]"
                          >
                            <FiCpu
                              size={14}
                              className="text-zinc-500 transition-colors group-hover:text-[#FFA336]"
                            />
                            <span>AI Playground</span>
                          </Link>
                        )}

                        <Link
                          to="/login/client"
                          onClick={() => setIsUserMenuOpen(false)}
                          className="group flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-zinc-300 transition-colors hover:bg-white/[0.06] hover:text-[#FFA336]"
                        >
                          <FiGrid
                            size={14}
                            className="text-zinc-500 transition-colors group-hover:text-[#FFA336]"
                          />
                          <span>Không gian làm việc</span>
                        </Link>

                        {canUseDashboard && (
                          <Link
                            to={PATHS.DASHBOARD.SETTINGS.ROOT}
                            onClick={() => setIsUserMenuOpen(false)}
                            className="group flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-zinc-300 transition-colors hover:bg-white/[0.06] hover:text-[#FFA336]"
                          >
                            <FiSettings
                              size={14}
                              className="text-zinc-500 transition-colors group-hover:text-[#FFA336]"
                            />
                            <span>Cài đặt tài khoản</span>
                          </Link>
                        )}
                        {user?.role === "admin" && (
                          <Link
                            to={PATHS.DASHBOARD.SETTINGS.SYSTEM}
                            onClick={() => setIsUserMenuOpen(false)}
                            className="group flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-zinc-300 transition-colors hover:bg-white/[0.06] hover:text-[#FFA336]"
                          >
                            <FiSettings
                              size={14}
                              className="text-zinc-500 transition-colors group-hover:text-[#FFA336]"
                            />
                            <span>Cài đặt hệ thống</span>
                          </Link>
                        )}
                      </div>

                      {/* Divider */}
                      <div className="my-1 h-px bg-white/[0.07]" />

                      {/* Logout Button */}
                      <button
                        type="button"
                        onClick={() => {
                          setIsUserMenuOpen(false);
                          logout();
                        }}
                        className="group flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[12.5px] text-zinc-400 transition-colors hover:bg-red-500/10 hover:text-red-400"
                      >
                        <FiLogOut
                          size={14}
                          className="transition-transform group-hover:-translate-x-0.5"
                        />
                        <span>Đăng xuất</span>
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleDefaultLoginClick}
                  className="group pointer-events-auto relative hidden cursor-pointer items-center px-0.5 py-1.5 text-[13px] font-normal tracking-normal text-white/75 drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)] transition-colors hover:text-white min-[410px]:inline-flex"
                >
                  <span className="nav-link-underline">Đăng nhập</span>
                </button>
                <a
                  href={PATHS.LOGIN_CLIENT}
                  onClick={handleStartClick}
                  className="pointer-events-auto inline-flex h-9 cursor-pointer items-center gap-2 rounded-full bg-white px-4 text-[13px] font-normal tracking-normal text-[#120F17] shadow-[0_4px_20px_rgba(0,0,0,0.3)] transition-all hover:bg-white/92 hover:shadow-[0_4px_24px_rgba(255,255,255,0.25)]"
                >
                  <span>Bắt đầu</span>
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 16 16"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M3 8H13M9 4L13 8L9 12"
                      stroke="currentColor"
                      strokeWidth="1.35"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </a>
              </>
            )}
          </div>

          {/* Dropdown Menu: Floating Mega Menu */}
          <AnimatePresence mode="wait">
            {isProductMenuOpen && (
              <motion.div
                key="system-mega-menu"
                initial="hidden"
                animate="visible"
                exit="exit"
                variants={{
                  hidden: { opacity: 0, y: 14, scale: 0.96 },
                  visible: {
                    opacity: 1,
                    y: 0,
                    scale: 1,
                    transition: {
                      duration: 0.35,
                      ease: [0.16, 1, 0.3, 1],
                      staggerChildren: 0.08,
                    },
                  },
                  exit: {
                    opacity: 0,
                    y: 10,
                    scale: 0.97,
                    transition: { duration: 0.2, ease: "easeOut" },
                  },
                }}
                className="absolute top-full left-1/2 mt-4 w-[min(1160px,calc(100vw-2.5rem))] -translate-x-1/2 overflow-hidden rounded-2xl border border-[#303030] bg-[#000000]/92 p-5.5 shadow-[0_30px_80px_-15px_rgba(0,0,0,0.92),0_0_40px_-20px_rgba(248,109,43,0.25)] backdrop-blur-2xl sm:p-6"
              >
                {/* Subtle top ambient line */}
                <div className="absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-[#F86D2B]/50 to-transparent" />

                <div className="flex flex-col gap-5">
                  {/* Cards Grid */}
                  <motion.div
                    key={currentMenuPage}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                    variants={{
                      hidden: { opacity: 0 },
                      visible: {
                        opacity: 1,
                        transition: {
                          staggerChildren: 0.1,
                          delayChildren: 0.04,
                        },
                      },
                      exit: {
                        opacity: 0,
                        transition: { duration: 0.15 },
                      },
                    }}
                    className="grid grid-cols-1 gap-4 md:grid-cols-3"
                  >
                    {displayedMenuItems.map((item) => (
                      <ProductMenuCard
                        key={item.id}
                        item={item}
                        onNavigate={() => setIsProductMenuOpen(false)}
                      />
                    ))}
                  </motion.div>

                  {/* Bottom Pagination & Navigation */}
                  <div className="flex items-center justify-between border-t border-white/[0.06] px-1 pt-3">
                    <div className="flex items-center gap-1.5">
                      {Array.from({ length: totalMenuPages }).map((_, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setCurrentMenuPage(i)}
                          className={`h-1.5 rounded-full transition-all duration-300 ${
                            normalizedMenuPage === i
                              ? "w-6 bg-[#FFA336]"
                              : "w-1.5 bg-white/20 hover:bg-white/40"
                          }`}
                          aria-label={`Trang ${i + 1}`}
                        />
                      ))}
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-[11.5px] font-normal tracking-wide text-zinc-500">
                        Trang {normalizedMenuPage + 1} / {totalMenuPages}
                      </span>
                      {totalMenuPages > 1 && (
                        <button
                          type="button"
                          onClick={handleNextMenuPage}
                          className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[11.5px] font-normal text-zinc-300 transition-colors hover:border-[#FFA336]/40 hover:bg-white/[0.08] hover:text-[#FFA336]"
                        >
                          <span>Xem thêm sản phẩm</span>
                          <FiArrowRight size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.header>
    </div>
  );
}

function ProductMenuCard({
  item,
  onNavigate,
}: {
  item: LandingProductItem;
  onNavigate?: () => void;
}) {
  const { navigateWithTransition } = useCurveTransition();
  const isInteractive = Boolean(item.href && item.href !== "#");

  const handleClick = (e: React.MouseEvent) => {
    if (!isInteractive) {
      e.preventDefault();
      return;
    }
    // If internal route starting with /
    if (item.href.startsWith("/")) {
      e.preventDefault();
      onNavigate?.();
      navigateWithTransition(item.href, { text: item.name });
    }
  };

  return (
    <motion.a
      href={item.href}
      onClick={handleClick}
      variants={{
        hidden: { opacity: 0, y: 16, scale: 0.96 },
        visible: {
          opacity: 1,
          y: 0,
          scale: 1,
          transition: {
            duration: 0.45,
            ease: [0.16, 1, 0.3, 1],
          },
        },
      }}
      whileHover={{
        y: isInteractive ? -4 : 0,
        transition: { duration: 0.25 },
      }}
      className={`group relative flex flex-col overflow-hidden rounded-xl border border-[#303030] bg-[#161616]/90 p-3.5 transition-all duration-300 ${
        isInteractive
          ? "cursor-pointer hover:border-[#F86D2B]/50 hover:bg-[#212121] hover:shadow-[0_12px_32px_-8px_rgba(248,109,43,0.22)]"
          : "cursor-default opacity-85 hover:border-white/20"
      }`}
    >
      {/* Thumbnail Banner */}
      <div className="relative h-40 w-full overflow-hidden rounded-lg bg-black/60 outline-1 outline-white/5 transition-all group-hover:outline-[#F86D2B]/30">
        {item.badge && (
          <div className="absolute top-2.5 right-2.5 z-10">
            <span className="inline-flex items-center rounded-full border border-orange-400/40 bg-[#F86D2B]/90 px-2 py-0.5 text-[10px] font-semibold text-white shadow-sm backdrop-blur-sm">
              {item.badge}
            </span>
          </div>
        )}
        <img
          src={item.image}
          alt={item.name}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-106"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-transparent transition-opacity duration-300 group-hover:opacity-90" />
      </div>

      {/* Content */}
      <div className="mt-3 flex flex-1 flex-col justify-between space-y-2">
        <div>
          <h4 className="text-[14.5px] font-medium tracking-tight text-zinc-100 transition-colors group-hover:text-white">
            {item.name}
          </h4>
          <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-zinc-400/90 transition-colors group-hover:text-zinc-300">
            {item.description}
          </p>
        </div>

        {/* Action Link */}
        <div
          className={`flex items-center gap-1.5 pt-2 text-[11.5px] font-medium tracking-wide transition-colors ${
            isInteractive
              ? "text-zinc-400 group-hover:text-[#FFA336]"
              : "text-zinc-500"
          }`}
        >
          <span>
            {isInteractive ? "Khám phá ngay" : item.badge || "Sắp ra mắt"}
          </span>
          <FiArrowRight
            size={13}
            className={`transition-transform duration-300 ${
              isInteractive ? "group-hover:translate-x-1" : "opacity-40"
            }`}
          />
        </div>
      </div>
    </motion.a>
  );
}

export default PublicLandingNavbar;
