// client/src/pages/public/GalleryPage.jsx
import React, { useEffect, useMemo, useState } from "react";
import { X, AlertCircle, ZoomIn } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import PageHero from "../../components/common/PageHero";
import {
  PageTransition,
  StaggerContainer,
  StaggerItem,
} from "../../components/common/MotionPrimitives";
import { portalService, getUploadsUrl } from "../../services/portalService";
import { useLanguage } from "../../context/LanguageContext";

const GalleryPage = () => {
  const { t } = useLanguage();
  const [items, setItems] = useState([]);
  const [category, setCategory] = useState("All");
  const [lightbox, setLightbox] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    portalService
      .getGallery()
      .then((res) => {
        if (mounted) setItems(Array.isArray(res) ? res : []);
      })
      .catch(() => {
        if (mounted) setError("Unable to load gallery photos.");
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
    items.forEach((i) => {
      if (i.category) set.add(i.category);
    });
    return Array.from(set);
  }, [items]);

  const filtered = useMemo(() => {
    if (category === "All") return items;
    return items.filter((i) => i.category === category);
  }, [items, category]);

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#FAFAFA] text-[#141517]">
        <PageHero
          title={`${t("galleryTitle1", "Visual Archive &")} ${t("galleryTitle2", "Gallery")}`}
          subtitle={t(
            "gallerySub",
            "Visual highlights of Hosaena urban growth, highland agriculture, Lake Boyo, and Yahode cultural traditions.",
          )}
          backgroundImage="/images/lake-boyo-highlands.webp"
        />

        <section className="mx-auto max-w-[1240px] px-4 py-10 sm:px-6">
          {categories.length > 1 && (
            <div className="mb-8 flex flex-wrap items-center gap-2 rounded-2xl border border-gray-200 bg-white p-3.5 shadow-sm">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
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

          {error && (
            <div className="mb-6 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="aspect-[16/10] animate-pulse bg-gray-200"
                />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="border border-gray-200 bg-white p-12 text-center text-sm text-gray-500">
              No gallery images published yet.
            </div>
          ) : (
            <StaggerContainer className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((item) => (
                <StaggerItem key={item.id}>
                  <button
                    type="button"
                    onClick={() => setLightbox(item)}
                    aria-label={item.title || "View gallery photo"}
                    className="group relative block aspect-[16/10] w-full overflow-hidden bg-stone-200 cursor-pointer focus:outline-none"
                  >
                    <img
                      src={getUploadsUrl(item.image_url)}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                    <span className="absolute left-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white text-stone-700 shadow-md opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                      <ZoomIn size={16} />
                    </span>
                  </button>
                </StaggerItem>
              ))}
            </StaggerContainer>
          )}
        </section>

        {/* Lightbox */}
        <AnimatePresence>
          {lightbox && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setLightbox(null)}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
            >
              <motion.div
                initial={{ scale: 0.92, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.92, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="relative max-w-4xl overflow-hidden rounded-2xl bg-[#18191C]"
              >
                <button
                  type="button"
                  onClick={() => setLightbox(null)}
                  className="absolute right-3 top-3 z-10 rounded-full bg-black/60 p-2 text-white hover:bg-black"
                >
                  <X size={20} />
                </button>
                <img
                  src={getUploadsUrl(lightbox.image_url)}
                  alt={lightbox.title}
                  className="max-h-[75vh] w-full object-contain"
                />
                <div className="p-4 text-white">
                  <span className="text-xs font-bold uppercase text-[#E5A124]">
                    {lightbox.category}
                  </span>
                  <h3 className="text-base font-bold">{lightbox.title}</h3>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </PageTransition>
  );
};

export default GalleryPage;
