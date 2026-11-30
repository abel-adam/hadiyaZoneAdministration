// client/src/components/home/OfficesPreviewSection.jsx
import React from "react";
import { Link } from "react-router-dom";
import {
  Building2,
  MapPin,
  Phone,
  Mail,
  ArrowRight,
  Briefcase,
  Sprout,
  MessagesSquare,
} from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";

function getDepartmentIcon(name) {
  const n = (name || "").toLowerCase();
  if (n.includes("comm") || n.includes("affair")) return MessagesSquare;
  if (n.includes("agri") || n.includes("natural")) return Sprout;
  if (n.includes("trade") || n.includes("industry")) return Briefcase;
  return Building2;
}

export const OfficesPreviewSection = ({ offices = [] }) => {
  const { t } = useLanguage();
  const displayOffices = Array.isArray(offices) ? offices.slice(0, 6) : [];

  return (
    <section
      aria-label="Government Offices Directory"
      className="py-16 md:py-20 bg-white text-stone-900"
    >
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6">
        {/* Section Header */}
        <div className="mb-10 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl lg:text-4xl">
              {t("officesTitle1", "Sector Departments &")}{" "}
              <span className="font-editorial text-[#971A28]">
                {t("officesTitle2", "Administrative Offices")}
              </span>
            </h2>
            <p className="mt-1.5 text-sm text-stone-600 font-normal sm:text-base max-w-xl">
              Connect directly with departmental heads, woreda branch contacts, and public service bureaus.
            </p>
          </div>
          <Link
            to="/offices"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#971A28] hover:text-[#7E1420] transition"
          >
            {t("allGovOffices", "All Government Offices")} <ArrowRight size={15} />
          </Link>
        </div>

        {/* 3-Column Office Cards Grid */}
        {displayOffices.length > 0 ? (
          <div className="grid grid-cols-1 gap-7 md:grid-cols-3">
            {displayOffices.map((office, idx) => {
              const Icon = getDepartmentIcon(office.name || office.office_name);
              const iconThemes = [
                "bg-rose-50 text-[#971A28] group-hover:bg-[#7E1420] group-hover:text-white",
                "bg-amber-50 text-amber-700 group-hover:bg-amber-600 group-hover:text-white",
                "bg-emerald-50 text-emerald-700 group-hover:bg-emerald-600 group-hover:text-white",
              ];
              const iconStyle = iconThemes[idx % iconThemes.length];

              return (
                <div
                  key={office.id}
                  className="group flex flex-col justify-between rounded-3xl border border-stone-200/80 bg-white p-7 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-[#971A28]/30 hover:shadow-lg"
                >
                  <div>
                    <div className="mb-4 flex items-center">
                      <div className={`flex h-12 w-12 items-center justify-center rounded-full shadow-xs transition-colors ${iconStyle}`}>
                        <Icon size={20} />
                      </div>
                    </div>

                    <h3 className="mb-2 text-lg font-medium text-stone-900 leading-snug group-hover:text-[#971A28] transition-colors">
                      {office.name || office.office_name}
                    </h3>

                    <p className="mb-4 line-clamp-3 text-sm leading-relaxed text-[#525B65] font-normal">
                      {office.description || office.responsibilities}
                    </p>

                    <div className="space-y-2 rounded-2xl bg-[#F8F7F5] p-3.5 text-xs text-[#525B65] border border-stone-200/60">
                      <div className="flex items-center gap-2">
                        <MapPin size={14} className="shrink-0 text-[#971A28]" />
                        <span className="truncate">{office.location || office.address || "Main Administration Plaza, Hosaena"}</span>
                      </div>
                      {(office.phone || office.telephone) && (
                        <div className="flex items-center gap-2">
                          <Phone size={14} className="shrink-0 text-[#971A28]" />
                          <span>{office.phone || office.telephone}</span>
                        </div>
                      )}
                      {office.email && (
                        <div className="flex items-center gap-2">
                          <Mail size={14} className="shrink-0 text-[#971A28]" />
                          <span className="truncate">{office.email}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-6 pt-4 border-t border-stone-100">
                    <Link
                      to={`/offices/${office.slug || office.id}`}
                      className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-[#971A28] hover:text-[#7E1420] transition group-hover:translate-x-1"
                    >
                      <span>{t("viewDeptProfile", "View Department Profile")}</span>
                      <ArrowRight size={13} />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-stone-300 bg-[#FAF8F5] px-6 py-10 text-center text-sm text-stone-500">
            No active administrative offices are currently published in the directory.
          </div>
        )}
      </div>
    </section>
  );
};

export default OfficesPreviewSection;
