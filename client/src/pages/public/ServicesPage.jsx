// client/src/pages/public/ServicesPage.jsx
import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import {
  ArrowRight,
  Search,
  Clock,
  CheckCircle2,
  X,
  MapPin,
  FileCheck2,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import PageHero from "../../components/common/PageHero";
import QrConfirmationSlip from "../../components/common/QrConfirmationSlip";
import ServiceApplicationModal from "../../features/services/ServiceApplicationModal";
import {
  PageTransition,
  StaggerContainer,
  StaggerItem,
} from "../../components/common/MotionPrimitives";
import { portalService, getUploadsUrl } from "../../services/portalService";
import { useLanguage } from "../../context/LanguageContext";

const ServicesPage = () => {
  const [searchParams] = useSearchParams();
  const initialWoreda = searchParams.get("woreda") || "";

  const { apiLang, t } = useLanguage();
  const [services, setServices] = useState([]);
  const [woredas, setWoredas] = useState([]);
  const [selectedWoredaId, setSelectedWoredaId] = useState(initialWoreda);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Online Service Application & QR Confirmation state (visit dates assigned by officers in Admin)
  const [applyTarget, setApplyTarget] = useState(null);
  const [confirmationSlip, setConfirmationSlip] = useState(null);

  useEffect(() => {
    portalService
      .getWoredas()
      .then((res) => setWoredas(Array.isArray(res) ? res : []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    portalService
      .getServices(null, apiLang, selectedWoredaId || null)
      .then((res) => {
        if (mounted) setServices(Array.isArray(res) ? res : []);
      })
      .catch(() => {
        if (mounted) setError("Unable to load public services.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [apiLang, selectedWoredaId]);

  const categories = useMemo(() => {
    const set = new Set(["All"]);
    services.forEach((s) => {
      if (s.category) set.add(s.category);
    });
    return Array.from(set);
  }, [services]);

  const filtered = useMemo(() => {
    return services.filter((srv) => {
      const matchCat = category === "All" || srv.category === category;
      const text = `${srv.title || srv.name || ""} ${
        srv.description || ""
      }`.toLowerCase();
      return matchCat && (!query.trim() || text.includes(query.toLowerCase()));
    });
  }, [services, category, query]);

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#FAFAFA] text-[#141517]">
        <PageHero
          title={`${t("servicesTitle1", "Public Services")} ${t("servicesTitle2", "Guide")}`}
          subtitle="Check eligibility criteria and required documents, submit public service applications online, and track officer-assigned verification visits."
          backgroundImage="/images/hosaena-hero-plaza.webp"
        />

        <section className="mx-auto max-w-[1240px] px-4 py-10 sm:px-6">
          {/* Search, Woreda & Category Filter Bar */}
          <div className="mb-8 space-y-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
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
                    "searchServicesPlaceholder",
                    "Search services, offices, or required documents...",
                  )}
                  className="w-full rounded-xl border border-gray-200 py-2.5 pl-10 pr-4 text-sm focus:border-[#E5A124] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <MapPin size={15} className="text-[#971A28]" />
                  <select
                    value={selectedWoredaId}
                    onChange={(e) => setSelectedWoredaId(e.target.value)}
                    aria-label="Filter services by woreda"
                    className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-[#141517] focus:border-[#E5A124] focus:outline-none"
                  >
                    <option value="">All Zone &amp; Woredas</option>
                    {woredas.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>

                <Link
                  to="/track"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-[#971A28] hover:bg-rose-100 transition"
                >
                  Track Ticket
                </Link>
              </div>
            </div>

            {categories.length > 1 && (
              <div className="flex flex-wrap items-center gap-2 border-t border-gray-100 pt-3">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      category === cat
                        ? "bg-[#971A28] text-white"
                        : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                    }`}
                  >
                    {cat === "All" ? t("allCategories", "All") : cat}
                  </button>
                ))}
              </div>
            )}
          </div>

          {error && (
            <div className="mb-6 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-48 animate-pulse rounded-2xl bg-gray-200"
                />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-2xl border border-gray-200 bg-white p-12 text-center text-sm text-gray-500">
              {t("emptyServicesText", "No public services matched your filter.")}
            </div>
          ) : (
            <StaggerContainer className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {filtered.map((srv) => (
                <StaggerItem
                  key={srv.id}
                  className="flex flex-col justify-between rounded-2xl border border-gray-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div>
                    <div className="mb-2.5 flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[#CF8E16]">
                        {srv.category || "Citizen Service"}
                      </span>
                      {srv.processing_time && (
                        <span className="inline-flex items-center gap-1 font-medium text-gray-500">
                          <Clock size={12} /> {srv.processing_time}
                        </span>
                      )}
                    </div>
                    <h3 className="mb-2 text-lg font-bold text-[#141517]">
                      {srv.title || srv.name}
                    </h3>
                    <p className="text-sm leading-relaxed text-gray-600">
                      {srv.description}
                    </p>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4 text-xs">
                    <span className="truncate text-gray-500 max-w-[200px]">
                      {srv.department || srv.office_name || "Hadiya Zone Office"}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelected(srv)}
                        className="inline-flex shrink-0 items-center gap-1 font-bold text-[#141517] hover:text-[#971A28] cursor-pointer px-2.5 py-1.5 rounded-lg hover:bg-gray-100"
                      >
                        {t("checklistBtn", "Checklist")}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelected(null);
                          setApplyTarget(srv);
                        }}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#971A28] px-3.5 py-2 font-bold text-white shadow-xs transition hover:bg-[#7E1420] cursor-pointer"
                      >
                        <FileCheck2 size={13} />
                        <span>Apply Online</span>
                      </button>
                    </div>
                  </div>
                </StaggerItem>
              ))}
            </StaggerContainer>
          )}
        </section>

        {/* Checklist Modal */}
        <AnimatePresence>
          {selected && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelected(null)}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                onClick={(e) => e.stopPropagation()}
                className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl sm:p-8"
              >
                <div className="mb-4 flex items-start justify-between gap-4">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-[#CF8E16]">
                      {selected.category || "Public Service"}
                    </span>
                    <h3 className="mt-1 text-xl font-extrabold text-[#141517]">
                      {selected.title || selected.name}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 cursor-pointer"
                  >
                    <X size={20} />
                  </button>
                </div>
                <p className="mb-4 text-sm text-gray-600 leading-relaxed">
                  {selected.description || selected.summary}
                </p>

                {selected.content && selected.content !== selected.description && (
                  <p className="mb-4 whitespace-pre-line text-sm text-gray-700 leading-relaxed">
                    {selected.content}
                  </p>
                )}

                {selected.eligibility && (
                  <div className="mb-4 rounded-xl border border-stone-200 bg-stone-50 p-4">
                    <h4 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#141517]">
                      Eligibility Criteria
                    </h4>
                    <p className="whitespace-pre-line text-sm leading-relaxed text-gray-700">
                      {selected.eligibility}
                    </p>
                  </div>
                )}

                {(selected.required_documents || selected.requirements) && (
                  <div className="mb-4 rounded-xl border border-amber-200 bg-[#FFFBEB] p-4">
                    <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#141517]">
                      <CheckCircle2 size={15} className="text-[#CF8E16]" />{" "}
                      Required Pre-Visit Documents
                    </h4>
                    <p className="whitespace-pre-line text-sm leading-relaxed text-gray-700">
                      {selected.required_documents || selected.requirements}
                    </p>
                  </div>
                )}

                {selected.procedure_steps && (
                  <div className="mb-4 rounded-xl border border-stone-200 bg-gray-50 p-4">
                    <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#141517]">
                      Step-by-Step Procedure
                    </h4>
                    <p className="whitespace-pre-line text-sm leading-relaxed text-gray-700">
                      {selected.procedure_steps}
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap gap-4 border-t border-gray-100 pt-3 text-xs text-gray-600">
                  {selected.processing_time && (
                    <span>
                      <strong>Processing Time:</strong> {selected.processing_time}
                    </span>
                  )}
                  {(selected.service_fee || selected.fee) && (
                    <span>
                      <strong>Service Fee:</strong> {selected.service_fee || selected.fee}
                    </span>
                  )}
                  {selected.service_location && (
                    <span>
                      <strong>Location:</strong> {selected.service_location}
                    </span>
                  )}
                  {selected.contact_phone && (
                    <span>
                      <strong>Phone:</strong> {selected.contact_phone}
                    </span>
                  )}
                </div>

                <div className="mt-5 pt-4 border-t border-gray-100 flex flex-wrap items-center justify-end gap-2.5">
                  {selected.application_form_url && (
                    <a
                      href={getUploadsUrl(selected.application_form_url)}
                      target="_blank"
                      rel="noreferrer"
                      download
                      className="inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-bold text-[#141517] hover:bg-stone-50 transition"
                    >
                      {t("downloadBtn", "Download")} Application Form
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const target = selected;
                      setSelected(null);
                      setApplyTarget(target);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#971A28] px-4 py-2 text-xs font-bold text-white hover:bg-[#7E1420] transition cursor-pointer"
                  >
                    <FileCheck2 size={14} />
                    <span>Apply Online</span>
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Online Service Application Modal (Intake + Supporting Document) */}
        <ServiceApplicationModal
          service={applyTarget}
          woredas={woredas}
          defaultWoredaId={selectedWoredaId}
          onClose={() => setApplyTarget(null)}
          onSuccess={(slip) => {
            setApplyTarget(null);
            setConfirmationSlip(slip);
          }}
        />

        {/* QR Confirmation Receipt Modal */}
        {confirmationSlip && (
          <QrConfirmationSlip
            slip={confirmationSlip}
            onClose={() => setConfirmationSlip(null)}
          />
        )}
      </div>
    </PageTransition>
  );
};

export default ServicesPage;
