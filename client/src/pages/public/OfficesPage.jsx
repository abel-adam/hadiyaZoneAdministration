// client/src/pages/public/OfficesPage.jsx
import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  MapPin,
  Phone,
  AlertCircle,
  Building2,
  Clock,
  MessagesSquare,
  Sprout,
  Briefcase,
  GraduationCap,
  HeartPulse,
  Search,
} from "lucide-react";
import PageHero from "../../components/common/PageHero";
import { PageTransition } from "../../components/common/MotionPrimitives";
import { portalService } from "../../services/portalService";
import { useLanguage } from "../../context/LanguageContext";

function getDepartmentIcon(name) {
  const n = (name || "").toLowerCase();
  if (n.includes("comm") || n.includes("affair")) return MessagesSquare;
  if (n.includes("agri") || n.includes("natural")) return Sprout;
  if (n.includes("trade") || n.includes("industry")) return Briefcase;
  if (n.includes("health")) return HeartPulse;
  if (n.includes("educat")) return GraduationCap;
  return Building2;
}

const OfficesPage = () => {
  const { t } = useLanguage();
  const [offices, setOffices] = useState([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    portalService
      .getOffices()
      .then((res) => {
        if (!mounted) return;
        const list = Array.isArray(res) ? res : [];
        const normalized = list.map((remote) => ({
          ...remote,
          name: remote.office_name || remote.name,
          location: remote.address || remote.location || "Hosaena",
        }));
        setOffices(normalized);
      })
      .catch(() => {
        if (mounted) setError("Unable to load government offices directory.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const filteredOffices = useMemo(() => {
    const q = query.trim().toLowerCase();
    return offices.filter((office) => {
      const text = `${office.name || ""} ${office.head_name || ""} ${
        office.description || office.responsibilities || ""
      }`.toLowerCase();
      return !q || text.includes(q);
    });
  }, [offices, query]);

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#FAFAFA] text-[#141517]">
        <PageHero
          title={`${t("officesTitle1", "Government Offices &")} ${t("officesTitle2", "Departments")}`}
          subtitle={t(
            "officesSub",
            "Directory of Hadiya Zone government offices, physical locations, executive heads, and direct citizen contact points.",
          )}
          backgroundImage="/images/hosaena-hero-plaza.webp"
        />

        <section className="mx-auto max-w-[1240px] px-4 py-12 sm:px-6">
          {/* Search Bar */}
          <div className="mb-8 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="relative max-w-md">
              <Search
                size={17}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("searchOfficesPlaceholder", "Search office name, head, or mandate...")}
                className="w-full rounded-xl border border-gray-200 py-2.5 pl-10 pr-4 text-sm focus:border-[#E5A124] focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <div className="mb-6 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          {/* Office Cards Grid */}
          {loading ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-72 animate-pulse rounded-3xl bg-gray-200" />
              ))}
            </div>
          ) : filteredOffices.length === 0 ? (
            <div className="rounded-3xl border border-gray-200 bg-white p-14 text-center text-sm text-gray-500">
              No government offices matched your filter.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-7 md:grid-cols-2 lg:grid-cols-3">
              {filteredOffices.map((office) => {
                const Icon = getDepartmentIcon(office.name || office.office_name);

                return (
                  <Link
                    key={office.id}
                    to={`/offices/${office.slug || office.id}`}
                    className="group flex flex-col justify-between rounded-3xl border border-gray-200 bg-white p-7 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-[#971A28]/40 hover:shadow-xl"
                  >
                    <div>
                      {/* Department Icon Badge */}
                      <div className="mb-4 flex items-center">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#971A28]/10 text-[#971A28] transition-colors group-hover:bg-[#7E1420] group-hover:text-white shadow-inner">
                          <Icon size={22} />
                        </div>
                      </div>

                      <h3 className="mb-2 text-lg font-bold text-[#141517] leading-snug group-hover:text-[#971A28] transition-colors">
                        {office.name || office.office_name}
                      </h3>

                      <p className="mb-5 line-clamp-3 text-xs leading-relaxed text-gray-600">
                        {office.description || office.responsibilities}
                      </p>

                      {/* Structured Metadata Box */}
                      <div className="space-y-2.5 rounded-2xl bg-[#F9FAFB] p-3.5 text-xs text-gray-600 border border-gray-100 mb-6">
                        <div className="flex items-center gap-2">
                          <MapPin size={14} className="shrink-0 text-[#971A28]" />
                          <span className="truncate">{office.building_floor || office.location || office.address}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Phone size={14} className="shrink-0 text-[#971A28]" />
                          <span>{office.phone || "+251 46 555 2000"}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Clock size={14} className="shrink-0 text-[#971A28]" />
                          <span>{office.office_hours || "Mon – Fri: 8:30 AM – 5:30 PM"}</span>
                        </div>
                      </div>
                    </div>

                    {/* Open Profile Trigger */}
                    <div className="pt-4 border-t border-gray-100 flex items-center justify-end">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#971A28] group-hover:text-[#7E1420] transition group-hover:translate-x-1">
                        <span>{t("openProfile", "Open Profile")}</span>
                        <ArrowRight size={13} />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </PageTransition>
  );
};

export default OfficesPage;
