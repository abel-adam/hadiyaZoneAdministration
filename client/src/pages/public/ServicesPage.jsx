// client/src/pages/public/ServicesPage.jsx
import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Search,
  Clock,
  CheckCircle2,
  AlertCircle,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import PageHero from "../../components/common/PageHero";
import {
  PageTransition,
  StaggerContainer,
  StaggerItem,
} from "../../components/common/MotionPrimitives";
import { portalService } from "../../services/portalService";

const ServicesPage = () => {
  const [services, setServices] = useState([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    portalService
      .getServices()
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
  }, []);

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
          title="Public Services Guide"
          subtitle="Check eligibility criteria, required documents, official service fees, and step-by-step procedures before visiting an office."
          backgroundImage="https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=1600&q=80"
        />

        <section className="mx-auto max-w-[1240px] px-4 py-10 sm:px-6">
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
              No public services matched your filter.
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
                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-gray-100 pt-4 text-xs">
                    <span className="truncate text-gray-500">
                      {srv.department ||
                        srv.office_name ||
                        "Hadiya Zone Office"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelected(srv)}
                      className="inline-flex shrink-0 items-center gap-1 font-bold text-[#141517] hover:text-[#CF8E16]"
                    >
                      Checklist <ArrowRight size={13} />
                    </button>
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
                    className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100"
                  >
                    <X size={20} />
                  </button>
                </div>
                <p className="mb-4 text-sm text-gray-600 leading-relaxed">
                  {selected.description || selected.summary}
                </p>

                {selected.content &&
                  selected.content !== selected.description && (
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
                      <strong>Processing Time:</strong>{" "}
                      {selected.processing_time}
                    </span>
                  )}
                  {(selected.service_fee || selected.fee) && (
                    <span>
                      <strong>Service Fee:</strong>{" "}
                      {selected.service_fee || selected.fee}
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
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </PageTransition>
  );
};

export default ServicesPage;
