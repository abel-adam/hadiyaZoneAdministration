// client/src/components/layout/Navbar.jsx
import React, { useState, useRef, useEffect } from "react";
import { NavLink, Link, useNavigate, useLocation } from "react-router-dom";
import {
  motion,
  AnimatePresence,
  useScroll,
  useSpring,
  useReducedMotion,
} from "framer-motion";
import {
  Landmark,
  Search,
  Globe,
  Menu,
  X,
  ChevronDown,
  Newspaper,
  Calendar,
  Megaphone,
  Compass,
  FileText,
  Images,
  Lock,
  Check,
} from "lucide-react";
import { portalService, getUploadsUrl } from "../../services/portalService";

const NEWS_SUB_LINKS = [
  {
    to: "/news",
    label: "Official News",
    desc: "Verified press releases & zone reports",
    icon: Newspaper,
  },
  {
    to: "/events",
    label: "Events",
    desc: "Public forums, summits & exhibitions",
    icon: Calendar,
  },
  {
    to: "/announcements",
    label: "Announcements",
    desc: "Notices, procurement bids & tenders",
    icon: Megaphone,
  },
];

const EXPLORE_SUB_LINKS = [
  {
    to: "/tourism",
    label: "Tourism",
    desc: "Heritage sites, wetlands & hotels",
    icon: Compass,
  },
  {
    to: "/documents",
    label: "Documents",
    desc: "Directives, forms & public reports",
    icon: FileText,
  },
  {
    to: "/gallery",
    label: "Gallery",
    desc: "Civic photography & visual archive",
    icon: Images,
  },
];

const LANGUAGES = [
  { code: "EN", label: "English" },
  { code: "አማ", label: "አማርኛ (Amharic)" },
  { code: "HD", label: "Hadiyyisa" },
];

const PRIMARY_NAV_LINKS = [
  { to: "/", label: "Home", end: true },
  { to: "/about", label: "About Us" },
  { to: "/initiatives", label: "Initiatives" },
];

const SECONDARY_NAV_LINKS = [
  { to: "/offices", label: "Offices" },
  { to: "/services", label: "Services" },
  { to: "/tourism", label: "Tourism", desktopOnlyXl: true },
  { to: "/documents", label: "Documents", desktopOnlyXl: true },
  { to: "/gallery", label: "Gallery", desktopOnlyXl: true },
  { to: "/contact", label: "Contact" },
];

const ALL_MOBILE_AFTER_NEWS = [
  { to: "/offices", label: "Offices" },
  { to: "/services", label: "Services" },
  { to: "/tourism", label: "Tourism" },
  { to: "/documents", label: "Documents" },
  { to: "/gallery", label: "Gallery" },
  { to: "/contact", label: "Contact" },
];

const Navbar = () => {
  const [hoveredNavKey, setHoveredNavKey] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [newsDropdownOpen, setNewsDropdownOpen] = useState(false);
  const [exploreDropdownOpen, setExploreDropdownOpen] = useState(false);
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);
  const [mobileNewsOpen, setMobileNewsOpen] = useState(true);
  const [scrolled, setScrolled] = useState(false);
  const [isXlDesktop, setIsXlDesktop] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1280 : true
  );
  const [logoUrl, setLogoUrl] = useState("");
  const [language, setLanguage] = useState(() => {
    try {
      return localStorage.getItem("hadiya_portal_lang") || "EN";
    } catch {
      return "EN";
    }
  });

  const dropdownRef = useRef(null);
  const exploreRef = useRef(null);
  const langRef = useRef(null);
  const newsTimeoutRef = useRef(null);
  const exploreTimeoutRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 32,
    restDelta: 0.001,
  });

  const isNewsActive =
    location.pathname === "/news" ||
    location.pathname === "/events" ||
    location.pathname === "/announcements";

  const isExploreActive =
    location.pathname === "/tourism" ||
    location.pathname === "/documents" ||
    location.pathname === "/gallery";

  useEffect(() => {
    let mounted = true;
    portalService
      .getHomeData()
      .then((data) => {
        if (mounted && data?.settings?.logo_url) {
          setLogoUrl(data.settings.logo_url);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1280px)");
    const updateMatch = () => setIsXlDesktop(mq.matches);
    updateMatch();
    mq.addEventListener("change", updateMatch);
    return () => mq.removeEventListener("change", updateMatch);
  }, []);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setNewsDropdownOpen(false);
      }
      if (exploreRef.current && !exploreRef.current.contains(event.target)) {
        setExploreDropdownOpen(false);
      }
      if (langRef.current && !langRef.current.contains(event.target)) {
        setLangDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      if (newsTimeoutRef.current) clearTimeout(newsTimeoutRef.current);
      if (exploreTimeoutRef.current) clearTimeout(exploreTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    setNewsDropdownOpen(false);
    setExploreDropdownOpen(false);
    setLangDropdownOpen(false);
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  const handleSelectLanguage = (code) => {
    setLanguage(code);
    setLangDropdownOpen(false);
    try {
      localStorage.setItem("hadiya_portal_lang", code);
    } catch {
      // ignore storage failure
    }
  };

  const renderNavLink = (link, extraClass = "") => (
    <NavLink
      key={link.to}
      to={link.to}
      end={link.end}
      onMouseEnter={() => setHoveredNavKey(link.to)}
      className={({ isActive }) =>
        `relative whitespace-nowrap rounded-full px-2.5 2xl:px-3.5 py-1.5 text-[12.5px] xl:text-[13px] 2xl:text-sm transition-colors duration-200 ${
          isActive
            ? "text-white font-medium"
            : hoveredNavKey === link.to
              ? "text-[#971A28] font-medium"
              : "text-[#18191C] hover:text-[#971A28] font-medium"
        } ${extraClass}`
      }
    >
      {({ isActive }) => (
        <>
          {hoveredNavKey === link.to && !isActive && !shouldReduceMotion && (
            <motion.span
              layoutId="navbarHoverPill"
              transition={{ type: "spring", stiffness: 380, damping: 32 }}
              className="absolute inset-0 rounded-full bg-white shadow-2xs"
            />
          )}
          {isActive &&
            (shouldReduceMotion ? (
              <span className="absolute inset-0 rounded-full bg-[#971A28] border border-[#E5A124] shadow-xs" />
            ) : (
              <motion.span
                layoutId="navbarActivePill"
                transition={{ type: "spring", stiffness: 380, damping: 32 }}
                className="absolute inset-0 rounded-full bg-[#971A28] border border-[#E5A124] shadow-xs"
              />
            ))}
          <span className="relative z-10 inline-flex items-center gap-1.5">
            {link.label}
          </span>
        </>
      )}
    </NavLink>
  );

  return (
    <header className="sticky top-0 z-50 w-full">
      {/* Unified Header Matching Brand Color */}
      <div
        className={`relative border-b-2 border-[#653D34] bg-[#FFFDF9] text-[#18191C] transition-all duration-300 ${
          scrolled ? "shadow-md" : "shadow-xs"
        }`}
      >
        <div
          className={`mx-auto flex max-w-[1380px] items-center justify-between gap-2 sm:gap-3 px-3.5 sm:px-6 xl:px-8 transition-all duration-300 ${
            scrolled
              ? "min-h-[68px] sm:min-h-[76px] py-2"
              : "min-h-[76px] sm:min-h-[86px] py-2.5 sm:py-3"
          }`}
        >
          {/* Left: Official Emblem & Brand Identity */}
          <Link to="/" className="flex min-w-0 shrink-0 items-center gap-2.5 sm:gap-3 group">
            <div className="flex h-10 w-10 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-2xl border border-[#653D34]/25 bg-white text-[#653D34] shadow-xs overflow-hidden transition-all duration-300 group-hover:scale-105">
              {logoUrl ? (
                <img
                  src={getUploadsUrl(logoUrl)}
                  alt="Hadiya Zone Emblem"
                  className="h-full w-full object-contain p-1"
                  onError={() => setLogoUrl("")}
                />
              ) : (
                <svg
                  viewBox="0 0 36 36"
                  fill="none"
                  className="h-6 w-6 sm:h-8 sm:w-8 text-[#653D34]"
                  aria-hidden="true"
                >
                  <path
                    d="M18 3L21.6 10.4L29.8 9.2L26.2 16.5L33 20.8L25.4 23.6L26.4 31.6L19.1 27.6L18 35L16.9 27.6L9.6 31.6L10.6 23.6L3 20.8L9.8 16.5L6.2 9.2L14.4 10.4L18 3Z"
                    stroke="currentColor"
                    strokeWidth="1.25"
                    strokeLinejoin="round"
                  />
                  <circle cx="18" cy="18.5" r="5" stroke="#E5A124" strokeWidth="1.35" />
                  <circle cx="18" cy="18.5" r="1.8" fill="#E5A124" />
                </svg>
              )}
            </div>
            <div className="min-w-0 leading-tight">
              <div className="text-[13px] sm:text-base 2xl:text-lg font-bold tracking-wider text-[#18191C] whitespace-nowrap uppercase">
                HADIYA ZONE
              </div>
              <div className="text-[9px] sm:text-[10px] font-semibold tracking-[0.16em] sm:tracking-[0.22em] text-[#653D34] whitespace-nowrap uppercase mt-0.5">
                ADMINISTRATION
              </div>
            </div>
          </Link>

          {/* Center: Crisp Navigation Track */}
          <nav
            aria-label="Primary navigation"
            onMouseLeave={() => setHoveredNavKey(null)}
            className="hidden lg:flex items-center gap-0.5 rounded-full border border-[#653D34]/15 bg-[#F5F2EC] p-1"
          >
            {PRIMARY_NAV_LINKS.map((link) => renderNavLink(link))}

            {/* News Dropdown (News, Events, Announcements) */}
            <div
              ref={dropdownRef}
              className="relative"
              onMouseEnter={() => {
                setHoveredNavKey("news");
                if (newsTimeoutRef.current) clearTimeout(newsTimeoutRef.current);
                setNewsDropdownOpen(true);
              }}
              onMouseLeave={() => {
                newsTimeoutRef.current = setTimeout(() => {
                  setNewsDropdownOpen(false);
                }, 180);
              }}
            >
              <button
                type="button"
                onClick={() => setNewsDropdownOpen((prev) => !prev)}
                className={`relative whitespace-nowrap inline-flex items-center gap-1 rounded-full px-2.5 2xl:px-3.5 py-1.5 text-[12.5px] xl:text-[13px] 2xl:text-sm transition-colors duration-200 cursor-pointer ${
                  isNewsActive
                    ? "text-white font-medium"
                    : hoveredNavKey === "news"
                      ? "text-[#971A28] font-medium"
                      : "text-[#18191C] hover:text-[#971A28] font-medium"
                }`}
                aria-expanded={newsDropdownOpen}
              >
                {hoveredNavKey === "news" && !isNewsActive && !shouldReduceMotion && (
                  <motion.span
                    layoutId="navbarHoverPill"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-white shadow-2xs"
                  />
                )}
                {isNewsActive &&
                  (shouldReduceMotion ? (
                    <span className="absolute inset-0 rounded-full bg-[#971A28] border border-[#E5A124] shadow-xs" />
                  ) : (
                    <motion.span
                      layoutId="navbarActivePill"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-[#971A28] border border-[#E5A124] shadow-xs"
                    />
                  ))}
                <span className="relative z-10 inline-flex items-center gap-1">
                  <span>News</span>
                  <ChevronDown
                    size={13}
                    className={`transition-transform duration-200 ${
                      newsDropdownOpen ? "rotate-180" : ""
                    }`}
                  />
                </span>
              </button>

              <AnimatePresence>
                {newsDropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.98 }}
                    transition={{ duration: 0.16 }}
                    className="absolute left-0 top-full mt-3 w-72 rounded-2xl border border-stone-200 bg-white p-2 shadow-xl z-50"
                  >
                    <div className="space-y-1">
                      {NEWS_SUB_LINKS.map((sub) => {
                        const Icon = sub.icon;
                        const isSubActive = location.pathname === sub.to;
                        return (
                          <Link
                            key={sub.to}
                            to={sub.to}
                            onClick={() => setNewsDropdownOpen(false)}
                            className={`flex items-start gap-3 rounded-xl p-2.5 transition ${
                              isSubActive
                                ? "bg-[#FFF1F2] text-[#653D34]"
                                : "text-stone-700 hover:bg-stone-50 hover:text-[#653D34]"
                            }`}
                          >
                            <div
                              className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                                isSubActive
                                  ? "bg-[#653D34] text-white"
                                  : "bg-[#FFFDF9] border border-stone-200 text-[#653D34]"
                              }`}
                            >
                              <Icon size={14} />
                            </div>
                            <div>
                              <div className="text-xs font-semibold leading-tight text-[#18191C]">
                                {sub.label}
                              </div>
                              <div className="text-[11px] text-stone-500 leading-snug mt-0.5 font-normal">
                                {sub.desc}
                              </div>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {SECONDARY_NAV_LINKS.slice(0, 2).map((link) => renderNavLink(link))}

            {isXlDesktop ? (
              SECONDARY_NAV_LINKS.slice(2, 5).map((link) => renderNavLink(link))
            ) : (
              <div
                ref={exploreRef}
                className="relative"
                onMouseEnter={() => {
                  setHoveredNavKey("explore");
                  if (exploreTimeoutRef.current) clearTimeout(exploreTimeoutRef.current);
                  setExploreDropdownOpen(true);
                }}
                onMouseLeave={() => {
                  exploreTimeoutRef.current = setTimeout(() => {
                    setExploreDropdownOpen(false);
                  }, 180);
                }}
              >
                <button
                  type="button"
                  onClick={() => setExploreDropdownOpen((prev) => !prev)}
                  className={`relative whitespace-nowrap inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[12.5px] transition-colors duration-200 cursor-pointer ${
                    isExploreActive
                      ? "text-white font-medium"
                      : hoveredNavKey === "explore"
                        ? "text-[#971A28] font-medium"
                        : "text-[#18191C] hover:text-[#971A28] font-medium"
                  }`}
                  aria-expanded={exploreDropdownOpen}
                >
                  {hoveredNavKey === "explore" && !isExploreActive && !shouldReduceMotion && (
                    <motion.span
                      layoutId="navbarHoverPill"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-white shadow-2xs"
                    />
                  )}
                  {isExploreActive &&
                    (shouldReduceMotion ? (
                      <span className="absolute inset-0 rounded-full bg-[#971A28] border border-[#E5A124] shadow-xs" />
                    ) : (
                      <motion.span
                        layoutId="navbarActivePill"
                        transition={{ type: "spring", stiffness: 380, damping: 32 }}
                        className="absolute inset-0 rounded-full bg-[#971A28] border border-[#E5A124] shadow-xs"
                      />
                    ))}
                  <span className="relative z-10 inline-flex items-center gap-1">
                    <span>Explore</span>
                    <ChevronDown
                      size={13}
                      className={`transition-transform duration-200 ${
                        exploreDropdownOpen ? "rotate-180" : ""
                      }`}
                    />
                  </span>
                </button>

                <AnimatePresence>
                  {exploreDropdownOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.98 }}
                      transition={{ duration: 0.16 }}
                      className="absolute right-0 top-full mt-3 w-64 rounded-2xl border border-stone-200 bg-white p-2 shadow-xl z-50"
                    >
                      <div className="space-y-1">
                        {EXPLORE_SUB_LINKS.map((sub) => {
                          const Icon = sub.icon;
                          const isSubActive = location.pathname === sub.to;
                          return (
                            <Link
                              key={sub.to}
                              to={sub.to}
                              onClick={() => setExploreDropdownOpen(false)}
                              className={`flex items-start gap-3 rounded-xl p-2.5 transition ${
                                isSubActive
                                  ? "bg-[#FFF1F2] text-[#653D34]"
                                  : "text-stone-700 hover:bg-stone-50 hover:text-[#653D34]"
                              }`}
                            >
                              <div
                                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                                  isSubActive
                                    ? "bg-[#653D34] text-white"
                                    : "bg-[#FFFDF9] border border-stone-200 text-[#653D34]"
                                }`}
                              >
                                <Icon size={14} />
                              </div>
                              <div>
                                <div className="text-xs font-semibold leading-tight text-[#18191C]">
                                  {sub.label}
                                </div>
                                <div className="text-[11px] text-stone-500 leading-snug mt-0.5 font-normal">
                                  {sub.desc}
                                </div>
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {renderNavLink(SECONDARY_NAV_LINKS[5])}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate("/search")}
              aria-label="Search website"
              title="Search Hadiya Zone portal"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#653D34]/25 bg-white text-[#18191C] transition hover:border-[#653D34] hover:text-[#653D34] cursor-pointer shrink-0"
            >
              <Search size={16} />
            </button>

            <div ref={langRef} className="relative hidden sm:block shrink-0">
              <button
                type="button"
                onClick={() => setLangDropdownOpen((prev) => !prev)}
                aria-label="Select language"
                aria-expanded={langDropdownOpen}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#653D34]/25 bg-white px-2.5 py-1.5 text-xs font-medium text-[#18191C] transition hover:border-[#653D34] cursor-pointer"
              >
                <Globe size={13} className="text-[#653D34]" />
                <span>{language}</span>
                <ChevronDown
                  size={12}
                  className={`text-stone-500 transition-transform duration-200 ${
                    langDropdownOpen ? "rotate-180 text-[#653D34]" : ""
                  }`}
                />
              </button>

              <AnimatePresence>
                {langDropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.98 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 top-full mt-2.5 w-44 rounded-2xl border border-stone-200 bg-white p-1.5 shadow-xl z-50"
                  >
                    {LANGUAGES.map((lang) => {
                      const active = language === lang.code;
                      return (
                        <button
                          key={lang.code}
                          type="button"
                          onClick={() => handleSelectLanguage(lang.code)}
                          className={`w-full flex items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition cursor-pointer ${
                            active
                              ? "bg-[#971A28] text-white font-medium"
                              : "text-stone-700 hover:bg-stone-100 hover:text-[#18191C]"
                          }`}
                        >
                          <span>{lang.label}</span>
                          {active && <Check size={13} className="text-[#E5A124]" />}
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <Link
              to="/admin/login"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#653D34] bg-[#653D34] hover:bg-[#7E1420] px-3 sm:px-4 py-1.5 sm:py-2 text-[11px] sm:text-xs font-semibold tracking-wider text-white shadow-xs transition-all whitespace-nowrap shrink-0"
            >
              <Lock size={12} className="hidden sm:inline-block text-[#E5A124]" />
              <span>LOG IN</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#653D34]/25 bg-white text-[#18191C] hover:border-[#653D34] hover:text-[#653D34] lg:hidden cursor-pointer shrink-0 transition"
            >
              {mobileOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
          </div>
        </div>

        {/* Scroll Progress Hairline */}
        <div className="h-[2px] w-full bg-stone-200 overflow-hidden">
          <motion.div
            style={{ scaleX: shouldReduceMotion ? 0 : smoothProgress, originX: 0 }}
            className="h-full w-full bg-[#653D34]"
          />
        </div>
      </div>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-40 bg-black/50 lg:hidden"
            />

            <motion.aside
              initial={{ x: "100%", opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: "100%", opacity: 0 }}
              transition={{ type: "spring", damping: 26, stiffness: 260 }}
              className="fixed top-0 right-0 z-50 h-full w-[300px] max-w-[85vw] overflow-y-auto bg-[#FFFDF9] border-l border-[#653D34]/25 shadow-2xl flex flex-col justify-between text-[#18191C] lg:hidden"
            >
              <div className="h-1 w-full bg-[#653D34]" />

              <div className="p-5 flex-1">
                <div className="flex items-center justify-between pb-4 border-b border-stone-200">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#653D34]/25 bg-white text-[#653D34]">
                      <Landmark size={18} strokeWidth={2} />
                    </div>
                    <div>
                      <div className="text-xs font-bold tracking-wider text-[#18191C]">
                        HADIYA ZONE
                      </div>
                      <div className="text-[9px] font-semibold tracking-widest text-[#653D34]">
                        WEBSITE MENU
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    aria-label="Close menu"
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 hover:text-[#18191C] transition cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2">
                  <span className="inline-flex items-center gap-1.5 text-xs text-stone-600">
                    <Globe size={13} className="text-[#653D34]" />
                    <span>Language</span>
                  </span>
                  <div className="flex items-center gap-1">
                    {LANGUAGES.map((lang) => (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => handleSelectLanguage(lang.code)}
                        className={`rounded-lg px-2 py-1 text-[11px] font-medium transition cursor-pointer ${
                          language === lang.code
                            ? "bg-[#971A28] text-white"
                            : "text-stone-600 hover:bg-stone-100"
                        }`}
                      >
                        {lang.code}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-4 flex flex-col space-y-1">
                  {PRIMARY_NAV_LINKS.map((link) => (
                    <NavLink
                      key={link.to}
                      to={link.to}
                      end={link.end}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm transition ${
                          isActive
                            ? "bg-[#971A28] text-white font-medium"
                            : "text-[#18191C] hover:bg-stone-100 font-normal"
                        }`
                      }
                    >
                      {link.label}
                    </NavLink>
                  ))}

                  <div className="rounded-xl border border-stone-200 bg-white overflow-hidden my-1">
                    <button
                      type="button"
                      onClick={() => setMobileNewsOpen((prev) => !prev)}
                      className="w-full flex items-center justify-between px-3.5 py-2.5 text-sm font-medium text-[#18191C] cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        News &amp; Updates
                      </span>
                      <ChevronDown
                        size={15}
                        className={`transition-transform duration-200 ${
                          mobileNewsOpen ? "rotate-180 text-[#653D34]" : "text-stone-400"
                        }`}
                      />
                    </button>

                    {mobileNewsOpen && (
                      <div className="border-t border-stone-200 bg-[#FAFAFA] px-2 py-1.5 space-y-1">
                        {NEWS_SUB_LINKS.map((sub) => {
                          const Icon = sub.icon;
                          const isSubActive = location.pathname === sub.to;
                          return (
                            <NavLink
                              key={sub.to}
                              to={sub.to}
                              onClick={() => setMobileOpen(false)}
                              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs transition ${
                                isSubActive
                                  ? "bg-[#971A28] text-white font-medium"
                                  : "text-stone-700 hover:bg-stone-100 font-normal"
                              }`}
                            >
                              <Icon
                                size={14}
                                className={isSubActive ? "text-white" : "text-[#653D34]"}
                              />
                              <span>{sub.label}</span>
                            </NavLink>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {ALL_MOBILE_AFTER_NEWS.map((link) => (
                    <NavLink
                      key={link.to}
                      to={link.to}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm transition ${
                          isActive
                            ? "bg-[#971A28] text-white font-medium"
                            : "text-[#18191C] hover:bg-stone-100 font-normal"
                        }`
                      }
                    >
                      {link.label}
                    </NavLink>
                  ))}
                </div>
              </div>

              <div className="p-5 border-t border-stone-200 bg-white">
                <Link
                  to="/admin/login"
                  onClick={() => setMobileOpen(false)}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-full border border-[#653D34] bg-[#653D34] hover:bg-[#7E1420] text-white font-medium text-xs tracking-wider uppercase transition shadow-xs"
                >
                  <Lock size={13} className="text-[#E5A124]" />
                  <span>Administrator Log In</span>
                </Link>
                <div className="mt-3 text-center text-[11px] text-stone-500">
                  Hadiya Zone Administration © {new Date().getFullYear()}
                </div>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </header>
  );
};

export default Navbar;
