// client/src/components/common/DualDateBadge.jsx
import React from "react";
import { Calendar } from "lucide-react";
import { toEthiopianDate } from "../../utils/ethiopianCalendar";
import { useLanguage } from "../../context/LanguageContext";

export default function DualDateBadge({
  date,
  label = "",
  compact = false,
  className = "",
}) {
  const { language } = useLanguage();
  const info = toEthiopianDate(date);
  if (!info) return null;

  const ecText = language === "AM" ? info.ecFormattedAm : info.ecFormatted;

  if (compact) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 text-[11px] font-medium text-stone-700 ${className}`}
        title={`Gregorian: ${info.gcFormatted} | Ethiopian Calendar: ${info.ecFormatted}`}
      >
        <Calendar size={11} className="text-[#971A28] shrink-0" />
        <span>
          {label ? `${label}: ` : ""}
          {info.gcFormatted}
        </span>
        <span className="text-stone-400">|</span>
        <span className="font-semibold text-[#971A28]">{ecText}</span>
      </span>
    );
  }

  return (
    <div
      className={`inline-flex flex-wrap items-center gap-2 rounded-xl border border-stone-200 bg-[#FAF8F5] px-2.5 py-1 text-[11px] ${className}`}
    >
      <Calendar size={12} className="text-[#971A28] shrink-0" />
      {label && <span className="font-bold text-stone-600">{label}:</span>}
      <span className="font-semibold text-stone-900">{info.gcFormatted}</span>
      <span className="rounded-md bg-[#FFF1F2] px-1.5 py-0.5 font-bold text-[#971A28]">
        {ecText}
      </span>
    </div>
  );
}
