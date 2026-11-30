import React, { useState } from "react";
import { Languages, MapPin, ChevronDown, ChevronUp } from "lucide-react";

const EMPTY_LANG = { title: "", summary: "", body: "" };

export default function LocalizedAndWoredaFields({
  woredas = [],
  woredaId = "",
  onWoredaChange,
  translations = {},
  onTranslationsChange,
}) {
  const [openLangs, setOpenLangs] = useState(false);
  const [activeLang, setActiveLang] = useState("am");

  const safeTranslations = {
    am: { ...EMPTY_LANG, ...(translations?.am || {}) },
    hdy: { ...EMPTY_LANG, ...(translations?.hdy || {}) },
  };

  const handleField = (langCode, field, value) => {
    onTranslationsChange({
      ...safeTranslations,
      [langCode]: {
        ...safeTranslations[langCode],
        [field]: value,
      },
    });
  };

  const hasAnyTranslation =
    Boolean(safeTranslations.am.title?.trim() || safeTranslations.am.summary?.trim()) ||
    Boolean(safeTranslations.hdy.title?.trim() || safeTranslations.hdy.summary?.trim());

  const currentEntry = safeTranslations[activeLang] || EMPTY_LANG;

  return (
    <div className="space-y-3 rounded-xl border border-stone-200 bg-[#FAF8F5] p-3.5 text-xs">
      <div>
        <label className="mb-1 flex items-center gap-1.5 font-bold uppercase text-stone-700">
          <MapPin className="w-3.5 h-3.5 text-[#971A28]" />
          <span>Target Woreda / Municipality Scope</span>
        </label>
        <select
          value={woredaId || ""}
          onChange={(e) => onWoredaChange(e.target.value)}
          className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs"
        >
          <option value="">Zone-Wide (All 13 Woredas &amp; Hosaena HQ)</option>
          {woredas.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name} ({w.woreda_type === "CITY_ADMIN" ? "City Admin" : "Woreda"})
            </option>
          ))}
        </select>
      </div>

      <div className="border-t border-stone-200 pt-2.5">
        <button
          type="button"
          onClick={() => setOpenLangs((prev) => !prev)}
          className="flex w-full items-center justify-between text-left font-bold text-stone-800 cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <Languages className="w-4 h-4 text-[#971A28]" />
            <span>Multilingual Translations (አማርኛ / Hadiyyisa)</span>
            {hasAnyTranslation && (
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                Provided
              </span>
            )}
          </span>
          {openLangs ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {openLangs && (
          <div className="mt-3 space-y-3">
            <div className="flex items-center gap-2">
              {[
                { code: "am", label: "አማርኛ (Amharic)" },
                { code: "hdy", label: "Hadiyyisa (HD)" },
              ].map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => setActiveLang(lang.code)}
                  className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                    activeLang === lang.code
                      ? "bg-[#971A28] text-white"
                      : "bg-white border border-stone-200 text-stone-700 hover:bg-stone-100"
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>

            <div>
              <label className="block font-semibold text-stone-600 mb-1">
                Translated Title ({activeLang === "am" ? "አማርኛ" : "Hadiyyisa"})
              </label>
              <input
                type="text"
                value={currentEntry.title}
                onChange={(e) => handleField(activeLang, "title", e.target.value)}
                placeholder={`Optional localized title in ${activeLang === "am" ? "Amharic" : "Hadiyyisa"}...`}
                className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2"
              />
            </div>

            <div>
              <label className="block font-semibold text-stone-600 mb-1">
                Translated Summary ({activeLang === "am" ? "አማርኛ" : "Hadiyyisa"})
              </label>
              <textarea
                rows={2}
                value={currentEntry.summary}
                onChange={(e) => handleField(activeLang, "summary", e.target.value)}
                placeholder="Optional localized summary..."
                className="w-full rounded-xl border border-gray-300 bg-white p-2.5"
              />
            </div>

            <div>
              <label className="block font-semibold text-stone-600 mb-1">
                Translated Full Body ({activeLang === "am" ? "አማርኛ" : "Hadiyyisa"})
              </label>
              <textarea
                rows={3}
                value={currentEntry.body}
                onChange={(e) => handleField(activeLang, "body", e.target.value)}
                placeholder="Optional full localized content..."
                className="w-full rounded-xl border border-gray-300 bg-white p-2.5"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
