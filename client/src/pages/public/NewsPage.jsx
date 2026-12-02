// client/src/pages/public/NewsPage.jsx
import React, { useEffect, useState } from "react";
import { useLocation, Link } from "react-router-dom";
import {
  ArrowRight,
  AlertCircle,
  MapPin,
  Gavel,
  Download,
  Briefcase,
  Maximize2,
} from "lucide-react";
import PageHero from "../../components/common/PageHero";
import ImageLightbox from "../../components/common/ImageLightbox";
import {
  PageTransition,
  StaggerContainer,
  StaggerItem,
} from "../../components/common/MotionPrimitives";
import { portalService, getUploadsUrl } from "../../services/portalService";
import { useLanguage } from "../../context/LanguageContext";

const NewsPage = () => {
  const { apiLang, t } = useLanguage();
  const location = useLocation();
  const [activeTab, setActiveTab] = useState(() =>
    location.pathname === "/events" ? "events" : "news",
  );
  const [news, setNews] = useState([]);
  const [events, setEvents] = useState([]);
  const [lightboxImage, setLightboxImage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (location.pathname === "/events") setActiveTab("events");
    else if (location.pathname === "/news") setActiveTab("news");
  }, [location.pathname]);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    Promise.allSettled([
      portalService.getNews(null, apiLang),
      portalService.getEvents(apiLang),
    ])
      .then(([newsRes, evRes]) => {
        if (!mounted) return;
        setNews(
          newsRes.status === "fulfilled" && Array.isArray(newsRes.value)
            ? newsRes.value
            : [],
        );
        setEvents(
          evRes.status === "fulfilled" && Array.isArray(evRes.value)
            ? evRes.value
            : [],
        );
        if (newsRes.status === "rejected" && evRes.status === "rejected") {
          setError("Unable to load news and events.");
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [apiLang]);

  const currentItems = activeTab === "events" ? events : news;

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#FAFAFA] text-[#141517]">
        <PageHero
          title="Official News & Events"
          subtitle="Verified updates, civic events, and public dispatches from Hadiya Zone Administration."
          backgroundImage="/images/hosaena-hero-plaza.webp"
        />

        <section className="mx-auto max-w-[1240px] px-4 py-10 sm:px-6 space-y-6">
          {/* Primary Segmented Navigation + Quick Links */}
          <div className="flex flex-col gap-3 rounded-3xl border border-stone-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab("news")}
                className={`rounded-full px-4 py-2 text-xs font-bold transition cursor-pointer ${
                  activeTab === "news"
                    ? "bg-[#18191C] text-[#E5A124] shadow-xs"
                    : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                }`}
              >
                {t("navOfficialNews", "Official News")} ({news.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("events")}
                className={`rounded-full px-4 py-2 text-xs font-bold transition cursor-pointer ${
                  activeTab === "events"
                    ? "bg-[#18191C] text-[#E5A124] shadow-xs"
                    : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                }`}
              >
                {t("navEvents", "Upcoming Events")} ({events.length})
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-stone-100 pt-3 lg:border-t-0 lg:pt-0">
              <Link
                to="/procurement"
                className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-[#FAF8F5] px-4 py-2 text-xs font-bold text-[#141517] transition hover:border-[#971A28] hover:text-[#971A28]"
              >
                <Gavel size={13} className="text-[#971A28]" />
                <span>{t("navProcurement", "Procurement & Bids")}</span>
                <ArrowRight size={12} />
              </Link>
              <Link
                to="/vacancies"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#971A28]/25 bg-rose-50/70 px-4 py-2 text-xs font-bold text-[#971A28] transition hover:bg-[#971A28] hover:text-white"
              >
                <Briefcase size={13} />
                <span>{t("navVacancies", "Vacancies & Careers")}</span>
                <ArrowRight size={12} />
              </Link>
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="h-[460px] animate-pulse rounded-2xl bg-gray-200" />
              ))}
            </div>
          ) : currentItems.length === 0 ? (
            <div className="rounded-3xl border border-stone-200 bg-white p-12 text-center text-sm text-stone-500">
              No {activeTab === "events" ? "upcoming events" : "news articles"} published yet.
            </div>
          ) : (
            <StaggerContainer
              key={`${activeTab}-${apiLang}`}
              className="grid grid-cols-1 gap-7 md:grid-cols-2 lg:grid-cols-3"
            >
              {currentItems.map((post) => {
                const fullImgUrl = post.image_url ? getUploadsUrl(post.image_url) : "";

                return (
                  <StaggerItem
                    key={`${activeTab}-${post.id}`}
                    className="group flex flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-md"
                  >
                    {fullImgUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setLightboxImage({
                            src: fullImgUrl,
                            title: post.title,
                            category:
                              post.category ||
                              (activeTab === "events" ? "Event" : "Official News"),
                          })
                        }
                        aria-label={`View full image for ${post.title}`}
                        className="relative block h-56 w-full overflow-hidden bg-stone-100 sm:h-60 cursor-zoom-in text-left"
                      >
                        <img
                          src={fullImgUrl}
                          alt={post.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                        />
                        <span className="pointer-events-none absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white opacity-0 backdrop-blur-xs transition group-hover:opacity-100">
                          <Maximize2 size={14} />
                        </span>
                      </button>
                    )}

                    <div className="flex flex-1 flex-col justify-between p-6">
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-2.5 py-0.5 text-[11px] font-bold text-[#CF8E16]">
                            {post.category ||
                              (activeTab === "events" ? "Event" : "Official News")}
                          </span>

                          <span className="text-[11px] font-medium text-stone-400">
                            {post.event_date || post.published_at || post.created_at
                              ? new Date(
                                  post.event_date || post.published_at || post.created_at,
                                ).toLocaleDateString()
                              : ""}
                          </span>
                        </div>

                        <h3 className="line-clamp-2 text-lg font-extrabold text-[#141517] leading-snug group-hover:text-[#971A28] transition-colors">
                          {post.title}
                        </h3>

                        {(post.venue || post.location || post.woreda_name) && (
                          <div className="flex items-center gap-1.5 text-xs text-stone-500">
                            <MapPin size={13} className="text-[#CF8E16] shrink-0" />
                            <span className="truncate">
                              {post.venue || post.location || post.woreda_name}
                            </span>
                          </div>
                        )}

                        <p className="line-clamp-3 text-sm leading-relaxed text-stone-600">
                          {post.summary || post.content}
                        </p>
                      </div>

                      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-4">
                        <div className="flex items-center gap-3">
                          <Link
                            to={`/news/${post.slug || post.id}`}
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#971A28] transition hover:text-[#7E1420]"
                          >
                            <span>
                              {activeTab === "news"
                                ? t("readFullStory", "Read More")
                                : t("readDetails", "View Details")}
                            </span>
                            <ArrowRight size={13} />
                          </Link>
                          {post.attachment_url && (
                            <a
                              href={getUploadsUrl(post.attachment_url)}
                              target="_blank"
                              rel="noreferrer"
                              download
                              className="inline-flex items-center gap-1 text-xs font-semibold text-stone-600 hover:text-[#141517]"
                              title="Download official document"
                            >
                              <Download size={13} />
                              <span>PDF</span>
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  </StaggerItem>
                );
              })}
            </StaggerContainer>
          )}
        </section>

        <ImageLightbox
          image={lightboxImage}
          onClose={() => setLightboxImage(null)}
        />
      </div>
    </PageTransition>
  );
};

export default NewsPage;
