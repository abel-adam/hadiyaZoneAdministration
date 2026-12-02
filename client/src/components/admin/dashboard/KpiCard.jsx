import React from "react";
import { Loader2 } from "lucide-react";
import { motion } from "framer-motion";

export const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.06,
    },
  },
};

export const cardVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] },
  },
};

export default function KpiCard({
  label,
  value,
  loading,
  icon: Icon,
  badgeText,
  badgeClass,
  subtext,
  footerLabel,
  footerValue,
  footerBadgeClass,
  progressPercent,
  cardThemeClass,
  iconBgClass,
  onClick,
}) {
  return (
    <motion.div
      variants={cardVariants}
      whileHover={{ y: -5, transition: { duration: 0.2 } }}
      whileTap={{ scale: 0.99 }}
      onClick={onClick}
      className={`relative overflow-hidden bg-white rounded-3xl border p-5 transition-colors cursor-pointer group flex flex-col justify-between ${cardThemeClass}`}
    >
      <div className="relative z-10">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium uppercase tracking-wider text-stone-600">
            {label}
          </span>
          <span
            className={`w-10 h-10 rounded-full flex items-center justify-center shadow-md group-hover:scale-110 transition-transform ${iconBgClass}`}
          >
            <Icon className="w-4 h-4" />
          </span>
        </div>

        <div className="flex items-baseline gap-2.5 mt-3">
          <span className="text-3xl font-medium text-stone-900 tracking-tight">
            {loading ? (
              <Loader2 className="w-6 h-6 animate-spin text-stone-500" />
            ) : (
              value
            )}
          </span>
          {badgeText && (
            <span
              className={`inline-flex items-center text-xs font-normal px-2.5 py-0.5 rounded-full border ${badgeClass}`}
            >
              {badgeText}
            </span>
          )}
        </div>

        {subtext && (
          <p className="mt-2 text-xs text-stone-500 font-normal line-clamp-2 leading-relaxed">
            {subtext}
          </p>
        )}
      </div>

      {typeof progressPercent === "number" ? (
        <div className="relative z-10 mt-4 pt-3 border-t border-stone-100">
          <div className="flex justify-between text-xs mb-1.5">
            <span className="text-stone-600 font-normal">{footerLabel}</span>
            <span className="font-medium text-amber-800">{progressPercent}%</span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-stone-200 overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progressPercent}%` }}
              transition={{ duration: 0.7, ease: "easeOut", delay: 0.2 }}
              className="h-full rounded-full bg-gradient-to-r from-amber-500 to-rose-600"
            />
          </div>
        </div>
      ) : (
        <div className="relative z-10 mt-4 pt-3 border-t border-stone-100 flex items-center justify-between gap-2 text-xs">
          <span className="text-stone-600 font-normal truncate">{footerLabel}</span>
          <span className={`px-2.5 py-0.5 rounded-full font-medium whitespace-nowrap shrink-0 ${footerBadgeClass}`}>
            {footerValue}
          </span>
        </div>
      )}
    </motion.div>
  );
}
