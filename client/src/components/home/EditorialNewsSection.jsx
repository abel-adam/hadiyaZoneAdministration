// client/src/components/home/EditorialNewsSection.jsx
import React, { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import {
  Calendar,
  ArrowRight,
  Newspaper,
} from "lucide-react";
import ImageLightbox from "../common/ImageLightbox";
import { getUploadsUrl } from "../../services/portalService";
import { useLanguage } from "../../context/LanguageContext";
import { formatEcDate } from "../../utils/ethiopianCalendar";

const EASE_AUTHORITATIVE = [0.22, 1, 0.36, 1];

const DEFAULT_NEWS_IMAGES = [
  "/images/hosaena-hero-plaza.webp",
  "/images/lake-boyo-highlands.webp",
];

export const EditorialNewsSection = ({ news = [] }) => {
  const { t, apiLang } = useLanguage();
  const shouldReduceMotion = useReducedMotion();
  const [isFeedHovered, setIsFeedHovered] = useState(false);
  const [lightboxImage, setLightboxImage] = useState(null);

  const validNews = useMemo(() => {
    if (!Array.isArray(news)) return [];
    return news.filter((item) => item && (item.title || item.name));
  }, [news]);

  // Left column: 2 larger borderless editorial stories
  const leftStories = useMemo(() => {
    return validNews.slice(0, 2);
  }, [validNews]);

  // Right column: remaining dispatches scrolling bottom-to-up
  const tickerStories = useMemo(() => {
    const rest = validNews.slice(2);
    if (rest.length >= 2) return rest;
    return validNews.slice(0, 6);
  }, [validNews]);

  if (validNews.length === 0) {
    return null;
  }

  const readMoreLabel = t("readFullStory", "Read More");
  const shouldScroll = !shouldReduceMotion && tickerStories.length > 1;
  const marqueeDurationSec = Math.max(16, tickerStories.length * 4.5);

  return (
    <section
      aria-label="Latest Government News & Editorial Updates"
      className="py-16 md:py-20 bg-[#FAFAFA] border-b border-stone-200 text-stone-900"
    >
      <style>{`
        @keyframes newsMarqueeUp {
          0% { transform: translate3d(0, 0, 0); }
          100% { transform: translate3d(0, -50%, 0); }
        }
      `}</style>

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
          {/* LEFT COLUMN (8 cols): Two Borderless Editorial Stories */}
          <div className="lg:col-span-8">
            <div
              className={`grid grid-cols-1 gap-8 h-full ${
                leftStories.length > 1 ? "sm:grid-cols-2" : ""
              }`}
            >
              {leftStories.map((story, idx) => {
                const storyImg =
                  story.image_url ||
                  story.image ||
                  DEFAULT_NEWS_IMAGES[idx % DEFAULT_NEWS_IMAGES.length];
                const resolvedImg = getUploadsUrl(storyImg);

                return (
                  <motion.article
                    key={story.id || idx}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{
                      duration: 0.45,
                      delay: idx * 0.08,
                      ease: EASE_AUTHORITATIVE,
                    }}
                    className="group flex h-full flex-col justify-between border-b border-stone-200 pb-6"
                  >
                    <div>
                      <div className="relative mb-4 h-56 sm:h-60 w-full shrink-0 overflow-hidden rounded-2xl bg-stone-200">
                        <img
                          src={resolvedImg}
                          alt={story.title}
                          loading="lazy"
                          onClick={() =>
                            setLightboxImage({
                              src: resolvedImg,
                              title: story.title,
                              category: story.category || "Official News",
                            })
                          }
                          className="h-full w-full object-cover cursor-zoom-in transition-transform duration-500 group-hover:scale-105"
                        />
                      </div>

                      <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-stone-500">
                        <Calendar size={12} className="text-[#971A28]" />
                        <span>
                          {story.published_at
                            ? formatEcDate(story.published_at, apiLang)
                            : "Official Dispatch"}
                        </span>
                      </div>

                      <h3 className="text-lg sm:text-xl font-bold text-[#141517] leading-snug line-clamp-2 group-hover:text-[#971A28] transition-colors">
                        <Link to={`/news/${story.slug || story.id}`}>
                          {story.title}
                        </Link>
                      </h3>

                      <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-stone-600 font-normal">
                        {story.summary || story.content || story.body}
                      </p>
                    </div>

                    <div className="mt-4 pt-2">
                      <Link
                        to={`/news/${story.slug || story.id}`}
                        className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#971A28] hover:text-[#7E1420] transition"
                      >
                        <span>{readMoreLabel}</span>
                        <ArrowRight
                          size={14}
                          className="transition-transform duration-300 group-hover:translate-x-1"
                        />
                      </Link>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          </div>

          {/* RIGHT COLUMN (4 cols): Borderless Continuous Press Ticker Feed */}
          <div className="lg:col-span-4 flex flex-col lg:border-l lg:border-stone-200 lg:pl-7">
            <div className="flex flex-col h-full justify-between">
              <div className="flex flex-col flex-1 min-h-0">
                <div className="mb-3.5 flex items-center justify-between pb-2.5 border-b border-stone-200 shrink-0">
                  <div className="flex items-center gap-2">
                    <Newspaper size={16} className="text-[#B4232D]" />
                    <h3 className="text-sm font-semibold text-stone-900">
                      Quick-Scan Press Feed
                    </h3>
                  </div>
                  <span className="text-[11px] font-normal text-stone-500">
                    Latest
                  </span>
                </div>

                <div
                  className="relative h-[360px] sm:h-[380px] overflow-hidden"
                  onMouseEnter={() => setIsFeedHovered(true)}
                  onMouseLeave={() => setIsFeedHovered(false)}
                >
                  {/* Soft top & bottom fade masks matching #FAFAFA */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 z-10 h-5 bg-gradient-to-b from-[#FAFAFA] to-transparent"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-6 bg-gradient-to-t from-[#FAFAFA] to-transparent"
                  />

                  <div
                    className="flex flex-col divide-y divide-stone-200/80"
                    style={
                      shouldScroll
                        ? {
                            animation: `newsMarqueeUp ${marqueeDurationSec}s linear infinite`,
                            animationPlayState: isFeedHovered ? "paused" : "running",
                            willChange: "transform",
                          }
                        : undefined
                    }
                  >
                    {(shouldScroll ? [...tickerStories, ...tickerStories] : tickerStories).map(
                      (post, idx) => {
                        const postImg =
                          post.image_url ||
                          post.image ||
                          DEFAULT_NEWS_IMAGES[(idx + 1) % DEFAULT_NEWS_IMAGES.length];

                        return (
                          <Link
                            key={`${post.id || idx}-${idx}`}
                            to={`/news/${post.slug || post.id}`}
                            className="group flex items-center gap-3.5 py-3.5 transition-opacity hover:opacity-85 shrink-0"
                          >
                            <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-stone-200">
                              <img
                                src={getUploadsUrl(postImg)}
                                alt={post.title}
                                loading="lazy"
                                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                              />
                            </div>

                            <div className="min-w-0 flex-1">
                              <span className="block text-[11px] text-stone-500 mb-0.5">
                                {post.published_at
                                  ? formatEcDate(post.published_at, apiLang, { short: true })
                                  : ""}
                              </span>

                              <h4 className="line-clamp-2 text-xs sm:text-sm font-bold text-[#141517] leading-snug transition-colors group-hover:text-[#971A28]">
                                {post.title}
                              </h4>

                              <div className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-[#B4232D]">
                                <span>{readMoreLabel}</span>
                                <ArrowRight
                                  size={11}
                                  className="transition-transform duration-300 group-hover:translate-x-1"
                                />
                              </div>
                            </div>
                          </Link>
                        );
                      },
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-3.5 pt-2.5 border-t border-stone-200 flex items-center justify-end text-xs shrink-0">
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

      <ImageLightbox
        image={lightboxImage}
        onClose={() => setLightboxImage(null)}
      />
    </section>
  );
};

export default EditorialNewsSection;
