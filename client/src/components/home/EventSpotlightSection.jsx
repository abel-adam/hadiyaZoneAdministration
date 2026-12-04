// client/src/components/home/EventSpotlightSection.jsx
import React, { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  Calendar,
  MapPin,
  Clock,
  ArrowRight,
  Sparkles,
  ChevronRight,
  CheckCircle2,
  Maximize2,
} from "lucide-react";
import ImageLightbox from "../common/ImageLightbox";
import { getUploadsUrl } from "../../services/portalService";
import { useLanguage } from "../../context/LanguageContext";
import { toEthiopianDate } from "../../utils/ethiopianCalendar";

const EASE_AUTHORITATIVE = [0.22, 1, 0.36, 1];

function formatCalendarBlock(dateString, apiLang = "en") {
  if (!dateString) return { month: "TBD", day: "--", year: "" };
  const ec = toEthiopianDate(dateString);
  if (ec) {
    const monthName =
      apiLang === "am"
        ? ec.ecMonthNameAm
        : apiLang === "hdy"
          ? ec.ecMonthNameHd.toUpperCase().slice(0, 4)
          : ec.ecMonthName.toUpperCase().slice(0, 4);
    const suffix = apiLang === "am" ? "ዓ.ም" : "E.C.";
    return {
      month: monthName,
      day: String(ec.ecDay).padStart(2, "0"),
      year: `${ec.ecYear} ${suffix}`,
    };
  }
  return { month: "TBD", day: "--", year: "" };
}

function calculateDiff(dateStr) {
  if (!dateStr) return { isPast: true, days: 0, hours: 0, mins: 0, secs: 0 };
  const target = new Date(dateStr).getTime();
  if (isNaN(target)) return { isPast: true, days: 0, hours: 0, mins: 0, secs: 0 };
  const now = Date.now();
  const diff = target - now;
  if (diff <= 0) {
    return { isPast: true, days: 0, hours: 0, mins: 0, secs: 0 };
  }
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  const secs = Math.floor((diff / 1000) % 60);
  return { isPast: false, days, hours, mins, secs };
}

function useEventCountdown(targetDateString) {
  const [timeLeft, setTimeLeft] = useState(() => calculateDiff(targetDateString));

  useEffect(() => {
    setTimeLeft(calculateDiff(targetDateString));
    const interval = setInterval(() => {
      setTimeLeft(calculateDiff(targetDateString));
    }, 1000);
    return () => clearInterval(interval);
  }, [targetDateString]);

  return timeLeft;
}

export const EventSpotlightSection = ({ events = [] }) => {
  const { t, apiLang } = useLanguage();
  const shouldReduceMotion = useReducedMotion();
  const [isHovered, setIsHovered] = useState(false);
  const [lightboxImage, setLightboxImage] = useState(null);

  const { sortedEvents, nearestUpcomingId } = useMemo(() => {
    if (!events || !Array.isArray(events) || events.length === 0) {
      return { sortedEvents: [], nearestUpcomingId: null };
    }

    const now = Date.now();
    const processed = events.map((ev) => {
      const time = ev.event_date || ev.start_at ? new Date(ev.event_date || ev.start_at).getTime() : 0;
      const isPast = time < now;
      return { ...ev, _time: time, isPast };
    });

    const upcoming = processed.filter((e) => !e.isPast).sort((a, b) => a._time - b._time);
    const past = processed.filter((e) => e.isPast).sort((a, b) => b._time - a._time);

    const merged = [...upcoming, ...past];
    const firstUpcoming = upcoming.length > 0 ? upcoming[0].id : merged[0]?.id;

    return { sortedEvents: merged, nearestUpcomingId: firstUpcoming };
  }, [events]);

  const [selectedId, setSelectedId] = useState(null);

  useEffect(() => {
    if (nearestUpcomingId && !selectedId) {
      setSelectedId(nearestUpcomingId);
    } else if (sortedEvents.length > 0 && !selectedId) {
      setSelectedId(sortedEvents[0].id);
    }
  }, [nearestUpcomingId, sortedEvents, selectedId]);

  const activeEvent = useMemo(() => {
    return sortedEvents.find((e) => e.id === selectedId) || sortedEvents[0] || null;
  }, [sortedEvents, selectedId]);

  const countdown = useEventCountdown(activeEvent?.event_date || activeEvent?.start_at);

  useEffect(() => {
    if (sortedEvents.length <= 1 || isHovered || shouldReduceMotion) return;

    const timer = setInterval(() => {
      setSelectedId((current) => {
        const currIdx = sortedEvents.findIndex((e) => e.id === current);
        const nextIdx = (currIdx + 1) % sortedEvents.length;
        return sortedEvents[nextIdx].id;
      });
    }, 6000);

    return () => clearInterval(timer);
  }, [sortedEvents, isHovered, shouldReduceMotion]);

  if (!sortedEvents || sortedEvents.length === 0) {
    return null;
  }

  const spotlightDate = formatCalendarBlock(
    activeEvent?.event_date || activeEvent?.start_at,
    apiLang,
  );
  const spotlightImage = activeEvent?.image_url || activeEvent?.file_path || activeEvent?.image;

  return (
    <section
      aria-label="Promotional Event Spotlight"
      className="py-16 md:py-20 bg-white border-b border-stone-200 text-stone-900"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6">
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl lg:text-4xl">
              {t("eventsTitle1", "Official Events &")}{" "}
              <span className="font-editorial text-[#971A28]">
                {t("eventsTitle2", "Cultural Forums")}
              </span>
            </h2>
          </div>
          <Link
            to="/events"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#971A28] hover:text-[#7E1420] transition"
          >
            {t("allEventsCalendar", "All Events Calendar")} <ArrowRight size={15} />
          </Link>
        </div>

        {/* 60% / 40% Split Layout */}
        <div className="grid grid-cols-1 gap-7 lg:grid-cols-12 items-stretch">
          {/* Left Column: Full-Bleed Clear Event Image + Words Directly Over Background Photo */}
          <div className="lg:col-span-7 flex flex-col">
            <div
              onClick={() => {
                if (!spotlightImage) return;
                setLightboxImage({
                  src: getUploadsUrl(spotlightImage),
                  title: activeEvent?.title,
                  category: "Official Event",
                });
              }}
              className={`relative flex flex-1 flex-col justify-between overflow-hidden rounded-[28px] border border-[#971A28] bg-[#1B070A] p-7 sm:p-9 text-white shadow-2xl min-h-[460px] ${
                spotlightImage ? "cursor-zoom-in" : ""
              }`}
            >
              {spotlightImage && (
                <div className="absolute inset-0 z-0">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={spotlightImage}
                      initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 1.03 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.8, ease: EASE_AUTHORITATIVE }}
                      className="absolute inset-0 bg-cover bg-center"
                      style={{
                        backgroundImage: `url(${getUploadsUrl(spotlightImage)})`,
                      }}
                    />
                  </AnimatePresence>
                </div>
              )}

              {/* Top Row: Calendar Pill + Status Badge */}
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2.5 rounded-2xl border border-[#E5A124] bg-[#181B20] px-3.5 py-2 shadow-sm">
                  <Calendar size={17} className="text-[#E5A124]" />
                  <span className="text-xs font-semibold tracking-widest text-[#E5A124]">
                    {spotlightDate.month} {spotlightDate.day}
                  </span>
                  <span className="text-xs text-stone-400">•</span>
                  <span className="text-xs font-medium text-white">{spotlightDate.year}</span>
                </div>

                <div className="flex items-center gap-2">
                  {spotlightImage && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setLightboxImage({
                          src: getUploadsUrl(spotlightImage),
                          title: activeEvent?.title,
                          category: "Official Event",
                        });
                      }}
                      aria-label="Expand event image full page"
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-white/40 bg-black/55 text-white transition hover:bg-black/80 cursor-pointer"
                    >
                      <Maximize2 size={14} />
                    </button>
                  )}
                  {activeEvent?.isPast ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-500 bg-[#22242A] px-3 py-1 text-xs font-medium text-stone-200">
                      <CheckCircle2 size={13} className="text-stone-300" /> Past Highlight
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400 bg-emerald-950 px-3 py-1 text-xs font-semibold text-emerald-300 shadow-sm">
                      <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" /> Upcoming Event
                    </span>
                  )}
                </div>
              </div>

              {/* Middle Row: Words Directly Over Image */}
              <div className="relative z-10 my-6">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeEvent?.id}
                    initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
                    transition={{ duration: 0.45, ease: EASE_AUTHORITATIVE }}
                  >
                    <div className="mb-2.5 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#FBBF24] [text-shadow:0_2px_6px_rgba(0,0,0,0.95),0_1px_2px_rgba(0,0,0,1)]">
                      <Sparkles size={14} />
                      {activeEvent?.organizer || activeEvent?.office || "Official Administration Gathering"}
                    </div>

                    <h3 className="text-2xl font-bold leading-tight tracking-tight text-white sm:text-3xl lg:text-4xl [text-shadow:0_2px_6px_rgba(0,0,0,0.95),0_1px_2px_rgba(0,0,0,1)]">
                      {activeEvent?.title}
                    </h3>

                    <p className="mt-3 line-clamp-3 text-sm font-medium leading-relaxed text-white sm:text-base [text-shadow:0_2px_6px_rgba(0,0,0,0.95),0_1px_2px_rgba(0,0,0,1)]">
                      {activeEvent?.summary || activeEvent?.body || activeEvent?.content}
                    </p>

                    <div className="mt-5 flex flex-wrap items-center gap-3 text-xs text-white sm:text-sm">
                      <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#181B20] px-3 py-1.5 border border-[#E5A124]">
                        <MapPin size={15} className="text-[#E5A124]" />
                        <span>{activeEvent?.location || activeEvent?.venue || "Hosaena Cultural Grounds"}</span>
                      </div>
                      {activeEvent?.venue && activeEvent?.location && activeEvent.venue !== activeEvent.location && (
                        <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#181B20] px-3 py-1.5 border border-[#E5A124]">
                          <Clock size={15} className="text-[#E5A124]" />
                          <span>{activeEvent?.venue}</span>
                        </div>
                      )}
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Bottom Row: Countdown */}
              <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5 border-t border-white pt-5">
                {!countdown.isPast ? (
                  <div className="flex items-center gap-2">
                    <div className="flex flex-col">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.95)]">
                        COUNTDOWN
                      </span>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <div className="flex flex-col items-center rounded-lg border border-[#E5A124] bg-[#181B20] px-2.5 py-1 text-center min-w-[38px]">
                          <span className="text-base font-extrabold text-[#E5A124]">
                            {String(countdown.days).padStart(2, "0")}
                          </span>
                          <span className="text-[9px] uppercase tracking-wider text-stone-200">Days</span>
                        </div>
                        <span className="text-sm font-bold text-[#E5A124]">:</span>
                        <div className="flex flex-col items-center rounded-lg border border-[#E5A124] bg-[#181B20] px-2.5 py-1 text-center min-w-[38px]">
                          <span className="text-base font-extrabold text-[#E5A124]">
                            {String(countdown.hours).padStart(2, "0")}
                          </span>
                          <span className="text-[9px] uppercase tracking-wider text-stone-200">Hrs</span>
                        </div>
                        <span className="text-sm font-bold text-[#E5A124]">:</span>
                        <div className="flex flex-col items-center rounded-lg border border-[#E5A124] bg-[#181B20] px-2.5 py-1 text-center min-w-[38px]">
                          <span className="text-base font-extrabold text-[#E5A124]">
                            {String(countdown.mins).padStart(2, "0")}
                          </span>
                          <span className="text-[9px] uppercase tracking-wider text-stone-200">Mins</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-xs font-semibold text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.95)]">
                    This official forum concluded and its outcomes are archived.
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Interactive Event Queue */}
          <div className="lg:col-span-5 flex flex-col justify-between">
            <div className="rounded-[28px] border border-stone-200 bg-[#FAFAFA] p-5 sm:p-6 shadow-sm flex flex-col h-full justify-between">
              <div>
                <div className="mb-4 flex items-center justify-between pb-3 border-b border-stone-100">
                  <div className="flex items-center gap-2">
                    <Calendar size={18} className="text-[#B4232D]" />
                    <h3 className="text-base font-extrabold text-[#141517]">
                      Event Schedule Queue
                    </h3>
                  </div>
                  <span className="text-xs font-semibold text-stone-500">
                    {sortedEvents.length} Gatherings
                  </span>
                </div>

                <div className="space-y-3">
                  {sortedEvents.map((ev) => {
                    const isSelected = ev.id === activeEvent?.id;
                    const block = formatCalendarBlock(
                      ev.event_date || ev.start_at,
                      apiLang,
                    );

                    return (
                      <div
                        key={ev.id}
                        onClick={() => setSelectedId(ev.id)}
                        onMouseEnter={() => setSelectedId(ev.id)}
                        className={`group relative cursor-pointer overflow-hidden rounded-2xl border p-4 transition-all duration-300 ${
                          isSelected
                            ? "border-[#971A28] bg-[#FFF1F2] shadow-sm ring-1 ring-[#971A28]"
                            : "border-stone-200 bg-white hover:border-[#B4232D] hover:bg-stone-50"
                        }`}
                      >
                        {isSelected && !isHovered && !shouldReduceMotion && (
                          <motion.div
                            initial={{ scaleX: 0 }}
                            animate={{ scaleX: 1 }}
                            transition={{ duration: 6, ease: "linear" }}
                            style={{ originX: 0 }}
                            className="absolute bottom-0 left-0 right-0 h-1 bg-[#B4232D]"
                          />
                        )}

                        <div className="flex items-center gap-4">
                          <div
                            className={`flex flex-col items-center justify-center rounded-xl p-2.5 text-center min-w-[56px] shrink-0 border transition-colors ${
                              isSelected
                                ? "border-[#971A28] bg-[#971A28] text-white shadow-sm"
                                : "border-stone-200 bg-stone-100 text-stone-700"
                            }`}
                          >
                            <span
                              className={`text-[11px] font-extrabold uppercase tracking-wider ${
                                isSelected ? "text-[#E5A124]" : "text-[#B4232D]"
                              }`}
                            >
                              {block.month}
                            </span>
                            <span className="text-lg font-black leading-none mt-0.5">
                              {block.day}
                            </span>
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              {ev.isPast ? (
                                <span className="inline-block rounded-md bg-stone-100 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-stone-600">
                                  Past Highlight
                                </span>
                              ) : (
                                <span className="inline-block rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">
                                  Upcoming
                                </span>
                              )}
                              <span className="text-xs text-stone-500 truncate">
                                {ev.location || "Hosaena"}
                              </span>
                            </div>

                            <h4
                              className={`line-clamp-1 text-sm font-bold transition-colors ${
                                isSelected ? "text-[#971A28]" : "text-[#141517] group-hover:text-[#B4232D]"
                              }`}
                            >
                              {ev.title}
                            </h4>

                            <p className="line-clamp-1 text-xs text-stone-600 mt-0.5">
                              {ev.summary || ev.body}
                            </p>
                          </div>

                          <ChevronRight
                            size={16}
                            className={`shrink-0 transition-transform duration-300 ${
                              isSelected
                                ? "text-[#B4232D] translate-x-1"
                                : "text-stone-400 group-hover:text-stone-600"
                            }`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-stone-100 flex items-center justify-between text-xs text-stone-500">
                <span>Select any event to view spotlight</span>
                <span className="text-[11px] font-medium text-stone-500">Cycles every 6s</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <ImageLightbox
        image={lightboxImage}
        onClose={() => setLightboxImage(null)}
      />
    </section>
  );
};

export default EventSpotlightSection;
