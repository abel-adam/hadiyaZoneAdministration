// client/src/pages/public/InitiativesPage.jsx
import React, { useEffect, useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  MapPin,
  ZoomIn,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";
import PageHero from "../../components/common/PageHero";
import {
  PageTransition,
  ScrollReveal,
} from "../../components/common/MotionPrimitives";
import { portalService, getUploadsUrl } from "../../services/portalService";

import { useLanguage } from "../../context/LanguageContext";

const GENERIC_INITIATIVE_PHOTO = "/images/hosaena-hero-plaza.webp";

const INITIATIVE_THEMES = [
  {
    accentText: "text-[#B9292E]",
    accentRing: "ring-[#B9292E]",
    pillBg: "bg-rose-50 text-[#B9292E] border-rose-200",
    btnClass: "text-[#B9292E] hover:text-[#8F1D22]",
  },
  {
    accentText: "text-[#23262F]",
    accentRing: "ring-[#23262F]",
    pillBg: "bg-[#A5BDC1]/25 text-[#23262F] border-[#A5BDC1]/50",
    btnClass: "text-[#23262F] hover:text-[#B9292E]",
  },
  {
    accentText: "text-[#61646A]",
    accentRing: "ring-[#61646A]",
    pillBg: "bg-stone-100 text-[#61646A] border-stone-200",
    btnClass: "text-[#61646A] hover:text-[#23262F]",
  },
];

function parseListField(raw, fallbackList = []) {
  if (!raw) return fallbackList;
  if (Array.isArray(raw)) {
    const cleaned = raw
      .map((entry) =>
        typeof entry === "string"
          ? entry.trim()
          : entry?.label && entry?.value
            ? `${entry.label}: ${entry.value}`
            : String(entry?.label || entry?.value || ""),
      )
      .filter(Boolean);
    return cleaned.length > 0 ? cleaned : fallbackList;
  }
  if (typeof raw === "string" && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parseListField(parsed, fallbackList);
    } catch {
      const split = raw
        .split(/\n|;|•/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (split.length > 0) return split;
    }
  }
  return fallbackList;
}

function InitiativePhotoGallery({ photos = [], title, theme, onOpenLightbox }) {
  const [activeIndex, setActiveIndex] = useState(0);

  const safePhotos = photos.length > 0 ? photos : [GENERIC_INITIATIVE_PHOTO];
  const currentPhoto = safePhotos[activeIndex] || safePhotos[0];

  const handlePrev = (e) => {
    e.stopPropagation();
    setActiveIndex((prev) => (prev - 1 + safePhotos.length) % safePhotos.length);
  };

  const handleNext = (e) => {
    e.stopPropagation();
    setActiveIndex((prev) => (prev + 1) % safePhotos.length);
  };

  return (
    <div className="space-y-3">
      {/* Main Rounded Photo Frame */}
      <div className="group relative h-[300px] sm:h-[360px] lg:h-[390px] w-full overflow-hidden rounded-3xl bg-stone-100 border border-stone-200/80 shadow-md">
        <AnimatePresence mode="wait">
          <motion.img
            key={currentPhoto}
            src={currentPhoto}
            alt={title}
            initial={{ opacity: 0.4, scale: 1.02 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0.4 }}
            transition={{ duration: 0.35 }}
            onClick={() => onOpenLightbox(safePhotos, activeIndex, title)}
            className="h-full w-full object-cover cursor-pointer transition-transform duration-700 group-hover:scale-105"
          />
        </AnimatePresence>

        {/* Top-Left Zoom Button */}
        <button
          type="button"
          onClick={() => onOpenLightbox(safePhotos, activeIndex, title)}
          title="View larger photo"
          className="absolute top-3.5 left-3.5 w-10 h-10 rounded-full bg-white hover:bg-stone-100 text-stone-700 hover:text-stone-900 shadow-md flex items-center justify-center transition cursor-pointer"
        >
          <ZoomIn size={17} />
        </button>

        {/* Prev / Next Arrows */}
        {safePhotos.length > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous photo"
              className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next photo"
              className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition cursor-pointer"
            >
              <ChevronRight size={18} />
            </button>
          </>
        )}
      </div>

      {/* Multiple Supporting Photos Thumbnail Strip */}
      {safePhotos.length > 1 && (
        <div className="grid grid-cols-4 sm:grid-cols-5 gap-2.5">
          {safePhotos.map((photoUrl, pIdx) => {
            const isSelected = pIdx === activeIndex;
            return (
              <button
                key={pIdx}
                type="button"
                onClick={() => setActiveIndex(pIdx)}
                className={`relative h-16 sm:h-18 overflow-hidden rounded-xl border transition cursor-pointer ${
                  isSelected
                    ? `ring-2 ${theme.accentRing} border-transparent shadow-sm`
                    : "border-stone-200 opacity-75 hover:opacity-100"
                }`}
              >
                <img
                  src={photoUrl}
                  alt={`${title} photo ${pIdx + 1}`}
                  className="h-full w-full object-cover"
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

const InitiativesPage = () => {
  const { apiLang, t } = useLanguage();
  const [dbInitiatives, setDbInitiatives] = useState([]);
  const [woredas, setWoredas] = useState([]);
  const [selectedWoreda, setSelectedWoreda] = useState("");
  const [loading, setLoading] = useState(true);
  const [lightbox, setLightbox] = useState(null);

  useEffect(() => {
    portalService.getWoredas().then((res) => {
      if (Array.isArray(res)) setWoredas(res);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    portalService
      .getInitiatives(apiLang, selectedWoreda || null)
      .then((res) => {
        if (!mounted) return;
        setDbInitiatives(Array.isArray(res) ? res : []);
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [apiLang, selectedWoreda]);

  const initiativesList = useMemo(() => {
    return dbInitiatives.map((item, idx) => {
      const coverPhoto = item.image_url ? getUploadsUrl(item.image_url) : GENERIC_INITIATIVE_PHOTO;

      let galleryList = [];
      if (typeof item.gallery_images === "string" && item.gallery_images.trim()) {
        galleryList = item.gallery_images
          .split(",")
          .map((p) => getUploadsUrl(p.trim()))
          .filter(Boolean);
      } else if (Array.isArray(item.gallery_images)) {
        galleryList = item.gallery_images.map((p) => getUploadsUrl(p)).filter(Boolean);
      }

      const displayPhotos = [coverPhoto, ...galleryList].filter(
        (url, i, arr) => url && arr.indexOf(url) === i,
      );

      return {
        id: item.id || idx,
        title: item.title || item.name,
        category: item.category || "Flagship Initiative",
        department: item.department || item.office || "Hadiya Zone Administration",
        location: item.location || "Hadiya Zone",
        implementation_status: item.implementation_status || "ONGOING",
        target_completion: item.target_completion || "Active Initiative",
        woreda_name: item.woreda_name || "",
        impact_highlights: item.impact_highlights,
        key_metrics: item.key_metrics,
        summary:
          item.summary && item.content && item.content !== item.summary
            ? `${item.summary}\n\n${item.content}`
            : item.content || item.summary || item.description || "",
        photos: displayPhotos,
      };
    });
  }, [dbInitiatives]);

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#FAFAFA] text-[#525B65]">
        {/* Page Hero */}
        <PageHero
          title="Development Initiatives"
          subtitle="Strategic public programs driving urban modernization, watershed restoration, road connectivity, and agricultural transformation across Hadiya Zone."
          backgroundImage="/images/hosaena-hero-plaza.webp"
        />

        <div className="mx-auto max-w-[1240px] px-4 py-12 sm:px-6 lg:py-16">
          {woredas.length > 0 && (
            <div className="mb-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white px-4 py-3 shadow-xs">
              <span className="text-xs font-semibold text-stone-700">
                Filter Projects by Woreda / City:
              </span>
              <select
                value={selectedWoreda}
                onChange={(e) => setSelectedWoreda(e.target.value)}
                className="rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-medium text-stone-800 focus:border-[#971A28] focus:outline-none"
              >
                <option value="">All 13 Woredas &amp; Zone-Wide</option>
                {woredas.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.capital_town})
                  </option>
                ))}
              </select>
            </div>
          )}
          {loading ? (
            <div className="space-y-10">
              {[1, 2].map((n) => (
                <div
                  key={n}
                  className="h-[440px] animate-pulse rounded-3xl bg-stone-200/70"
                />
              ))}
            </div>
          ) : initiativesList.length === 0 ? (
            <div className="rounded-3xl border border-stone-200 bg-white p-14 text-center text-sm text-stone-500">
              No development initiatives are currently published.
            </div>
          ) : (
            <div className="divide-y divide-stone-200">
              {initiativesList.map((item, index) => {
                const theme = INITIATIVE_THEMES[index % INITIATIVE_THEMES.length];
                const isReversed = index % 2 === 1;
                const indexLabel = String(index + 1).padStart(2, "0");

                return (
                  <ScrollReveal
                    key={item.id || index}
                    className="py-12 lg:py-16 first:pt-2 last:pb-2"
                  >
                    <article className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-14">
                      {/* Orderly Simple Text Side */}
                      <div
                        className={`lg:col-span-6 ${
                          isReversed ? "lg:order-2" : "lg:order-1"
                        }`}
                      >
                        <span
                          className={`block text-xs font-bold uppercase tracking-widest mb-2 ${theme.accentText}`}
                        >
                          {indexLabel} • {item.category}
                        </span>

                        <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-[#141517] leading-tight">
                          {item.title}
                        </h2>

                        <p className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-stone-500">
                          <span className="inline-flex items-center gap-1">
                            <MapPin size={13} className={theme.accentText} />
                            {item.location}
                          </span>
                          <span>•</span>
                          <span>{item.department}</span>
                          {item.woreda_name && (
                            <>
                              <span>•</span>
                              <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] text-amber-800">
                                {item.woreda_name}
                              </span>
                            </>
                          )}
                        </p>

                        <div className="mt-4 space-y-3 text-sm sm:text-base leading-relaxed text-stone-700 font-normal">
                          {(item.summary || "")
                            .split("\n\n")
                            .filter(Boolean)
                            .map((paragraph, pIdx) => (
                              <p key={pIdx}>{paragraph}</p>
                            ))}
                        </div>
                      </div>

                      {/* Image Side */}
                      <div
                        className={`lg:col-span-6 ${
                          isReversed ? "lg:order-1" : "lg:order-2"
                        }`}
                      >
                        <InitiativePhotoGallery
                          photos={item.photos}
                          title={item.title}
                          theme={theme}
                          onOpenLightbox={(photos, idx, title) =>
                            setLightbox({ photos, index: idx, title })
                          }
                        />
                      </div>
                    </article>
                  </ScrollReveal>
                );
              })}
            </div>
          )}
        </div>

        {/* Full Photo Lightbox Modal */}
        <AnimatePresence>
          {lightbox && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setLightbox(null)}
              className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="relative max-w-4xl w-full"
              >
                <div className="flex items-center justify-between text-white mb-3 px-1">
                  <span className="text-sm font-medium truncate">
                    {lightbox.title} ({lightbox.index + 1} / {lightbox.photos.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setLightbox(null)}
                    className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="relative overflow-hidden rounded-3xl bg-black border border-white/10">
                  <img
                    src={lightbox.photos[lightbox.index]}
                    alt={lightbox.title}
                    className="max-h-[75vh] w-full object-contain mx-auto"
                  />

                  {lightbox.photos.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setLightbox((prev) => ({
                            ...prev,
                            index:
                              (prev.index - 1 + prev.photos.length) %
                              prev.photos.length,
                          }))
                        }
                        className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/60 hover:bg-black/80 text-white cursor-pointer"
                      >
                        <ChevronLeft size={20} />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setLightbox((prev) => ({
                            ...prev,
                            index: (prev.index + 1) % prev.photos.length,
                          }))
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/60 hover:bg-black/80 text-white cursor-pointer"
                      >
                        <ChevronRight size={20} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </PageTransition>
  );
};

export default InitiativesPage;
