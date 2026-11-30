// client/src/components/home/PublicDocumentsSection.jsx
import React from "react";
import { Link } from "react-router-dom";
import { FileText, Download, ArrowRight } from "lucide-react";
import { getUploadsUrl } from "../../services/portalService";
import { useLanguage } from "../../context/LanguageContext";

export const PublicDocumentsSection = ({ documents = [] }) => {
  const { t } = useLanguage();
  const docList = Array.isArray(documents) ? documents : [];

  return (
    <section
      aria-label="Official Public Documents"
      className="py-10 md:py-12 bg-white border-t border-stone-200 text-stone-900"
    >
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6">
        {/* Compact Section Header */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-stone-900">
            {t("docsTitle1", "Official")}{" "}
            <span className="font-editorial text-[#971A28]">
              {t("docsTitle2", "Documents")}
            </span>
          </h2>
          <Link
            to="/documents"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#971A28] hover:text-[#7E1420] transition"
          >
            {t("allDocuments", "All Documents")} <ArrowRight size={14} />
          </Link>
        </div>

        {/* Simple Space-Saving Document List */}
        {docList.length > 0 ? (
          <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white divide-y divide-stone-100 shadow-2xs">
            {docList.slice(0, 5).map((doc) => (
              <div
                key={doc.id}
                className="flex items-center justify-between gap-4 px-4 py-3.5 sm:px-5 hover:bg-[#FAF8F5] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FFF1F2] text-[#971A28]">
                    <FileText size={16} />
                  </span>
                  <span className="text-sm font-normal text-stone-800 truncate">
                    {doc.title}
                  </span>
                </div>

                {doc.file_url || doc.file_path ? (
                  <a
                    href={getUploadsUrl(doc.file_url || doc.file_path)}
                    download
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-2 rounded-full border border-stone-300 bg-[#F8F7F5] px-3.5 py-1.5 text-xs font-medium text-stone-700 hover:border-[#971A28] hover:text-[#971A28] transition"
                  >
                    <span className="uppercase">{doc.file_type || "PDF"}</span>
                    <Download size={13} />
                  </a>
                ) : (
                  <Link
                    to="/documents"
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-stone-200 bg-[#F8F7F5] px-3.5 py-1.5 text-xs font-medium text-stone-600 hover:border-[#971A28] hover:text-[#971A28] transition"
                  >
                    {t("readDetails", "View Details")}
                  </Link>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-stone-300 bg-[#FAF8F5] px-6 py-8 text-center text-sm text-stone-500">
            No published public documents are currently available. Visit the{" "}
            <Link to="/documents" className="font-medium text-[#971A28] hover:underline">
              Documents Repository
            </Link>{" "}
            for future updates.
          </div>
        )}
      </div>
    </section>
  );
};

export default PublicDocumentsSection;
