import React, { useMemo } from "react";
import { motion } from "framer-motion";
import { TrendingUp } from "lucide-react";
import { cardVariants } from "./KpiCard";
import { AreaBarComboChart, DonutRingChart } from "./AnalyticsCharts";

const MODULE_COLORS = {
  news: "#E11D48",
  announcements: "#F59E0B",
  events: "#10B981",
  initiatives: "#1E293B",
};

export default function VelocityChart({
  role,
  isCommOfficer,
  timeRange,
  setTimeRange,
  chartMetric,
  setChartMetric,
  velocityChartData,
  typeDistribution,
  onNavigateTab,
  colSpanClass = "lg:col-span-8",
}) {
  const { totalVolume, peakPoint, avgPerStep } = useMemo(() => {
    const arr = Array.isArray(velocityChartData) ? velocityChartData : [];
    const total = arr.reduce((sum, pt) => sum + Number(pt.count || 0), 0);
    const peak = arr.reduce(
      (best, pt) => (Number(pt.count || 0) > Number(best.count || 0) ? pt : best),
      arr[0] || { label: "—", count: 0 }
    );
    const avg = arr.length > 0 ? (total / arr.length).toFixed(1) : "0.0";
    return { totalVolume: total, peakPoint: peak, avgPerStep: avg };
  }, [velocityChartData]);

  const donutSegments = useMemo(
    () =>
      (Array.isArray(typeDistribution) ? typeDistribution : []).map((item) => ({
        label: item.label,
        value: item.count,
        type: item.type,
        color: MODULE_COLORS[item.type] || "#971A28",
      })),
    [typeDistribution]
  );

  return (
    <motion.div
      variants={cardVariants}
      className={`${colSpanClass} bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-[0_6px_24px_-10px_rgba(28,25,23,0.06)] space-y-5`}
    >
      {/* Header + Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-lg font-semibold text-stone-900 tracking-tight">
              {isCommOfficer
                ? "Publication & Editorial Velocity"
                : "Publication Velocity & Activity"}
            </h2>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200/60 text-[11px] font-bold uppercase whitespace-nowrap">
              <TrendingUp className="w-3 h-3" />
              Analytics
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex rounded-full bg-[#F8F7F5] p-1 text-xs font-normal text-stone-600 border border-stone-200/70">
            {[
              { id: "7d", label: "7D" },
              { id: "30d", label: "30D" },
              { id: "1y", label: "1Y" },
              { id: "all", label: "All" },
            ].map((tf) => {
              const isActive = timeRange === tf.id;
              return (
                <button
                  key={tf.id}
                  type="button"
                  onClick={() => setTimeRange(tf.id)}
                  className={`relative px-3 py-1 rounded-full transition-colors cursor-pointer ${
                    isActive
                      ? "text-rose-700 font-semibold"
                      : "hover:text-stone-900 font-normal"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="velocityTimePill"
                      transition={{ type: "spring", stiffness: 400, damping: 30 }}
                      className="absolute inset-0 rounded-full bg-white shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{tf.label}</span>
                </button>
              );
            })}
          </div>

          <select
            value={chartMetric}
            onChange={(e) => setChartMetric(e.target.value)}
            className="text-xs font-semibold bg-[#F8F7F5] border border-stone-200 rounded-full px-3.5 py-1.5 text-stone-700 cursor-pointer focus:outline-none focus:border-amber-500"
          >
            <option value="ALL">All Modules</option>
            <option value="NEWS">News Articles</option>
            <option value="ANNOUNCEMENT">Announcements</option>
            <option value="EVENT">Public Events</option>
            <option value="INITIATIVE">Initiatives</option>
            {isCommOfficer && (
              <>
                <option value="SERVICE">Public Services</option>
                <option value="DOCUMENT">Public Documents</option>
                <option value="TOURISM">Tourism &amp; Culture</option>
              </>
            )}
          </select>
        </div>
      </div>

      {/* Period Summary Telemetry Pills */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl bg-[#FAF8F5] border border-stone-200/70 px-3.5 py-2.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
            Period Total
          </span>
          <span className="text-lg font-extrabold text-stone-900">{totalVolume}</span>
        </div>
        <div className="rounded-2xl bg-[#FAF8F5] border border-stone-200/70 px-3.5 py-2.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
            Peak Interval
          </span>
          <span className="text-lg font-extrabold text-[#971A28] truncate block">
            {peakPoint?.count || 0}{" "}
            <span className="text-xs font-semibold text-stone-500">
              ({peakPoint?.label || "—"})
            </span>
          </span>
        </div>
        <div className="rounded-2xl bg-[#FAF8F5] border border-stone-200/70 px-3.5 py-2.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
            Avg / Bucket
          </span>
          <span className="text-lg font-extrabold text-emerald-700">{avgPerStep}</span>
        </div>
      </div>

      {/* Modern Combo Bar + Area Spline Chart */}
      {totalVolume === 0 && (
        <div className="rounded-2xl border border-stone-200/80 bg-[#FAF8F5] px-4 py-2.5 text-xs text-stone-600 flex items-center justify-between gap-2">
          <span>
            No new records were created during the selected{" "}
            <strong>
              {timeRange === "7d"
                ? "7-day"
                : timeRange === "30d"
                  ? "30-day"
                  : timeRange === "1y"
                    ? "12-month"
                    : "selected"}
            </strong>{" "}
            window.
          </span>
          {timeRange !== "all" && (
            <button
              type="button"
              onClick={() => setTimeRange("all")}
              className="font-semibold text-[#971A28] hover:underline cursor-pointer shrink-0"
            >
              View All History →
            </button>
          )}
        </div>
      )}
      <AreaBarComboChart
        data={velocityChartData}
        height={200}
        gradientId={`vel-${role}`}
        strokeId={`vel-stroke-${role}`}
        unitLabel="items"
      />

      {/* Interactive Content Mix Donut Chart */}
      <div className="pt-4 border-t border-stone-100 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold text-stone-900">
            {isCommOfficer ? "Zone Content Distribution" : "Content Module Distribution"}
          </span>
          {isCommOfficer ? (
            <button
              type="button"
              onClick={() => onNavigateTab && onNavigateTab("news")}
              className="text-xs font-semibold text-rose-600 hover:text-rose-700 transition cursor-pointer whitespace-nowrap shrink-0"
            >
              Open studio →
            </button>
          ) : (
            <span className="rounded-full bg-stone-100 border border-stone-200 px-2.5 py-0.5 text-[10px] font-bold uppercase text-stone-600 whitespace-nowrap shrink-0">
              Communication Affairs
            </span>
          )}
        </div>

        <DonutRingChart
          segments={donutSegments}
          centerLabel="Modules"
          size={126}
          strokeWidth={17}
          onSelectSegment={
            isCommOfficer
              ? (seg) => seg?.type && onNavigateTab && onNavigateTab(seg.type)
              : null
          }
        />
      </div>
    </motion.div>
  );
}
