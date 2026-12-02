// client/src/components/common/ScheduleCalendar.jsx
import React, { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from "lucide-react";
import { getTodayLocalDateStr, isPastDateStr, isWeekendDateStr } from "../../utils/dateSchedule";
import { toEthiopianDate } from "../../utils/ethiopianCalendar";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/**
 * Interactive Monthly Calendar (`ScheduleCalendar.jsx`)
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
  const todayStr = getTodayLocalDateStr();
  const initialRef = useMemo(() => {
    if (selectedDate && /^\d{4}-\d{2}-\d{2}$/.test(selectedDate)) {
      const [y, m] = selectedDate.split("-").map(Number);
      return { year: y, month: m - 1 };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  }, [selectedDate]);

  const [viewYear, setViewYear] = useState(initialRef.year);
  const [viewMonth, setViewMonth] = useState(initialRef.month);
  const [calendarMode, setCalendarMode] = useState("GC"); // "GC" | "EC"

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
    if (calendarMode === "EC") {
      const startEc = toEthiopianDate(`${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-01`);
      const endDay = new Date(viewYear, viewMonth + 1, 0).getDate();
      const endEc = toEthiopianDate(
        `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(endDay).padStart(2, "0")}`,
      );
      if (startEc && endEc) {
        return startEc.ecMonthName === endEc.ecMonthName
          ? `${startEc.ecMonthName} ${startEc.ecYear} E.C.`
          : `${startEc.ecMonthName}–${endEc.ecMonthName} ${endEc.ecYear} E.C.`;
      }
    }
    return new Date(viewYear, viewMonth, 1).toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
  }, [viewYear, viewMonth, calendarMode]);

  const cells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const list = [];
    for (let i = 0; i < firstDay; i++) {
      list.push(null);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      list.push({ day, dateStr });
    }
    return list;
  }, [viewYear, viewMonth]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const currentMonthStart = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-01`;
  const thisMonthStart = `${todayStr.slice(0, 7)}-01`;
  const canGoPrev = mode === "schedule" || currentMonthStart > thisMonthStart;

  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-extrabold text-[#141517]">
          <CalendarIcon size={15} className="text-[#971A28]" />
          <span>{title}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Calendar standard toggle"
            className="inline-flex rounded-lg border border-stone-200 bg-stone-100 p-0.5 text-[10px] font-bold"
          >
            <button
              type="button"
              onClick={() => setCalendarMode("GC")}
              className={`rounded-md px-2 py-0.5 transition cursor-pointer ${
                calendarMode === "GC"
                  ? "bg-white text-[#141517] shadow-2xs"
                  : "text-stone-500 hover:text-stone-800"
              }`}
            >
              GC
            </button>
            <button
              type="button"
              onClick={() => setCalendarMode("EC")}
              className={`rounded-md px-2 py-0.5 transition cursor-pointer ${
                calendarMode === "EC"
                  ? "bg-[#971A28] text-white shadow-2xs"
                  : "text-stone-500 hover:text-stone-800"
              }`}
            >
              EC
            </button>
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
            <span className="min-w-[130px] text-center text-xs font-bold text-[#141517]">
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
      </div>

      {/* Weekday Header */}
      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase tracking-wider text-stone-400">
        {WEEKDAYS.map((wd) => (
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

              const ecInfo = calendarMode === "EC" ? toEthiopianDate(cell.dateStr) : null;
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
                  <span>{ecInfo ? ecInfo.ecDay : cell.day}</span>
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
