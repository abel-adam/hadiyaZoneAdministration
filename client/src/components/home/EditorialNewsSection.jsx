// client/src/components/home/EditorialNewsSection.jsx
import React, { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  Calendar,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  Newspaper,
} from "lucide-react";
import { getUploadsUrl } from "../../services/portalService";
import { useLanguage } from "../../context/LanguageContext";

const EASE_AUTHORITATIVE = [0.22, 1, 0.36, 1];

const DEFAULT_NEWS_IMAGES = [
  "/images/hosaena-hero-plaza.jpg",
  "/images/lake-boyo-highlands.jpg",
];

export const EditorialNewsSection = ({ news = [] }) => {
  const { t } = useLanguage();
  const shouldReduceMotion = useReducedMotion();
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isHovered, setIsHovered] = useState(false);

  const validNews = useMemo(() => {
    if (!Array.isArray(news)) return [];
    return news.filter((item) => item && (item.title || item.name));
  }, [news]);

  const featuredStories = useMemo(() => {
    return validNews.slice(0, 4);
  }, [validNews]);

  const quickScanStories = useMemo(() => {
    if (validNews.length > 4) {
      return validNews.slice(1, 6);
    }
    return validNews.slice(0, 5);
  }, [validNews]);

  useEffect(() => {
    if (featuredStories.length <= 1 || isHovered || shouldReduceMotion) return;

    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % featuredStories.length);
    }, 6000);

    return () => clearInterval(timer);
  }, [featuredStories.length, isHovered, shouldReduceMotion]);

  if (validNews.length === 0) {
    return null;
  }

  const activeStory = featuredStories[currentSlide] || featuredStories[0];
  const activeImage =
    activeStory?.image_url ||
    activeStory?.image ||
    DEFAULT_NEWS_IMAGES[currentSlide % DEFAULT_NEWS_IMAGES.length];

  const handlePrev = (e) => {
    e.preventDefault();
    setCurrentSlide((prev) => (prev - 1 + featuredStories.length) % featuredStories.length);
  };

  const handleNext = (e) => {
    e.preventDefault();
    setCurrentSlide((prev) => (prev + 1) % featuredStories.length);
  };

  return (
    <section
      aria-label="Latest Government News & Editorial Updates"
      className="py-16 md:py-20 bg-[#FAFAFA] border-b border-stone-200 text-stone-900"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6">
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <h2 className="text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl lg:text-4xl">
            {t("latestNewsTitle1", "Latest")}{" "}
            <span className="font-editorial text-[#971A28]">
              {t("latestNewsTitle2", "News")}
            </span>
          </h2>
          <Link
            to="/news"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#971A28] hover:text-[#7E1420] transition"
          >
            {t("allNewsArchives", "All News Archives")} <ArrowRight size={15} />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-stretch">
          {/* LEFT: Full-Bleed Clear Image + Words Directly Over Background Image */}
          <div className="lg:col-span-7 flex flex-col">
            <div className="relative flex flex-1 flex-col justify-between overflow-hidden rounded-[28px] border border-stone-200 bg-[#141517] shadow-xl min-h-[460px] sm:min-h-[500px]">
              <div className="absolute inset-0 z-0 overflow-hidden">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeStory?.id || currentSlide}
                    initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 1 }}
                    animate={{
                      opacity: 1,
                      scale: shouldReduceMotion ? 1 : 1.04,
                    }}
                    exit={{ opacity: 0 }}
                    transition={{
                      opacity: { duration: 0.6, ease: EASE_AUTHORITATIVE },
                      scale: { duration: 6, ease: "linear" },
                    }}
                    className="absolute inset-0 bg-cover bg-center"
                    style={{
                      backgroundImage: `url(${getUploadsUrl(activeImage)})`,
                    }}
                  />
                </AnimatePresence>
              </div>

              <div className="relative z-10 flex items-center justify-between p-6 sm:p-8">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5A124] bg-[#971A28] px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-white shadow-sm">
                  <TrendingUp size={13} className="text-[#E5A124]" />
                  {activeStory?.category || "Official News"}
                </span>

                {featuredStories.length > 1 && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handlePrev}
                      aria-label="Previous Story"
                      className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E5A124] bg-[#181B20] text-white transition hover:bg-[#7E1420] cursor-pointer"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={handleNext}
                      aria-label="Next Story"
                      className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E5A124] bg-[#181B20] text-white transition hover:bg-[#7E1420] cursor-pointer"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                )}
              </div>

              <div className="relative z-10 p-6 sm:p-8">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeStory?.id || currentSlide}
                    initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -16 }}
                    transition={{ duration: 0.45, ease: EASE_AUTHORITATIVE }}
                  >
                    <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-white mb-2.5 [text-shadow:0_2px_6px_rgba(0,0,0,0.95),0_1px_2px_rgba(0,0,0,1)]">
                      <span className="inline-flex items-center gap-1">
                        <Calendar size={13} className="text-[#FBBF24]" />
                        {activeStory?.published_at
                          ? new Date(activeStory.published_at).toLocaleDateString("en-US", {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                            })
                          : "Official Dispatch"}
                      </span>
                      {activeStory?.author && (
                        <>
                          <span>•</span>
                          <span>{activeStory.author}</span>
                        </>
                      )}
                    </div>

                    <h3 className="text-xl sm:text-2xl lg:text-3xl font-bold text-white leading-tight tracking-tight max-w-2xl [text-shadow:0_2px_6px_rgba(0,0,0,0.95),0_1px_2px_rgba(0,0,0,1)]">
                      {activeStory?.title}
                    </h3>

                    <p className="mt-2.5 line-clamp-2 text-sm text-white leading-relaxed max-w-2xl font-medium [text-shadow:0_2px_6px_rgba(0,0,0,0.95),0_1px_2px_rgba(0,0,0,1)]">
                      {activeStory?.summary || activeStory?.content || activeStory?.body}
                    </p>

                    <div className="mt-5 flex items-center justify-between pt-4 border-t border-white">
                      <Link
                        to={`/news/${activeStory?.slug || activeStory?.id}`}
                        className="group inline-flex items-center gap-2 text-sm font-bold text-[#FBBF24] hover:text-white transition [text-shadow:0_2px_6px_rgba(0,0,0,0.95),0_1px_2px_rgba(0,0,0,1)]"
                      >
                        <span className="group-hover:underline">Read Full Story</span>
                        <ArrowRight
                          size={15}
                          className="transition-transform duration-300 group-hover:translate-x-1.5"
                        />
                      </Link>

                      {featuredStories.length > 1 && (
                        <div className="flex items-center gap-2">
                          {featuredStories.map((st, idx) => {
                            const isActive = idx === currentSlide;
                            return (
                              <button
                                key={st.id || idx}
                                type="button"
                                onClick={() => setCurrentSlide(idx)}
                                aria-label={`Go to slide ${idx + 1}`}
                                className="relative py-2 focus:outline-none cursor-pointer"
                              >
                                <div
                                  className={`h-1.5 rounded-full transition-all duration-300 ${
                                    isActive
                                      ? "w-8 bg-[#E5A124]"
                                      : "w-3 bg-white hover:bg-[#E5A124]"
                                  }`}
                                />
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>

          {/* RIGHT: Quick-Scan Feed */}
          <div className="lg:col-span-5 flex flex-col justify-between">
            <div className="rounded-[28px] border border-stone-200 bg-white p-5 sm:p-6 shadow-xs flex flex-col h-full justify-between">
              <div>
                <div className="mb-4 flex items-center justify-between pb-3 border-b border-stone-200">
                  <div className="flex items-center gap-2">
                    <Newspaper size={18} className="text-[#B4232D]" />
                    <h3 className="text-base font-semibold text-stone-900">
                      Quick-Scan Press Feed
                    </h3>
                  </div>
                  <span className="text-xs font-normal text-stone-600">
                    Latest Dispatches
                  </span>
                </div>

                <div className="space-y-3.5">
                  {quickScanStories.map((post, idx) => {
                    const postImg =
                      post.image_url ||
                      post.image ||
                      DEFAULT_NEWS_IMAGES[(idx + 1) % DEFAULT_NEWS_IMAGES.length];

                    return (
                      <Link
                        key={post.id || idx}
                        to={`/news/${post.slug || post.id}`}
                        className="group flex items-center gap-4 rounded-2xl border border-stone-200 bg-white p-3.5 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#971A28] hover:shadow-md"
                      >
                        <div className="relative h-20 w-20 sm:h-22 sm:w-22 shrink-0 overflow-hidden rounded-xl bg-stone-200 shadow-sm">
                          <img
                            src={getUploadsUrl(postImg)}
                            alt={post.title}
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="inline-block rounded-full bg-[#FFF1F2] border border-[#FECDD3] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#971A28]">
                              {post.category || "General"}
                            </span>
                            <span className="text-[11px] text-stone-500 shrink-0">
                              {post.published_at
                                ? new Date(post.published_at).toLocaleDateString("en-US", {
                                    month: "short",
                                    day: "numeric",
                                  })
                                : ""}
                            </span>
                          </div>

                          <h4 className="line-clamp-2 text-sm font-bold text-[#141517] leading-snug transition-colors group-hover:text-[#971A28]">
                            {post.title}
                          </h4>

                          <div className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-[#B4232D]">
                            <span>Read Story</span>
                            <ArrowRight
                              size={12}
                              className="transition-transform duration-300 group-hover:translate-x-1"
                            />
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-stone-200 flex items-center justify-end text-xs">
                <Link
                  to="/news"
                  className="font-bold text-[#971A28] hover:underline"
                >
                  Browse All News →
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default EditorialNewsSection;
