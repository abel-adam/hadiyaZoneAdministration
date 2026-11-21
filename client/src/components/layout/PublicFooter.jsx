import React from "react";
import { Landmark, MapPin, Phone, Mail } from "lucide-react";
import { getMediaUrl } from "../../services/api";

/**
 * Frontend File 5 of 7 — Shared Frontend Core (`client/src/components/layout/PublicFooter.jsx`)
 * Public Website Multi-Column Government Footer (`PublicFooter.jsx`)
 * Dynamically displays contact details from MySQL `portal_settings` and active `departments`.
 */
export function PublicFooter({
  onNavigate = () => {},
  portalSettings = {},
  offices = [],
}) {
  const address =
    portalSettings?.contact_address ||
    portalSettings?.hqAddress ||
    "Main Administration Plaza, Hosaena, Central Ethiopia Regional State";

  const phone =
    portalSettings?.contact_phone ||
    portalSettings?.officialPhone ||
    "+251 46 555 2000";

  const secondaryPhone =
    portalSettings?.secondary_phone ||
    portalSettings?.secondaryPhone ||
    "+251 46 555 2101";

  const email =
    portalSettings?.contact_email ||
    portalSettings?.officialEmail ||
    "info@hadiyazone.gov.et";

  const defaultOffices = [
    "Chief Administrator Office",
    "Agriculture & Natural Resources",
    "Trade & Market Development",
    "Education Department",
    "Health Department",
    "Revenues Authority Office",
    "Culture & Tourism Office",
    "Construction & Urban Dev’t",
    "Public Service & HR Office",
    "Government Communication Office",
  ];

  const officeLinks =
    Array.isArray(offices) && offices.length > 0
      ? offices.slice(0, 10).map((o) => o.office_name || o.name)
      : defaultOffices;

  return (
    <footer className="bg-[#141416] text-zinc-300 border-t border-zinc-800 mt-auto">
      <div className="max-w-[1380px] mx-auto px-5 sm:px-8 py-12 lg:py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
        {/* Column 1: Our Contacts */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-full bg-zinc-900 flex items-center justify-center text-white overflow-hidden shadow-lg shrink-0 border border-zinc-700/80">
              {portalSettings?.logo_url ? (
                <img
                  src={getMediaUrl(portalSettings.logo_url)}
                  alt="Hadiya Zone Emblem"
                  className="w-full h-full object-contain p-1"
                />
              ) : (
                <Landmark className="w-7 h-7 text-zinc-300" />
              )}
            </div>
            <span className="text-lg font-extrabold text-white">
              Our Contacts
            </span>
          </div>
          <div className="space-y-2 text-sm text-zinc-400">
            <p className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-[#E89C30] shrink-0 mt-1" />
              <span>{address}</span>
            </p>
            <p className="flex items-center gap-2.5">
              <Phone className="w-4 h-4 text-[#E89C30] shrink-0" />
              <span>
                {phone}
                {secondaryPhone ? ` / ${secondaryPhone}` : ""}
              </span>
            </p>
            <p className="flex items-center gap-2.5">
              <Mail className="w-4 h-4 text-[#E89C30] shrink-0" />
              <span>{email}</span>
            </p>
          </div>
        </div>

        {/* Column 2 & 3: Sector Offices */}
        <div className="lg:col-span-5 space-y-3">
          <h4 className="text-lg font-extrabold text-white">Offices</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-zinc-400">
            {officeLinks.map((offName, idx) => (
              <button
                type="button"
                key={idx}
                onClick={() => onNavigate("offices")}
                className="text-left hover:text-[#E89C30] transition-colors cursor-pointer truncate"
              >
                {offName}
              </button>
            ))}
          </div>
        </div>

        {/* Column 4: Quick Portal Links & Socials */}
        <div className="lg:col-span-3 space-y-3">
          <h4 className="text-lg font-extrabold text-white">
            Official Channels
          </h4>
          <p className="text-sm text-zinc-400">
            Follow official Hadiya Zone Administration channels for verified
            announcements and corridor development updates.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {["Facebook", "X", "YouTube", "Telegram"].map((soc) => (
              <span
                key={soc}
                className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs font-bold text-[#E89C30]"
              >
                {soc}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Legal & Navigation Strip */}
      <div className="border-t border-zinc-800/80 px-4 sm:px-8 py-4 text-xs text-zinc-500">
        <div className="max-w-[1380px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <span>© 2026 Hadiya Zone Administration. All Rights Reserved.</span>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate("about")}
              className="hover:text-white cursor-pointer"
            >
              About Us
            </button>
            <button
              type="button"
              onClick={() => onNavigate("initiatives")}
              className="hover:text-white cursor-pointer"
            >
              Initiatives
            </button>
            <button
              type="button"
              onClick={() => onNavigate("services")}
              className="hover:text-white cursor-pointer"
            >
              Public Services
            </button>
            <button
              type="button"
              onClick={() => onNavigate("privacy")}
              className="hover:text-white cursor-pointer"
            >
              Privacy & Accessibility
            </button>
            <button
              type="button"
              onClick={() => onNavigate("contact")}
              className="hover:text-white cursor-pointer"
            >
              Contact
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}

// ============================================================================
// STANDALONE PREVIEW HARNESS FOR CANVAS
// ============================================================================
export default function App() {
  return (
    <div className="min-h-screen bg-[#FAFAFA] flex flex-col justify-between font-sans">
      <div className="max-w-4xl mx-auto p-8 w-full">
        <div className="bg-white rounded-3xl border border-zinc-200 p-6 shadow-xs space-y-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#B4232D] block">
            Frontend File 5 • Ready for VS Code
          </span>
          <h1 className="text-xl font-extrabold text-[#141416]">
            client/src/components/layout/PublicFooter.jsx
          </h1>
          <p className="text-xs text-zinc-600">
            Connected dynamically to `portal_settings` and `departments`.
          </p>
        </div>
      </div>
      <PublicFooter />
    </div>
  );
}
