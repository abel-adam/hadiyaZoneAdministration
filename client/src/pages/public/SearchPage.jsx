// client/src/pages/public/SearchPage.jsx
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Search, ArrowRight } from "lucide-react";
import PageHero from "../../components/common/PageHero";
import { PageTransition } from "../../components/common/MotionPrimitives";
import { portalService } from "../../services/portalService";
import { useLanguage } from "../../context/LanguageContext";

const SearchPage = () => {
  const { apiLang, t } = useLanguage();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      try {
        setLoading(true);
        const res = await portalService.globalSearch(query.trim(), apiLang);
        if (active) setResults(Array.isArray(res) ? res : []);
      } catch {
        if (active) setResults([]);
      } finally {
        if (active) setLoading(false);
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, apiLang]);

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#FAFAFA] text-[#141517]">
        <PageHero
          title="Search Hadiya Zone Website"
          subtitle="Find published news, government offices, 13 woredas, public services, and official forms."
          backgroundImage="/images/hosaena-hero-plaza.webp"
        />

        <section className="mx-auto max-w-[1240px] px-4 py-10 sm:px-6">
          <div className="mb-8 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="relative">
              <Search
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("searchGlobalPlaceholder", "Search services, offices, news, or documents...")}
                className="w-full rounded-xl border border-gray-200 py-3 pl-11 pr-4 text-sm focus:border-[#E5A124] focus:outline-none"
              />
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-36 animate-pulse rounded-2xl bg-gray-200"
                />
              ))}
            </div>
          ) : results.length === 0 ? (
            <div className="rounded-2xl border border-gray-200 bg-white p-12 text-center text-sm text-gray-500">
              {query.trim()
                ? `No results found for "${query}".`
                : "Type a keyword above to search across the portal."}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {results.map((item, idx) => (
                <div
                  key={`${item.type || "item"}-${item.id || idx}`}
                  className="flex flex-col justify-between rounded-2xl border border-gray-200 bg-white p-6 shadow-sm transition hover:shadow-md"
                >
                  <div>
                    <span className="mb-2 inline-block text-[11px] font-bold uppercase tracking-wider text-[#CF8E16]">
                      {item.type || "PORTAL RESULT"}
                    </span>
                    <h3 className="mb-2 text-lg font-bold text-[#141517]">
                      {item.title || item.name}
                    </h3>
                    <p className="line-clamp-2 text-sm text-gray-600">
                      {item.description || item.summary}
                    </p>
                  </div>
                  <Link
                    to={
                      item.url ||
                      (item.type === "SERVICE"
                        ? "/services"
                        : item.type === "TOURISM" || item.type === "CULTURE"
                          ? "/tourism"
                          : item.type === "DOCUMENT"
                            ? "/documents"
                            : item.type === "INITIATIVE"
                              ? "/initiatives"
                              : item.type === "EVENT"
                                ? "/events"
                                : item.type === "OFFICE"
                                  ? "/offices"
                                  : item.type === "WOREDA"
                                    ? "/woredas"
                                    : `/news/${item.slug || item.id}`)
                    }
                    className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#141517] hover:text-[#CF8E16]"
                  >
                    Open Result <ArrowRight size={13} />
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </PageTransition>
  );
};

export default SearchPage;
