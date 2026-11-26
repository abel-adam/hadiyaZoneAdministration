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

const FALLBACK_INITIATIVES = [
  {
    id: 1,
    title: "Hosaena Urban Corridor Development (ኮሪደር ልማት)",
    category: "Urban Infrastructure",
    department: "Urban Infrastructure & Construction Bureau",
    location: "Hosaena Central Boulevard & Municipal Ring Road",
    implementation_status: "ONGOING",
    target_completion: "2026 / 2027",
    summary:
      "A flagship regional urban modernization program transforming arterial city corridors. Upgrades 4.8 kilometers of wide dual-carriageway with smooth asphalt, high-efficiency solar LED lighting, pedestrian walkways, dedicated cycling lanes, green public pocket parks, and modernized subsurface drainage.",
    image_url:
      "https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=1200&q=80",
    support_photos: [
      "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1513828583688-c52646db42da?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?auto=format&fit=crop&w=1200&q=80",
    ],
    metrics: [
      "4.8 km dual-carriageway asphalt boulevard",
      "350+ solar LED street illuminations",
      "Dedicated pedestrian & cycling lanes",
      "Subsurface storm drainage network",
    ],
    highlights: [
      "Modernized arterial transit flow",
      "Green public pocket parks & plazas",
      "Clean, pedestrian-safe urban commerce",
      "Improved stormwater resilience",
    ],
  },
  {
    id: 2,
    title: "Hadiya Highland Green Legacy & Watershed Restoration",
    category: "Environmental Sustainability",
    department: "Agriculture & Natural Resources Department",
    location: "13 Woredas & Gibe Basin Watersheds",
    implementation_status: "ONGOING",
    target_completion: "Annual Priority",
    summary:
      "Mobilizing community volunteers, students, and farmers to plant over 12 million indigenous and agro-forestry seedlings across mountain slopes and river catchments. Restores eroded hillsides, secures clean spring aquifers, and supplies income-generating fruit nurseries for rural youth cooperatives.",
    image_url:
      "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80",
    support_photos: [
      "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1518495973542-4542c06a5843?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1200&q=80",
    ],
    metrics: [
      "12+ million indigenous seedlings planted",
      "8,400 hectares upper watershed protected",
      "64 community nursery cooperatives",
      "13 woredas active ecological coverage",
    ],
    highlights: [
      "Protected highland spring aquifers",
      "Erosion control on sloped farmlands",
      "Youth cooperative nursery livelihoods",
      "Long-term agro-forestry resilience",
    ],
  },
  {
    id: 3,
    title: "All-Weather Rural Feeder Road & Bridge Network",
    category: "Rural Connectivity",
    department: "Transport & Infrastructure Bureau",
    location: "Soro, Lemo, Misha, Dunna & Gibe Woredas",
    implementation_status: "ONGOING",
    target_completion: "2026 / 2027",
    summary:
      "Constructing 142 kilometers of engineered gravel feeder roads and reinforced concrete bridges across major river crossings. Guarantees uninterrupted all-weather transportation so agrarian kebeles can rapidly transport wheat, enset, honey, and vegetables directly to Hosaena and regional market hubs.",
    image_url:
      "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80",
    support_photos: [
      "https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1200&q=80",
    ],
    metrics: [
      "142 km all-weather engineered roadbed",
      "18 reinforced river crossings & culverts",
      "5 high-volume agricultural woredas linked",
      "Year-round freight & ambulance access",
    ],
    highlights: [
      "Direct farm-to-market agricultural access",
      "Reduced post-harvest transit losses",
      "Faster access to schools & health centers",
      "Stronger inter-woreda trade corridors",
    ],
  },
  {
    id: 4,
    title: "Highland Wheat & Honey Modern Cluster Farming",
    category: "Agricultural Productivity",
    department: "Agriculture & Natural Resources Department",
    location: "Highland Agro-Ecological Woredas",
    implementation_status: "ACTIVE",
    target_completion: "Seasonal Cycles",
    summary:
      "Modernizing smallholder agriculture through large-scale mechanized cluster farming of rust-resistant wheat varieties alongside commercial modern queen-rearing apiculture. Delivers certified fertilizers, combines, and training to farmer associations to boost regional grain reserves and household income.",
    image_url:
      "https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80",
    support_photos: [
      "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1200&q=80",
      "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=80",
    ],
    metrics: [
      "45,000 hectares mechanized wheat clusters",
      "2,400+ modern frame beehives distributed",
      "Certified seed & fertilizer supply",
      "Mechanized harvesting combine support",
    ],
    highlights: [
      "Higher regional grain self-sufficiency",
      "Export-grade highland white honey",
      "Technical agronomy field extension",
      "Increased smallholder farm earnings",
    ],
  },
];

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

  const safePhotos = photos.length > 0 ? photos : [FALLBACK_INITIATIVES[0].image_url];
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
  const [dbInitiatives, setDbInitiatives] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lightbox, setLightbox] = useState(null); // { photos, index, title }

  useEffect(() => {
    let mounted = true;
    portalService
      .getInitiatives()
      .then((res) => {
        if (!mounted) return;
        if (Array.isArray(res) && res.length > 0) {
          setDbInitiatives(res);
        }
      })
      .catch(() => {
        // Fallback to curated initiatives
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const initiativesList = useMemo(() => {
    if (dbInitiatives.length > 0) {
      return dbInitiatives.map((item, idx) => {
        const fallback = FALLBACK_INITIATIVES[idx % FALLBACK_INITIATIVES.length];
        const coverPhoto = item.image_url ? getUploadsUrl(item.image_url) : fallback.image_url;

        let galleryList = [];
        if (typeof item.gallery_images === "string" && item.gallery_images.trim()) {
          galleryList = item.gallery_images
            .split(",")
            .map((p) => getUploadsUrl(p.trim()))
            .filter(Boolean);
        } else if (Array.isArray(item.gallery_images)) {
          galleryList = item.gallery_images.map((p) => getUploadsUrl(p)).filter(Boolean);
        }

        const allPhotos = [coverPhoto, ...galleryList].filter(
          (url, i, arr) => url && arr.indexOf(url) === i,
        );
        // Ensure multiple support photos are always shown if no extra gallery photos were uploaded yet
        const displayPhotos =
          allPhotos.length > 1
            ? allPhotos
            : [coverPhoto, ...fallback.support_photos].filter(
                (url, i, arr) => url && arr.indexOf(url) === i,
              );

        return {
          id: item.id || idx,
          title: item.title || item.name,
          category: item.category || "Flagship Initiative",
          department: item.department || item.office || "Hadiya Zone Administration",
          location: item.location || "13 Woredas of Hadiya Zone",
          implementation_status: item.implementation_status || "ONGOING",
          target_completion: item.target_completion || "Active Initiative",
          summary:
            item.summary && item.content && item.content !== item.summary
              ? `${item.summary}\n\n${item.content}`
              : item.content || item.summary || item.description || fallback.summary,
          photos: displayPhotos,
        };
      });
    }

    return FALLBACK_INITIATIVES.map((f) => ({
      ...f,
      photos: [f.image_url, ...(f.support_photos || [])],
    }));
  }, [dbInitiatives]);

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#FAFAFA] text-[#525B65]">
        {/* Page Hero */}
        <PageHero
          title="Development Initiatives"
          subtitle="Strategic public programs driving urban modernization, watershed restoration, road connectivity, and agricultural transformation across Hadiya Zone."
          backgroundImage="https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=2000&q=85"
        />

        <main className="mx-auto max-w-[1240px] px-4 py-12 sm:px-6 lg:py-16">
          {loading ? (
            <div className="space-y-10">
              {[1, 2].map((n) => (
                <div
                  key={n}
                  className="h-[440px] animate-pulse rounded-3xl bg-stone-200/70"
                />
              ))}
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
        </main>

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
