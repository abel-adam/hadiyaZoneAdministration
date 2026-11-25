// client/src/components/layout/Footer.jsx
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Landmark, MapPin, Phone, Mail } from "lucide-react";
import { portalService } from "../../services/portalService";

const FOOTER_OFFICES_LEFT = [
  "Chief Administrator Office",
  "Trade & Market Development",
  "Health Department",
  "Culture & Tourism Office",
  "Public Service & HR Office",
];

const FOOTER_OFFICES_RIGHT = [
  "Agriculture & Natural Resources",
  "Education Department",
  "Revenues Authority Office",
  "Construction & Urban Dev't",
  "Government Communication Office",
];

const SOCIAL_LINKS = [
  {
    label: "Facebook",
    href: "#",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
        <path d="M13.5 9H16V6h-2.5C11.57 6 10 7.57 10 9.5V11H8v3h2v7h3v-7h2.5l.5-3H13V9.5c0-.28.22-.5.5-.5Z" />
      </svg>
    ),
  },
  {
    label: "X",
    href: "#",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
      </svg>
    ),
  },
  {
    label: "YouTube",
    href: "#",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
        <path d="M21.58 7.19a2.51 2.51 0 0 0-1.77-1.78C18.25 5 12 5 12 5s-6.25 0-7.81.41a2.51 2.51 0 0 0-1.77 1.78C2 8.76 2 12 2 12s0 3.24.42 4.81a2.51 2.51 0 0 0 1.77 1.78C5.75 19 12 19 12 19s6.25 0 7.81-.41a2.51 2.51 0 0 0 1.77-1.78C22 15.24 22 12 22 12s0-3.24-.42-4.81ZM10 15V9l5.2 3-5.2 3Z" />
      </svg>
    ),
  },
  {
    label: "Telegram",
    href: "#",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
        <path d="M21.2 4.4 2.9 11.5c-1.2.5-1.2 1.2-.2 1.5l4.7 1.5 10.9-6.9c.5-.3 1-.1.6.2l-8.8 8-.3 4.8c.5 0 .7-.2 1-.5l2.4-2.3 5 3.7c.9.5 1.6.2 1.8-.9l3.3-15.4c.3-1.3-.5-1.9-1.4-1.5Z" />
      </svg>
    ),
  },
];

const Footer = () => {
  const [settings, setSettings] = useState({});
  const [offices, setOffices] = useState([]);

  useEffect(() => {
    let mounted = true;
    portalService
      .getHomeData()
      .then((data) => {
        if (!mounted || !data) return;
        if (data.settings) setSettings(data.settings);
        if (Array.isArray(data.offices)) setOffices(data.offices);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const contactAddress =
    settings?.contact_address ||
    "Hosaena City, Hadiya Zone, Central Ethiopia Regional State";
  const contactPhone = settings?.contact_phone || "+251 46 555 2000";
  const secondaryPhone = settings?.secondary_phone || "+251 46 555 2101";
  const contactEmail = settings?.contact_email || "info@hadiyazone.gov.et";
  const portalName =
    settings?.portal_name || "Hadiya Zone Administration";
  const portalDesc =
    settings?.portal_description ||
    "Follow official Hadiya Zone Administration channels for verified announcements.";

  const dynamicOffices = (() => {
    const dbNames =
      offices.length > 0
        ? offices.map((o) => ({
            label: o.office_name || o.name,
            to: `/offices/${o.slug || o.id}`,
          }))
        : [];
    const fallbackNames = [...FOOTER_OFFICES_LEFT, ...FOOTER_OFFICES_RIGHT].filter(
      (name) => {
        const lower = name.toLowerCase();
        // Exclude agriculture if it is inactive / deduplicate communication & trade cleanly
        if (lower.includes("agriculture")) return false;
        return !dbNames.some((db) => {
          const dbLower = db.label.toLowerCase();
          if (lower.includes("comm") && dbLower.includes("comm")) return true;
          return (
            dbLower.includes(lower.split(" ")[0]) ||
            lower.includes(dbLower.split(" ")[0])
          );
        });
      }
    );
    return [
      ...dbNames,
      ...fallbackNames.map((name) => ({ label: name, to: "/offices" })),
    ];
  })();

  const half = Math.ceil(dynamicOffices.length / 2);
  const leftList = dynamicOffices.slice(0, half);
  const rightList = dynamicOffices.slice(half);

  return (
    <footer className="bg-[#181B20] text-stone-200 border-t-2 border-[#E5A124]">
      <div className="mx-auto max-w-[1240px] px-4 py-14 sm:px-6">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          {/* Our Contacts */}
          <div className="md:col-span-4">
            <div className="mb-4 flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E5A124] text-[#141517]">
                <Landmark size={17} strokeWidth={2.2} />
              </div>
              <h3 className="text-base font-medium text-white">Our Contacts</h3>
            </div>
            <ul className="space-y-3 text-sm text-stone-300 font-normal">
              <li className="flex items-start gap-2.5">
                <MapPin size={16} className="mt-0.5 shrink-0 text-[#E5A124]" />
                <span>{contactAddress}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone size={16} className="shrink-0 text-[#E5A124]" />
                <span>
                  {contactPhone}
                  {secondaryPhone ? ` / ${secondaryPhone}` : ""}
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail size={16} className="shrink-0 text-[#E5A124]" />
                <span>{contactEmail}</span>
              </li>
            </ul>
          </div>

          {/* Offices */}
          <div className="md:col-span-5">
            <h3 className="mb-4 text-base font-medium text-white">Offices</h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <ul className="space-y-2 text-sm text-stone-300 font-normal">
                {leftList.map((office) => (
                  <li key={office.label}>
                    <Link
                      to={office.to}
                      className="transition hover:text-[#E5A124]"
                    >
                      {office.label}
                    </Link>
                  </li>
                ))}
              </ul>
              <ul className="space-y-2 text-sm text-stone-300 font-normal">
                {rightList.map((office) => (
                  <li key={office.label}>
                    <Link
                      to={office.to}
                      className="transition hover:text-[#E5A124]"
                    >
                      {office.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Social Links */}
          <div className="md:col-span-3">
            <h3 className="mb-4 text-base font-medium text-white">
              Official Channels
            </h3>
            <p className="mb-4 text-sm leading-relaxed text-stone-300 font-normal">
              {portalDesc}
            </p>
            <div className="flex flex-wrap gap-2.5">
              {SOCIAL_LINKS.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={item.label}
                  title={item.label}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E5A124] bg-[#971A28] text-white transition hover:bg-[#7E1420] hover:scale-105"
                >
                  {item.icon}
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Legal Bar */}
      <div className="border-t border-stone-700 bg-[#121417]">
        <div className="mx-auto flex max-w-[1240px] flex-col items-center justify-between gap-3 px-4 py-4 text-xs text-stone-300 sm:flex-row sm:px-6 font-normal">
          <span>
            © {new Date().getFullYear()} {portalName}. All Rights Reserved.
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/about" className="hover:text-[#E5A124]">
              About Us
            </Link>
            <Link to="/services" className="hover:text-[#E5A124]">
              Public Services
            </Link>
            <Link to="/documents" className="hover:text-[#E5A124]">
              Privacy &amp; Accessibility
            </Link>
            <Link to="/contact" className="hover:text-[#E5A124]">
              Contact
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
