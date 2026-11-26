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
} from "lucide-react";
import {
  PageTransition,
  ScrollReveal,
  StaggerContainer,
  StaggerItem,
} from "../../components/common/MotionPrimitives";
import { portalService, getUploadsUrl } from "../../services/portalService";
import NoticeTicker from "../../components/home/NoticeTicker";
import EventSpotlightSection from "../../components/home/EventSpotlightSection";
import EditorialNewsSection from "../../components/home/EditorialNewsSection";
import TourismShowcaseSection from "../../components/home/TourismShowcaseSection";
import PublicDocumentsSection from "../../components/home/PublicDocumentsSection";
import OfficesPreviewSection from "../../components/home/OfficesPreviewSection";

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
  if (highlights.length < 3 && item.target_completion) {
    highlights.push(`Target: ${item.target_completion}`);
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

const WELCOME_TYPEWRITER_PHRASES = [
  "Transparent Governance & Public Services.",
  "Verified News, Notices & Development Initiatives.",
  "Serving All 13 Woredas & Municipal Administrations.",
  "Connecting Citizens Across Hadiya Zone.",
];

function useTypewriter(phrases, disabled = false) {
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [charCount, setCharCount] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (disabled || !phrases.length) return;
    const current = phrases[phraseIndex];

    let timeout;
    if (!isDeleting && charCount < current.length) {
      timeout = setTimeout(() => setCharCount((c) => c + 1), 50);
    } else if (!isDeleting && charCount === current.length) {
      timeout = setTimeout(() => setIsDeleting(true), 1800);
    } else if (isDeleting && charCount > 0) {
      timeout = setTimeout(() => setCharCount((c) => c - 1), 28);
    } else if (isDeleting && charCount === 0) {
      timeout = setTimeout(() => {
        setIsDeleting(false);
        setPhraseIndex((idx) => (idx + 1) % phrases.length);
      }, 300);
    }

    return () => clearTimeout(timeout);
  }, [phrases, phraseIndex, charCount, isDeleting, disabled]);

  if (disabled) return phrases[0] || "";
  return phrases[phraseIndex].slice(0, charCount);
}

// Curated unique high-resolution scenic, administrative, and highland heritage images
const UNIQUE_HERO_IMAGES = [
  "https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=2000&q=85",
  "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=2000&q=85",
  "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=2000&q=85",
  "https://images.unsplash.com/photo-1518495973542-4542c06a5843?auto=format&fit=crop&w=2000&q=85",
];

const HomePage = () => {
  const [data, setData] = useState({
    settings: {},
    initiatives: [],
    news: [],
    announcements: [],
    events: [],
    services: [],
    offices: [],
    documents: [],
    gallery: [],
    tourism: [],
  });
  const [loading, setLoading] = useState(true);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    let mounted = true;
    portalService
      .getHomeData()
      .then((res) => {
        if (mounted && res) {
          setData((prev) => ({
            ...prev,
            ...res,
            news: res.news || res.latestNews || prev.news,
            announcements: res.announcements || prev.announcements,
            events: res.events || prev.events,
            tourism: res.tourism || prev.tourism,
            documents: res.documents || prev.documents,
            offices: res.offices || prev.offices,
          }));
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const [currentBgIndex, setCurrentBgIndex] = useState(0);
  const [isHeroHovered, setIsHeroHovered] = useState(false);

  const heroImages = useMemo(() => {
    const list = [];
    if (
      data.settings?.hero_image &&
      !data.settings.hero_image.toLowerCase().includes("logo") &&
      !data.settings.hero_image.toLowerCase().endsWith(".svg")
    ) {
      list.push(getUploadsUrl(data.settings.hero_image));
    }
    UNIQUE_HERO_IMAGES.forEach((url) => {
      if (!list.includes(url)) list.push(url);
    });
    return list;
  }, [data.settings?.hero_image]);

  useEffect(() => {
    if (heroImages.length <= 1 || isHeroHovered || shouldReduceMotion) return;
    const interval = setInterval(() => {
      setCurrentBgIndex((prev) => (prev + 1) % heroImages.length);
    }, 6000);
    return () => clearInterval(interval);
  }, [heroImages.length, isHeroHovered, shouldReduceMotion]);

  const typedWelcomeText = useTypewriter(
    WELCOME_TYPEWRITER_PHRASES,
    shouldReduceMotion
  );

  const contactAddress =
    data.settings?.contact_address || "Main Administration Plaza, Hosaena";
  const contactPhone = data.settings?.contact_phone || "+251 46 555 2000";
  const contactEmail = data.settings?.contact_email || "info@hadiyazone.gov.et";
  const portalDescription =
    data.settings?.portal_description ||
    "Official administrative website for verified public services, infrastructure development, executive news, and citizen engagement across all 13 woredas and municipal administrations.";

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#FAFAFA] text-[#1C1917]">
        {/* 1. HERO BANNER — Welcome Background Image Only, Clear Crisp Words */}
        <section
          onMouseEnter={() => setIsHeroHovered(true)}
          onMouseLeave={() => setIsHeroHovered(false)}
          className="relative flex min-h-[360px] sm:min-h-[390px] lg:min-h-[420px] items-center overflow-hidden bg-[#181B20] py-12 sm:py-14 lg:py-16"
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
          </div>

          <div className="relative z-10 mx-auto w-full max-w-[1240px] px-4 sm:px-6">
            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.05, ease: EASE_AUTHORITATIVE }}
              className="mb-2 max-w-2xl text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-5xl [text-shadow:0_2px_6px_rgba(0,0,0,0.95),0_1px_2px_rgba(0,0,0,1)]"
            >
              Welcome to{" "}
              <span className="font-editorial text-[#FBBF24]">
                Hadiya Zone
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
              className="flex flex-wrap items-center gap-4"
            >
              <Link
                to="/about"
                className="inline-flex items-center gap-2 rounded-full bg-[#971A28] border border-[#E5A124] px-5 py-2.5 sm:px-6 sm:py-2.5 text-xs sm:text-sm font-semibold text-white shadow-lg transition-all duration-300 hover:bg-[#7E1420]"
              >
                About Hadiya Zone <ArrowRight size={14} className="text-[#E5A124]" />
              </Link>

              {heroImages.length > 1 && (
                <div className="flex items-center gap-2">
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

        {/* 2. OFFICIAL NOTICES LIVE ANIMATED TICKER BAR */}
        <NoticeTicker announcements={data.announcements} />

        {/* 3. CHIEF ADMINISTRATOR MESSAGE */}
        <section className="relative overflow-hidden py-16 md:py-20 bg-white border-b border-stone-200">
          <div className="relative mx-auto max-w-[1240px] px-4 sm:px-6">
            <ScrollReveal className="grid grid-cols-1 items-center gap-10 md:grid-cols-12 lg:gap-14">
              <div className="md:col-span-8 lg:col-span-8">
                <h2 className="mb-5 text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl lg:text-4xl">
                  Chief Administrator&apos;s{" "}
                  <span className="font-editorial text-[#971A28]">
                    Message
                  </span>
                </h2>

                <div className="relative mb-6">
                  <Quote size={36} className="mb-2 text-[#E5A124]" />
                  <p className="text-base leading-relaxed text-stone-700 font-normal sm:text-lg">
                    {data.settings?.chief_admin_message ||
                      "Welcome to the official Hadiya Zone Administration Website. Our administration is committed to modernizing urban and rural infrastructure, expanding agricultural productivity, and ensuring every citizen can access clear, verified government information online."}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-stone-600 font-normal sm:text-base">
                    Together with our community elders, civil servants, youth,
                    and development partners, we are dedicated to fostering
                    inclusive socio-economic growth, preserving our rich cultural
                    heritage, and delivering responsive public governance across
                    every woreda and municipality in Hadiya Zone.
                  </p>
                </div>

                <div className="border-l-4 border-[#B4232D] pl-4">
                  <div className="text-base font-semibold text-stone-900">
                    {data.settings?.chief_admin_name ||
                      "Office of the Chief Administrator"}
                  </div>
                  <div className="text-xs font-normal text-stone-600">
                    Chief Administrator, Hadiya Zone Administration • Hosaena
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
                          : "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=800&q=80"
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

        {/* 4. EDITORIAL NEWS CAROUSEL + STAGGERED SIDE FEED */}
        <EditorialNewsSection news={data.news} />

        {/* 5. PROMOTIONAL EVENT SPOTLIGHT CARD WITH LIVE COUNTDOWN */}
        <EventSpotlightSection events={data.events} />

        {/* 6. FEATURED INITIATIVES — Clean Near-White Background */}
        <section className="relative overflow-hidden py-16 md:py-20 bg-[#FAFAFA] border-y border-stone-200">
          <div className="relative mx-auto max-w-[1240px] px-4 sm:px-6">
            <div className="mb-9 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl font-semibold text-stone-900 sm:text-3xl lg:text-4xl">
                  Flagship{" "}
                  <span className="font-editorial text-[#971A28]">
                    Development Initiatives
                  </span>
                </h2>
              </div>
              <Link
                to="/initiatives"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#971A28] hover:text-[#7E1420] transition w-fit"
              >
                View All Initiatives <ArrowRight size={15} />
              </Link>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-[460px] animate-pulse rounded-3xl bg-white"
                  />
                ))}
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
                        {item.image_url && (
                          <img
                            src={getUploadsUrl(item.image_url)}
                            alt={item.title}
                            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                          />
                        )}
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

                          <p className="mt-2 line-clamp-4 min-h-[84px] text-sm leading-relaxed text-stone-600 font-normal">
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
                          <span>Explore {item.category || "Initiative"}</span>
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

        {/* 8. PUBLIC SERVICES PREVIEW — Clear Near-White Surface */}
        <section className="relative overflow-hidden bg-[#FAFAFA] border-y border-stone-200 py-16 md:py-20">
          <div className="relative mx-auto max-w-[1240px] px-4 sm:px-6">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl font-semibold text-stone-900 sm:text-3xl lg:text-4xl">
                  Public Services{" "}
                  <span className="font-editorial text-[#971A28]">
                    Guide
                  </span>
                </h2>
              </div>
              <Link
                to="/services"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#971A28] hover:text-[#7E1420] transition"
              >
                All Services <ArrowRight size={15} />
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {data.services.slice(0, 6).map((srv, sIdx) => {
                const serviceThemes = [
                  {
                    icon: "bg-[#FFF1F2] text-[#971A28]",
                    bar: "bg-[#971A28]",
                  },
                  {
                    icon: "bg-[#FEF3C7] text-[#B45309]",
                    bar: "bg-[#E5A124]",
                  },
                  {
                    icon: "bg-emerald-100 text-emerald-800",
                    bar: "bg-emerald-600",
                  },
                ];
                const t = serviceThemes[sIdx % serviceThemes.length];
                return (
                  <div
                    key={srv.id}
                    className="group relative flex min-h-[248px] flex-col justify-between overflow-hidden rounded-3xl border border-stone-200 bg-white p-7 shadow-sm transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl hover:border-stone-300"
                  >
                    <div className={`absolute inset-x-0 top-0 h-1.5 ${t.bar}`} />
                    <div>
                      <div className={`mb-4 inline-flex h-11 w-11 items-center justify-center rounded-2xl ${t.icon}`}>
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
                      View Checklist <ArrowRight size={13} />
                    </Link>
                  </div>
                );
              })}
            </div>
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
                  Visual Archive &amp;{" "}
                  <span className="font-editorial text-[#971A28]">
                    Gallery
                  </span>
                </h2>
                <p className="mt-1.5 text-sm text-stone-600 font-normal sm:text-base">
                  Photographic chronicles of Hadiya Zone governance, cultural gatherings, and landscapes.
                </p>
              </div>
              <Link
                to="/gallery"
                className="inline-flex items-center gap-1 text-sm font-medium text-[#971A28] hover:underline"
              >
                Full Gallery Archives <ArrowRight size={15} />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3">
              {data.gallery.slice(0, 6).map((item) => (
                <div
                  key={item.id}
                  className="group relative h-64 overflow-hidden rounded-3xl border border-stone-200 bg-stone-200 sm:h-72 shadow-md transition-all duration-500 hover:-translate-y-1 hover:shadow-xl"
                >
                  <img
                    src={getUploadsUrl(item.image_url)}
                    alt={item.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-106"
                  />
                  <div className="absolute inset-x-0 bottom-0 p-5">
                    <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-[#FBBF24] [text-shadow:0_2px_4px_rgba(0,0,0,0.95),0_1px_2px_rgba(0,0,0,1)]">
                      {item.category || "Visual"}
                    </span>
                    <h3 className="mt-1 text-sm font-bold text-white group-hover:text-[#FBBF24] transition-colors [text-shadow:0_2px_6px_rgba(0,0,0,0.95),0_1px_2px_rgba(0,0,0,1)]">
                      {item.title}
                    </h3>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 11. PUBLIC DOCUMENTS SECTION */}
        <PublicDocumentsSection documents={data.documents} />

        {/* 12. HADIYA LOCATION SECTION */}
        <section className="py-16 md:py-20 bg-[#FAFAFA] border-t border-stone-200">
          <div className="mx-auto max-w-[1240px] px-4 sm:px-6">
            <div className="pt-2">
              <div className="mb-5 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FEF3C7] text-[#B45309] shadow-xs">
                  <MapPin size={21} />
                </div>
                <h2 className="text-2xl font-semibold text-stone-900 sm:text-3xl">
                  Hadiya{" "}
                  <span className="font-editorial text-[#971A28]">
                    Location
                  </span>
                </h2>
              </div>

              <div className="overflow-hidden rounded-[32px] border border-stone-200 bg-white p-7 shadow-sm sm:p-10 lg:p-12">
                <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-10">
                  <div className="flex flex-col justify-between lg:col-span-5">
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-widest text-[#B45309]">
                        ADMINISTRATIVE SEAT &amp; COORDINATES
                      </span>
                      <h3 className="mt-2 text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
                        Hosaena Administrative Headquarters
                      </h3>
                      <p className="mt-3 text-sm leading-relaxed text-stone-600 font-normal sm:text-base">
                        Located in Hosaena City within Central Ethiopia Regional
                        State (232 km south-west of Addis Ababa via
                        Alemgena–Butajira highway).
                      </p>

                      <div className="mt-6 space-y-3 rounded-2xl bg-white border border-stone-200 p-5 text-sm">
                        <div className="flex items-start gap-2.5">
                          <MapPin
                            size={18}
                            className="mt-0.5 shrink-0 text-[#B45309]"
                          />
                          <div>
                            <span className="font-semibold text-stone-900">
                              Address:{" "}
                            </span>
                            <span className="text-stone-700">{contactAddress}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <Phone
                            size={18}
                            className="shrink-0 text-[#B45309]"
                          />
                          <div>
                            <span className="font-semibold text-stone-900">
                              Phone:{" "}
                            </span>
                            <span className="text-stone-700">{contactPhone}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5">
                          <Mail
                            size={18}
                            className="shrink-0 text-[#B45309]"
                          />
                          <div>
                            <span className="font-semibold text-stone-900">
                              Email:{" "}
                            </span>
                            <span className="text-stone-700">{contactEmail}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 pt-1 text-xs text-stone-500">
                          <MapPin
                            size={15}
                            className="shrink-0 text-stone-400"
                          />
                          <span>Coordinates: 7.5500° N, 37.8500° E</span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-6 flex flex-wrap items-center gap-3">
                      <Link
                        to="/contact"
                        className="inline-flex items-center justify-center rounded-full bg-[#181B20] px-6 py-3 text-sm font-medium text-[#E5A124] transition hover:bg-[#7E1420] hover:text-white"
                      >
                        Contact Form
                      </Link>
                      <Link
                        to="/offices"
                        className="inline-flex items-center justify-center rounded-full bg-white border border-stone-300 px-6 py-3 text-sm font-medium text-stone-800 transition hover:bg-stone-100"
                      >
                        Office Locations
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
