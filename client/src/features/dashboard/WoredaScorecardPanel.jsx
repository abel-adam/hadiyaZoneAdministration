import React, { useEffect, useState, useCallback } from "react";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Loader2,
  ShieldAlert,
} from "lucide-react";
import { portalApi } from "../../services/api";

const TIER_STYLES = {
  EXEMPLARY: {
    stroke: "#059669",
    pill: "bg-emerald-100 text-emerald-800 border-emerald-200",
    cardBg: "bg-emerald-50/40 border-emerald-200/80",
    label: "Exemplary",
  },
  ON_TRACK: {
    stroke: "#D97706",
    pill: "bg-amber-100 text-amber-800 border-amber-200",
    cardBg: "bg-amber-50/40 border-amber-200/80",
    label: "On Track",
  },
  AT_RISK: {
    stroke: "#EA580C",
    pill: "bg-orange-100 text-orange-800 border-orange-200",
    cardBg: "bg-orange-50/40 border-orange-200/80",
    label: "At Risk",
  },
  ESCALATED: {
    stroke: "#E11D48",
    pill: "bg-rose-100 text-rose-800 border-rose-200",
    cardBg: "bg-rose-50/50 border-rose-200/90",
    label: "SLA Escalated",
  },
  NO_CASES: {
    stroke: "#A8A29E",
    pill: "bg-stone-100 text-stone-600 border-stone-200",
    cardBg: "bg-[#FAF8F5] border-stone-200/80",
    label: "No Cases Yet",
  },
};

function MiniSlaRing({ rate = 100, strokeColor = "#059669" }) {
  const size = 56;
  const strokeWidth = 5.5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, Number(rate || 0)));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#E7E5E4"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-[11px] font-extrabold text-stone-900">{clamped}%</span>
      </div>
    </div>
  );
}

export default function WoredaScorecardPanel({
  onNavigateTab,
  canOpenQueues = true,
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [ackId, setAckId] = useState(null);
  const [showAllWoredas, setShowAllWoredas] = useState(false);

  const loadScorecard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await portalApi.getWoredaSlaScorecard();
      setData(res.data?.data || null);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadScorecard();
  }, [loadScorecard]);

  const handleAcknowledge = async (id) => {
    setAckId(id);
    try {
      await portalApi.acknowledgeSlaEscalation(id);
      await loadScorecard();
    } finally {
      setAckId(null);
    }
  };

  if (loading && !data) {
    return (
      <div className="bg-white rounded-3xl border border-stone-200/80 p-6 shadow-xs flex items-center justify-center gap-2 text-xs text-stone-500">
        <Loader2 className="w-4 h-4 animate-spin text-[#971A28]" />
        <span>Computing Zone-wide Woreda SLA Scorecard...</span>
      </div>
    );
  }

  if (!data) return null;

  const { summary = {}, woredaScores = [], escalations = [] } = data;
  const activeWoredas = showAllWoredas
    ? woredaScores
    : woredaScores
        .slice()
        .sort(
          (a, b) =>
            Number(b.activeOverdue || 0) - Number(a.activeOverdue || 0) ||
            Number(b.totalTickets || 0) - Number(a.totalTickets || 0),
        )
        .slice(0, 8);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left 7 Cols: Visual Woreda SLA Resolution Bar Scorecard */}
      <div className="lg:col-span-7 bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-[0_6px_24px_-10px_rgba(28,25,23,0.06)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#971A28] inline-flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Woreda SLA Resolution Scorecard</span>
            </span>
            <h3 className="text-base font-semibold text-stone-900 mt-0.5">
              Service &amp; Complaint On-Time Performance Across Woredas
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {data.lastSyncRun && (
              <span
                className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                  data.lastSyncRun.isStalled
                    ? "bg-rose-50 border-rose-200 text-rose-800"
                    : "bg-stone-100 border-stone-200 text-stone-700"
                }`}
              >
                {data.lastSyncRun.isStalled
                  ? `SLA Clock: ${data.lastSyncRun.status}`
                  : "SLA Clock: Active"}
              </span>
            )}
            <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-extrabold text-emerald-800">
              Zone Compliance: {summary.zoneSlaCompliance ?? 100}%
            </span>
          </div>
        </div>

        {/* Tier Breakdown Summary Strip */}
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          {[
            { key: "ESCALATED", label: "Escalated", cls: "bg-rose-50 text-rose-800 border-rose-200" },
            { key: "EXEMPLARY", label: "Exemplary", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
            { key: "NO_CASES", label: "No Cases", cls: "bg-stone-100 text-stone-600 border-stone-200" },
          ].map((item) => {
            const count = woredaScores.filter((w) => w.tier === item.key).length;
            return (
              <span
                key={item.key}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-semibold ${item.cls}`}
              >
                <span>{item.label}:</span>
                <span className="font-extrabold">{count}</span>
              </span>
            );
          })}
        </div>

        {/* Circular Gauge Tile Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {activeWoredas.map((w) => {
            const style = TIER_STYLES[w.tier] || TIER_STYLES.NO_CASES;
            const rateValue = w.totalTickets > 0 ? Number(w.onTimeRate || 0) : 100;
            return (
              <div
                key={w.woredaId}
                className={`flex items-center gap-3 rounded-2xl border p-3 transition hover:shadow-xs ${style.cardBg}`}
              >
                <MiniSlaRing rate={rateValue} strokeColor={style.stroke} />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-start justify-between gap-1.5">
                    <span className="text-xs font-bold text-stone-900 leading-tight line-clamp-1">
                      {w.name}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold shrink-0 ${style.pill}`}
                    >
                      {style.label}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-semibold text-stone-600">
                    <span>
                      {w.resolvedTickets}/{w.totalTickets} resolved
                    </span>
                    {w.avgResolutionHours !== null && (
                      <span className="text-stone-500">Avg {w.avgResolutionHours}h</span>
                    )}
                    {w.activeOverdue > 0 && (
                      <span className="text-rose-700 font-extrabold">
                        {w.activeOverdue} Overdue
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {woredaScores.length > 8 && (
          <div className="pt-2 border-t border-stone-100 flex justify-end">
            <button
              type="button"
              onClick={() => setShowAllWoredas((v) => !v)}
              className="text-xs font-bold text-[#971A28] hover:underline cursor-pointer"
            >
              {showAllWoredas
                ? "Show Top 8 Woredas"
                : `Show All ${woredaScores.length} Woredas & Towns`}
            </button>
          </div>
        )}
      </div>

      {/* Right 5 Cols: Automated SLA Breach Escalation Queue */}
      <div className="lg:col-span-5 bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-[0_6px_24px_-10px_rgba(28,25,23,0.06)] space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-stone-100 pb-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700 inline-flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Automated SLA Auto-Escalation</span>
            </span>
            <h3 className="text-base font-semibold text-stone-900 mt-0.5">
              Breached 48–72h Targets ({summary.activeEscalationsCount ?? 0} Active)
            </h3>
          </div>
          {onNavigateTab && canOpenQueues ? (
            <button
              type="button"
              onClick={() => onNavigateTab("service-requests")}
              className="text-xs font-bold text-rose-700 hover:underline cursor-pointer shrink-0"
            >
              Open Queues →
            </button>
          ) : (
            <span className="rounded-full bg-stone-100 border border-stone-200 px-2.5 py-0.5 text-[10px] font-bold uppercase text-stone-600 shrink-0">
              Read-Only Monitor
            </span>
          )}
        </div>

        {escalations.length === 0 ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 text-center space-y-1.5 text-xs text-emerald-900">
            <CheckCircle2 className="w-6 h-6 mx-auto text-emerald-600" />
            <p className="font-bold">Zero Active SLA Breaches</p>
            <p className="text-emerald-700">
              All citizen service requests and complaints are within assigned response windows.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
            {escalations.map((esc) => (
              <div
                key={esc.id}
                className={`rounded-2xl border p-3.5 text-xs space-y-2 ${
                  esc.status === "ACTIVE"
                    ? "border-rose-200 bg-rose-50/75"
                    : "border-amber-200 bg-amber-50/60"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <AlertTriangle
                      className={`w-3.5 h-3.5 shrink-0 ${
                        esc.status === "ACTIVE" ? "text-rose-600" : "text-amber-600"
                      }`}
                    />
                    <span className="font-mono font-extrabold text-[#971A28]">
                      {esc.reference_code}
                    </span>
                    <span className="rounded-md bg-rose-700 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      LVL {esc.escalation_level}
                    </span>
                  </div>
                  <span className="font-extrabold text-rose-800">
                    +{esc.hours_overdue}h overdue
                  </span>
                </div>

                <div>
                  <p className="font-bold text-stone-900 line-clamp-2">
                    {esc.reason || `${String(esc.entity_type || "CASE").replace(/_/g, " ")} • ${esc.reference_code}`}
                  </p>
                  <p className="text-[11px] text-stone-600 mt-0.5">
                    {esc.woreda_name || "Zone HQ"} • {esc.department_name || "Assigned Office"}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[10px] font-bold uppercase text-stone-500">
                    {esc.status === "ACKNOWLEDGED"
                      ? `Ack by ${esc.acknowledged_by_name || "Chief"}`
                      : "Pending Escalation Action"}
                  </span>
                  {canOpenQueues && esc.status === "ACTIVE" && (
                    <button
                      type="button"
                      disabled={ackId === esc.id}
                      onClick={() => handleAcknowledge(esc.id)}
                      className="rounded-xl bg-[#181B20] px-3 py-1 text-[11px] font-bold text-[#E5A124] hover:bg-black disabled:opacity-50 cursor-pointer"
                    >
                      {ackId === esc.id ? "Logging..." : "Acknowledge"}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
