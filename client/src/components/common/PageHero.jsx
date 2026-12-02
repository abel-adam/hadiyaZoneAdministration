// client/src/components/common/PageHero.jsx
import React from "react";
import { motion } from "framer-motion";

const DEFAULT_HEADER_BG = "/images/hosaena-hero-plaza.webp";

const PageHero = ({ title, subtitle, backgroundImage, culturalTheme = false }) => {
  const bg = backgroundImage || DEFAULT_HEADER_BG;
  return (
    <section
      className="relative flex min-h-[190px] sm:min-h-[220px] items-center overflow-hidden bg-[#0B0B0D] bg-cover bg-center py-10 sm:py-12"
      style={{
        backgroundImage: `url(${bg})`,
      }}
    >
      <div
        className={`absolute inset-0 ${
          culturalTheme
            ? "bg-gradient-to-r from-[#0B0B0D]/90 via-[#5E0B15]/80 to-[#B91C1C]/70"
            : "bg-gradient-to-r from-[#181B20]/85 via-[#181B20]/55 to-[#181B20]/25"
        }`}
      />
      {culturalTheme && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.16]"
            style={{
              backgroundImage:
                "repeating-linear-gradient(0deg, #C8102E 0px, #C8102E 5px, #0B0B0D 5px, #0B0B0D 10px, #FFFFFF 10px, #FFFFFF 12px, #0B0B0D 12px, #0B0B0D 16px)",
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-2"
            style={{
              background:
                "linear-gradient(90deg, #C8102E 0%, #C8102E 22%, #0B0B0D 22%, #0B0B0D 36%, #FFFFFF 36%, #FFFFFF 44%, #0B0B0D 44%, #0B0B0D 58%, #C8102E 58%, #C8102E 80%, #FFFFFF 80%, #FFFFFF 88%, #0B0B0D 88%, #0B0B0D 100%)",
            }}
          />
        </>
      )}
      <div className="relative z-10 mx-auto w-full max-w-[1240px] px-4 sm:px-6">
        <motion.h1
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="text-2xl font-extrabold tracking-tight text-white sm:text-4xl [text-shadow:0_2px_6px_rgba(0,0,0,0.85)]"
        >
          {title}
        </motion.h1>
        {subtitle && (
          <p className="mt-2 max-w-2xl text-xs sm:text-sm text-white/90 font-medium [text-shadow:0_1px_4px_rgba(0,0,0,0.85)]">
            {subtitle}
          </p>
        )}
      </div>
    </section>
  );
};

export default PageHero;
