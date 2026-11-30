import React, { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

/**
 * Interactive SVG Combo Chart: Vertical gradient bars + smooth area spline curve,
 * real Y-axis scale ticks, hover crosshair guideline, and rich floating tooltip.
 */
export function AreaBarComboChart({
  data = [],
  height = 205,
  gradientId = "comboAreaFill",
  strokeId = "comboStroke",
  unitLabel = "records",
}) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const safeData = Array.isArray(data) ? data : [];
  const rawMax = Math.max(...safeData.map((d) => Number(d.count || 0)), 1);
  // Compute a clean rounded Y-axis ceiling (multiple of 2 or 4)
  const yMax = rawMax <= 4 ? 4 : Math.ceil(rawMax / 4) * 4;
  const totalCount = safeData.reduce((acc, d) => acc + Number(d.count || 0), 0);

  const viewW = 680;
  const viewH = height;
  const padLeft = 34;
  const padRight = 14;
  const padTop = 16;
  const padBottom = 14;
  const plotW = viewW - padLeft - padRight;
  const plotH = viewH - padTop - padBottom;

  const points = useMemo(() => {
    if (safeData.length === 0) return [];
    const stepX = safeData.length > 1 ? plotW / (safeData.length - 1) : 0;
    return safeData.map((pt, idx) => {
      const val = Number(pt.count || 0);
      const x = safeData.length === 1 ? padLeft + plotW / 2 : padLeft + idx * stepX;
      const y = padTop + plotH - (val / yMax) * plotH;
      return { x, y, val, pt, idx };
    });
  }, [safeData, plotW, plotH, yMax]);

  const { dCurve, dArea } = useMemo(() => {
    if (points.length === 0) return { dCurve: "", dArea: "" };
    if (points.length === 1) {
      const p = points[0];
      return {
        dCurve: `M ${padLeft} ${p.y} L ${padLeft + plotW} ${p.y}`,
        dArea: `M ${padLeft} ${p.y} L ${padLeft + plotW} ${p.y} L ${padLeft + plotW} ${padTop + plotH} L ${padLeft} ${padTop + plotH} Z`,
      };
    }
    const curve = points.reduce((acc, curr, idx) => {
      if (idx === 0) return `M ${curr.x} ${curr.y}`;
      const prev = points[idx - 1];
      const cx = (prev.x + curr.x) / 2;
      return `${acc} C ${cx} ${prev.y}, ${cx} ${curr.y}, ${curr.x} ${curr.y}`;
    }, "");
    const first = points[0];
    const last = points[points.length - 1];
    const baseline = padTop + plotH;
    return {
      dCurve: curve,
      dArea: `${curve} L ${last.x} ${baseline} L ${first.x} ${baseline} Z`,
    };
  }, [points, plotW, plotH]);

  const yTicks = [0, Math.round(yMax / 2), yMax];
  const barWidth = Math.max(8, Math.min(24, (plotW / Math.max(points.length, 1)) * 0.42));
  const hoveredPoint = hoveredIdx !== null ? points[hoveredIdx] : null;

  return (
    <div className="relative">
      <div className="relative w-full" style={{ height: `${height}px` }}>
        <svg
          className="w-full h-full overflow-visible"
          viewBox={`0 0 ${viewW} ${viewH}`}
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E11D48" stopOpacity="0.24" />
              <stop offset="65%" stopColor="#F59E0B" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.0" />
            </linearGradient>
            <linearGradient id={`${gradientId}-bar`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#971A28" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.06" />
            </linearGradient>
            <linearGradient id={strokeId} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#971A28" />
              <stop offset="55%" stopColor="#EA580C" />
              <stop offset="100%" stopColor="#D97706" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines & Y-Axis Ticks */}
          {yTicks.map((tick) => {
            const yPos = padTop + plotH - (tick / yMax) * plotH;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={yPos}
                  x2={viewW - padRight}
                  y2={yPos}
                  stroke="#EFECE7"
                  strokeWidth="1"
                  strokeDasharray={tick === 0 ? undefined : "4 4"}
                />
                <text
                  x={padLeft - 8}
                  y={yPos + 3.5}
                  textAnchor="end"
                  className="fill-stone-400 text-[10px] font-medium"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Translucent Background Volume Bars */}
          {points.map((p) => {
            const barH = Math.max(2, padTop + plotH - p.y);
            const isHovered = hoveredIdx === p.idx;
            return (
              <rect
                key={`bar-${p.idx}`}
                x={p.x - barWidth / 2}
                y={p.y}
                width={barWidth}
                height={barH}
                rx={4}
                fill={isHovered ? "#971A28" : `url(#${gradientId}-bar)`}
                fillOpacity={isHovered ? 0.35 : 1}
                className="transition-all duration-150"
              />
            );
          })}

          {/* Hover Vertical Crosshair */}
          {hoveredPoint && (
            <line
              x1={hoveredPoint.x}
              y1={padTop}
              x2={hoveredPoint.x}
              y2={padTop + plotH}
              stroke="#971A28"
              strokeOpacity="0.4"
              strokeWidth="1.25"
              strokeDasharray="3 3"
            />
          )}

          {/* Area Fill + Smooth Spline Line */}
          {dArea && (
            <motion.path
              key={`area-${safeData.length}-${totalCount}`}
              d={dArea}
              fill={`url(#${gradientId})`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.45 }}
            />
          )}
          {dCurve && (
            <motion.path
              key={`line-${safeData.length}-${totalCount}`}
              d={dCurve}
              fill="none"
              stroke={`url(#${strokeId})`}
              strokeWidth="2.75"
              strokeLinecap="round"
              initial={{ pathLength: 0.2, opacity: 0.5 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.7, ease: "easeOut" }}
            />
          )}

          {/* Data Points & Wide Hover Hit Targets */}
          {points.map((p) => {
            const isHovered = hoveredIdx === p.idx;
            return (
              <g
                key={`pt-${p.idx}`}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(p.idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                <rect
                  x={p.x - Math.max(12, barWidth)}
                  y={padTop}
                  width={Math.max(24, barWidth * 2)}
                  height={plotH}
                  fill="transparent"
                />
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isHovered ? 6 : p.val > 0 ? 4 : 3}
                  className={
                    isHovered
                      ? "fill-[#971A28] stroke-white stroke-2"
                      : "fill-white stroke-[#971A28] stroke-2"
                  }
                />
              </g>
            );
          })}
        </svg>

        <AnimatePresence>
          {hoveredPoint && (
            <motion.div
              initial={{ opacity: 0, y: -4, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.96 }}
              transition={{ duration: 0.14 }}
              className="pointer-events-none absolute top-2 right-3 rounded-2xl bg-[#181B20] px-3.5 py-2 text-xs text-white shadow-xl border border-stone-700/70"
            >
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-amber-400" />
                <span className="font-bold text-amber-300">
                  {hoveredPoint.val} {unitLabel}
                </span>
                <span className="text-stone-300">in {hoveredPoint.pt.label}</span>
              </div>
              {totalCount > 0 && (
                <p className="mt-0.5 text-[10px] text-stone-400 pl-4">
                  {Math.round((hoveredPoint.val / totalCount) * 100)}% of period volume
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* X-Axis Labels */}
      <div
        className="flex justify-between text-[11px] font-medium text-stone-400 pt-2 border-t border-stone-100"
        style={{ paddingLeft: `${(padLeft / viewW) * 100}%`, paddingRight: `${(padRight / viewW) * 100}%` }}
      >
        {safeData.map((pt, idx) => {
          const step = safeData.length > 10 ? 2 : 1;
          const show = idx === 0 || idx === safeData.length - 1 || idx % step === 0;
          return (
            <span
              key={idx}
              className={`truncate ${hoveredIdx === idx ? "text-[#971A28] font-bold" : ""} ${
                show ? "opacity-100" : "opacity-0 sm:opacity-100"
              }`}
            >
              {pt.label}
            </span>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Interactive SVG Donut Ring Chart with center metric readout & clickable legend.
 */
export function DonutRingChart({
  segments = [],
  centerLabel = "Total",
  size = 132,
  strokeWidth = 18,
  onSelectSegment = null,
}) {
  const [activeIndex, setActiveIndex] = useState(null);

  const safeSegs = Array.isArray(segments) ? segments : [];
  const total = safeSegs.reduce((acc, s) => acc + Number(s.value || 0), 0);

  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;
  const computed = safeSegs.map((seg, idx) => {
    const val = Number(seg.value || 0);
    const fraction = total > 0 ? val / total : 0;
    const rawLen = fraction * circumference;
    const gap = total > 0 && safeSegs.filter((s) => Number(s.value || 0) > 0).length > 1 ? 3 : 0;
    const dashLen = Math.max(0, rawLen - gap);
    const offset = cumulativeOffset;
    cumulativeOffset += rawLen;
    return { ...seg, val, fraction, dashLen, offset, idx };
  });

  const activeSeg = activeIndex !== null ? computed[activeIndex] : null;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#F2EFEA"
            strokeWidth={strokeWidth}
          />
          {total > 0 &&
            computed.map(
              (seg) =>
                seg.val > 0 && (
                  <motion.circle
                    key={seg.label}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={seg.color || "#971A28"}
                    strokeWidth={activeIndex === seg.idx ? strokeWidth + 3 : strokeWidth}
                    strokeLinecap="round"
                    strokeDasharray={`${seg.dashLen} ${circumference}`}
                    strokeDashoffset={-seg.offset}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: activeIndex === null || activeIndex === seg.idx ? 1 : 0.45 }}
                    transition={{ duration: 0.35 }}
                    onMouseEnter={() => setActiveIndex(seg.idx)}
                    onMouseLeave={() => setActiveIndex(null)}
                    onClick={() => onSelectSegment && onSelectSegment(seg)}
                    className={onSelectSegment ? "cursor-pointer transition-all" : "transition-all"}
                  />
                )
            )}
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-2">
          <span className="text-xl font-extrabold text-stone-900 leading-none">
            {activeSeg ? activeSeg.val : total}
          </span>
          <span className="mt-1 text-[10px] font-bold uppercase tracking-wider text-stone-400 line-clamp-1">
            {activeSeg
              ? `${Math.round(activeSeg.fraction * 100)}%`
              : centerLabel}
          </span>
        </div>
      </div>

      <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 gap-2">
        {computed.map((seg) => {
          const pct = total > 0 ? Math.round((seg.val / total) * 100) : 0;
          const isHovered = activeIndex === seg.idx;
          return (
            <button
              key={seg.label}
              type="button"
              onMouseEnter={() => setActiveIndex(seg.idx)}
              onMouseLeave={() => setActiveIndex(null)}
              onClick={() => onSelectSegment && onSelectSegment(seg)}
              className={`flex items-center justify-between gap-2 rounded-2xl border px-3 py-2 text-left text-xs transition ${
                onSelectSegment ? "cursor-pointer" : "cursor-default"
              } ${
                isHovered
                  ? "border-amber-300 bg-amber-50/60 shadow-2xs"
                  : "border-stone-200/70 bg-[#FAF8F5]"
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: seg.color || "#971A28" }}
                />
                <span className="font-semibold text-stone-800 truncate">{seg.label}</span>
              </span>
              <span className="font-mono text-[11px] font-bold text-stone-600 shrink-0">
                {seg.val} <span className="text-stone-400">({pct}%)</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Circular SVG Gauge Ring for operational SLAs and completion ratios.
 */
export function RadialGaugeRing({
  label,
  value = 0,
  total = 0,
  subtitle = "",
  color = "#059669",
  size = 66,
  onClick = null,
}) {
  const pct = total > 0 ? Math.min(100, Math.round((value / total) * 100)) : 0;
  const strokeWidth = 6.5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (pct / 100) * circumference;

  const Wrapper = onClick ? "button" : "div";

  return (
    <Wrapper
      type={onClick ? "button" : undefined}
      onClick={onClick || undefined}
      className={`flex flex-col items-center text-center rounded-2xl border border-stone-200/80 bg-[#FAF8F5] p-3 transition ${
        onClick ? "hover:border-amber-300 hover:bg-white hover:shadow-xs cursor-pointer" : ""
      }`}
    >
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#E7E5E4"
            strokeWidth={strokeWidth}
          />
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: dashOffset }}
            transition={{ duration: 0.75, ease: "easeOut" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xs font-extrabold text-stone-900">{pct}%</span>
        </div>
      </div>

      <p className="mt-2 text-[11px] font-bold text-stone-900 leading-tight line-clamp-1">
        {label}
      </p>
      <p className="mt-0.5 text-[10px] font-semibold text-stone-500 line-clamp-1">
        {subtitle || `${value}/${total}`}
      </p>
    </Wrapper>
  );
}
