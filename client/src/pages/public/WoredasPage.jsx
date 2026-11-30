// client/src/pages/public/WoredasPage.jsx
import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  MapPin,
  Users,
  Phone,
  Mail,
  Building2,
  Search,
  AlertCircle,
  ArrowRight,
  X,
  FolderKanban,
  Loader2,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import PageHero from "../../components/common/PageHero";
import {
  PageTransition,
  StaggerContainer,
  StaggerItem,
} from "../../components/common/MotionPrimitives";
import { portalService, getUploadsUrl } from "../../services/portalService";
import { useLanguage } from "../../context/LanguageContext";

const TYPE_FILTERS = [
  { key: "ALL", label: "All 13+ Administrations" },
  { key: "CITY_ADMIN", label: "City Administrations" },
  { key: "WOREDA", label: "Rural Woredas" },
];

function formatNumber(n) {
  if (!n && n !== 0) return null;
  const raw = String(n).trim();
  if (!raw) return null;
  if (/^\d+$/.test(raw)) return Number(raw).toLocaleString();
  return raw;
}

export default function WoredasPage() {
  const { t } = useLanguage();
  const [woredas, setWoredas] = useState([]);
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedWoreda, setSelectedWoreda] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    let mounted = true;
    portalService
      .getWoredas()
      .then((res) => {
        if (mounted) setWoredas(Array.isArray(res) ? res : []);
      })
      .catch(() => {
        if (mounted) setError("Unable to load Hadiya Zone woredas directory.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const openWoredaProfile = async (w) => {
    setSelectedWoreda({ ...w, contents: [] });
    setDetailLoading(true);
    try {
      const detail = await portalService.getWoredaBySlug(w.slug || w.id);
      if (detail) {
        setSelectedWoreda(detail);
      }
    } catch {
      // Keep base summary fields if detail call fails
    } finally {
      setDetailLoading(false);
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return woredas.filter((w) => {
      const matchType = typeFilter === "ALL" || w.woreda_type === typeFilter;
      const haystack = `${w.name || ""} ${w.capital_town || ""} ${
        w.administrator_name || ""
      } ${w.description || ""}`.toLowerCase();
      return matchType && (!q || haystack.includes(q));
    });
  }, [woredas, typeFilter, query]);

  const stats = useMemo(() => {
    const cities = woredas.filter((w) => w.woreda_type === "CITY_ADMIN").length;
    const rural = woredas.filter((w) => w.woreda_type === "WOREDA").length;
    const taggedItems = woredas.reduce(
      (sum, w) => sum + Number(w.published_items_count || 0),
      0,
    );
    return { total: woredas.length, cities, rural, taggedItems };
  }, [woredas]);

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#FAFAFA] text-[#141517]">
        <PageHero
          title={t("woredasHeroTitle", "Woredas & City Administrations")}
          subtitle={t(
            "woredasHeroSub",
            "Explore all 13 woredas and municipal administrations of Hadiya Zone, local contact points, and district-level projects.",
          )}
          backgroundImage="/images/lake-boyo-highlands.jpg"
        />

        <section className="mx-auto max-w-[1240px] px-4 py-10 sm:px-6 space-y-8">
          {/* Summary Strip */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
              <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                Total Sub-Jurisdictions
              </p>
              <p className="mt-1 text-2xl font-black text-[#141517]">
                {stats.total}
              </p>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
              <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                City Administrations
              </p>
              <p className="mt-1 text-2xl font-black text-[#971A28]">
                {stats.cities}
              </p>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
              <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                Rural Woredas
              </p>
              <p className="mt-1 text-2xl font-black text-amber-700">
                {stats.rural}
              </p>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
              <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                District Projects &amp; Updates
              </p>
              <p className="mt-1 text-2xl font-black text-emerald-700">
                {stats.taggedItems}
              </p>
            </div>
          </div>

          {/* Search & Type Filter Bar */}
          <div className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search
                size={17}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t(
                  "searchWoredasPlaceholder",
                  "Search woreda, city, capital town, or administrator...",
                )}
                className="w-full rounded-xl border border-gray-200 py-2.5 pl-10 pr-4 text-sm focus:border-[#E5A124] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {TYPE_FILTERS.map((tf) => (
                <button
                  key={tf.key}
                  type="button"
                  onClick={() => setTypeFilter(tf.key)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    typeFilter === tf.key
                      ? "bg-[#971A28] text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  {tf.label}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          {/* Directory Grid */}
          {loading ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="h-64 animate-pulse rounded-3xl bg-gray-200"
                />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-3xl border border-gray-200 bg-white p-14 text-center text-sm text-gray-500">
              No woredas or municipal administrations matched your filter.
            </div>
          ) : (
            <StaggerContainer className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filtered.map((w) => {
                const isCity = w.woreda_type === "CITY_ADMIN";
                const itemCount = Number(w.published_items_count || 0);
                return (
                  <StaggerItem
                    key={w.id}
                    className="flex flex-col justify-between rounded-3xl border border-gray-200 bg-white p-6 shadow-xs transition hover:-translate-y-0.5 hover:border-[#971A28]/40 hover:shadow-lg"
                  >
                    <div>
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <span
                          className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider ${
                            isCity
                              ? "bg-rose-50 text-[#971A28] border border-rose-200"
                              : "bg-amber-50 text-amber-800 border border-amber-200"
                          }`}
                        >
                          {isCity ? "City Administration" : "Rural Woreda"}
                        </span>

                        {itemCount > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700 border border-emerald-200">
                            <FolderKanban size={11} />
                            {itemCount} {itemCount === 1 ? "Update" : "Updates"}
                          </span>
                        )}
                      </div>

                      <h3 className="text-lg font-extrabold text-[#141517]">
                        {w.name}
                      </h3>
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-gray-600">
                        {w.description ||
                          "Local administrative structure delivering public governance and citizen services."}
                      </p>

                      <div className="mt-4 space-y-2 rounded-2xl border border-gray-100 bg-[#F9FAFB] p-3.5 text-xs text-gray-600">
                        {w.capital_town && (
                          <div className="flex items-center gap-2">
                            <MapPin size={14} className="shrink-0 text-[#971A28]" />
                            <span>
                              Capital Seat:{" "}
                              <strong className="text-[#141517]">
                                {w.capital_town}
                              </strong>
                            </span>
                          </div>
                        )}
                        {w.administrator_name && (
                          <div className="flex items-center gap-2">
                            <Building2
                              size={14}
                              className="shrink-0 text-[#971A28]"
                            />
                            <span className="truncate">
                              {w.administrator_name}
                            </span>
                          </div>
                        )}
                        {w.population_estimate && (
                          <div className="flex items-center gap-2">
                            <Users size={14} className="shrink-0 text-[#971A28]" />
                            <span>
                              Pop. Est.: {formatNumber(w.population_estimate)}
                            </span>
                          </div>
                        )}
                        {w.contact_phone && (
                          <div className="flex items-center gap-2">
                            <Phone size={14} className="shrink-0 text-[#971A28]" />
                            <span>{w.contact_phone}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-2 border-t border-gray-100 pt-4">
                      <Link
                        to={`/initiatives?woreda=${w.id}`}
                        className="text-xs font-semibold text-gray-600 hover:text-[#971A28]"
                      >
                        District Projects
                      </Link>
                      <button
                        type="button"
                        onClick={() => openWoredaProfile(w)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#971A28] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#7E1420] cursor-pointer"
                      >
                        <span>View Profile</span>
                        <ArrowRight size={13} />
                      </button>
                    </div>
                  </StaggerItem>
                );
              })}
            </StaggerContainer>
          )}
        </section>

        {/* Woreda Detail & Projects Modal */}
        <AnimatePresence>
          {selectedWoreda && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedWoreda(null)}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                onClick={(e) => e.stopPropagation()}
                className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-8"
              >
                <div className="mb-4 flex items-start justify-between gap-4 border-b border-gray-100 pb-4">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-[#971A28]">
                      {selectedWoreda.woreda_type === "CITY_ADMIN"
                        ? "Municipal City Administration"
                        : "Hadiya Zone Woreda"}
                    </span>
                    <h2 className="mt-1 text-2xl font-black text-[#141517]">
                      {selectedWoreda.name}
                    </h2>
                    {selectedWoreda.capital_town && (
                      <p className="mt-1 text-xs text-gray-500">
                        Administrative Seat: {selectedWoreda.capital_town}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedWoreda(null)}
                    className="rounded-xl p-2 text-gray-500 hover:bg-gray-100 cursor-pointer"
                  >
                    <X size={20} />
                  </button>
                </div>

                {selectedWoreda.description && (
                  <p className="mb-5 text-sm leading-relaxed text-gray-700">
                    {selectedWoreda.description}
                  </p>
                )}

                <div className="mb-6 grid grid-cols-1 gap-3 rounded-2xl border border-stone-200 bg-stone-50 p-4 text-xs sm:grid-cols-2">
                  {selectedWoreda.administrator_name && (
                    <div>
                      <span className="block font-semibold text-stone-500">
                        Chief Administrator / Mayor
                      </span>
                      <span className="font-bold text-[#141517]">
                        {selectedWoreda.administrator_name}
                      </span>
                    </div>
                  )}
                  {selectedWoreda.population_estimate && (
                    <div>
                      <span className="block font-semibold text-stone-500">
                        Estimated Population
                      </span>
                      <span className="font-bold text-[#141517]">
                        {formatNumber(selectedWoreda.population_estimate)}
                      </span>
                    </div>
                  )}
                  {selectedWoreda.contact_phone && (
                    <div className="flex items-center gap-1.5">
                      <Phone size={13} className="text-[#971A28]" />
                      <span>{selectedWoreda.contact_phone}</span>
                    </div>
                  )}
                  {selectedWoreda.contact_email && (
                    <div className="flex items-center gap-1.5">
                      <Mail size={13} className="text-[#971A28]" />
                      <span className="truncate">
                        {selectedWoreda.contact_email}
                      </span>
                    </div>
                  )}
                </div>

                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-sm font-extrabold uppercase tracking-wider text-[#141517]">
                      Published District Initiatives &amp; Updates
                    </h3>
                    <Link
                      to={`/services?woreda=${selectedWoreda.id}`}
                      onClick={() => setSelectedWoreda(null)}
                      className="text-xs font-bold text-[#971A28] hover:underline"
                    >
                      Check Available E-Services →
                    </Link>
                  </div>

                  {detailLoading ? (
                    <div className="flex items-center justify-center py-8 text-xs text-gray-500 gap-2">
                      <Loader2 size={16} className="animate-spin text-[#971A28]" />
                      <span>Loading woreda projects &amp; dispatches...</span>
                    </div>
                  ) : !selectedWoreda.contents ||
                    selectedWoreda.contents.length === 0 ? (
                    <div className="rounded-2xl border border-gray-200 bg-gray-50 p-6 text-center text-xs text-gray-500">
                      No district-tagged projects or articles published for{" "}
                      {selectedWoreda.name} yet.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {selectedWoreda.contents.map((item) => (
                        <div
                          key={item.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-2xs"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            {item.image_url && (
                              <img
                                src={getUploadsUrl(item.image_url)}
                                alt={item.title}
                                className="h-14 w-16 shrink-0 rounded-xl object-cover border border-gray-100"
                              />
                            )}
                            <div className="min-w-0">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-[#CF8E16]">
                                {item.content_type} •{" "}
                                {item.category || "Hadiya Zone"}
                              </span>
                              <h4 className="text-sm font-bold text-[#141517] truncate">
                                {item.title}
                              </h4>
                              <p className="text-xs text-gray-600 line-clamp-1">
                                {item.summary}
                              </p>
                            </div>
                          </div>

                          <Link
                            to={
                              item.content_type === "INITIATIVE"
                                ? `/initiatives?woreda=${selectedWoreda.id}`
                                : item.content_type === "SERVICE"
                                  ? `/services?woreda=${selectedWoreda.id}`
                                  : `/news/${item.slug || item.id}`
                            }
                            onClick={() => setSelectedWoreda(null)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-gray-200 px-3 py-1.5 text-xs font-bold text-[#141517] hover:border-[#971A28] hover:text-[#971A28]"
                          >
                            <span>Open</span>
                            <ArrowRight size={12} />
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </PageTransition>
  );
}
