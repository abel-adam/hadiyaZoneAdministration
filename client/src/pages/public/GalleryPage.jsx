// client/src/pages/public/GalleryPage.jsx
import React, { useEffect, useMemo, useState } from "react";
import { X, AlertCircle } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import PageHero from "../../components/common/PageHero";
import {
  PageTransition,
  StaggerContainer,
  StaggerItem,
} from "../../components/common/MotionPrimitives";
import { portalService, getUploadsUrl } from "../../services/portalService";

const GalleryPage = () => {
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
          title="Hadiya at a Glance — Gallery"
          subtitle="Visual highlights of Hosaena urban growth, highland agriculture, Lake Boyo, and Yahode cultural traditions."
          backgroundImage="https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1600&q=80"
        />

        <section className="mx-auto max-w-[1240px] px-4 py-10 sm:px-6">
          {error && (
            <div className="mb-6 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="h-60 animate-pulse rounded-2xl bg-gray-200"
                />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-2xl border border-gray-200 bg-white p-12 text-center text-sm text-gray-500">
              No gallery images published yet.
            </div>
          ) : (
            <StaggerContainer className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((item) => (
                <StaggerItem key={item.id}>
                  <button
                    type="button"
                    onClick={() => setLightbox(item)}
                    className="group relative block h-64 w-full overflow-hidden rounded-2xl bg-stone-200 text-left shadow-sm transition hover:shadow-lg cursor-pointer"
                  >
                    <img
                      src={getUploadsUrl(item.image_url)}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-x-0 bottom-0 p-4">
                      <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-[#FBBF24] [text-shadow:0_2px_4px_rgba(0,0,0,0.95),0_1px_2px_rgba(0,0,0,1)]">
                        {item.category || "Hadiya Zone"}
                      </span>
                      <span className="mt-1 block text-sm font-bold text-white [text-shadow:0_2px_6px_rgba(0,0,0,0.95),0_1px_2px_rgba(0,0,0,1)]">
                        {item.title}
                      </span>
                    </div>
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
