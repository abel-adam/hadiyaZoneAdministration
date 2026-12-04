// client/src/pages/public/AboutPage.jsx
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, AlertCircle } from "lucide-react";
import PageHero from "../../components/common/PageHero";
import {
  PageTransition,
  ScrollReveal,
} from "../../components/common/MotionPrimitives";
import { portalService, getUploadsUrl } from "../../services/portalService";
import { useLanguage } from "../../context/LanguageContext";

function renderParagraphs(text) {
  return String(text || "")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
}

const AboutPage = () => {
  const { apiLang, t } = useLanguage();
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError("");
    portalService
      .getAboutSections(apiLang)
      .then((list) => {
        if (mounted) {
          setSections(Array.isArray(list) ? list : []);
        }
      })
      .catch(() => {
        if (mounted) {
          setError("Unable to load About Hadiya Zone information.");
        }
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
        {/* Header Banner */}
        <PageHero
          title={t("aboutHeroTitle", "About Hadiya Zone")}
          subtitle={t("aboutHeroSub")}
          backgroundImage="/images/hosaena-hero-plaza.webp"
        />

        <div className="mx-auto max-w-[1240px] px-4 py-12 sm:px-6 lg:py-16">
          {error && (
            <div className="mb-8 flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="space-y-12">
              {[1, 2, 3].map((n) => (
                <div key={n} className="grid grid-cols-1 gap-10 lg:grid-cols-12">
                  <div className="lg:col-span-7 space-y-3">
                    <div className="h-4 w-28 animate-pulse rounded bg-stone-200" />
                    <div className="h-8 w-3/4 animate-pulse rounded bg-stone-200" />
                    <div className="h-24 w-full animate-pulse rounded bg-stone-200/80" />
                  </div>
                  <div className="h-64 animate-pulse rounded-2xl bg-stone-200 lg:col-span-5" />
                </div>
              ))}
            </div>
          ) : sections.length === 0 ? (
            <div className="py-16 text-center text-sm text-stone-500">
              No About Hadiya Zone sections are currently published.
            </div>
          ) : (
            <div className="divide-y divide-stone-200">
              {sections.map((section, idx) => {
                const isFirst = idx === 0;
                const isLast = idx === sections.length - 1;
                const spacingClass = isFirst
                  ? "pb-12 lg:pb-16"
                  : isLast
                    ? "pt-12 lg:pt-16"
                    : "py-12 lg:py-16";

                const paragraphs = renderParagraphs(section.body);
                const secondaryParagraphs = renderParagraphs(section.secondary_body);
                const highlights = Array.isArray(section.highlights)
                  ? section.highlights
                  : [];
                const links = Array.isArray(section.links) ? section.links : [];
                const imgSrc = section.image_url
                  ? getUploadsUrl(section.image_url)
                  : "";

                if (section.layout_type === "SPLIT_TWO_COLUMN") {
                  return (
                    <ScrollReveal key={section.id} className={spacingClass}>
                      <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:gap-16">
                        <div className="border-t-2 border-[#E5A124] pt-5">
                          {section.eyebrow && (
                            <span className="block text-xs font-bold uppercase tracking-wider text-[#B45309] mb-1.5">
                              {section.eyebrow}
                            </span>
                          )}
                          <h2 className="text-xl sm:text-2xl font-extrabold text-[#141517] mb-3">
                            {section.title}
                          </h2>
                          <div className="space-y-3">
                            {paragraphs.map((p, pIdx) => (
                              <p
                                key={pIdx}
                                className="text-sm sm:text-base leading-relaxed text-stone-700"
                              >
                                {p}
                              </p>
                            ))}
                          </div>
                        </div>

                        {(section.secondary_title || section.secondary_body) && (
                          <div className="border-t-2 border-[#971A28] pt-5">
                            {section.secondary_eyebrow && (
                              <span className="block text-xs font-bold uppercase tracking-wider text-[#971A28] mb-1.5">
                                {section.secondary_eyebrow}
                              </span>
                            )}
                            <h2 className="text-xl sm:text-2xl font-extrabold text-[#141517] mb-3">
                              {section.secondary_title}
                            </h2>
                            <div className="space-y-3">
                              {secondaryParagraphs.map((p, pIdx) => (
                                <p
                                  key={pIdx}
                                  className="text-sm sm:text-base leading-relaxed text-stone-700"
                                >
                                  {p}
                                </p>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </ScrollReveal>
                  );
                }

                if (section.layout_type === "TEXT_ONLY" || !imgSrc) {
                  return (
                    <ScrollReveal key={section.id} className={spacingClass}>
                      <div className="max-w-4xl">
                        {section.eyebrow && (
                          <span className="block text-xs font-bold uppercase tracking-wider text-[#971A28] mb-2">
                            {section.eyebrow}
                          </span>
                        )}
                        <h2 className="text-2xl sm:text-3xl font-extrabold text-[#141517] leading-tight">
                          {section.title}
                        </h2>
                        <div className="mt-4 space-y-3">
                          {paragraphs.map((p, pIdx) => (
                            <p
                              key={pIdx}
                              className="text-sm sm:text-base leading-relaxed text-stone-700"
                            >
                              {p}
                            </p>
                          ))}
                        </div>

                        {highlights.length > 0 && (
                          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4 border-t border-stone-200 pt-6">
                            {highlights.map((item, hIdx) => (
                              <div key={hIdx}>
                                <div className="text-2xl font-extrabold text-[#971A28]">
                                  {item.value}
                                </div>
                                <div className="text-xs font-medium text-stone-500 mt-0.5">
                                  {item.label}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {links.length > 0 && (
                          <div className="mt-6 flex flex-wrap items-center gap-5">
                            {links.map((lnk, lIdx) => (
                              <Link
                                key={lIdx}
                                to={lnk.url}
                                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#971A28] hover:underline"
                              >
                                <span>{lnk.label}</span>
                                <ArrowRight size={13} />
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    </ScrollReveal>
                  );
                }

                const imageLeft = section.layout_type === "IMAGE_LEFT";

                return (
                  <ScrollReveal key={section.id} className={spacingClass}>
                    <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
                      <div
                        className={`lg:col-span-7 ${
                          imageLeft ? "lg:order-2 order-1" : ""
                        }`}
                      >
                        {section.eyebrow && (
                          <span className="block text-xs font-bold uppercase tracking-wider text-[#971A28] mb-2">
                            {section.eyebrow}
                          </span>
                        )}
                        <h2 className="text-2xl sm:text-3xl font-extrabold text-[#141517] leading-tight">
                          {section.title}
                        </h2>
                        <div className="mt-4 space-y-3">
                          {paragraphs.map((p, pIdx) => (
                            <p
                              key={pIdx}
                              className="text-sm sm:text-base leading-relaxed text-stone-700"
                            >
                              {p}
                            </p>
                          ))}
                        </div>

                        {highlights.length > 0 && (
                          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4 border-t border-stone-200 pt-6">
                            {highlights.map((item, hIdx) => (
                              <div key={hIdx}>
                                <div className="text-2xl font-extrabold text-[#971A28]">
                                  {item.value}
                                </div>
                                <div className="text-xs font-medium text-stone-500 mt-0.5">
                                  {item.label}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {links.length > 0 && (
                          <div className="mt-6 flex flex-wrap items-center gap-5">
                            {links.map((lnk, lIdx) => (
                              <Link
                                key={lIdx}
                                to={lnk.url}
                                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#971A28] hover:underline"
                              >
                                <span>{lnk.label}</span>
                                <ArrowRight size={13} />
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>

                      <div
                        className={`relative h-72 sm:h-96 overflow-hidden rounded-2xl bg-stone-100 lg:col-span-5 ${
                          imageLeft ? "lg:order-1 order-2" : ""
                        }`}
                      >
                        <img
                          src={imgSrc}
                          alt={section.title}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    </div>
                  </ScrollReveal>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </PageTransition>
  );
};

export default AboutPage;
