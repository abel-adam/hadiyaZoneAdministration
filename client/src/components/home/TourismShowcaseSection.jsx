// client/src/components/home/TourismShowcaseSection.jsx
import React from "react";
import { Link } from "react-router-dom";
import { MapPin, ArrowRight } from "lucide-react";
import { getUploadsUrl } from "../../services/portalService";
import { useLanguage } from "../../context/LanguageContext";

const FALLBACK_TOURISM_PHOTO = "/images/lake-boyo-highlands.jpg";

export const TourismShowcaseSection = ({ tourism = [] }) => {
  const { t } = useLanguage();
  const displayItems = Array.isArray(tourism) ? tourism.slice(0, 6) : [];

  return (
    <section
      aria-label="Hadiya Tourism & Heritage Showcase"
      className="relative overflow-hidden py-16 md:py-20 bg-white border-t border-stone-200 text-stone-900"
    >
      <div className="relative z-10 mx-auto max-w-[1240px] px-4 sm:px-6">
        <div className="mb-10 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl lg:text-4xl">
              {t("tourismTitle1", "Experience the")}{" "}
              <span className="font-editorial text-[#971A28]">
                {t("tourismTitle2", "Wonders of Hadiya")}
              </span>
            </h2>
            <p className="mt-1.5 text-sm text-stone-600 font-normal sm:text-base max-w-xl">
              {t("tourismSub")}
            </p>
          </div>
          <Link
            to="/tourism"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#971A28] hover:text-[#7E1420] transition w-fit"
          >
            {t("exploreAllDestinations", "Explore All Destinations")} <ArrowRight size={15} />
          </Link>
        </div>

        {displayItems.length > 0 ? (
          <div className="grid grid-cols-1 gap-7 md:grid-cols-3">
            {displayItems.map((item, idx) => {
              const rawImg = item.image_url || item.file_path || item.image;
              const imgSrc = rawImg ? getUploadsUrl(rawImg) : FALLBACK_TOURISM_PHOTO;

              return (
                <div
                  key={item.id || idx}
                  className="group relative flex h-[430px] sm:h-[450px] flex-col justify-between overflow-hidden rounded-3xl border border-[#E5A124] bg-[#181B20] shadow-lg transition-all duration-500 hover:-translate-y-1.5 hover:shadow-2xl"
                >
                  <div className="absolute inset-0 z-0 overflow-hidden">
                    <img
                      src={imgSrc}
                      alt={item.title || item.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                  </div>

                  <div className="relative z-10 flex items-center justify-between gap-2 p-5">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5A124] bg-[#181B20] px-3 py-1 text-[11px] font-medium text-white shadow-sm">
                      <MapPin size={12} className="text-[#E5A124] shrink-0" />
                      <span className="truncate max-w-[160px]">
                        {item.location || "Hadiya Zone"}
                      </span>
                    </span>

                    <span className="inline-block rounded-full border border-[#181B20] bg-[#E5A124] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#181B20] shrink-0 shadow-sm">
                      {item.category || (item.type === "CULTURE" ? "Culture" : "Heritage")}
                    </span>
                  </div>

                  <div className="relative z-10 flex flex-col justify-end p-6 pt-16 bg-gradient-to-t from-black/85 via-black/45 to-transparent">
                    <h3 className="text-lg sm:text-xl font-bold text-white leading-snug group-hover:text-[#FBBF24] transition-colors [text-shadow:0_2px_6px_rgba(0,0,0,0.95),0_1px_2px_rgba(0,0,0,1)]">
                      {item.title || item.name}
                    </h3>

                    <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-white font-medium [text-shadow:0_2px_6px_rgba(0,0,0,0.95),0_1px_2px_rgba(0,0,0,1)]">
                      {item.summary || item.description || item.visitor_highlights}
                    </p>

                    <div className="mt-5 pt-4 border-t border-white flex items-center justify-between">
                      <Link
                        to="/tourism"
                        className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#FBBF24] hover:text-white transition [text-shadow:0_2px_6px_rgba(0,0,0,0.95),0_1px_2px_rgba(0,0,0,1)]"
                      >
                        <span>{t("exploreDestination", "Explore Destination")}</span>
                        <ArrowRight
                          size={13}
                          className="transition-transform duration-300 group-hover:translate-x-1"
                        />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-stone-300 bg-[#FAF8F5] px-6 py-10 text-center text-sm text-stone-500">
            No tourism destinations are published yet. Explore the{" "}
            <Link to="/tourism" className="font-medium text-[#971A28] hover:underline">
              Tourism &amp; Heritage Guide
            </Link>{" "}
            for updates.
          </div>
        )}
      </div>
    </section>
  );
};

export default TourismShowcaseSection;
