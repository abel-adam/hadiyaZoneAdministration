import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X, ChevronLeft, ChevronRight } from "lucide-react";

/**
 * Full-page image lightbox modal with Escape-to-close, backdrop dismissal,
 * and optional multi-photo navigation when `image.images` has multiple URLs.
 */
export default function ImageLightbox({ image, onClose }) {
  const photos =
    Array.isArray(image?.images) && image.images.length > 0
      ? image.images
      : image?.src
        ? [image.src]
        : [];
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!image) return;
    const initIdx = Number.isInteger(image.initialIndex) ? image.initialIndex : 0;
    setActiveIndex(Math.max(0, Math.min(initIdx, Math.max(0, photos.length - 1))));
  }, [image, photos.length]);

  useEffect(() => {
    if (!image) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
      if (photos.length > 1) {
        if (e.key === "ArrowLeft") {
          setActiveIndex((prev) => (prev - 1 + photos.length) % photos.length);
        } else if (e.key === "ArrowRight") {
          setActiveIndex((prev) => (prev + 1) % photos.length);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [image, onClose, photos.length]);

  const currentSrc = photos[activeIndex] || image?.src || "";

  return (
    <AnimatePresence>
      {image && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label={image.title || "Full page image preview"}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-black/95 p-3 sm:p-6"
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close full page image"
            className="fixed right-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-xs transition hover:bg-white/25 cursor-pointer"
          >
            <X size={22} />
          </button>

          {photos.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveIndex((prev) => (prev - 1 + photos.length) % photos.length);
                }}
                aria-label="Previous photo"
                className="fixed left-4 top-1/2 -translate-y-1/2 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-xs transition hover:bg-white/30 cursor-pointer"
              >
                <ChevronLeft size={24} />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveIndex((prev) => (prev + 1) % photos.length);
                }}
                aria-label="Next photo"
                className="fixed right-4 top-1/2 -translate-y-1/2 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-xs transition hover:bg-white/30 cursor-pointer"
              >
                <ChevronRight size={24} />
              </button>
            </>
          )}

          <motion.div
            initial={{ scale: 0.96, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.96, opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-full max-w-6xl flex-col items-center justify-center gap-3"
          >
            <img
              src={currentSrc}
              alt={image.title || "Preview"}
              className="max-h-[82vh] w-auto max-w-[95vw] rounded-xl object-contain shadow-2xl"
            />
            {(image.title || image.category || photos.length > 1) && (
              <div className="max-w-3xl text-center text-white px-4">
                <div className="flex items-center justify-center gap-2">
                  {image.category && (
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#E5A124]">
                      {image.category}
                    </span>
                  )}
                  {photos.length > 1 && (
                    <span className="text-[11px] font-semibold text-stone-300">
                      • {activeIndex + 1} / {photos.length}
                    </span>
                  )}
                </div>
                {image.title && (
                  <p className="mt-0.5 text-sm sm:text-base font-semibold text-stone-100">
                    {image.title}
                  </p>
                )}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
