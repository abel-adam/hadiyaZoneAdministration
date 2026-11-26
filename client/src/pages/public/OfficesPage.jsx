// client/src/pages/public/OfficesPage.jsx
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  MapPin,
  Phone,
  AlertCircle,
  Building2,
  Clock,
  MessagesSquare,
  Sprout,
  Briefcase,
  GraduationCap,
  HeartPulse,
} from "lucide-react";
import PageHero from "../../components/common/PageHero";
import { PageTransition } from "../../components/common/MotionPrimitives";
import { portalService } from "../../services/portalService";

const SECTOR_TABS = [
  "All Sectors",
  "Economic Sector",
  "Administrative Sector",
  "Social Sector",
];

const SEED_OFFICES = [
  {
    id: 1,
    name: "Zone Communication Affairs Department",
    office_name: "Zone Communication Affairs Department",
    sector: "Administrative Sector",
    sector_category: "Administrative Sector",
    head_name: "W/ro Tigist Lombo",
    head_title: "Head of Communication Affairs",
    address: "Main Administration Plaza, Hosaena",
    location: "Main Administration Plaza, Ground Floor, Hosaena",
    building_floor: "Main Administration Plaza • Floor 1",
    office_hours: "Mon – Fri: 8:30 AM – 5:30 PM",
    phone: "+251 46 555 2010",
    email: "comm@hadiyazone.gov.et",
    description:
      "Directs official government press releases, media relations, verified news briefings, and transparent citizen outreach across Central Ethiopia Regional State.",
    responsibilities:
      "• Coordinate official zone press conferences & government publications\n• Manage digital portal announcements, media inquiries & public gazettes\n• Facilitate public hearings & citizen grievance communication",
    services_offered: [
      "Press Accreditation & Media Clearance",
      "Public Information Requests (Open Records)",
      "Official Zone Announcements Publication",
    ],
  },
  {
    id: 2,
    name: "Agriculture & Natural Resources Department",
    office_name: "Agriculture & Natural Resources Department",
    sector: "Economic Sector",
    sector_category: "Economic Sector",
    head_name: "Ato Tesfaye Ergano",
    head_title: "Head of Agriculture & Natural Resources",
    address: "Sector Complex Block A, Hosaena",
    location: "Sector Complex Block A, 2nd Floor, Hosaena",
    building_floor: "Sector Complex Block A • Floor 2",
    office_hours: "Mon – Fri: 8:30 AM – 5:30 PM",
    phone: "+251 46 555 2101",
    email: "agriculture@hadiyazone.gov.et",
    description:
      "Coordinates seasonal crop cluster farming, high-yield wheat irrigation, agricultural extension training, soil conservation, and cooperative apiculture development.",
    responsibilities:
      "• Coordinate certified seed & inorganic fertilizer distribution\n• Supervise smallholder irrigation dams & watershed protection\n• Direct veterinary clinics & livestock breed enhancement",
    services_offered: [
      "Rural Land Holding & User Rights Certification",
      "Agricultural Extension Advisory & Soil Testing",
      "Seasonal High-Yield Seed & Fertilizer Allocation",
    ],
  },
  {
    id: 3,
    name: "Trade, Industry & Market Development Department",
    office_name: "Trade, Industry & Market Development Department",
    sector: "Economic Sector",
    sector_category: "Economic Sector",
    head_name: "W/ro Aster Lombo",
    head_title: "Head of Trade & Industry",
    address: "Main Administration Plaza, 2nd Floor, Hosaena",
    location: "Main Administration Plaza, 2nd Floor, Hosaena",
    building_floor: "Main Administration Plaza • Floor 2",
    office_hours: "Mon – Fri: 8:30 AM – 5:30 PM",
    phone: "+251 46 555 2144",
    email: "trade@hadiyazone.gov.et",
    description:
      "Administers commercial enterprise registration, trade licensing, agro-processing investment facilitation, market linkage, and price stabilization oversight.",
    responsibilities:
      "• Issue, renew, and regulate commercial trade permits\n• Inspect consumer goods standards & weight metrics\n• Foster agro-industrial park investments in Hosaena suburbs",
    services_offered: [
      "Commercial Trade License & Registration (HZ-TRD-01)",
      "Business Name Verification & Commercial Registry",
      "Industrial Investment Land Allocation Clearance",
    ],
  },
  {
    id: 4,
    name: "Zone Health Department",
    office_name: "Zone Health Department",
    sector: "Social Sector",
    sector_category: "Social Sector",
    head_name: "Dr. Birhanu Markos",
    head_title: "Head of Health Department",
    address: "Civic Health Complex, Hosaena",
    location: "Civic Health Complex, Block C, Hosaena",
    building_floor: "Civic Health Complex • Floor 1",
    office_hours: "Mon – Fri: 8:30 AM – 5:30 PM (Emergency 24/7)",
    phone: "+251 46 555 2330",
    email: "health@hadiyazone.gov.et",
    description:
      "Oversees 13 woreda primary hospitals, health posts, maternal child health interventions, disease prevention campaigns, and pharmaceutical supply chain distribution.",
    responsibilities:
      "• Supervise primary hospitals & rural healthcare posts\n• Coordinate immunizations & infectious disease controls\n• License private clinical practices & pharmacies",
    services_offered: [
      "Medical Facility Licensing & Quality Inspection",
      "Community Health Insurance (CBHI) Registration",
      "Public Health Emergency Rapid Response",
    ],
  },
  {
    id: 5,
    name: "Zone Education Department",
    office_name: "Zone Education Department",
    sector: "Social Sector",
    sector_category: "Social Sector",
    head_name: "Ato Daniel Petros",
    head_title: "Head of Education Department",
    address: "Education Bureau Building, Hosaena",
    location: "Education Bureau Building, 3rd Floor, Hosaena",
    building_floor: "Education Bureau Building • Floor 3",
    office_hours: "Mon – Fri: 8:30 AM – 5:30 PM",
    phone: "+251 46 555 2410",
    email: "education@hadiyazone.gov.et",
    description:
      "Directs primary and secondary school curricula, teacher training development, regional examination standards, and digital classroom infrastructure.",
    responsibilities:
      "• Administer regional grade 8 & 12 standardized national exams\n• Allocate educational operational budgets across all woredas\n• Upgrade STEM laboratories & school digital connectivity",
    services_offered: [
      "Student Academic Transcript & Certificate Authentication",
      "Private School & Kindergarten Accreditation",
      "Teacher Placement & Professional Certification",
    ],
  },
];

function getDepartmentIcon(name, sector) {
  const n = (name || "").toLowerCase();
  const s = (sector || "").toLowerCase();
  if (n.includes("comm") || n.includes("affair")) return MessagesSquare;
  if (n.includes("agri") || n.includes("natural")) return Sprout;
  if (n.includes("trade") || n.includes("industry")) return Briefcase;
  if (n.includes("health") || s.includes("health")) return HeartPulse;
  if (n.includes("educat") || s.includes("educat")) return GraduationCap;
  return Building2;
}

const OfficesPage = () => {
  const [offices, setOffices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error] = useState("");

  useEffect(() => {
    let mounted = true;
    portalService
      .getOffices()
      .then((res) => {
        if (mounted) {
          if (Array.isArray(res) && res.length > 0) {
            // Preserve all active offices from MySQL and enrich matching ones with optional seed details
            const merged = res.map((remote) => {
              const remoteName = (remote.office_name || remote.name || "").toLowerCase();
              const seedMatch = SEED_OFFICES.find(
                (s) =>
                  s.id === remote.id ||
                  (remoteName &&
                    s.name.toLowerCase().includes(remoteName.slice(0, 12))),
              );
              return {
                ...(seedMatch || {}),
                ...remote,
                name: remote.office_name || remote.name || seedMatch?.name,
                sector: remote.sector_category || remote.sector || seedMatch?.sector || "Administrative Sector",
                location: remote.address || remote.location || seedMatch?.location,
              };
            });
            setOffices(merged);
          } else {
            setOffices(SEED_OFFICES);
          }
        }
      })
      .catch(() => {
        if (mounted) setOffices(SEED_OFFICES);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#FAFAFA] text-[#141517]">
        <PageHero
          title="Government Offices & Departments"
          subtitle="Directory of Hadiya Zone sector departments, physical locations, executive heads, and direct citizen contact points."
          backgroundImage="https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=2000&q=85"
        />

        <section className="mx-auto max-w-[1240px] px-4 py-12 sm:px-6">
          {error && (
            <div className="mb-6 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          {/* Enriched Office Cards Grid */}
          {loading ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-72 animate-pulse rounded-3xl bg-gray-200" />
              ))}
            </div>
          ) : offices.length === 0 ? (
            <div className="rounded-3xl border border-gray-200 bg-white p-14 text-center text-sm text-gray-500">
              No sector departments published yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-7 md:grid-cols-2 lg:grid-cols-3">
              {offices.map((office) => {
                const Icon = getDepartmentIcon(office.name || office.office_name, office.sector);

                return (
                  <Link
                    key={office.id}
                    to={`/offices/${office.slug || office.id}`}
                    className="group flex flex-col justify-between rounded-3xl border border-gray-200 bg-white p-7 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-[#971A28]/40 hover:shadow-xl"
                  >
                    <div>
                      {/* Department Icon Badge */}
                      <div className="mb-4 flex items-center">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#971A28]/10 text-[#971A28] transition-colors group-hover:bg-[#7E1420] group-hover:text-white shadow-inner">
                          <Icon size={22} />
                        </div>
                      </div>

                      <h3 className="mb-2 text-lg font-bold text-[#141517] leading-snug group-hover:text-[#971A28] transition-colors">
                        {office.name || office.office_name}
                      </h3>

                      <p className="mb-5 line-clamp-3 text-xs leading-relaxed text-gray-600">
                        {office.description || office.responsibilities}
                      </p>

                      {/* Structured Metadata Box */}
                      <div className="space-y-2.5 rounded-2xl bg-[#F9FAFB] p-3.5 text-xs text-gray-600 border border-gray-100 mb-6">
                        <div className="flex items-center gap-2">
                          <MapPin size={14} className="shrink-0 text-[#971A28]" />
                          <span className="truncate">{office.building_floor || office.location || office.address}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Phone size={14} className="shrink-0 text-[#971A28]" />
                          <span>{office.phone || "+251 46 555 2000"}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Clock size={14} className="shrink-0 text-[#971A28]" />
                          <span>{office.office_hours || "Mon – Fri: 8:30 AM – 5:30 PM"}</span>
                        </div>
                      </div>
                    </div>

                    {/* Open Profile Trigger */}
                    <div className="pt-4 border-t border-gray-100 flex items-center justify-end">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#971A28] group-hover:text-[#7E1420] transition group-hover:translate-x-1">
                        <span>Open Profile</span>
                        <ArrowRight size={13} />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </PageTransition>
  );
};

export default OfficesPage;
