// client/src/pages/public/HomePage.jsx
import React, { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  FileCheck2,
  MapPin,
  Phone,
  Mail,
  Quote,
  Check,
  Sparkles,
  Landmark,
  Building2,
  Briefcase,
  Gavel,
  Search,
  ZoomIn,
} from "lucide-react";
import {
  PageTransition,
  ScrollReveal,
  StaggerContainer,
  StaggerItem,
} from "../../components/common/MotionPrimitives";
import { getUploadsUrl } from "../../services/portalService";
import NoticeTicker from "../../components/home/NoticeTicker";
import EventSpotlightSection from "../../components/home/EventSpotlightSection";
import EditorialNewsSection from "../../components/home/EditorialNewsSection";
import TourismShowcaseSection from "../../components/home/TourismShowcaseSection";
import PublicDocumentsSection from "../../components/home/PublicDocumentsSection";
import OfficesPreviewSection from "../../components/home/OfficesPreviewSection";
import { useLanguage } from "../../context/LanguageContext";
import { usePortalData } from "../../context/PortalDataContext";

const INITIATIVE_CARD_THEMES = [
  {
    badgeText: "text-emerald-700",
    iconBg: "bg-emerald-100 text-emerald-700",
    checkColor: "text-emerald-600",
    linkColor: "text-emerald-700 hover:text-emerald-800",
    Icon: Sparkles,
  },
  {
    badgeText: "text-amber-700",
    iconBg: "bg-amber-100 text-amber-700",
    checkColor: "text-amber-600",
    linkColor: "text-amber-700 hover:text-amber-800",
    Icon: Landmark,
  },
  {
    badgeText: "text-[#971A28]",
    iconBg: "bg-[#FFF1F2] text-[#971A28]",
    checkColor: "text-[#B4232D]",
    linkColor: "text-[#971A28] hover:text-[#7E1420]",
    Icon: Building2,
  },
];

function getInitiativeHighlights(item) {
  const highlights = [];
  const raw = item.impact_highlights || item.key_metrics;
  if (typeof raw === "string" && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        parsed.slice(0, 3).forEach((entry) => {
          if (typeof entry === "string" && entry.trim()) {
            highlights.push(entry.trim());
          } else if (entry && typeof entry === "object") {
            const label = entry.label || entry.title || entry.metric;
            const value = entry.value || entry.detail;
            if (label && value) highlights.push(`${label}: ${value}`);
            else if (label || value) highlights.push(String(label || value));
          }
        });
      }
    } catch {
      raw
        .split(/\n|;|•/)
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 3)
        .forEach((s) => highlights.push(s));
    }
  } else if (Array.isArray(raw)) {
    raw.slice(0, 3).forEach((entry) => {
      if (typeof entry === "string" && entry.trim()) highlights.push(entry.trim());
    });
  }

  if (highlights.length < 3 && item.location) {
    highlights.push(`Location: ${item.location}`);
  }
  if (highlights.length < 3 && item.implementation_status) {
    highlights.push(`Status: ${item.implementation_status}`);
  }
  while (highlights.length < 3) {
    const fallbacks = [
      "Community Impact Priority",
      "Multi-Woreda Implementation",
      "Verified Public Investment",
    ];
    highlights.push(fallbacks[highlights.length]);
  }
  return highlights.slice(0, 3);
}

const EASE_AUTHORITATIVE = [0.22, 1, 0.36, 1];

const LOCAL_HERO_IMAGES = [
  "/images/hosaena-hero-plaza.webp",
  "/images/lake-boyo-highlands.webp",
  "/images/hadiya-cultural-yahode.jpg",
];

function useTypewriter(phrases, disabled = false) {
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [charCount, setCharCount] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    setPhraseIndex(0);
    setCharCount(0);
    setIsDeleting(false);
  }, [phrases]);

  useEffect(() => {
    if (disabled || !phrases?.length) return;
    const current = phrases[phraseIndex % phrases.length] || "";

    let timeout;
    if (!isDeleting && charCount < current.length) {
      timeout = setTimeout(() => setCharCount((c) => c + 1), 48);
    } else if (!isDeleting && charCount === current.length) {
      timeout = setTimeout(() => setIsDeleting(true), 1800);
    } else if (isDeleting && charCount > 0) {
      timeout = setTimeout(() => setCharCount((c) => c - 1), 26);
    } else if (isDeleting && charCount === 0) {
      timeout = setTimeout(() => {
        setIsDeleting(false);
        setPhraseIndex((idx) => (idx + 1) % phrases.length);
      }, 300);
    }

    return () => clearTimeout(timeout);
  }, [phrases, phraseIndex, charCount, isDeleting, disabled]);

  if (disabled) return phrases?.[0] || "";
  return (phrases?.[phraseIndex % phrases.length] || "").slice(0, charCount);
}

const HomePage = () => {
  const { data, loading } = usePortalData();
  const shouldReduceMotion = useReducedMotion();
  const { t, language } = useLanguage();

  const [currentBgIndex, setCurrentBgIndex] = useState(0);
  const [isHeroHovered, setIsHeroHovered] = useState(false);

  const heroImages = useMemo(() => {
    const customList = Array.isArray(data.settings?.hero_images)
      ? data.settings.hero_images
          .map((item) => item?.file_path)
          .filter(
            (fp) =>
              fp &&
              !fp.toLowerCase().includes("logo") &&
              !fp.toLowerCase().endsWith(".svg"),
          )
          .map((fp) => getUploadsUrl(fp))
      : [];

    if (customList.length > 0) {
      return [...new Set(customList)];
    }

    const list = [];
    if (
      data.settings?.hero_image &&
      !data.settings.hero_image.toLowerCase().includes("logo") &&
      !data.settings.hero_image.toLowerCase().endsWith(".svg")
    ) {
      list.push(getUploadsUrl(data.settings.hero_image));
    }
    LOCAL_HERO_IMAGES.forEach((url) => {
      if (!list.includes(url)) list.push(url);
    });
    return list;
  }, [data.settings?.hero_images, data.settings?.hero_image]);

  useEffect(() => {
    if (currentBgIndex >= heroImages.length) {
      setCurrentBgIndex(0);
    }
  }, [currentBgIndex, heroImages.length]);

  useEffect(() => {
    if (heroImages.length <= 1 || isHeroHovered || shouldReduceMotion) return;
    const interval = setInterval(() => {
      setCurrentBgIndex((prev) => (prev + 1) % heroImages.length);
    }, 6000);
    return () => clearInterval(interval);
  }, [heroImages.length, isHeroHovered, shouldReduceMotion]);

  const activePhrases = useMemo(() => {
    const list = t("heroPhrases");
    return Array.isArray(list) ? list : [String(list)];
  }, [t]);

  const typedWelcomeText = useTypewriter(activePhrases, shouldReduceMotion);

  const contactAddress =
    data.settings?.contact_address || "Main Administration Plaza, Hosaena";
  const contactPhone = data.settings?.contact_phone || "+251 46 555 2000";
  const contactEmail = data.settings?.contact_email || "info@hadiyazone.gov.et";
  const portalDescription =
    language === "EN" && data.settings?.portal_description
      ? data.settings.portal_description
      : t("heroDefaultDesc");

  const chiefMessage =
    language === "EN" && data.settings?.chief_admin_message
      ? data.settings.chief_admin_message
      : t("chiefDefaultMsg");

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#FAFAFA] text-[#1C1917]">
        {/* 1. HERO BANNER */}
        <section
          onMouseEnter={() => setIsHeroHovered(true)}
          onMouseLeave={() => setIsHeroHovered(false)}
          className="relative flex min-h-[380px] sm:min-h-[410px] lg:min-h-[450px] items-center overflow-hidden bg-[#181B20] py-12 sm:py-14 lg:py-16"
        >
          <div className="absolute inset-0 z-0">
            <AnimatePresence initial={false}>
              <motion.div
                key={heroImages[currentBgIndex]}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 1.0, ease: EASE_AUTHORITATIVE }}
                className="absolute inset-0 bg-cover bg-center"
                style={{
                  backgroundImage: `url(${heroImages[currentBgIndex]})`,
                }}
              />
            </AnimatePresence>
            <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/45 to-black/20" />
          </div>

          <div className="relative z-10 mx-auto w-full max-w-[1240px] px-4 sm:px-6">
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.05, ease: EASE_AUTHORITATIVE }}
              className="mb-2 max-w-2xl text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-5xl [text-shadow:0_2px_6px_rgba(0,0,0,0.95),0_1px_2px_rgba(0,0,0,1)]"
            >
              {t("heroWelcomePrefix", "Welcome to")}{" "}
              <span className="font-editorial text-[#FBBF24]">
                {t("heroBrandHighlight", "Hadiya Zone")}
              </span>
            </motion.h1>

            <div className="mb-3 min-h-[28px] sm:min-h-[34px] flex items-center">
              <span className="text-base sm:text-xl font-bold tracking-wide text-[#FDE68A] [text-shadow:0_2px_6px_rgba(0,0,0,0.95),0_1px_2px_rgba(0,0,0,1)]">
                {typedWelcomeText}
                <span className="inline-block w-[2px] h-5 sm:h-6 bg-[#FBBF24] ml-1 align-middle animate-pulse" />
              </span>
            </div>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.14, ease: EASE_AUTHORITATIVE }}
              className="mb-6 max-w-xl text-sm leading-relaxed text-white sm:text-base font-semibold [text-shadow:0_2px_6px_rgba(0,0,0,0.95),0_1px_2px_rgba(0,0,0,1)]"
            >
              {portalDescription}
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.22, ease: EASE_AUTHORITATIVE }}
              className="flex flex-wrap items-center gap-3"
            >
              <Link
                to="/about"
                className="inline-flex items-center gap-2 rounded-full bg-[#971A28] border border-[#E5A124] px-5 py-2.5 sm:px-6 text-xs sm:text-sm font-semibold text-white shadow-lg transition-all duration-300 hover:bg-[#7E1420]"
              >
                {t("heroAboutBtn", "About Hadiya Zone")} <ArrowRight size={14} className="text-[#E5A124]" />
              </Link>

              {heroImages.length > 1 && (
                <div className="flex items-center gap-2 ml-1">
                  {heroImages.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setCurrentBgIndex(idx)}
                      aria-label={`Slide ${idx + 1}`}
                      className={`h-2.5 rounded-full transition-all duration-300 cursor-pointer ${
                        idx === currentBgIndex
                          ? "w-7 bg-[#E5A124]"
                          : "w-2.5 bg-white hover:bg-[#E5A124]"
                      }`}
                    />
                  ))}
                </div>
              )}
            </motion.div>
          </div>
        </section>

        {/* 2. OFFICIAL NOTICES LIVE TICKER */}
        <NoticeTicker announcements={data.announcements} />

        {/* 2B. QUICK CITIZEN DIGITAL GATEWAY STRIP */}
        <section
          aria-label="Quick Citizen Service Entry Points"
          className="bg-white border-b border-stone-200 py-4"
        >
          <div className="mx-auto max-w-[1240px] px-4 sm:px-6 grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              {
                to: "/services",
                title: "Apply for E-Service",
                sub: "Permits, licenses & checklists",
                icon: FileCheck2,
                tone: "bg-rose-50 text-[#971A28]",
              },
              {
                to: "/vacancies",
                title: "Open Civil Vacancies",
                sub: "View roles & apply online",
                icon: Briefcase,
                tone: "bg-amber-50 text-amber-700",
              },
              {
                to: "/procurement",
                title: "Public Tenders & Bids",
                sub: "Sealed e-GP portal & awards",
                icon: Gavel,
                tone: "bg-emerald-50 text-emerald-700",
              },
              {
                to: "/track",
                title: "Track & Verify Status",
                sub: "Live ticket & QR vault lookup",
                icon: Search,
                tone: "bg-stone-100 text-stone-800",
              },
            ].map((entry) => {
              const Icon = entry.icon;
              return (
                <Link
                  key={entry.to}
                  to={entry.to}
                  className="group flex items-center gap-3 rounded-2xl border border-stone-200/80 bg-[#FAF8F5] px-4 py-3 hover:border-[#971A28]/40 hover:bg-white hover:shadow-xs transition"
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${entry.tone}`}
                  >
                    <Icon size={17} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs sm:text-sm font-bold text-stone-900 group-hover:text-[#971A28] truncate">
                      {entry.title}
                    </span>
                    <span className="block text-[11px] text-stone-500 truncate">
                      {entry.sub}
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* 3. CHIEF ADMINISTRATOR MESSAGE */}
        <section className="relative overflow-hidden py-16 md:py-20 bg-white border-b border-stone-200">
          <div className="relative mx-auto max-w-[1240px] px-4 sm:px-6">
            <ScrollReveal className="grid grid-cols-1 items-center gap-10 md:grid-cols-12 lg:gap-14">
              <div className="md:col-span-8 lg:col-span-8">
                <h2 className="mb-5 text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl lg:text-4xl">
                  {t("chiefMsgTitle1", "Chief Administrator's")}{" "}
                  <span className="font-editorial text-[#971A28]">
                    {t("chiefMsgTitle2", "Message")}
                  </span>
                </h2>

                <div className="relative mb-6">
                  <Quote size={36} className="mb-2 text-[#E5A124]" />
                  <p className="text-base leading-relaxed text-stone-700 font-normal sm:text-lg">
                    {chiefMessage}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-stone-600 font-normal sm:text-base">
                    {t("chiefSecondaryParagraph")}
                  </p>
                </div>

                <div className="border-l-4 border-[#B4232D] pl-4">
                  <div className="text-base font-semibold text-stone-900">
                    {data.settings?.chief_admin_name ||
                      "Office of the Chief Administrator"}
                  </div>
                  <div className="text-xs font-normal text-stone-600">
                    {t("chiefRoleSubtitle")}
                  </div>
                </div>
              </div>

              <div className="flex justify-center md:col-span-4 md:justify-end lg:col-span-4">
                <div className="relative w-full max-w-[290px] sm:max-w-[320px]">
                  <div className="relative overflow-hidden rounded-[26px] border-4 border-[#E5A124] bg-white p-1 shadow-xl">
                    <img
                      src={
                        data.settings?.chief_admin_photo
                          ? getUploadsUrl(data.settings.chief_admin_photo)
                          : "/images/chief-admin-portrait.webp"
                      }
                      alt="Chief Administrator"
                      className="h-[390px] w-full rounded-[20px] object-cover sm:h-[440px]"
                    />
                  </div>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* 4. EDITORIAL NEWS CAROUSEL + FEED */}
        <EditorialNewsSection news={data.news} />

        {/* 5. PROMOTIONAL EVENT SPOTLIGHT */}
        <EventSpotlightSection events={data.events} />

        {/* 6. FEATURED INITIATIVES */}
        <section className="relative overflow-hidden py-16 md:py-20 bg-gradient-to-br from-[#0B0B0D] via-[#5E0B15] to-[#B91C1C] border-y border-[#0B0B0D]">
          {/* Hadiya cultural dress (red, black & white striped weave) backdrop */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.17]"
            style={{
              backgroundImage:
                "repeating-linear-gradient(0deg, #0B0B0D 0px, #0B0B0D 6px, #C8102E 6px, #C8102E 12px, #FFFFFF 12px, #FFFFFF 14px, #0B0B0D 14px, #0B0B0D 18px)",
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-2.5"
            style={{
              background:
                "linear-gradient(90deg, #0B0B0D 0%, #0B0B0D 18%, #FFFFFF 18%, #FFFFFF 25%, #C8102E 25%, #C8102E 52%, #0B0B0D 52%, #0B0B0D 66%, #FFFFFF 66%, #FFFFFF 73%, #B91C1C 73%, #B91C1C 100%)",
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-2.5"
            style={{
              background:
                "linear-gradient(90deg, #C8102E 0%, #C8102E 24%, #0B0B0D 24%, #0B0B0D 38%, #FFFFFF 38%, #FFFFFF 45%, #B91C1C 45%, #B91C1C 72%, #0B0B0D 72%, #0B0B0D 86%, #FFFFFF 86%, #FFFFFF 100%)",
            }}
          />

          <div className="relative z-10 mx-auto max-w-[1240px] px-4 sm:px-6">
            <div className="mb-9 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl font-semibold text-white sm:text-3xl lg:text-4xl">
                  {t("initiativesTitle1", "Flagship")}{" "}
                  <span className="font-editorial text-[#FBBF24]">
                    {t("initiativesTitle2", "Development Initiatives")}
                  </span>
                </h2>
              </div>
              <Link
                to="/initiatives"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#FDE68A] hover:text-white transition w-fit"
              >
                {t("viewAllInitiatives", "View All Initiatives")} <ArrowRight size={15} />
              </Link>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-[460px] animate-pulse rounded-3xl bg-white" />
                ))}
              </div>
            ) : data.initiatives.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-stone-300 bg-white px-6 py-10 text-center text-sm text-stone-500">
                {t("emptyInitiativesText")}
              </div>
            ) : (
              <StaggerContainer className="grid grid-cols-1 gap-6 md:grid-cols-3 items-stretch">
                {data.initiatives.slice(0, 6).map((item, idx) => {
                  const theme =
                    INITIATIVE_CARD_THEMES[idx % INITIATIVE_CARD_THEMES.length];
                  const ThemeIcon = theme.Icon;
                  const highlights = getInitiativeHighlights(item);
                  const categoryLabel = (item.category || "DEVELOPMENT").toUpperCase();
                  const indexPrefix = String(idx + 1).padStart(2, "0");

                  return (
                    <StaggerItem
                      key={item.id}
                      className="group h-full flex flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-2xl transition-all duration-300 hover:-translate-y-1.5"
                    >
                      <div className="relative h-48 w-full overflow-hidden bg-stone-100 shrink-0">
                        <img
                          src={
                            item.image_url
                              ? getUploadsUrl(item.image_url)
                              : "/images/hosaena-hero-plaza.webp"
                          }
                          alt={item.title}
                          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                        />
                        <span
                          className={`absolute top-3.5 left-3.5 rounded-full bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-wider shadow-sm border border-stone-200 ${theme.badgeText}`}
                        >
                          {indexPrefix} / {categoryLabel}
                        </span>
                      </div>

                      <div className="flex flex-1 flex-col justify-between p-6">
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <h3 className="text-lg font-medium text-stone-900 leading-snug line-clamp-2 min-h-[50px]">
                              {item.title}
                            </h3>
                            <span
                              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${theme.iconBg}`}
                            >
                              <ThemeIcon size={18} />
                            </span>
                          </div>

                          <p className="mt-2 line-clamp-3 min-h-[64px] text-sm leading-relaxed text-stone-600 font-normal">
                            {item.summary || item.description}
                          </p>

                          <ul className="mt-4 space-y-2 border-t border-stone-100 pt-4">
                            {highlights.map((pt, hIdx) => (
                              <li
                                key={hIdx}
                                className="flex items-start gap-2 text-xs text-stone-600 font-normal"
                              >
                                <Check
                                  size={14}
                                  className={`mt-0.5 shrink-0 ${theme.checkColor}`}
                                />
                                <span className="line-clamp-1">{pt}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <Link
                          to="/initiatives"
                          className={`mt-5 pt-3 border-t border-stone-100 inline-flex items-center gap-1.5 text-xs font-medium transition ${theme.linkColor}`}
                        >
                          <span>{t("readDetails", "View Details")}</span>
                          <ArrowRight size={14} />
                        </Link>
                      </div>
                    </StaggerItem>
                  );
                })}
              </StaggerContainer>
            )}
          </div>
        </section>

        {/* 7. GOVERNMENT OFFICES DIRECTORY */}
        <OfficesPreviewSection offices={data.offices} />

        {/* 8. PUBLIC SERVICES PREVIEW */}
        <section className="relative overflow-hidden bg-[#FAFAFA] border-y border-stone-200 py-16 md:py-20">
          <div className="relative mx-auto max-w-[1240px] px-4 sm:px-6">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl font-semibold text-stone-900 sm:text-3xl lg:text-4xl">
                  {t("servicesTitle1", "Public Services")}{" "}
                  <span className="font-editorial text-[#971A28]">
                    {t("servicesTitle2", "Guide")}
                  </span>
                </h2>
              </div>
              <Link
                to="/services"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#971A28] hover:text-[#7E1420] transition"
              >
                {t("allServices", "All Services")} <ArrowRight size={15} />
              </Link>
            </div>
            {data.services.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-stone-300 bg-white px-6 py-10 text-center text-sm text-stone-500">
                {t("emptyServicesText")}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                {data.services.slice(0, 6).map((srv, sIdx) => {
                  const serviceThemes = [
                    { icon: "bg-[#FFF1F2] text-[#971A28]", bar: "bg-[#971A28]" },
                    { icon: "bg-[#FEF3C7] text-[#B45309]", bar: "bg-[#E5A124]" },
                    { icon: "bg-emerald-100 text-emerald-800", bar: "bg-emerald-600" },
                  ];
                  const srvTheme = serviceThemes[sIdx % serviceThemes.length];
                  return (
                    <div
                      key={srv.id}
                      className="group relative flex min-h-[248px] flex-col justify-between overflow-hidden rounded-3xl border border-stone-200 bg-white p-7 shadow-sm transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl hover:border-stone-300"
                    >
                      <div className={`absolute inset-x-0 top-0 h-1.5 ${srvTheme.bar}`} />
                      <div>
                        <div className={`mb-4 inline-flex h-11 w-11 items-center justify-center rounded-2xl ${srvTheme.icon}`}>
                          <FileCheck2 size={20} />
                        </div>
                        <h3 className="mb-2 text-lg font-medium text-stone-900">
                          {srv.title || srv.name}
                        </h3>
                        <p className="line-clamp-3 text-sm leading-relaxed text-stone-600 font-normal">
                          {srv.description}
                        </p>
                      </div>
                      <Link
                        to="/services"
                        className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#971A28] hover:text-[#7E1420] transition"
                      >
                        {t("viewChecklist", "View Checklist")} <ArrowRight size={13} />
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* 9. TOURISM SHOWCASE */}
        <TourismShowcaseSection tourism={data.tourism} />

        {/* 10. GALLERY SECTION */}
        <section className="py-16 md:py-20 bg-[#FAFAFA] border-t border-stone-200">
          <div className="mx-auto max-w-[1240px] px-4 sm:px-6">
            <div className="mb-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
              <div>
                <h2 className="text-2xl font-semibold text-stone-900 sm:text-3xl lg:text-4xl">
                  {t("galleryTitle1", "Visual Archive &")}{" "}
                  <span className="font-editorial text-[#971A28]">
                    {t("galleryTitle2", "Gallery")}
                  </span>
                </h2>
              </div>
              <Link
                to="/gallery"
                className="inline-flex items-center gap-1 text-sm font-medium text-[#971A28] hover:underline"
              >
                {t("fullGalleryArchives", "Full Gallery Archives")} <ArrowRight size={15} />
              </Link>
            </div>

            {data.gallery.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-stone-300 bg-white px-6 py-10 text-center text-sm text-stone-500">
                {t("emptyGalleryText")}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3">
                {data.gallery.slice(0, 6).map((item) => (
                  <Link
                    key={item.id}
                    to="/gallery"
                    aria-label={item.title || "View gallery image"}
                    className="group relative block aspect-[16/10] overflow-hidden bg-stone-200 shadow-xs transition-all duration-300 hover:shadow-lg"
                  >
                    <img
                      src={getUploadsUrl(item.image_url)}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                    <span className="absolute left-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white text-stone-700 shadow-md opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                      <ZoomIn size={16} />
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 11. PUBLIC DOCUMENTS SECTION */}
        <PublicDocumentsSection documents={data.documents} />

        {/* 12. HADIYA LOCATION SECTION */}
        <section className="relative isolate z-0 py-16 md:py-20 bg-[#FAFAFA] border-t border-stone-200">
          <div className="mx-auto max-w-[1240px] px-4 sm:px-6">
            <div className="pt-2">
              <div className="mb-5 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FEF3C7] text-[#B45309] shadow-xs">
                  <MapPin size={21} />
                </div>
                <h2 className="text-2xl font-semibold text-stone-900 sm:text-3xl">
                  {t("locationTitle1", "Hadiya")}{" "}
                  <span className="font-editorial text-[#971A28]">
                    {t("locationTitle2", "Location")}
                  </span>
                </h2>
              </div>

              <div className="overflow-hidden rounded-[32px] border border-stone-200 bg-white p-7 shadow-sm sm:p-10 lg:p-12">
                <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-10">
                  <div className="flex flex-col justify-between lg:col-span-5">
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-widest text-[#B45309]">
                        {t("locationBadge")}
                      </span>
                      <h3 className="mt-2 text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
                        {t("locationHeading")}
                      </h3>
                      <p className="mt-3 text-sm leading-relaxed text-stone-600 font-normal sm:text-base">
                        {t("locationDesc")}
                      </p>

                      <div className="mt-6 space-y-3 rounded-2xl bg-white border border-stone-200 p-5 text-sm">
                        <div className="flex items-start gap-2.5">
                          <MapPin size={18} className="mt-0.5 shrink-0 text-[#B45309]" />
                          <div>
                            <span className="font-semibold text-stone-900">Address: </span>
                            <span className="text-stone-700">{contactAddress}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <Phone size={18} className="shrink-0 text-[#B45309]" />
                          <div>
                            <span className="font-semibold text-stone-900">Phone: </span>
                            <span className="text-stone-700">{contactPhone}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <Mail size={18} className="shrink-0 text-[#B45309]" />
                          <div>
                            <span className="font-semibold text-stone-900">Email: </span>
                            <span className="text-stone-700">{contactEmail}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 pt-1 text-xs text-stone-500">
                          <MapPin size={15} className="shrink-0 text-stone-400" />
                          <span>Coordinates: 7.5500° N, 37.8500° E</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-6 flex flex-wrap items-center gap-3">
                      <Link
                        to="/contact"
                        className="inline-flex items-center justify-center rounded-full bg-[#181B20] px-6 py-3 text-sm font-medium text-[#E5A124] transition hover:bg-[#7E1420] hover:text-white"
                      >
                        {t("contactFormBtn", "Contact Form")}
                      </Link>
                    </div>
                  </div>

                  <div className="relative h-[340px] sm:h-[400px] overflow-hidden rounded-3xl border border-stone-200 bg-white lg:col-span-7">
                    <iframe
                      title="Hosaena Administrative Headquarters Location"
                      src="https://www.google.com/maps?q=7.55,37.85&t=&z=13&ie=UTF8&iwloc=&output=embed"
                      allowFullScreen
                      referrerPolicy="no-referrer-when-downgrade"
                      style={{ pointerEvents: "auto" }}
                      className="block h-full w-full border-0 cursor-grab active:cursor-grabbing"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </PageTransition>
  );
};

export default HomePage;
