// client/src/pages/public/NewsDetailPage.jsx
import React, { useEffect, useState, useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import {
  Calendar,
  ArrowLeft,
  ArrowRight,
  Share2,
  Check,
  Building,
  MapPin,
  Maximize2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import {
  PageTransition,
} from "../../components/common/MotionPrimitives";
import ImageLightbox from "../../components/common/ImageLightbox";
import { portalService, getUploadsUrl } from "../../services/portalService";
import { useLanguage } from "../../context/LanguageContext";
import { formatEcDate, formatEcDateTime } from "../../utils/ethiopianCalendar";

const FALLBACK_ARTICLE_IMAGE = "/images/hosaena-hero-plaza.webp";

const NewsDetailPage = () => {
  const { id } = useParams();
  const { apiLang } = useLanguage();
  const [allNews, setAllNews] = useState([]);
  const [slugContent, setSlugContent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [lightboxImage, setLightboxImage] = useState(null);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    Promise.allSettled([
      id ? portalService.getPublicContentBySlug(id, apiLang) : Promise.resolve(null),
      portalService.getNews(null, apiLang),
    ])
      .then(([slugRes, newsRes]) => {
        if (!mounted) return;
        if (slugRes.status === "fulfilled" && slugRes.value?.id) {
          setSlugContent(slugRes.value);
        } else {
          setSlugContent(null);
        }
        if (newsRes.status === "fulfilled" && Array.isArray(newsRes.value)) {
          setAllNews(newsRes.value);
        } else {
          setAllNews([]);
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [id, apiLang]);

  // Find active article by slug endpoint first, then allNews
  const activeArticle = useMemo(() => {
    if (slugContent) return slugContent;
    if (!id) return allNews[0] || null;
    const match = allNews.find(
      (item) =>
        String(item.id) === String(id) ||
        (item.slug && item.slug.toLowerCase() === String(id).toLowerCase()),
    );
    return match || null;
  }, [slugContent, allNews, id]);

  const articlePhotos = useMemo(() => {
    const rawList = [];
    if (activeArticle?.image_url) {
      rawList.push(getUploadsUrl(activeArticle.image_url));
    }
    if (Array.isArray(activeArticle?.gallery_images)) {
      activeArticle.gallery_images.filter(Boolean).forEach((p) => {
        rawList.push(getUploadsUrl(p));
      });
    } else if (typeof activeArticle?.gallery_images === "string") {
      activeArticle.gallery_images
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .forEach((p) => {
          rawList.push(getUploadsUrl(p));
        });
    }
    const unique = rawList.filter((url, i, arr) => url && arr.indexOf(url) === i);
    return unique.length > 0 ? unique : [FALLBACK_ARTICLE_IMAGE];
  }, [activeArticle]);

  useEffect(() => {
    setActivePhotoIndex(0);
  }, [activeArticle?.id]);

  const currentPhoto = articlePhotos[activePhotoIndex] || articlePhotos[0];

  // Related news (excluding current article)
  const relatedNews = useMemo(() => {
    if (!activeArticle) return [];
    return allNews.filter(
      (item) => String(item.id) !== String(activeArticle.id),
    );
  }, [allNews, activeArticle]);

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handlePrevPhoto = (e) => {
    e.stopPropagation();
    setActivePhotoIndex(
      (prev) => (prev - 1 + articlePhotos.length) % articlePhotos.length,
    );
  };

  const handleNextPhoto = (e) => {
    e.stopPropagation();
    setActivePhotoIndex((prev) => (prev + 1) % articlePhotos.length);
  };

  const backLink =
    activeArticle?.content_type === "EVENT"
      ? { to: "/events", label: "Back to Events Calendar" }
      : activeArticle?.announcement_kind === "PROCUREMENT_BID"
        ? { to: "/procurement", label: "Back to Procurement & Bids" }
        : { to: "/news", label: "Back to All News & Notices" };

  if (!loading && !activeArticle) {
    return (
      <PageTransition>
        <div className="min-h-[70vh] bg-[#FAFAFA] flex items-center justify-center px-4">
          <div className="max-w-md rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
            <h1 className="text-xl font-bold text-[#141517]">
              Record Not Found
            </h1>
            <p className="mt-2 text-sm text-gray-600">
              This news story, event, or announcement could not be found or is no longer published.
            </p>
            <Link
              to="/news"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#971A28] px-5 py-2 text-xs font-bold text-white hover:bg-[#7E1420] transition"
            >
              <ArrowLeft size={14} /> Return to News &amp; Notices
            </Link>
          </div>
        </div>
      </PageTransition>
    );
  }

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#FAFAFA] text-[#141517]">
        {/* Top Breadcrumb & Return Bar */}
        <div className="border-b border-gray-200 bg-white sticky top-[72px] sm:top-[80px] z-30 shadow-xs">
          <div className="mx-auto flex max-w-[1240px] items-center justify-between px-4 py-3.5 sm:px-6">
            <Link
              to={backLink.to}
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-[#971A28] hover:text-[#5C0D16] transition"
            >
              <ArrowLeft size={16} />
              <span>{backLink.label}</span>
            </Link>

            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition cursor-pointer"
            >
              {copied ? (
                <>
                  <Check size={13} className="text-emerald-600" />
                  <span className="text-emerald-600">Link Copied!</span>
                </>
              ) : (
                <>
                  <Share2 size={13} />
                  <span>Share Story</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Main Borderless Split Layout */}
        <div className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:py-14">
          <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
            {/* MAIN ARTICLE AREA */}
            <article className="lg:col-span-8 xl:col-span-9">
              <div className="grid grid-cols-1 items-start gap-8 md:grid-cols-12 lg:gap-10">
                {/* Image Side — Compact Height & In-Place Multi-Photo Switcher */}
                <div className="md:col-span-5 md:sticky md:top-36 space-y-3">
                  <div className="group relative overflow-hidden rounded-2xl bg-stone-100 shadow-sm">
                    <button
                      type="button"
                      onClick={() =>
                        setLightboxImage({
                          src: currentPhoto,
                          images: articlePhotos,
                          initialIndex: activePhotoIndex,
                          title: activeArticle?.title,
                          category: activeArticle?.category || "Official Dispatch",
                        })
                      }
                      aria-label="View full page image"
                      className="block w-full cursor-zoom-in text-left"
                    >
                      <img
                        src={currentPhoto}
                        alt={
                          articlePhotos.length > 1
                            ? `${activeArticle?.title || "Article"} (${activePhotoIndex + 1} of ${articlePhotos.length})`
                            : activeArticle?.title
                        }
                        className="h-52 sm:h-60 md:h-[260px] w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setLightboxImage({
                          src: currentPhoto,
                          images: articlePhotos,
                          initialIndex: activePhotoIndex,
                          title: activeArticle?.title,
                          category: activeArticle?.category || "Official Dispatch",
                        })
                      }
                      aria-label="Expand image full screen"
                      className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white opacity-0 backdrop-blur-xs transition group-hover:opacity-100 cursor-pointer"
                    >
                      <Maximize2 size={14} />
                    </button>

                    {articlePhotos.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={handlePrevPhoto}
                          aria-label="Previous photo"
                          className="absolute left-2.5 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 hover:bg-black/80 text-white transition cursor-pointer"
                        >
                          <ChevronLeft size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={handleNextPhoto}
                          aria-label="Next photo"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 hover:bg-black/80 text-white transition cursor-pointer"
                        >
                          <ChevronRight size={16} />
                        </button>
                        <span className="pointer-events-none absolute bottom-2.5 right-2.5 rounded-full bg-black/65 px-2.5 py-0.5 text-[10px] font-bold text-white">
                          {activePhotoIndex + 1} / {articlePhotos.length}
                        </span>
                      </>
                    )}
                  </div>

                  {/* Compact In-Place Thumbnail Selector when Multiple Photos Exist */}
                  {articlePhotos.length > 1 && (
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {articlePhotos.map((photoUrl, idx) => {
                        const isSelected = idx === activePhotoIndex;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setActivePhotoIndex(idx)}
                            aria-label={`Show photo ${idx + 1}`}
                            className={`relative h-12 w-16 shrink-0 overflow-hidden rounded-lg border transition cursor-pointer ${
                              isSelected
                                ? "ring-2 ring-[#971A28] border-transparent opacity-100"
                                : "border-stone-200 opacity-70 hover:opacity-100"
                            }`}
                          >
                            <img
                              src={photoUrl}
                              alt={`${activeArticle?.title || "Article"} thumbnail ${idx + 1}`}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Article Texts Side */}
                <div className="md:col-span-7">
                  {/* Clean Meta Row */}
                  <div className="flex flex-wrap items-center gap-3 mb-3">
                    <span className="text-xs font-bold uppercase tracking-widest text-[#971A28]">
                      {activeArticle?.category || "Official News"}
                    </span>
                    <span className="text-stone-300">•</span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-stone-500">
                      <Calendar size={13} className="text-[#B4232D]" />
                      {activeArticle?.published_at
                        ? formatEcDate(activeArticle.published_at, apiLang)
                        : "Official Dispatch"}
                    </span>

                    {activeArticle?.author && (
                      <>
                        <span className="text-stone-300">•</span>
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-stone-600">
                          <Building size={12} className="text-stone-400" />
                          {activeArticle.author}
                        </span>
                      </>
                    )}
                  </div>

                  {/* Main Headline */}
                  <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-[#141517] leading-tight">
                    {activeArticle?.title}
                  </h1>

                  {(activeArticle?.location || activeArticle?.venue) && (
                    <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-stone-500">
                      <MapPin size={14} className="text-[#B4232D]" />
                      <span>{activeArticle.location || activeArticle.venue}</span>
                    </p>
                  )}

                  {/* Lead Summary Callout */}
                  {activeArticle?.summary && (
                    <div className="mt-6 border-l-4 border-[#971A28] pl-4 sm:pl-5 py-1">
                      <p className="text-base sm:text-lg font-semibold leading-relaxed text-[#141517]">
                        {activeArticle.summary}
                      </p>
                    </div>
                  )}

                  {/* Procurement Bid Structured Notice & Countdown */}
                  {activeArticle?.announcement_kind === "PROCUREMENT_BID" && (
                    <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-stone-700 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200/80 pb-2">
                        <span className="font-extrabold uppercase tracking-wider text-[#971A28]">
                          Official Procurement Bid Notice
                        </span>
                        {activeArticle.bid_closing_at && (() => {
                          const diff = new Date(activeArticle.bid_closing_at).getTime() - Date.now();
                          if (Number.isNaN(diff)) return null;
                          if (diff <= 0) {
                            return (
                              <span className="rounded-full bg-stone-200 px-2.5 py-0.5 text-[11px] font-bold text-stone-700">
                                Bidding Closed
                              </span>
                            );
                          }
                          const days = Math.floor(diff / (1000 * 60 * 60 * 24));
                          const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
                          return (
                            <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-[#971A28]">
                              {days > 0 ? `Closes in ${days}d ${hours}h` : `Closes in ${Math.max(1, hours)}h`}
                            </span>
                          );
                        })()}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {activeArticle.bid_reference && (
                          <div><strong>Tender Reference:</strong> {activeArticle.bid_reference}</div>
                        )}
                        {activeArticle.award_status && (
                          <div><strong>Status:</strong> {activeArticle.award_status}</div>
                        )}
                        {activeArticle.estimated_budget && (
                          <div><strong>Estimated Budget:</strong> {activeArticle.estimated_budget}</div>
                        )}
                        {activeArticle.procurement_method && (
                          <div><strong>Method:</strong> {activeArticle.procurement_method}</div>
                        )}
                        {activeArticle.bid_closing_at && (
                          <div>
                            <strong>Closing Deadline:</strong>{" "}
                            {formatEcDateTime(activeArticle.bid_closing_at, apiLang)}
                          </div>
                        )}
                      </div>
                      {activeArticle.awardee_name && (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-900 font-semibold">
                          Award Notice — Awarded Contractor: {activeArticle.awardee_name}
                        </div>
                      )}
                      {(!activeArticle.award_status || activeArticle.award_status === "OPEN") && (
                        <div className="pt-1">
                          <Link
                            to={`/procurement?bid=${encodeURIComponent(activeArticle.slug || activeArticle.bid_reference || activeArticle.id)}`}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#181B20] px-4 py-2 text-xs font-bold text-[#E5A124] hover:bg-black transition"
                          >
                            <span>Submit Bid Online in E-Procurement Portal</span>
                            <ArrowRight size={13} />
                          </Link>
                        </div>
                      )}
                    </div>
                  )}

                  {activeArticle?.attachment_url && (
                    <div className="mt-4">
                      <a
                        href={getUploadsUrl(activeArticle.attachment_url)}
                        target="_blank"
                        rel="noreferrer"
                        download
                        className="inline-flex items-center gap-2 rounded-xl bg-[#971A28] px-4 py-2 text-xs font-bold text-white hover:bg-[#7E1420] transition"
                      >
                        {activeArticle.announcement_kind === "PROCUREMENT_BID"
                          ? "Download Official Tender Document (PDF)"
                          : "Download Official Attachment"}
                      </a>
                    </div>
                  )}

                  <div className="mt-6 space-y-5 text-base sm:text-[17px] leading-relaxed text-stone-700">
                    {(activeArticle?.content || activeArticle?.summary || "")
                      .split("\n\n")
                      .map((para, i) => (
                        <p key={i}>{para}</p>
                      ))}
                  </div>
                </div>
              </div>
            </article>

            {/* RIGHT SIDE: RELATED NEWS */}
            <aside className="lg:col-span-4 xl:col-span-3 lg:border-l lg:border-stone-200 lg:pl-8 lg:sticky lg:top-36">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-[#141517]">
                  Related News
                </h2>
                <Link
                  to="/news"
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#971A28] hover:underline"
                >
                  <span>All News</span>
                  <ArrowRight size={12} />
                </Link>
              </div>

              <div className="divide-y divide-stone-200/80">
                {relatedNews.slice(0, 6).map((item) => (
                  <Link
                    key={item.id}
                    to={`/news/${item.slug || item.id}`}
                    onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                    className="group flex items-start gap-3.5 py-3.5 first:pt-0 transition hover:opacity-85"
                  >
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-stone-100">
                      <img
                        src={
                          item.image_url
                            ? getUploadsUrl(item.image_url)
                            : "/images/hosaena-hero-plaza.webp"
                        }
                        alt={item.title}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-[#971A28] mb-1">
                        {item.category || "News"}
                      </span>
                      <h3 className="line-clamp-2 text-xs sm:text-sm font-bold text-[#141517] leading-snug group-hover:text-[#971A28] transition-colors">
                        {item.title}
                      </h3>
                      <span className="mt-1 block text-[11px] text-stone-500">
                        {item.published_at
                          ? formatEcDate(item.published_at, apiLang, { short: true })
                          : ""}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </aside>
          </div>
        </div>
      </div>

      <ImageLightbox
        image={lightboxImage}
        onClose={() => setLightboxImage(null)}
      />
    </PageTransition>
  );
};

export default NewsDetailPage;
