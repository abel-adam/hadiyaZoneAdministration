// client/src/components/common/PageHero.jsx
import React from "react";
import { motion } from "framer-motion";

const DEFAULT_HEADER_BG =
  "https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=2000&q=85";

const PageHero = ({ title, subtitle, backgroundImage }) => {
  const bg = backgroundImage || DEFAULT_HEADER_BG;
  return (
    <section
      className="relative flex min-h-[340px] sm:min-h-[380px] md:min-h-[420px] items-center overflow-hidden bg-[#181B20] bg-cover bg-center py-14 md:py-20"
      style={{
        backgroundImage: `url(${bg})`,
      }}
    >
      <div className="relative z-10 mx-auto w-full max-w-[1240px] px-4 sm:px-6">
        <motion.h1
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="mb-3 text-3xl font-extrabold tracking-tight text-[#FBBF24] sm:text-4xl md:text-5xl [text-shadow:0_2px_6px_rgba(0,0,0,0.95),0_1px_2px_rgba(0,0,0,1)]"
        >
          {title}
        </motion.h1>
        {subtitle && (
          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-2xl text-sm font-semibold leading-relaxed text-white sm:text-base md:text-lg [text-shadow:0_2px_6px_rgba(0,0,0,0.95),0_1px_2px_rgba(0,0,0,1)]"
          >
            {subtitle}
          </motion.p>
        )}
      </div>
    </section>
  );
};

export default PageHero;
