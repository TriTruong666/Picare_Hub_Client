import { motion, AnimatePresence } from "framer-motion";
import { Link } from "react-router-dom";
import { useState, useRef, useEffect } from "react";
import { IoBusinessOutline } from "react-icons/io5";
import logo from "@/assets/images/logo.png";
import {
  FiChevronDown,
  FiCpu,
  FiGlobe,
  FiUser,
  FiSettings,
  FiLogOut,
  FiLayout,
} from "react-icons/fi";
import { useHubClients } from "@/hooks/data/useHubClientHooks";
import type { HubClient } from "@/types/HubClient";
import { useAuth } from "@/hooks/useAuth";
import { useLogout } from "@/hooks/data/useAuthHooks";
import { STATIC_HUB_CLIENTS } from "@/constants/staticHubClients";
import {
  canAccessAiPlayground,
  canAccessDashboard,
  getDashboardHomePath,
} from "@/config/dashboardAccess";
import { PATHS } from "@/config/paths";

export default function LandingHeader({
  initialActiveTab = "Giới thiệu",
}: {
  initialActiveTab?: string;
}) {
  const [activeTab, setActiveTab] = useState(initialActiveTab);
  const [isSystemMenuOpen, setIsSystemMenuOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(0);
  const navRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const { isAuthenticated, user } = useAuth();
  const { mutate: logout } = useLogout();
  const canUseDashboard = canAccessDashboard(user?.role);
  const canUseAiPlayground = canAccessAiPlayground(user?.role);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setIsSystemMenuOpen(false);
      }
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(event.target as Node)
      ) {
        setIsUserMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  type NavItem = {
    name: string;
    hasDropdown: boolean;
    href?: string;
  };

  const navItems: NavItem[] = [
    { name: "Giới thiệu", hasDropdown: false },
    { name: "Hệ thống", hasDropdown: true },
    { name: "Tính năng", hasDropdown: false },
    { name: "Pimory", hasDropdown: false, href: PATHS.PIMORY },
    {
      name: "Catalogues",
      hasDropdown: false,
      href: "/catalogue/public/gallery",
    },
    {
      name: "Tin tức",
      hasDropdown: false,
      href: "/changes",
    },
  ];

  const { data: hubClients, isLoading } = useHubClients({
    limit: 100,
    status: "active",
  });

  const seenClientIds = new Set<string>();
  const mergedClients = [...(hubClients || []), ...STATIC_HUB_CLIENTS].filter(
    (client) => {
      if (seenClientIds.has(client.clientId)) {
        return false;
      }

      seenClientIds.add(client.clientId);
      return true;
    },
  );

  const totalPages = Math.max(1, Math.ceil(mergedClients.length / 3));
  const normalizedPage = currentPage % totalPages;
  const displayedItems = mergedClients.slice(
    normalizedPage * 3,
    normalizedPage * 3 + 3,
  );

  const nextMore = () => {
    setCurrentPage((prev) => (prev + 1) % totalPages);
  };

  return (
    <motion.header
      initial={{ y: -20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      className="absolute top-0 left-0 z-50 w-full px-6 py-4"
    >
      <div className="relative mx-10 flex items-center justify-between">
        {/* Left: Brand */}
        <div className="flex items-center gap-2 text-white">
          <img src={logo} alt="" className="h-9 w-9 object-contain" />
          <span className="font-bricolage text-xl font-medium tracking-tight text-white">
            Picare Client
          </span>
        </div>

        {/* Center: Nav Pill */}
        <div
          className="absolute top-1/2 left-1/2 hidden -translate-x-1/2 -translate-y-1/2 md:block"
          ref={navRef}
        >
          <motion.nav
            initial={{
              clipPath: "inset(0% 50% 0% 50% round 999px)",
              opacity: 0,
            }}
            animate={{ clipPath: "inset(0% 0% 0% 0% round 999px)", opacity: 1 }}
            transition={{
              duration: 1.8,
              delay: 0.2,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="flex items-center rounded-full border border-white/5 bg-neutral-900 p-1"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.name;
              const buttonClasses = `relative flex items-center gap-2 rounded-full px-5 py-2 font-sans text-[13px] font-medium transition-colors duration-300 ${
                isActive ? "text-black" : "text-white hover:text-white"
              }`;

              const innerContent = (
                <>
                  {isActive && (
                    <motion.div
                      layoutId="active-pill"
                      className="bg-primary absolute inset-0 rounded-full"
                      transition={{
                        type: "spring",
                        bounce: 0.2,
                        duration: 0.6,
                      }}
                    />
                  )}

                  <span className="relative z-10 flex items-center gap-x-2">
                    {item.name}
                    {item.hasDropdown && (
                      <motion.div
                        animate={{
                          rotate:
                            item.hasDropdown && isSystemMenuOpen ? 180 : 0,
                        }}
                        className="flex items-center justify-center"
                      >
                        <FiChevronDown
                          size={14}
                          className={isActive ? "text-black" : ""}
                        />
                      </motion.div>
                    )}
                  </span>
                </>
              );

              if (item.href && !item.hasDropdown) {
                if (item.href.startsWith("/")) {
                  return (
                    <div key={item.name} className="relative">
                      <Link
                        to={item.href}
                        onClick={() => {
                          setActiveTab(item.name);
                          setIsSystemMenuOpen(false);
                        }}
                        className={buttonClasses}
                      >
                        {innerContent}
                      </Link>
                    </div>
                  );
                }

                return (
                  <div key={item.name} className="relative">
                    <a
                      href={item.href}
                      onClick={() => {
                        setActiveTab(item.name);
                        setIsSystemMenuOpen(false);
                      }}
                      className={buttonClasses}
                    >
                      {innerContent}
                    </a>
                  </div>
                );
              }

              return (
                <div key={item.name} className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab(item.name);
                      if (item.hasDropdown) {
                        setIsSystemMenuOpen(!isSystemMenuOpen);
                      } else {
                        setIsSystemMenuOpen(false);
                      }
                    }}
                    className={buttonClasses}
                  >
                    {innerContent}
                  </button>
                </div>
              );
            })}
          </motion.nav>

          <AnimatePresence mode="wait">
            {isSystemMenuOpen && (
              <motion.div
                key="system-menu"
                initial="hidden"
                animate="visible"
                exit="exit"
                variants={{
                  hidden: { opacity: 0, y: 15, scale: 0.95 },
                  visible: {
                    opacity: 1,
                    y: 0,
                    scale: 1,
                    transition: {
                      duration: 0.4,
                      ease: [0.16, 1, 0.3, 1],
                      staggerChildren: 0.1,
                    },
                  },
                  exit: {
                    opacity: 0,
                    y: 15,
                    scale: 0.95,
                    transition: { duration: 0.2 },
                  },
                }}
                className="absolute top-full left-1/2 mt-4 w-[1200px] -translate-x-1/2 rounded-2xl border border-white/10 bg-black/90 p-4 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.5)] backdrop-blur-xl"
              >
                <div className="flex flex-col gap-6">
                  <motion.div
                    key={currentPage}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                    variants={{
                      hidden: { opacity: 0 },
                      visible: {
                        opacity: 1,
                        transition: {
                          staggerChildren: 0.15,
                          delayChildren: 0.05,
                        },
                      },
                      exit: {
                        opacity: 0,
                        transition: { duration: 0.2 },
                      },
                    }}
                    className="grid grid-cols-3 gap-4"
                  >
                    {isLoading
                      ? Array.from({ length: 3 }).map((_, i) => (
                          <HubClientCardSkeleton key={i} />
                        ))
                      : displayedItems.map((item) => (
                          <HubClientCard key={item.clientId} item={item} />
                        ))}
                  </motion.div>

                  <div className="flex items-center justify-between">
                    <div className="flex gap-1.5">
                      {Array.from({ length: totalPages }).map((_, i) => (
                        <div
                          key={i}
                          className={`h-1 rounded-full transition-all duration-300 ${
                            normalizedPage === i
                              ? "w-8 bg-white"
                              : "w-2 bg-white/20"
                          }`}
                        />
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={nextMore}
                      className="group flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-white/5 text-white transition-all hover:bg-white/10 active:scale-95"
                      aria-label="Tiếp theo"
                    >
                      <FiChevronDown className="-rotate-90" size={18} />
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-6">
          <button
            type="button"
            className="font-inter hidden items-center gap-1.5 text-sm text-white/70 transition-colors hover:text-white md:flex"
          >
            <FiGlobe size={16} />
            Vn
            <FiChevronDown size={14} />
          </button>

          {isAuthenticated ? (
            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                className="group flex items-center gap-3 rounded-full border border-white/10 bg-white/5 p-1.5 pr-4 transition-all hover:bg-white/10 active:scale-95"
              >
                <div className="from-primary to-primary/60 flex h-8 w-8 items-center justify-center rounded-full bg-linear-to-br text-sm font-bold text-black">
                  {user?.name?.[0].toUpperCase() || "U"}
                </div>
                <span className="font-inter text-[13px] font-medium text-white/90 group-hover:text-white">
                  Hi, {user?.name?.split(" ")[0] || "User"}
                </span>
                <FiChevronDown
                  className={`text-white/40 transition-transform duration-300 ${isUserMenuOpen ? "rotate-180" : ""}`}
                  size={14}
                />
              </button>

              <AnimatePresence>
                {isUserMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute right-0 mt-3 w-64 overflow-hidden rounded-2xl border border-white/10 bg-black/90 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.5)] backdrop-blur-xl"
                  >
                    {/* User Profile Summary */}
                    <div className="border-b border-white/5 p-4">
                      <p className="font-inter text-[13px] font-semibold text-white">
                        {user?.name}
                      </p>
                      <p className="font-inter mt-0.5 text-[11px] text-white/40">
                        {user?.email}
                      </p>
                    </div>

                    {/* Menu Items */}
                    <div className="p-1.5">
                      <Link
                        to="/login"
                        className="flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] text-white/70 transition-colors hover:bg-white/5 hover:text-white"
                        onClick={() => setIsUserMenuOpen(false)}
                      >
                        <IoBusinessOutline
                          size={16}
                          className="text-white/40"
                        />
                        Hub Center
                      </Link>
                      {canUseDashboard ? (
                        <Link
                          to={getDashboardHomePath(user?.role)}
                          className="flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] text-white/70 transition-colors hover:bg-white/5 hover:text-white"
                          onClick={() => setIsUserMenuOpen(false)}
                        >
                          <FiLayout size={16} className="text-white/40" />
                          Hub Dashboard
                        </Link>
                      ) : null}
                      {canUseAiPlayground ? (
                        <Link
                          to={PATHS.DASHBOARD.AI_PLAYGROUND.ROOT}
                          className="flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] text-white/70 transition-colors hover:bg-white/5 hover:text-white"
                          onClick={() => setIsUserMenuOpen(false)}
                        >
                          <FiCpu size={16} className="text-white/40" />
                          AI Playground
                        </Link>
                      ) : null}
                      {canUseDashboard && (
                        <>
                          <Link
                            to={PATHS.DASHBOARD.SETTINGS.ROOT}
                            className="flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] text-white/70 transition-colors hover:bg-white/5 hover:text-white"
                            onClick={() => setIsUserMenuOpen(false)}
                          >
                            <FiUser size={16} className="text-white/40" />
                            Hồ sơ của tôi
                          </Link>
                          <Link
                            to={PATHS.DASHBOARD.SETTINGS.SECURITY}
                            className="flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] text-white/70 transition-colors hover:bg-white/5 hover:text-white"
                            onClick={() => setIsUserMenuOpen(false)}
                          >
                            <FiSettings size={16} className="text-white/40" />
                            Bảo mật tài khoản
                          </Link>
                        </>
                      )}
                    </div>

                    {/* Logout */}
                    <div className="border-t border-white/5 p-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setIsUserMenuOpen(false);
                          logout();
                        }}
                        className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-[13px] text-red-400 transition-colors hover:bg-red-400/10"
                      >
                        <FiLogOut size={16} />
                        Đăng xuất
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <Link
              to="/login"
              className="font-inter rounded-full bg-white px-6 py-2 text-[13px] font-bold text-black shadow-lg transition-all hover:bg-white/90 active:scale-95"
            >
              Đăng nhập vào hệ thống
            </Link>
          )}
        </div>
      </div>
    </motion.header>
  );
}

function HubClientCard({ item }: { item: HubClient }) {
  const isActive = item.clientStatus === "active" && item.isActive !== false;

  if (!isActive) {
    return (
      <div className="flex cursor-not-allowed flex-col space-y-3 rounded-xl border border-white/5 bg-neutral-900/20 p-4 opacity-60 select-none">
        <div className="relative overflow-hidden rounded-lg outline-1 outline-white/5">
          <img
            src={
              item.clientLogoImage?.trim() ||
              "https://framerusercontent.com/images/gTH5qA521PTXYmAuTkvadn5fso.png?width=1292&height=450"
            }
            alt={item.clientName}
            className="h-44 w-full object-cover opacity-50 grayscale"
          />
          <div className="absolute inset-0 bg-black/40" />
        </div>
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h4 className="text-[15px] font-semibold tracking-tight text-white/80">
              {item.clientName}
            </h4>
            <span className="rounded-full border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[10px] font-medium text-rose-400">
              Ngưng hoạt động
            </span>
          </div>
          <p className="line-clamp-2 text-[13px] leading-relaxed text-white/40">
            {item.clientDescription}
          </p>
        </div>
        <div className="flex items-center gap-2 pt-2 text-[12px] font-medium text-rose-400/80">
          <span>Tạm ngưng phục vụ</span>
        </div>
      </div>
    );
  }

  return (
    <motion.a
      href={item.clientInternalUrl}
      variants={{
        hidden: { opacity: 0, y: 30, scale: 0.95 },
        visible: {
          opacity: 1,
          y: 0,
          scale: 1,
          transition: {
            duration: 0.8,
            ease: [0.16, 1, 0.3, 1],
          },
        },
      }}
      whileHover={{
        y: -6,
        backgroundColor: "rgba(38, 38, 38, 0.5)",
        borderColor: "rgba(255, 255, 255, 0.15)",
        transition: { duration: 0.3 },
      }}
      className="group flex cursor-pointer flex-col space-y-3 rounded-xl border border-white/5 bg-neutral-900/40 p-4 transition-colors duration-300"
    >
      <div className="relative overflow-hidden rounded-lg outline-1 outline-white/5 group-hover:outline-white/10">
        <img
          src={
            item.clientLogoImage?.trim() ||
            "https://framerusercontent.com/images/gTH5qA521PTXYmAuTkvadn5fso.png?width=1292&height=450"
          }
          alt={item.clientName}
          className="h-44 w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-linear-to-t from-black/80 to-transparent opacity-40 transition-opacity duration-300 group-hover:opacity-100" />
      </div>
      <div className="space-y-1">
        <h4 className="group-hover:text-primary-foreground text-[15px] font-semibold tracking-tight text-white transition-colors">
          {item.clientName}
        </h4>
        <p className="line-clamp-2 text-[13px] leading-relaxed text-white/50 group-hover:text-white/70">
          {item.clientDescription}
        </p>
      </div>
      <div className="flex items-center gap-2 pt-2 text-[12px] font-medium text-white/40 transition-colors group-hover:text-white">
        <span>Khám phá ngay</span>
        <FiChevronDown className="-rotate-90" size={14} />
      </div>
    </motion.a>
  );
}

function HubClientCardSkeleton() {
  return (
    <div className="flex flex-col space-y-3 rounded-xl border border-white/5 bg-neutral-900/40 p-4">
      <div className="h-44 w-full animate-pulse rounded-lg bg-white/5" />
      <div className="space-y-2">
        <div className="h-5 w-2/3 animate-pulse rounded bg-white/5" />
        <div className="h-4 w-full animate-pulse rounded bg-white/5" />
      </div>
    </div>
  );
}
