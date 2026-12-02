import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Award, Building2, ShieldCheck, Banknote, Loader2 } from "lucide-react";
import DualDateBadge from "../../components/common/DualDateBadge";
import { portalService } from "../../services/portalService";

export default function TenderAwardsView() {
  const [awards, setAwards] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    portalService
      .getTenderAwards()
      .then((res) => active && setAwards(Array.isArray(res) ? res : []))
      .catch(() => active && setAwards([]))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 text-stone-500">
        <Loader2 size={22} className="animate-spin text-[#971A28]" />
      </div>
    );
  }

  if (awards.length === 0) {
    return (
      <div className="rounded-3xl border border-stone-200 bg-white p-10 text-center text-sm text-stone-500">
        No formal contract awards published yet. Awarded tenders will appear here automatically once verified by Procurement.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
      {awards.map((item) => (
        <div
          key={item.id}
          className="rounded-3xl border border-emerald-200 bg-white p-6 shadow-xs space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full bg-[#181B20] px-3 py-1 font-mono text-[11px] font-bold text-[#E5A124]">
              {item.bid_reference || `TENDER-${item.id}`}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-extrabold text-emerald-900">
              <Award size={12} /> AWARDED CONTRACT
            </span>
          </div>

          <div>
            <h3 className="text-lg font-black text-[#141517]">{item.title}</h3>
            <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600">
              <Building2 size={13} className="text-[#971A28]" />
              {item.department_name || "Hadiya Zone Procurement"}
            </p>
            {item.procurement_method && (
              <p className="mt-1 text-[11px] font-medium text-stone-500">
                Method: {item.procurement_method}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl bg-emerald-50/60 border border-emerald-200 p-4 text-xs">
            <div>
              <span className="block text-[10px] font-bold uppercase text-emerald-800">
                Awarded Contractor / Supplier
              </span>
              <span className="font-extrabold text-emerald-950">{item.awardee_name}</span>
            </div>
            <div>
              <span className="block text-[10px] font-bold uppercase text-emerald-800">
                Awarded Amount / Budget
              </span>
              <span className="inline-flex items-center gap-1 font-extrabold text-emerald-950">
                <Banknote size={13} />
                {item.awarded_amount || item.estimated_budget || "Per Contract"}
              </span>
            </div>
          </div>

          {item.award_notes && (
            <p className="text-xs leading-relaxed text-stone-600">
              {item.award_notes}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3">
            {item.awarded_at ? (
              <DualDateBadge date={item.awarded_at} label="Awarded" compact />
            ) : (
              <span className="text-xs text-stone-400">Official Notice</span>
            )}
            <Link
              to={`/verify/${encodeURIComponent(
                item.verification_code || `HZ-VER-ANN-${String(item.id).padStart(4, "0")}`,
              )}`}
              className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
            >
              <ShieldCheck size={13} />
              <span>Verify Award Seal</span>
            </Link>
          </div>
        </div>
      ))}
    </div>
  );
}
