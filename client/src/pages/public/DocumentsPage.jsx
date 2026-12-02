// client/src/pages/public/DocumentsPage.jsx
import React, { useEffect, useState } from "react";
import { Download, FileText, AlertCircle } from "lucide-react";
import PageHero from "../../components/common/PageHero";
import {
  PageTransition,
  StaggerContainer,
  StaggerItem,
} from "../../components/common/MotionPrimitives";
import { portalService, getUploadsUrl } from "../../services/portalService";
import { useLanguage } from "../../context/LanguageContext";

const DocumentsPage = () => {
  const { apiLang, t } = useLanguage();
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    portalService
      .getDocuments(null, apiLang)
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
  }, [apiLang]);

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#FAFAFA] text-[#141517]">
        <PageHero
          title={`${t("docsTitle1", "Official")} ${t("docsTitle2", "Documents")}`}
          subtitle="Download official public reports, citizen application forms, and policy guidelines."
          backgroundImage="/images/hosaena-hero-plaza.webp"
        />

        <section className="mx-auto max-w-[1240px] px-4 py-12 sm:px-6 lg:py-16">
          {error && (
            <div className="mb-8 flex items-center gap-2 text-sm text-red-700">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 gap-x-10 gap-y-8 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="h-24 animate-pulse bg-stone-200/70" />
              ))}
            </div>
          ) : docs.length === 0 ? (
            <div className="py-12 text-center text-sm text-stone-500">
              No public documents available yet.
            </div>
          ) : (
            <StaggerContainer className="grid grid-cols-1 gap-x-10 gap-y-8 md:grid-cols-2 lg:grid-cols-3">
              {docs.map((doc) => {
                const fileUrl = doc.file_url || doc.file_path;

                return (
                  <StaggerItem
                    key={doc.id}
                    className="group flex items-start justify-between gap-4 border-b border-stone-200 pb-6"
                  >
                    <div className="min-w-0 flex-1">
                      <h3 className="text-base font-bold text-[#141517] line-clamp-1">
                        {doc.title}
                      </h3>
                      {doc.description && (
                        <p className="mt-1.5 text-sm leading-relaxed text-stone-600 line-clamp-2">
                          {doc.description}
                        </p>
                      )}
                      {fileUrl && (
                        <a
                          href={getUploadsUrl(fileUrl)}
                          target="_blank"
                          rel="noreferrer"
                          download
                          className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold text-[#971A28] hover:text-[#7E1420] transition"
                        >
                          <Download size={14} />
                          <span>Download</span>
                        </a>
                      )}
                    </div>

                    {fileUrl ? (
                      <a
                        href={getUploadsUrl(fileUrl)}
                        target="_blank"
                        rel="noreferrer"
                        download
                        aria-label={`Download ${doc.title}`}
                        className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-[#971A28] transition group-hover:bg-[#971A28] group-hover:text-white"
                      >
                        <FileText size={21} />
                      </a>
                    ) : (
                      <span className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-500">
                        <FileText size={21} />
                      </span>
                    )}
                  </StaggerItem>
                );
              })}
            </StaggerContainer>
          )}
        </section>
      </div>
    </PageTransition>
  );
};

export default DocumentsPage;
