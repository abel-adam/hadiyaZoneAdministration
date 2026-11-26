// client/src/pages/public/NewsPage.jsx
import React, { useEffect, useState } from "react";
import { useLocation, Link } from "react-router-dom";
import { ArrowRight, AlertCircle, MapPin } from "lucide-react";
import PageHero from "../../components/common/PageHero";
import {
  PageTransition,
  StaggerContainer,
  StaggerItem,
} from "../../components/common/MotionPrimitives";
import { portalService, getUploadsUrl } from "../../services/portalService";

const NewsPage = () => {
  const location = useLocation();
  const [activeTab, setActiveTab] = useState(() => {
    if (location.pathname === "/events") return "events";
    if (location.pathname === "/announcements") return "announcements";
    return "news";
  });
  const [news, setNews] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (location.pathname === "/events") {
      setActiveTab("events");
    } else if (location.pathname === "/announcements") {
      setActiveTab("announcements");
    } else if (location.pathname === "/news") {
      setActiveTab("news");
    }
  }, [location.pathname]);

  useEffect(() => {
    let mounted = true;
    Promise.allSettled([
      portalService.getNews(),
      portalService.getAnnouncements(),
      portalService.getEvents(),
    ])
      .then(([newsRes, annRes, evRes]) => {
        if (!mounted) return;
        setNews(
          newsRes.status === "fulfilled" && Array.isArray(newsRes.value)
            ? newsRes.value
            : []
        );
        setAnnouncements(
          annRes.status === "fulfilled" && Array.isArray(annRes.value)
            ? annRes.value
            : []
        );
        setEvents(
          evRes.status === "fulfilled" && Array.isArray(evRes.value)
            ? evRes.value
            : []
        );
        if (
          newsRes.status === "rejected" &&
          annRes.status === "rejected" &&
          evRes.status === "rejected"
        ) {
          setError("Unable to load news, events, and public notices.");
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const currentItems =
    activeTab === "news" ? news : activeTab === "events" ? events : announcements;

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#FAFAFA] text-[#141517]">
        <PageHero
          title="Official News & Notices"
          subtitle="Verified updates, development reports, and public notices from Hadiya Zone Administration."
          backgroundImage="https://images.unsplash.com/photo-1504711434969-e33886168f5c?auto=format&fit=crop&w=1600&q=80"
        />

        <section className="mx-auto max-w-[1240px] px-4 py-10 sm:px-6">
          {/* Tabs Bar */}
          <div className="mb-8 flex flex-wrap items-center gap-2 rounded-2xl border border-gray-200 bg-white p-3.5 shadow-sm">
            <button
              type="button"
              onClick={() => setActiveTab("news")}
              className={`rounded-full px-4 py-2 text-xs font-bold transition cursor-pointer ${
                activeTab === "news"
                  ? "bg-[#18191C] text-[#E5A124]"
                  : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              Official News
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("events")}
              className={`rounded-full px-4 py-2 text-xs font-bold transition cursor-pointer ${
                activeTab === "events"
                  ? "bg-[#18191C] text-[#E5A124]"
                  : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              Upcoming Events
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("announcements")}
              className={`rounded-full px-4 py-2 text-xs font-bold transition cursor-pointer ${
                activeTab === "announcements"
                  ? "bg-[#18191C] text-[#E5A124]"
                  : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              Public Announcements
            </button>
          </div>

          {error && (
            <div className="mb-6 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="h-[480px] animate-pulse rounded-2xl bg-gray-200"
                />
              ))}
            </div>
          ) : currentItems.length === 0 ? (
            <div className="rounded-2xl border border-gray-200 bg-white p-12 text-center text-sm text-gray-500">
              No{" "}
              {activeTab === "news"
                ? "news articles"
                : activeTab === "events"
                  ? "upcoming events"
                  : "notices"}{" "}
              published yet.
            </div>
          ) : (
            <StaggerContainer
              key={activeTab}
              className="grid grid-cols-1 gap-7 md:grid-cols-2 lg:grid-cols-3"
            >
              {currentItems.map((post) => (
                <StaggerItem
                  key={`${activeTab}-${post.id}`}
                  className="group flex flex-col overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-md"
                >
                  {post.image_url && (
                    <div className="h-60 overflow-hidden bg-gray-100 sm:h-64">
                      <img
                        src={getUploadsUrl(post.image_url)}
                        alt={post.title}
                        loading="lazy"
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                    </div>
                  )}
                  <div className="flex flex-1 flex-col justify-between p-6 sm:p-7">
                    <div>
                      <div className="mb-2.5 flex items-center justify-between text-xs">
                        <span className="font-bold text-[#CF8E16]">
                          {post.category || (activeTab === "events" ? "Event" : "Official")}
                        </span>
                        <span className="text-gray-400">
                          {post.event_date || post.published_at || post.created_at
                            ? new Date(
                                post.event_date || post.published_at || post.created_at,
                              ).toLocaleDateString()
                            : ""}
                        </span>
                      </div>
                      <h3 className="mb-2.5 line-clamp-2 text-lg font-bold text-[#141517]">
                        {post.title}
                      </h3>
                      {(post.venue || post.location) && (
                        <div className="mb-2.5 flex items-center gap-1.5 text-xs text-gray-500">
                          <MapPin size={13} className="text-[#CF8E16] shrink-0" />
                          <span className="truncate">{post.venue || post.location}</span>
                        </div>
                      )}
                      <p
                        className={`${
                          activeTab === "news" ? "line-clamp-3" : ""
                        } text-sm leading-relaxed text-gray-600 sm:text-base`}
                      >
                        {activeTab === "announcements"
                          ? post.content || post.summary
                          : post.summary || post.content}
                      </p>
                    </div>
                    {activeTab === "news" && (
                      <Link
                        to={`/news/${post.slug || post.id}`}
                        className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-[#971A28] transition hover:text-[#B4232D]"
                      >
                        Read Full Story <ArrowRight size={14} />
                      </Link>
                    )}
                  </div>
                </StaggerItem>
              ))}
            </StaggerContainer>
          )}
        </section>
      </div>
    </PageTransition>
  );
};

export default NewsPage;
