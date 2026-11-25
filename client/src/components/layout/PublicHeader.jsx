import React, { useState } from "react";
import { Landmark, Globe, Search, Menu, X } from "lucide-react";
import { getMediaUrl } from "../../services/api";

/**
 * Frontend File 4 of 7 — Shared Frontend Core (`client/src/components/layout/PublicHeader.jsx`)
 * Public Website Sticky Header & Top Utility Bar (`PublicHeader.jsx`)
 * Dynamically displays the Portal Name & Official Logo from MySQL `portal_settings`
 * and includes the "Initiatives" navigation item across Desktop, Tablet, and Mobile.
 */
export function PublicHeader({
  activePage = "home",
  onNavigate = () => {},
  onOpenAdmin = () => {},
  portalSettings = {},
  language = "English",
  onLanguageChange = () => {},
  isCompactNav = false,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems = [
    { id: "home", label: "Home" },
    { id: "about", label: "About Us" },
    { id: "initiatives", label: "Initiatives" },
    { id: "news", label: "News" },
    { id: "offices", label: "Government Offices" },
    { id: "services", label: "Public Services" },
    { id: "tourism", label: "Tourism" },
    { id: "events", label: "Events" },
    { id: "documents", label: "Documents" },
    { id: "gallery", label: "Gallery" },
    { id: "contact", label: "Contact" },
  ];

  const portalName =
    portalSettings?.portal_name ||
    portalSettings?.siteName ||
    "Hadiya Zone Administration — Official Information Website";

  const logoUrl = portalSettings?.logo_url || portalSettings?.logoUrl || "";

  const handleNavClick = (pageId) => {
    onNavigate(pageId);
    setMobileMenuOpen(false);
  };

  return (
    <>
      {/* Top Utility Bar */}
      <div className="bg-[#0e0e11] text-zinc-300 border-b border-zinc-800 px-4 sm:px-8 py-2 text-xs">
        <div className="max-w-[1380px] mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Landmark className="w-3.5 h-3.5 text-[#E89C30] shrink-0" />
            <span className="font-bold tracking-wide text-white truncate">
              {portalName}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-1">
              <Globe className="w-3.5 h-3.5 text-[#E89C30]" />
              <select
                value={language}
                onChange={(e) => onLanguageChange(e.target.value)}
                className="bg-transparent text-xs font-bold text-zinc-200 focus:outline-none cursor-pointer"
              >
                <option value="English" className="bg-[#141416]">
                  English
                </option>
                <option value="Hadiyyisa" className="bg-[#141416]">
                  Hadiyyisa
                </option>
                <option value="Amharic" className="bg-[#141416]">
                  አማርኛ
                </option>
              </select>
            </div>

            <button
              type="button"
              onClick={onOpenAdmin}
              className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[#E89C30] font-extrabold text-[11px] cursor-pointer transition-colors"
            >
              LOG IN
            </button>
          </div>
        </div>
      </div>

      {/* Main Sticky Navigation Bar */}
      <header className="bg-[#141416] text-white sticky top-0 z-40 border-b border-zinc-800 shadow-md">
        <div className="max-w-[1380px] mx-auto px-3.5 sm:px-8 min-h-[76px] py-2 flex items-center justify-between gap-2 sm:gap-3">
          {/* Official Emblem & Brand */}
          <button
            type="button"
            onClick={() => handleNavClick("home")}
            className="flex items-center gap-2.5 sm:gap-3 text-left cursor-pointer min-w-0"
          >
            <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-zinc-900 flex items-center justify-center text-white font-black overflow-hidden shrink-0 shadow-xl border-2 border-zinc-700/80 p-1">
              {logoUrl ? (
                <img
                  src={getMediaUrl(logoUrl)}
                  alt="Hadiya Zone Emblem"
                  className="w-full h-full object-contain"
                />
              ) : (
                <Landmark className="w-6 h-6 sm:w-8 sm:h-8 text-zinc-300" />
              )}
            </div>
            <div className="min-w-0">
              <span className="font-extrabold text-sm sm:text-base tracking-wide uppercase block text-white truncate">
                Hadiya Zone
              </span>
              <span className="text-[10px] sm:text-[11px] text-[#E89C30] font-extrabold uppercase tracking-widest block truncate">
                Administration
              </span>
            </div>
          </button>

          {/* Desktop Navigation vs Compact Mobile/Tablet Menu */}
          {!isCompactNav ? (
            <nav className="hidden xl:flex items-center gap-0.5 flex-wrap justify-end">
              {navItems.map((nav) => (
                <button
                  type="button"
                  key={nav.id}
                  onClick={() => handleNavClick(nav.id)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap transition-colors cursor-pointer ${
                    activePage === nav.id
                      ? "bg-[#E89C30] text-[#141416]"
                      : "text-zinc-200 hover:bg-zinc-800 hover:text-white"
                  }`}
                >
                  {nav.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => handleNavClick("search")}
                className="p-2 rounded-xl text-zinc-200 hover:text-[#E89C30] cursor-pointer ml-1"
                aria-label="Search Website"
              >
                <Search className="w-4 h-4" />
              </button>
            </nav>
          ) : null}

          {/* Mobile/Tablet Menu Triggers */}
          <div
            className={`${isCompactNav ? "flex" : "flex xl:hidden"} items-center gap-2 shrink-0`}
          >
            <button
              type="button"
              onClick={() => handleNavClick("search")}
              className="p-2 rounded-xl bg-zinc-800 text-[#E89C30] cursor-pointer"
              aria-label="Search"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-xl bg-zinc-800 text-white hover:text-[#E89C30] cursor-pointer"
              aria-label="Toggle Menu"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>

        {/* Collapsible Mobile/Tablet Drawer */}
        {mobileMenuOpen && (
          <div className="bg-[#141416] border-t border-zinc-800 px-4 py-3 grid grid-cols-2 gap-1.5">
            {navItems.map((nav) => (
              <button
                type="button"
                key={nav.id}
                onClick={() => handleNavClick(nav.id)}
                className={`px-3 py-2 rounded-xl text-left text-xs font-extrabold cursor-pointer ${
                  activePage === nav.id
                    ? "bg-[#E89C30] text-[#141416]"
                    : "bg-zinc-900 text-zinc-200 hover:bg-zinc-800"
                }`}
              >
                {nav.label}
              </button>
            ))}
          </div>
        )}
      </header>
    </>
  );
}

// ============================================================================
// STANDALONE PREVIEW HARNESS FOR CANVAS
// ============================================================================
export default function App() {
  const [page, setPage] = useState("initiatives");
  const [lang, setLang] = useState("English");

  return (
    <div className="min-h-screen bg-[#FAFAFA] font-sans">
      <PublicHeader
        activePage={page}
        onNavigate={setPage}
        language={lang}
        onLanguageChange={setLang}
      />
      <div className="max-w-4xl mx-auto p-8">
        <div className="bg-white rounded-3xl border border-zinc-200 p-6 shadow-xs space-y-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#B4232D] block">
            Frontend File 4 • Ready for VS Code
          </span>
          <h1 className="text-xl font-extrabold text-[#141416]">
            client/src/components/layout/PublicHeader.jsx
          </h1>
          <p className="text-xs text-zinc-600">
            Active Page Selected:{" "}
            <strong className="text-[#E89C30] uppercase">{page}</strong> •
            Language: <strong>{lang}</strong>
          </p>
        </div>
      </div>
    </div>
  );
}
