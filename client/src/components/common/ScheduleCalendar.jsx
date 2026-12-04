// client/src/components/common/ScheduleCalendar.jsx
import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from "lucide-react";
import { getTodayLocalDateStr, isPastDateStr, isWeekendDateStr } from "../../utils/dateSchedule";
import {
  ethiopianToGcIso,
  getEcMonthNames,
  getEthiopianDaysInMonth,
  getWeekdayNames,
  toEthiopianDate,
} from "../../utils/ethiopianCalendar";
import { useLanguage } from "../../context/LanguageContext";

/**
 * Interactive Ethiopian Calendar Monthly View (`ScheduleCalendar.jsx`)
 * Renders native Ethiopian months (Meskerem..Pagume) while emitting ISO YYYY-MM-DD dates.
 * - mode="picker": blocks past days and optional weekends for citizen/admin schedule inputs.
 * - mode="schedule": displays scheduled appointments, panel interviews & tender deadlines per day.
 */
export default function ScheduleCalendar({
  mode = "picker",
  selectedDate = "",
  onSelectDate = () => {},
  disableWeekends = true,
  disablePast = true,
  events = [],
  title = "Select Office Schedule Date",
}) {
  const { apiLang } = useLanguage();
  const todayStr = getTodayLocalDateStr();
  const todayEc = useMemo(() => toEthiopianDate(todayStr), [todayStr]);

  const initialRef = useMemo(() => {
    const refStr =
      selectedDate && /^\d{4}-\d{2}-\d{2}$/.test(selectedDate) ? selectedDate : todayStr;
    const ec = toEthiopianDate(refStr) || todayEc;
    return {
      ecYear: ec?.ecYear || 2019,
      ecMonth: ec?.ecMonth || 1,
    };
  }, [selectedDate, todayStr, todayEc]);

  const [ecViewYear, setEcViewYear] = useState(initialRef.ecYear);
  const [ecViewMonth, setEcViewMonth] = useState(initialRef.ecMonth);

  const weekdays = useMemo(() => getWeekdayNames(apiLang), [apiLang]);
  const ecMonthNames = useMemo(() => getEcMonthNames(apiLang), [apiLang]);

  const eventsByDate = useMemo(() => {
    const map = new Map();
    for (const ev of Array.isArray(events) ? events : []) {
      const d = String(ev.dateStr || ev.date || "").slice(0, 10);
      if (!d) continue;
      if (!map.has(d)) map.set(d, []);
      map.get(d).push(ev);
    }
    return map;
  }, [events]);

  const monthLabel = useMemo(() => {
    const mName = ecMonthNames[ecViewMonth - 1] || `M${ecViewMonth}`;
    const suffix = apiLang === "am" ? "ዓ.ም" : "E.C.";
    return `${mName} ${ecViewYear} ${suffix}`;
  }, [ecMonthNames, ecViewMonth, ecViewYear, apiLang]);

  const cells = useMemo(() => {
    const firstGcIso = ethiopianToGcIso(ecViewYear, ecViewMonth, 1);
    if (!firstGcIso) return [];
    const [fy, fm, fd] = firstGcIso.split("-").map(Number);
    const firstDow = new Date(fy, fm - 1, fd).getDay();
    const daysInMonth = getEthiopianDaysInMonth(ecViewYear, ecViewMonth);
    const list = [];
    for (let i = 0; i < firstDow; i++) {
      list.push(null);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = ethiopianToGcIso(ecViewYear, ecViewMonth, day);
      list.push({ displayDay: day, dateStr });
    }
    return list;
  }, [ecViewYear, ecViewMonth]);

  const goPrevMonth = () => {
    if (ecViewMonth === 1) {
      setEcViewYear((y) => y - 1);
      setEcViewMonth(13);
    } else {
      setEcViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (ecViewMonth === 13) {
      setEcViewYear((y) => y + 1);
      setEcViewMonth(1);
    } else {
      setEcViewMonth((m) => m + 1);
    }
  };

  const canGoPrev = useMemo(() => {
    if (mode === "schedule") return true;
    if (!todayEc) return true;
    return ecViewYear > todayEc.ecYear || (ecViewYear === todayEc.ecYear && ecViewMonth > todayEc.ecMonth);
  }, [mode, todayEc, ecViewYear, ecViewMonth]);

  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-extrabold text-[#141517]">
          <CalendarIcon size={15} className="text-[#971A28]" />
          <span>{title}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!canGoPrev}
            onClick={goPrevMonth}
            aria-label="Previous month"
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-stone-200 text-stone-600 hover:bg-stone-100 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronLeft size={14} />
          </button>
          <span className="min-w-[138px] text-center text-xs font-bold text-[#141517]">
            {monthLabel}
          </span>
          <button
            type="button"
            onClick={goNextMonth}
            aria-label="Next month"
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-stone-200 text-stone-600 hover:bg-stone-100 cursor-pointer"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      {/* Weekday Header */}
      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase tracking-wider text-stone-400">
        {weekdays.map((wd) => (
          <div key={wd} className="py-1">
            {wd}
          </div>
        ))}
      </div>

      {/* Days Grid */}
      <div className="grid grid-cols-7 gap-1">
        {cells.map((cell, idx) => {
          if (!cell) {
            return <div key={`empty-${idx}`} className="h-9" />;
          }
          const isPast = isPastDateStr(cell.dateStr);
          const isWeekend = isWeekendDateStr(cell.dateStr);
          const isToday = cell.dateStr === todayStr;
          const isSelected = cell.dateStr === selectedDate;
          const dayEvents = eventsByDate.get(cell.dateStr) || [];
          const disabled =
            mode === "picker" && ((disablePast && isPast) || (disableWeekends && isWeekend));

          const ecInfo = toEthiopianDate(cell.dateStr);
          return (
            <button
              key={cell.dateStr}
              type="button"
              disabled={disabled}
              onClick={() => onSelectDate(cell.dateStr)}
              title={
                disabled
                  ? isPast
                    ? "Past date unavailable"
                    : "Offices closed on weekends"
                  : dayEvents.length > 0
                    ? `${dayEvents.length} scheduled item(s)`
                    : ecInfo
                      ? `${ecInfo.ecFormatted} (${cell.dateStr})`
                      : cell.dateStr
              }
              className={`relative flex h-9 flex-col items-center justify-center rounded-xl text-xs font-bold transition ${
                isSelected
                  ? "bg-[#971A28] text-white shadow-xs"
                  : disabled
                    ? "bg-stone-50 text-stone-300 line-through cursor-not-allowed"
                    : isPast
                      ? "bg-stone-50/70 text-stone-400 hover:bg-stone-100 cursor-pointer"
                      : isToday
                        ? "border border-[#E5A124] bg-amber-50 text-[#971A28] hover:bg-amber-100 cursor-pointer"
                        : "bg-white text-stone-800 hover:bg-stone-100 cursor-pointer"
              }`}
            >
              <span>{cell.displayDay}</span>
              {dayEvents.length > 0 && (
                <span className="mt-0.5 flex items-center gap-0.5">
                  {dayEvents.slice(0, 3).map((ev, eIdx) => (
                    <span
                      key={eIdx}
                      className={`h-1 w-1 rounded-full ${
                        isSelected
                          ? "bg-[#E5A124]"
                          : ev.kind === "INTERVIEW"
                            ? "bg-purple-600"
                            : ev.kind === "TENDER_CLOSING"
                              ? "bg-amber-600"
                              : "bg-emerald-600"
                      }`}
                    />
                  ))}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-2 text-[10px] text-stone-500">
        {mode === "picker" ? (
          <>
            <span>Mon – Fri (8:30 AM – 5:00 PM)</span>
            <span className="text-stone-400">Past &amp; weekend dates disabled</span>
          </>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-emerald-600" /> Appointments
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-purple-600" /> Interviews
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-amber-600" /> Tender Closings
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
