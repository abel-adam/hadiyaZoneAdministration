import React, { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";

/**
 * Full-page image lightbox modal with Escape-to-close and backdrop dismissal.
 */
export default function ImageLightbox({ image, onClose }) {
  useEffect(() => {
    if (!image) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [image, onClose]);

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

          <motion.div
            initial={{ scale: 0.96, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.96, opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-full max-w-6xl flex-col items-center justify-center gap-3"
          >
            <img
              src={image.src}
              alt={image.title || "Preview"}
              className="max-h-[85vh] w-auto max-w-[95vw] rounded-xl object-contain shadow-2xl"
            />
            {(image.title || image.category) && (
              <div className="max-w-3xl text-center text-white px-4">
                {image.category && (
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-[#E5A124]">
                    {image.category}
                  </span>
                )}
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
