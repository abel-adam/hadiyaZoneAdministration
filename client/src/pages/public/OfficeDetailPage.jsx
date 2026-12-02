// client/src/pages/public/OfficeDetailPage.jsx
import React, { useEffect, useMemo, useState } from "react";
import { useParams, Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  MapPin,
  Phone,
  Mail,
  Clock,
  UserCheck,
  FileCheck2,
  MessagesSquare,
  Sprout,
  Briefcase,
  GraduationCap,
  HeartPulse,
  CheckCircle2,
} from "lucide-react";
import { PageTransition } from "../../components/common/MotionPrimitives";
import { portalService } from "../../services/portalService";
import { useLanguage } from "../../context/LanguageContext";

const ENRICHED_DETAILS_BY_NAME = [
  {
    match: "comm",
    head_title: "Head of Communication Affairs",
    office_hours: "Mon – Fri: 8:30 AM – 5:30 PM",
    building_floor: "Main Administration Plaza • Ground Floor, Hosaena",
    extra_description:
      "The Zone Communication Affairs Department serves as the primary public information bridge between the Hadiya Zone Administration and citizens. It coordinates verified government news briefings, official press publications, public tenders, crisis communication, and transparent civic outreach across all 13 woredas and city administrations.",
    responsibilities:
      "• Coordinate official zone press briefings, government dispatches, and public publications\n• Publish verified notices, public tender bids, and policy updates on the official website\n• Facilitate media relations, press accreditation, and citizen open-records requests\n• Support woreda communication desks with standardized civic messaging",
    services_offered: [
      "Press Accreditation & Media Clearance",
      "Public Information Requests (Open Records)",
      "Official Zone Announcements Publication",
    ],
  },
  {
    match: "trade",
    head_title: "Head of Trade & Industry",
    office_hours: "Mon – Fri: 8:30 AM – 5:30 PM",
    building_floor: "Main Administration Plaza • 2nd Floor, Hosaena",
    extra_description:
      "The Trade, Industry & Market Development Department oversees commercial licensing, enterprise formalization, agro-industrial investment promotion, consumer protection, and regional commodity market linkages throughout Hadiya Zone.",
    responsibilities:
      "• Issue, renew, and regulate commercial trade licenses and business registrations\n• Inspect consumer goods quality standards and weighing/measuring instruments\n• Facilitate domestic and diaspora agro-processing investment in Hosaena industrial hubs\n• Stabilize essential commodity supply chains across woreda market centers",
    services_offered: [
      "Commercial Trade License & Registration (HZ-TRD-01)",
      "Business Name Verification & Commercial Registry",
      "Industrial Investment Land Allocation Clearance",
    ],
  },
];

function getDepartmentIcon(name) {
  const n = (name || "").toLowerCase();
  if (n.includes("comm") || n.includes("affair")) return MessagesSquare;
  if (n.includes("agri") || n.includes("natural")) return Sprout;
  if (n.includes("trade") || n.includes("industry")) return Briefcase;
  if (n.includes("health")) return HeartPulse;
  if (n.includes("educat")) return GraduationCap;
  return Building2;
}

const OfficeDetailPage = () => {
  const { id } = useParams();
  const { apiLang } = useLanguage();
  const [offices, setOffices] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    Promise.allSettled([
      portalService.getOffices(),
      portalService.getServices(null, apiLang),
    ])
      .then(([offRes, srvRes]) => {
        if (!mounted) return;
        const offList =
          offRes.status === "fulfilled" && Array.isArray(offRes.value)
            ? offRes.value
            : [];
        const srvList =
          srvRes.status === "fulfilled" && Array.isArray(srvRes.value)
            ? srvRes.value
            : [];
        setOffices(offList);
        setServices(srvList);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [apiLang]);

  const enrichedOffices = useMemo(() => {
    return offices.map((off) => {
      const name = off.office_name || off.name || "";
      const lower = name.toLowerCase();
      const extra = ENRICHED_DETAILS_BY_NAME.find((e) => lower.includes(e.match));
      return {
        ...off,
        name,
        extra_description: extra?.extra_description || "",
        responsibilities:
          off.responsibilities || extra?.responsibilities || "",
        services_offered:
          Array.isArray(off.services_offered) && off.services_offered.length > 0
            ? off.services_offered
            : extra?.services_offered || [],
        head_title: off.head_title || extra?.head_title || "Department Head",
        office_hours:
          off.office_hours || extra?.office_hours || "Mon – Fri: 8:30 AM – 5:30 PM",
        building_floor:
          off.building_floor ||
          extra?.building_floor ||
          off.address ||
          off.location ||
          "Main Administration Plaza, Hosaena",
      };
    });
  }, [offices]);

  const activeOffice = useMemo(() => {
    if (enrichedOffices.length === 0) return null;
    if (!id) return enrichedOffices[0];
    const match = enrichedOffices.find(
      (o) =>
        String(o.id) === String(id) ||
        (o.slug && o.slug.toLowerCase() === String(id).toLowerCase())
    );
    return match || enrichedOffices[0];
  }, [enrichedOffices, id]);

  const officeServices = useMemo(() => {
    if (!activeOffice) return [];
    const activeName = (activeOffice.name || "").toLowerCase();
    return services.filter(
      (srv) =>
        (srv.department_id && Number(srv.department_id) === Number(activeOffice.id)) ||
        ((srv.department || srv.office_name || srv.office || "")
          .toLowerCase()
          .includes(activeName.slice(0, 10)))
    );
  }, [activeOffice, services]);

  const responsibilityItems = useMemo(() => {
    if (!activeOffice?.responsibilities) return [];
    return activeOffice.responsibilities
      .split(/\n|;/)
      .map((line) => line.replace(/^[•\-*]\s*/, "").trim())
      .filter(Boolean);
  }, [activeOffice]);

  const Icon = activeOffice ? getDepartmentIcon(activeOffice.name) : Building2;

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#FAFAFA] text-[#141517]">
        {/* Top Breadcrumb Bar */}
        <div className="border-b border-stone-200 bg-white sticky top-[72px] sm:top-[80px] z-30 shadow-xs">
          <div className="mx-auto flex max-w-[1360px] items-center justify-between px-4 py-3.5 sm:px-6">
            <Link
              to="/offices"
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-[#971A28] hover:text-[#5C0D16] transition"
            >
              <ArrowLeft size={16} />
              <span>Back to All Government Offices</span>
            </Link>
            <Link
              to={activeOffice ? `/contact?dept=${activeOffice.id}` : "/contact"}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#971A28] hover:underline"
            >
              <span>Contact This Office</span>
              <ArrowRight size={13} />
            </Link>
          </div>
        </div>

        <div className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:py-14">
          {loading ? (
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
              <div className="h-96 animate-pulse rounded-2xl bg-stone-200 lg:col-span-8" />
              <div className="h-96 animate-pulse rounded-2xl bg-stone-200 lg:col-span-4" />
            </div>
          ) : !activeOffice ? (
            <div className="py-16 text-center text-sm text-stone-500">
              No active government offices published yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
              {/* LEFT: Full Office Profile & Detailed Mandate */}
              <article className="lg:col-span-8 space-y-8">
                <div className="flex items-start gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#971A28] text-white shadow-sm">
                    <Icon size={26} />
                  </div>
                  <div>
                    <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-[#141517] leading-tight">
                      {activeOffice.name}
                    </h1>
                    <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-stone-600 font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin size={14} className="text-[#971A28]" />
                        {activeOffice.building_floor}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock size={14} className="text-[#971A28]" />
                        {activeOffice.office_hours}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Department Overview & Mandate */}
                <div className="border-t border-stone-200 pt-6 space-y-4">
                  <h2 className="text-lg sm:text-xl font-bold text-[#141517]">
                    Office Overview &amp; Mandate
                  </h2>
                  {activeOffice.description && (
                    <p className="text-base leading-relaxed text-stone-700">
                      {activeOffice.description}
                    </p>
                  )}
                  {activeOffice.extra_description &&
                    activeOffice.extra_description !== activeOffice.description && (
                      <p className="text-base leading-relaxed text-stone-700">
                        {activeOffice.extra_description}
                      </p>
                    )}
                </div>

                {/* Core Operational Responsibilities */}
                {responsibilityItems.length > 0 && (
                  <div className="border-t border-stone-200 pt-6">
                    <h2 className="text-lg sm:text-xl font-bold text-[#141517] mb-4">
                      Core Operational Responsibilities
                    </h2>
                    <ul className="space-y-2.5">
                      {responsibilityItems.map((resp, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2.5 text-sm sm:text-base leading-relaxed text-stone-700"
                        >
                          <CheckCircle2
                            size={17}
                            className="mt-1 shrink-0 text-[#971A28]"
                          />
                          <span>{resp}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Services Managed by This Office */}
                {(officeServices.length > 0 ||
                  activeOffice.services_offered.length > 0) && (
                  <div className="border-t border-stone-200 pt-6">
                    <h2 className="text-lg sm:text-xl font-bold text-[#141517] mb-4">
                      Public Services Provided
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {officeServices.map((srv) => (
                        <Link
                          key={`db-srv-${srv.id}`}
                          to="/services"
                          className="flex items-center justify-between gap-2 rounded-xl border border-stone-200 bg-white p-3.5 text-sm font-semibold text-[#141517] hover:border-[#971A28] hover:text-[#971A28] transition"
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <FileCheck2 size={16} className="shrink-0 text-[#971A28]" />
                            <span className="truncate">{srv.title || srv.name}</span>
                          </span>
                          <ArrowRight size={14} className="shrink-0" />
                        </Link>
                      ))}
                      {activeOffice.services_offered
                        .filter(
                          (name) =>
                            !officeServices.some((s) =>
                              (s.title || s.name || "")
                                .toLowerCase()
                                .includes(name.toLowerCase().slice(0, 12))
                            )
                        )
                        .map((srvName, idx) => (
                          <Link
                            key={`seed-srv-${idx}`}
                            to="/services"
                            className="flex items-center justify-between gap-2 rounded-xl border border-stone-200 bg-white p-3.5 text-sm font-semibold text-[#141517] hover:border-[#971A28] hover:text-[#971A28] transition"
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <FileCheck2 size={16} className="shrink-0 text-[#971A28]" />
                              <span className="truncate">{srvName}</span>
                            </span>
                            <ArrowRight size={14} className="shrink-0" />
                          </Link>
                        ))}
                    </div>
                  </div>
                )}

                {/* Direct Contact & Leadership Information */}
                <div className="border-t border-stone-200 pt-6">
                  <h2 className="text-lg sm:text-xl font-bold text-[#141517] mb-4">
                    Office Contact &amp; Administration
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm text-stone-700">
                    {activeOffice.head_name && (
                      <div className="flex items-start gap-3">
                        <UserCheck size={18} className="mt-0.5 shrink-0 text-[#971A28]" />
                        <div>
                          <div className="font-bold text-[#141517]">
                            {activeOffice.head_name}
                          </div>
                          <div className="text-xs text-stone-500">
                            {activeOffice.head_title}
                          </div>
                        </div>
                      </div>
                    )}
                    <div className="flex items-start gap-3">
                      <MapPin size={18} className="mt-0.5 shrink-0 text-[#971A28]" />
                      <div>
                        <div className="font-bold text-[#141517]">Location</div>
                        <div className="text-stone-600">
                          {activeOffice.address || activeOffice.location || "Main Administration Plaza, Hosaena"}
                        </div>
                      </div>
                    </div>
                    {activeOffice.phone && (
                      <div className="flex items-start gap-3">
                        <Phone size={18} className="mt-0.5 shrink-0 text-[#971A28]" />
                        <div>
                          <div className="font-bold text-[#141517]">Telephone</div>
                          <div className="text-stone-600">{activeOffice.phone}</div>
                        </div>
                      </div>
                    )}
                    {activeOffice.email && (
                      <div className="flex items-start gap-3">
                        <Mail size={18} className="mt-0.5 shrink-0 text-[#971A28]" />
                        <div>
                          <div className="font-bold text-[#141517]">Email</div>
                          <div className="text-stone-600">{activeOffice.email}</div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </article>

              {/* RIGHT: List of Offices */}
              <aside className="lg:col-span-4 lg:border-l lg:border-stone-200 lg:pl-8 lg:sticky lg:top-36">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-base font-bold text-[#141517]">
                    Government Offices
                  </h2>
                  <Link
                    to="/offices"
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#971A28] hover:underline"
                  >
                    <span>All Offices</span>
                    <ArrowRight size={12} />
                  </Link>
                </div>

                <div className="divide-y divide-stone-200">
                  {enrichedOffices.map((off) => {
                    const OffIcon = getDepartmentIcon(off.name);
                    const isCurrent = Number(off.id) === Number(activeOffice.id);
                    return (
                      <Link
                        key={off.id}
                        to={`/offices/${off.slug || off.id}`}
                        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                        className={`group flex items-start gap-3 py-3.5 first:pt-0 transition ${
                          isCurrent ? "text-[#971A28]" : "hover:text-[#971A28]"
                        }`}
                      >
                        <div
                          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
                            isCurrent
                              ? "bg-[#971A28] text-white"
                              : "bg-white border border-stone-200 text-[#971A28] group-hover:bg-[#7E1420] group-hover:text-white"
                          }`}
                        >
                          <OffIcon size={16} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="text-sm font-bold leading-snug">
                            {off.name}
                          </h3>
                          <p className="mt-0.5 truncate text-xs text-stone-500">
                            {off.address || off.location || "Hosaena"}
                          </p>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </aside>
            </div>
          )}
        </div>
      </div>
    </PageTransition>
  );
};

export default OfficeDetailPage;
