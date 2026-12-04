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
  FileText,
  Images,
  MapPinned,
  ClipboardCheck,
  Building2,
  Briefcase,
  Gavel,
  Lock,
  Check,
} from "lucide-react";
import { getUploadsUrl } from "../../services/portalService";
import { useLanguage, SUPPORTED_LANGUAGES } from "../../context/LanguageContext";
import { usePortalData } from "../../context/PortalDataContext";
import { getCurrentEcYearLabel } from "../../utils/ethiopianCalendar";

const NEWS_SUB_LINKS = [
  {
    to: "/news",
    labelKey: "navOfficialNews",
    icon: Newspaper,
  },
  {
    to: "/events",
    labelKey: "navEvents",
    icon: Calendar,
  },
  {
    to: "/procurement",
    labelKey: "navProcurement",
    icon: Gavel,
  },
  {
    to: "/vacancies",
    labelKey: "navVacancies",
    icon: Briefcase,
  },
];

const EXPLORE_SUB_LINKS = [
  {
    to: "/track",
    labelKey: "navTrack",
    icon: ClipboardCheck,
  },
  {
    to: "/documents",
    labelKey: "navDocuments",
    icon: FileText,
  },
  {
    to: "/gallery",
    labelKey: "navGallery",
    icon: Images,
  },
];

const PRIMARY_NAV_LINKS = [
  { to: "/", labelKey: "navHome", end: true },
  { to: "/about", labelKey: "navAbout" },
  { to: "/initiatives", labelKey: "navInitiatives" },
];

const OFFICES_SUB_LINKS = [
  {
    to: "/offices",
    labelKey: "navSectorOffices",
    icon: Building2,
  },
  {
    to: "/woredas",
    labelKey: "navWoredas",
    icon: MapPinned,
  },
];

const CORE_MIDDLE_LINKS = [
  { to: "/services", labelKey: "navServices" },
  { to: "/tourism", labelKey: "navTourism" },
];

const ALL_MOBILE_AFTER_NEWS = [
  { to: "/services", labelKey: "navServices" },
  { to: "/tourism", labelKey: "navTourism" },
  { to: "/track", labelKey: "navTrack" },
  { to: "/documents", labelKey: "navDocuments" },
  { to: "/gallery", labelKey: "navGallery" },
  { to: "/contact", labelKey: "navContact" },
];

const Navbar = () => {
  const { language, apiLang, setLanguage, t } = useLanguage();
  const { data } = usePortalData();
  const [hoveredNavKey, setHoveredNavKey] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [newsDropdownOpen, setNewsDropdownOpen] = useState(false);
  const [officesDropdownOpen, setOfficesDropdownOpen] = useState(false);
  const [exploreDropdownOpen, setExploreDropdownOpen] = useState(false);
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);
  const [mobileNewsOpen, setMobileNewsOpen] = useState(true);
  const [mobileOfficesOpen, setMobileOfficesOpen] = useState(true);
  const [scrolled, setScrolled] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const dropdownRef = useRef(null);
  const officesRef = useRef(null);
  const exploreRef = useRef(null);
  const langRef = useRef(null);
  const newsTimeoutRef = useRef(null);
  const officesTimeoutRef = useRef(null);
  const exploreTimeoutRef = useRef(null);
  const newsHoverTsRef = useRef(0);
  const officesHoverTsRef = useRef(0);
  const exploreHoverTsRef = useRef(0);
  const navigate = useNavigate();
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 32,
    restDelta: 0.001,
  });

  const logoUrl = !logoError ? data?.settings?.logo_url || "" : "";

  const isNewsActive =
    location.pathname === "/news" ||
    location.pathname === "/events" ||
    location.pathname === "/announcements" ||
    location.pathname.startsWith("/procurement") ||
    location.pathname.startsWith("/vacancies");

  const isOfficesActive =
    location.pathname === "/offices" ||
    location.pathname.startsWith("/offices/") ||
    location.pathname === "/woredas";

  const isExploreActive =
    location.pathname === "/track" ||
    location.pathname === "/documents" ||
    location.pathname === "/gallery";

  useEffect(() => {
    setLogoError(false);
  }, [data?.settings?.logo_url]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setNewsDropdownOpen(false);
      }
      if (officesRef.current && !officesRef.current.contains(event.target)) {
        setOfficesDropdownOpen(false);
      }
      if (exploreRef.current && !exploreRef.current.contains(event.target)) {
        setExploreDropdownOpen(false);
      }
      if (langRef.current && !langRef.current.contains(event.target)) {
        setLangDropdownOpen(false);
      }
    }
    function handleEscape(event) {
      if (event.key === "Escape") {
        setNewsDropdownOpen(false);
        setOfficesDropdownOpen(false);
        setExploreDropdownOpen(false);
        setLangDropdownOpen(false);
        setMobileOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
      if (newsTimeoutRef.current) clearTimeout(newsTimeoutRef.current);
      if (officesTimeoutRef.current) clearTimeout(officesTimeoutRef.current);
      if (exploreTimeoutRef.current) clearTimeout(exploreTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    setNewsDropdownOpen(false);
    setOfficesDropdownOpen(false);
    setExploreDropdownOpen(false);
    setLangDropdownOpen(false);
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  const handleSelectLanguage = (code) => {
    setLanguage(code);
    setLangDropdownOpen(false);
  };

  const handleNewsClick = () => {
    // Prevent click right after mouseEnter (< 280ms) from unexpectedly snapping the menu shut
    if (newsDropdownOpen && Date.now() - newsHoverTsRef.current < 280) {
      return;
    }
    setNewsDropdownOpen((prev) => !prev);
  };

  const handleOfficesClick = () => {
    if (officesDropdownOpen && Date.now() - officesHoverTsRef.current < 280) {
      return;
    }
    setOfficesDropdownOpen((prev) => !prev);
  };

  const handleExploreClick = () => {
    if (exploreDropdownOpen && Date.now() - exploreHoverTsRef.current < 280) {
      return;
    }
    setExploreDropdownOpen((prev) => !prev);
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
            {t(link.labelKey)}
          </span>
        </>
      )}
    </NavLink>
  );

  return (
    <header className="sticky top-0 z-50 w-full">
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
                  onError={() => setLogoError(true)}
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
                {t("brandZone")}
              </div>
              <div className="text-[9px] sm:text-[10px] font-semibold tracking-[0.16em] sm:tracking-[0.22em] text-[#653D34] whitespace-nowrap uppercase mt-0.5">
                {t("brandSub")}
              </div>
            </div>
          </Link>

          {/* Center Navigation Track */}
          <nav
            aria-label="Primary navigation"
            onMouseLeave={() => setHoveredNavKey(null)}
            className="hidden lg:flex items-center gap-0.5 rounded-full border border-[#653D34]/15 bg-[#F5F2EC] p-1"
          >
            {PRIMARY_NAV_LINKS.map((link) => renderNavLink(link))}

            {/* News Dropdown */}
            <div
              ref={dropdownRef}
              className="relative"
              onMouseEnter={() => {
                setHoveredNavKey("news");
                if (newsTimeoutRef.current) clearTimeout(newsTimeoutRef.current);
                if (!newsDropdownOpen) {
                  newsHoverTsRef.current = Date.now();
                }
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
                onClick={handleNewsClick}
                aria-haspopup="menu"
                aria-expanded={newsDropdownOpen}
                className={`relative whitespace-nowrap inline-flex items-center gap-1 rounded-full px-2.5 2xl:px-3.5 py-1.5 text-[12.5px] xl:text-[13px] 2xl:text-sm transition-colors duration-200 cursor-pointer ${
                  isNewsActive
                    ? "text-white font-medium"
                    : hoveredNavKey === "news"
                      ? "text-[#971A28] font-medium"
                      : "text-[#18191C] hover:text-[#971A28] font-medium"
                }`}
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
                  <span>{t("navNews")}</span>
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
                    className="absolute left-0 top-full mt-3 w-52 rounded-2xl border border-stone-200 bg-white p-1.5 shadow-xl z-50"
                  >
                    <div className="space-y-0.5">
                      {NEWS_SUB_LINKS.map((sub) => {
                        const isSubActive =
                          location.pathname === sub.to ||
                          location.pathname.startsWith(`${sub.to}/`);
                        return (
                          <Link
                            key={sub.to}
                            to={sub.to}
                            onClick={() => setNewsDropdownOpen(false)}
                            className={`block rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                              isSubActive
                                ? "bg-[#FFF1F2] text-[#971A28]"
                                : "text-[#18191C] hover:bg-stone-50 hover:text-[#971A28]"
                            }`}
                          >
                            {t(sub.labelKey)}
                          </Link>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Offices & Woredas Dropdown */}
            <div
              ref={officesRef}
              className="relative"
              onMouseEnter={() => {
                setHoveredNavKey("offices");
                if (officesTimeoutRef.current) clearTimeout(officesTimeoutRef.current);
                if (!officesDropdownOpen) {
                  officesHoverTsRef.current = Date.now();
                }
                setOfficesDropdownOpen(true);
              }}
              onMouseLeave={() => {
                officesTimeoutRef.current = setTimeout(() => {
                  setOfficesDropdownOpen(false);
                }, 180);
              }}
            >
              <button
                type="button"
                onClick={handleOfficesClick}
                aria-haspopup="menu"
                aria-expanded={officesDropdownOpen}
                className={`relative whitespace-nowrap inline-flex items-center gap-1 rounded-full px-2.5 2xl:px-3.5 py-1.5 text-[12.5px] xl:text-[13px] 2xl:text-sm transition-colors duration-200 cursor-pointer ${
                  isOfficesActive
                    ? "text-white font-medium"
                    : hoveredNavKey === "offices"
                      ? "text-[#971A28] font-medium"
                      : "text-[#18191C] hover:text-[#971A28] font-medium"
                }`}
              >
                {hoveredNavKey === "offices" && !isOfficesActive && !shouldReduceMotion && (
                  <motion.span
                    layoutId="navbarHoverPill"
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-white shadow-2xs"
                  />
                )}
                {isOfficesActive &&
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
                  <span>{t("navOffices")}</span>
                  <ChevronDown
                    size={13}
                    className={`transition-transform duration-200 ${
                      officesDropdownOpen ? "rotate-180" : ""
                    }`}
                  />
                </span>
              </button>

              <AnimatePresence>
                {officesDropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.98 }}
                    transition={{ duration: 0.16 }}
                    className="absolute left-0 top-full mt-3 w-52 rounded-2xl border border-stone-200 bg-white p-1.5 shadow-xl z-50"
                  >
                    <div className="space-y-0.5">
                      {OFFICES_SUB_LINKS.map((sub) => {
                        const isSubActive =
                          sub.to === "/offices"
                            ? location.pathname.startsWith("/offices")
                            : location.pathname === sub.to;
                        return (
                          <Link
                            key={sub.to}
                            to={sub.to}
                            onClick={() => setOfficesDropdownOpen(false)}
                            className={`block rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                              isSubActive
                                ? "bg-[#FFF1F2] text-[#971A28]"
                                : "text-[#18191C] hover:bg-stone-50 hover:text-[#971A28]"
                            }`}
                          >
                            {t(sub.labelKey)}
                          </Link>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {CORE_MIDDLE_LINKS.map((link) => renderNavLink(link))}

            {/* Explore Dropdown (Ticket Status, Documents, Gallery) */}
            <div
              ref={exploreRef}
              className="relative"
              onMouseEnter={() => {
                setHoveredNavKey("explore");
                if (exploreTimeoutRef.current) clearTimeout(exploreTimeoutRef.current);
                if (!exploreDropdownOpen) {
                  exploreHoverTsRef.current = Date.now();
                }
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
                onClick={handleExploreClick}
                aria-haspopup="menu"
                aria-expanded={exploreDropdownOpen}
                className={`relative whitespace-nowrap inline-flex items-center gap-1 rounded-full px-2.5 2xl:px-3.5 py-1.5 text-[12.5px] xl:text-[13px] 2xl:text-sm transition-colors duration-200 cursor-pointer ${
                  isExploreActive
                    ? "text-white font-medium"
                    : hoveredNavKey === "explore"
                      ? "text-[#971A28] font-medium"
                      : "text-[#18191C] hover:text-[#971A28] font-medium"
                }`}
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
                  <span>{t("navExplore")}</span>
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
                    className="absolute right-0 top-full mt-3 w-48 rounded-2xl border border-stone-200 bg-white p-1.5 shadow-xl z-50"
                  >
                    <div className="space-y-0.5">
                      {EXPLORE_SUB_LINKS.map((sub) => {
                        const isSubActive = location.pathname === sub.to;
                        return (
                          <Link
                            key={sub.to}
                            to={sub.to}
                            onClick={() => setExploreDropdownOpen(false)}
                            className={`block rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                              isSubActive
                                ? "bg-[#FFF1F2] text-[#971A28]"
                                : "text-[#18191C] hover:bg-stone-50 hover:text-[#971A28]"
                            }`}
                          >
                            {t(sub.labelKey)}
                          </Link>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {renderNavLink({ to: "/contact", labelKey: "navContact" })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate("/search")}
              aria-label={t("navSearchLabel")}
              title={t("navSearchLabel")}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#653D34]/25 bg-white text-[#18191C] transition hover:border-[#653D34] hover:text-[#653D34] cursor-pointer shrink-0"
            >
              <Search size={16} />
            </button>

            <div ref={langRef} className="relative hidden sm:block shrink-0">
              <button
                type="button"
                onClick={() => setLangDropdownOpen((prev) => !prev)}
                aria-label={t("navLanguage")}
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
                    {SUPPORTED_LANGUAGES.map((lang) => {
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
              <span>{t("navLogin")}</span>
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
                    <span>{t("navLanguage")}</span>
                  </span>
                  <div className="flex items-center gap-1">
                    {SUPPORTED_LANGUAGES.map((lang) => (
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
                      {t(link.labelKey)}
                    </NavLink>
                  ))}

                  <div className="rounded-xl border border-stone-200 bg-white overflow-hidden my-1">
                    <button
                      type="button"
                      onClick={() => setMobileNewsOpen((prev) => !prev)}
                      className="w-full flex items-center justify-between px-3.5 py-2.5 text-sm font-medium text-[#18191C] cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        {t("navNews")}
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
                              <span>{t(sub.labelKey)}</span>
                            </NavLink>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-stone-200 bg-white overflow-hidden my-1">
                    <button
                      type="button"
                      onClick={() => setMobileOfficesOpen((prev) => !prev)}
                      className="w-full flex items-center justify-between px-3.5 py-2.5 text-sm font-medium text-[#18191C] cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        {t("navOffices")}
                      </span>
                      <ChevronDown
                        size={15}
                        className={`transition-transform duration-200 ${
                          mobileOfficesOpen ? "rotate-180 text-[#653D34]" : "text-stone-400"
                        }`}
                      />
                    </button>

                    {mobileOfficesOpen && (
                      <div className="border-t border-stone-200 bg-[#FAFAFA] px-2 py-1.5 space-y-1">
                        {OFFICES_SUB_LINKS.map((sub) => {
                          const Icon = sub.icon;
                          const isSubActive =
                            sub.to === "/offices"
                              ? location.pathname.startsWith("/offices")
                              : location.pathname === sub.to;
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
                              <span>{t(sub.labelKey)}</span>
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
                      {t(link.labelKey)}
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
                  <span>{t("navAdminLogin")}</span>
                </Link>
                <div className="mt-3 text-center text-[11px] text-stone-500">
                  Hadiya Zone Administration © {getCurrentEcYearLabel(apiLang)}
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
