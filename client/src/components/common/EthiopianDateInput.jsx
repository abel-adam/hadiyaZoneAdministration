// client/src/components/common/EthiopianDateInput.jsx
import React, { useMemo } from "react";
import { Calendar } from "lucide-react";
import {
  ethiopianToGcIso,
  getEcMonthNames,
  getEthiopianDaysInMonth,
  toEthiopianDate,
} from "../../utils/ethiopianCalendar";
import { useLanguage } from "../../context/LanguageContext";

/**
 * Native Ethiopian Calendar Date / DateTime Input (`EthiopianDateInput.jsx`)
 * Lets users select Ethiopian Month, Day, Year (E.C.) and optional Time while
 * emitting standard Gregorian ISO strings (`YYYY-MM-DD` or `YYYY-MM-DDTHH:mm`).
 */
export default function EthiopianDateInput({
  value = "",
  onChange,
  includeTime = false,
  required = false,
  className = "",
}) {
  const { apiLang } = useLanguage();
  const ecMonths = useMemo(() => getEcMonthNames(apiLang), [apiLang]);
  const todayEc = useMemo(() => toEthiopianDate(new Date()), []);

  const parsedValue = useMemo(() => {
    const raw = String(value || "").trim();
    if (!raw) {
      return { timePart: "09:00", ec: null };
    }
    const [dPart, tPart] = raw.split("T");
    return {
      timePart: tPart ? tPart.slice(0, 5) : "09:00",
      ec: toEthiopianDate(dPart),
    };
  }, [value]);

  const currentEcYear = parsedValue.ec?.ecYear || todayEc?.ecYear || 2019;
  const currentEcMonth = parsedValue.ec?.ecMonth || todayEc?.ecMonth || 1;
  const currentEcDay = parsedValue.ec?.ecDay || todayEc?.ecDay || 1;

  const yearOptions = useMemo(() => {
    const base = todayEc?.ecYear || 2019;
    const list = [];
    for (let y = base - 5; y <= base + 8; y++) {
      list.push(y);
    }
    if (!list.includes(currentEcYear)) list.push(currentEcYear);
    return list.sort((a, b) => a - b);
  }, [todayEc, currentEcYear]);

  const maxDays = getEthiopianDaysInMonth(currentEcYear, currentEcMonth);

  const emitEcChange = (nextY, nextM, nextD, nextTime = parsedValue.timePart) => {
    const clampedDay = Math.min(nextD, getEthiopianDaysInMonth(nextY, nextM));
    const gcIso = ethiopianToGcIso(nextY, nextM, clampedDay);
    if (!gcIso) return;
    onChange(includeTime ? `${gcIso}T${nextTime || "09:00"}` : gcIso);
  };

  return (
    <div className={`space-y-1.5 ${className}`}>
      <div className="flex flex-wrap items-center gap-1.5">
        <select
          aria-label="Ethiopian month"
          value={parsedValue.ec ? currentEcMonth : ""}
          onChange={(e) => {
            if (!e.target.value) return;
            emitEcChange(currentEcYear, Number(e.target.value), currentEcDay);
          }}
          required={required}
          className="min-w-[115px] flex-1 rounded-xl border border-gray-300 bg-white px-2.5 py-2 text-xs text-stone-800 focus:border-[#971A28] focus:outline-none"
        >
          {!parsedValue.ec && <option value="">Month (E.C.)</option>}
          {ecMonths.map((name, idx) => (
            <option key={idx + 1} value={idx + 1}>
              {name}
            </option>
          ))}
        </select>

        <select
          aria-label="Ethiopian day"
          value={parsedValue.ec ? currentEcDay : ""}
          onChange={(e) => {
            if (!e.target.value) return;
            emitEcChange(currentEcYear, currentEcMonth, Number(e.target.value));
          }}
          required={required}
          className="w-16 rounded-xl border border-gray-300 bg-white px-2 py-2 text-xs text-stone-800 focus:border-[#971A28] focus:outline-none"
        >
          {!parsedValue.ec && <option value="">Day</option>}
          {Array.from({ length: maxDays }, (_, idx) => idx + 1).map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <select
          aria-label="Ethiopian year"
          value={parsedValue.ec ? currentEcYear : ""}
          onChange={(e) => {
            if (!e.target.value) return;
            emitEcChange(Number(e.target.value), currentEcMonth, currentEcDay);
          }}
          required={required}
          className="w-24 rounded-xl border border-gray-300 bg-white px-2 py-2 text-xs text-stone-800 focus:border-[#971A28] focus:outline-none"
        >
          {!parsedValue.ec && <option value="">Year</option>}
          {yearOptions.map((y) => (
            <option key={y} value={y}>
              {y} {apiLang === "am" ? "ዓ.ም" : "E.C."}
            </option>
          ))}
        </select>

        {includeTime && (
          <input
            type="time"
            aria-label="Time"
            value={parsedValue.timePart}
            onChange={(e) => {
              const nextTime = e.target.value || "09:00";
              if (parsedValue.ec) {
                emitEcChange(currentEcYear, currentEcMonth, currentEcDay, nextTime);
              } else if (todayEc) {
                emitEcChange(todayEc.ecYear, todayEc.ecMonth, todayEc.ecDay, nextTime);
              }
            }}
            className="w-28 rounded-xl border border-gray-300 bg-white px-2.5 py-2 text-xs text-stone-800 focus:border-[#971A28] focus:outline-none"
          />
        )}
      </div>

      <div className="flex items-center justify-between gap-2 text-[10px] font-medium text-stone-500">
        {parsedValue.ec ? (
          <span className="inline-flex items-center gap-1">
            <Calendar size={11} className="text-[#971A28] shrink-0" />
            <span>
              Gregorian: {parsedValue.ec.gcFormatted} ({parsedValue.ec.gcIso})
            </span>
          </span>
        ) : (
          <span>Select Ethiopian Calendar date</span>
        )}
        <div className="flex items-center gap-2 shrink-0">
          {!required && value && (
            <button
              type="button"
              onClick={() => onChange("")}
              className="font-semibold text-stone-400 hover:text-rose-600 cursor-pointer"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (todayEc) {
                emitEcChange(
                  todayEc.ecYear,
                  todayEc.ecMonth,
                  todayEc.ecDay,
                  includeTime ? "09:00" : undefined,
                );
              }
            }}
            className="font-bold text-[#971A28] hover:underline cursor-pointer"
          >
            Today
          </button>
        </div>
      </div>
    </div>
  );
}
