// client/src/pages/public/DocumentsPage.jsx
import React, { useEffect, useMemo, useState } from "react";
import { Download, Search, AlertCircle } from "lucide-react";
import PageHero from "../../components/common/PageHero";
import {
  PageTransition,
  StaggerContainer,
  StaggerItem,
} from "../../components/common/MotionPrimitives";
import { portalService, getUploadsUrl } from "../../services/portalService";

const DocumentsPage = () => {
  const [docs, setDocs] = useState([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    portalService
      .getDocuments()
      .then((res) => {
        if (mounted) setDocs(Array.isArray(res) ? res : []);
      })
      .catch(() => {
        if (mounted) setError("Unable to load public documents.");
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
    docs.forEach((d) => {
      if (d.category) set.add(d.category);
    });
    return Array.from(set);
  }, [docs]);

  const filtered = useMemo(() => {
    return docs.filter((doc) => {
      const matchCat = category === "All" || doc.category === category;
      const text = `${doc.title || ""} ${doc.description || ""} ${
        doc.department || ""
      }`.toLowerCase();
      return matchCat && (!query.trim() || text.includes(query.toLowerCase()));
    });
  }, [docs, category, query]);

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#FAFAFA] text-[#141517]">
        <PageHero
          title="Documents & Downloads"
          subtitle="Download official public reports, citizen application forms, and policy guidelines."
          backgroundImage="https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=1600&q=80"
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
              No matching documents found.
            </div>
          ) : (
            <StaggerContainer className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {filtered.map((doc) => (
                <StaggerItem
                  key={doc.id}
                  className="min-w-0 flex flex-col justify-between rounded-2xl border border-gray-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="min-w-0">
                    <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[#CF8E16]">
                        {doc.category || "Official Report"}
                        {doc.document_reference ? ` • ${doc.document_reference}` : ""}
                      </span>
                      <span className="text-gray-400">
                        {doc.file_type || "PDF"}
                        {doc.file_size
                          ? ` • ${
                              typeof doc.file_size === "number"
                                ? `${Math.max(1, Math.round(doc.file_size / 1024))} KB`
                                : doc.file_size
                            }`
                          : ""}
                        {doc.created_at
                          ? ` • ${new Date(doc.created_at).toLocaleDateString()}`
                          : ""}
                      </span>
                    </div>
                    <h3 className="mb-2 text-lg font-bold text-[#141517] break-words [overflow-wrap:anywhere]">
                      {doc.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-gray-600 break-words [overflow-wrap:anywhere]">
                      {doc.description}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-3 border-t border-gray-100 pt-4">
                    <span className="truncate text-xs text-gray-500">
                      {doc.department || "Hadiya Zone Administration"}
                    </span>
                    <a
                      href={getUploadsUrl(doc.file_url || doc.file_path)}
                      target="_blank"
                      rel="noreferrer"
                      download
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#971A28] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#7E1420] hover:scale-105 active:scale-95"
                    >
                      <Download size={14} /> Download {doc.file_type || "File"}
                    </a>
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

export default DocumentsPage;
