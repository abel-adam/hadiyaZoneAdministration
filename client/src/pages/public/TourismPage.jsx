// client/src/pages/public/TourismPage.jsx
import React, { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  MapPin,
  Sparkles,
  ArrowRight,
  Compass,
  Phone,
  Mail,
  Calendar,
} from "lucide-react";
import PageHero from "../../components/common/PageHero";
import {
  PageTransition,
  ScrollReveal,
} from "../../components/common/MotionPrimitives";
import { portalService, getUploadsUrl } from "../../services/portalService";

import { useLanguage } from "../../context/LanguageContext";

const FALLBACK_TOURISM_PHOTO = "/images/lake-boyo-highlands.webp";

const TourismPage = () => {
  const { apiLang, t } = useLanguage();
  const [dbItems, setDbItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    portalService
      .getTourism(apiLang)
      .then((res) => {
        if (!mounted) return;
        setDbItems(Array.isArray(res) ? res : []);
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [apiLang]);

  const tourismList = useMemo(() => {
    return dbItems.map((item, idx) => {
      const isCulture = (item.type || item.content_type) === "CULTURE";
      const parsedHighlights =
        typeof item.visitor_highlights === "string" && item.visitor_highlights.trim()
          ? item.visitor_highlights
              .split(/\n|;|•/)
              .map((s) => s.trim())
              .filter(Boolean)
              .slice(0, 4)
          : [];

      return {
        id: item.id || idx,
        title: item.title || item.name,
        type_badge:
          item.category ||
          (isCulture ? "Culture & Heritage" : "Tourism Destination"),
        location: item.location || "Hadiya Zone",
        image_url: item.image_url ? getUploadsUrl(item.image_url) : FALLBACK_TOURISM_PHOTO,
        description:
          item.summary && item.content && item.content !== item.summary
            ? `${item.summary}\n\n${item.content}`
            : item.content ||
              item.summary ||
              item.description ||
              item.historical_information ||
              item.visitor_highlights ||
              "",
        historical_information: item.historical_information || "",
        visiting_information: item.visiting_information || "",
        highlights: parsedHighlights,
      };
    });
  }, [dbItems]);

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#FAFAFA] text-[#141517]">
        {/* Simple, clean page hero without cluttered subheadings */}
        <PageHero
          title="Tourism and Hotels"
          subtitle="Experience a collection of historic sites, cultural heritage, and premier accommodations in Hadiya Zone."
          backgroundImage="/images/lake-boyo-highlands.webp"
        />

        {/* Modern Borderless Two-Column Editorial Layout — avoid nested <main> */}
        <div className="mx-auto max-w-[1240px] px-4 py-12 sm:px-6 lg:py-16">
          {loading ? (
            <div className="space-y-8">
              {[1, 2].map((n) => (
                <div key={n} className="h-80 animate-pulse rounded-2xl bg-stone-200" />
              ))}
            </div>
          ) : tourismList.length === 0 ? (
            <div className="rounded-3xl border border-stone-200 bg-white p-14 text-center text-sm text-stone-500">
              No tourism or cultural heritage destinations are published yet.
            </div>
          ) : (
            <div className="divide-y divide-stone-200">
            {tourismList.map((item, index) => {
              const isEven = index % 2 === 0;

              return (
                <ScrollReveal
                  key={item.id || index}
                  className="py-12 lg:py-16 first:pt-2 last:pb-2"
                >
                  <article className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-14">
                    {/* Text Side */}
                    <div
                      className={`lg:col-span-6 ${
                        isEven ? "lg:order-1" : "lg:order-2"
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-3 mb-2.5">
                        <span className="text-xs font-bold uppercase tracking-widest text-[#971A28]">
                          {item.type_badge}
                        </span>
                        <span className="text-stone-300">•</span>
                        <div className="inline-flex items-center gap-1 text-xs font-semibold text-stone-500">
                          <MapPin size={13} className="text-[#B4232D]" />
                          <span>{item.location}</span>
                        </div>
                      </div>

                      <h2 className="text-2xl font-extrabold tracking-tight text-[#141517] sm:text-3xl lg:text-4xl leading-tight">
                        {item.title}
                      </h2>

                      <p className="mt-4 text-sm sm:text-base leading-relaxed text-stone-600">
                        {item.description}
                      </p>

                      {item.historical_information &&
                        item.historical_information.trim().toLowerCase() !==
                          item.description.trim().toLowerCase() &&
                        !item.description
                          .toLowerCase()
                          .includes(item.historical_information.trim().toLowerCase()) && (
                          <p className="mt-3 text-sm leading-relaxed text-stone-600">
                            {item.historical_information}
                          </p>
                        )}

                      {item.visiting_information && (
                        <p className="mt-3 text-xs sm:text-sm font-medium text-stone-600">
                          <span className="font-bold text-[#141517]">Visiting Information: </span>
                          {item.visiting_information}
                        </p>
                      )}

                      {/* Simple Highlights Summary (skip when identical to description) */}
                      {item.highlights &&
                        item.highlights.length > 0 &&
                        item.highlights.join(" ").trim().toLowerCase() !==
                          item.description.trim().toLowerCase() && (
                          <p className="mt-4 pt-3 border-t border-stone-200 text-xs sm:text-sm text-stone-600 font-medium">
                            {item.highlights.join(" • ")}
                          </p>
                        )}
                    </div>

                    {/* Image Side */}
                    <div
                      className={`lg:col-span-6 ${
                        isEven ? "lg:order-2" : "lg:order-1"
                      }`}
                    >
                      <div className="group relative h-72 sm:h-88 lg:h-[420px] overflow-hidden rounded-2xl bg-stone-100 shadow-md">
                        <img
                          src={item.image_url}
                          alt={item.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                        />
                      </div>
                    </div>
                  </article>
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

export default TourismPage;
