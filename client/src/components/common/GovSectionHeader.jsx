import React from "react";
import { Newspaper, Award, Building2, Camera, MapPin } from "lucide-react";

/**
 * Frontend File 3 of 7 — Shared Frontend Core (`client/src/components/common/GovSectionHeader.jsx`)
 * Reusable Two-Weight Government Section Header (`GovSectionHeader.jsx`)
 * Matches the Hadiya Zone visual identity (#141416 dark charcoal + #E89C30 warm gold).
 */
export function GovSectionHeader({
  icon: Icon,
  boldText,
  lightText,
  darkTheme = false,
  isMobile = false,
}) {
  return (
    <div className="flex items-center gap-2.5 sm:gap-3">
      <div
        className={`${
          isMobile ? "w-8 h-8 rounded-lg" : "w-10 h-10 rounded-xl"
        } bg-[#E89C30]/15 border border-[#E89C30]/40 flex items-center justify-center text-[#E89C30] shrink-0`}
      >
        {Icon && <Icon className={isMobile ? "w-4 h-4" : "w-5 h-5"} />}
      </div>
      <h2
        className={`${
          isMobile ? "text-lg" : "text-2xl sm:text-3xl"
        } tracking-tight leading-snug ${
          darkTheme ? "text-white" : "text-[#141416]"
        }`}
      >
        <span className="font-extrabold">{boldText}</span>{" "}
        {lightText && (
          <span
            className={`font-normal ${
              darkTheme ? "text-zinc-300" : "text-zinc-500"
            }`}
          >
            {lightText}
          </span>
        )}
      </h2>
    </div>
  );
}

// ============================================================================
// STANDALONE PREVIEW HARNESS (Lets you preview File 3 in Canvas)
// ============================================================================
export default function App() {
  return (
    <div className="min-h-screen bg-[#FAFAFA] p-6 sm:p-10 space-y-6 font-sans">
      <div className="max-w-3xl mx-auto bg-white rounded-3xl border border-zinc-200 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="border-b border-zinc-200 pb-4">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#B4232D] block">
            Frontend File 3 • Ready for VS Code
          </span>
          <h1 className="text-xl font-extrabold text-[#141416]">
            client/src/components/common/GovSectionHeader.jsx
          </h1>
        </div>

        <div className="space-y-5">
          <GovSectionHeader
            icon={Award}
            boldText="Administrator's"
            lightText="Message"
          />
          <GovSectionHeader
            icon={Newspaper}
            boldText="Latest"
            lightText="News"
          />
          <GovSectionHeader
            icon={Building2}
            boldText="Hadiya Zone"
            lightText="Offices"
          />
          <GovSectionHeader
            icon={Camera}
            boldText="Hadiya"
            lightText="Gallery"
          />
          <GovSectionHeader
            icon={MapPin}
            boldText="Hadiya"
            lightText="Location"
          />
        </div>
      </div>
    </div>
  );
}
