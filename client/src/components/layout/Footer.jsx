// client/src/components/layout/Footer.jsx
import React from "react";
import { Link } from "react-router-dom";
import { Landmark, MapPin, Phone, Mail } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import { usePortalData } from "../../context/PortalDataContext";
import { getCurrentEcYearLabel } from "../../utils/ethiopianCalendar";

const SOCIAL_ICON_DEFS = [
  {
    key: "facebook_url",
    label: "Facebook",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
        <path d="M13.5 9H16V6h-2.5C11.57 6 10 7.57 10 9.5V11H8v3h2v7h3v-7h2.5l.5-3H13V9.5c0-.28.22-.5.5-.5Z" />
      </svg>
    ),
  },
  {
    key: "x_url",
    label: "X",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
      </svg>
    ),
  },
  {
    key: "youtube_url",
    label: "YouTube",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
        <path d="M21.58 7.19a2.51 2.51 0 0 0-1.77-1.78C18.25 5 12 5 12 5s-6.25 0-7.81.41a2.51 2.51 0 0 0-1.77 1.78C2 8.76 2 12 2 12s0 3.24.42 4.81a2.51 2.51 0 0 0 1.77 1.78C5.75 19 12 19 12 19s6.25 0 7.81-.41a2.51 2.51 0 0 0 1.77-1.78C22 15.24 22 12 22 12s0-3.24-.42-4.81ZM10 15V9l5.2 3-5.2 3Z" />
      </svg>
    ),
  },
  {
    key: "telegram_url",
    label: "Telegram",
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4" aria-hidden="true">
        <path d="M21.2 4.4 2.9 11.5c-1.2.5-1.2 1.2-.2 1.5l4.7 1.5 10.9-6.9c.5-.3 1-.1.6.2l-8.8 8-.3 4.8c.5 0 .7-.2 1-.5l2.4-2.3 5 3.7c.9.5 1.6.2 1.8-.9l3.3-15.4c.3-1.3-.5-1.9-1.4-1.5Z" />
      </svg>
    ),
  },
];

const Footer = () => {
  const { t, apiLang } = useLanguage();
  const { data } = usePortalData();
  const settings = data?.settings || {};
  const offices = Array.isArray(data?.offices) ? data.offices : [];

  const contactAddress =
    settings?.contact_address ||
    "Hosaena City, Hadiya Zone, Central Ethiopia Regional State";
  const contactPhone = settings?.contact_phone || "+251 46 555 2000";
  const secondaryPhone = settings?.secondary_phone || "";
  const contactEmail = settings?.contact_email || "info@hadiyazone.gov.et";
  const portalName =
    settings?.portal_name || "Hadiya Zone Administration";
  const portalDesc =
    settings?.portal_description ||
    "Follow official Hadiya Zone Administration channels for verified announcements.";

  const dynamicOffices = offices.map((o) => ({
    label: o.office_name || o.name,
    to: `/offices/${o.slug || o.id}`,
  }));

  const half = Math.ceil(dynamicOffices.length / 2);
  const leftList = dynamicOffices.slice(0, half);
  const rightList = dynamicOffices.slice(half);

  const configuredSocials = SOCIAL_ICON_DEFS.map((item) => ({
    ...item,
    href: settings?.[item.key] ? String(settings[item.key]).trim() : "",
  })).filter((item) => /^https?:\/\//i.test(item.href));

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
              <h3 className="text-base font-medium text-white">
                {t("footerContacts", "Our Contacts")}
              </h3>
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
            <h3 className="mb-4 text-base font-medium text-white">
              {t("footerOffices", "Offices")}
            </h3>
            {dynamicOffices.length > 0 ? (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <ul className="space-y-2 text-sm text-stone-300 font-normal">
                  {leftList.map((office) => (
                    <li key={office.to + office.label}>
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
                    <li key={office.to + office.label}>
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
            ) : (
              <p className="text-sm text-stone-400">
                <Link to="/offices" className="text-[#E5A124] hover:underline">
                  {t("allGovOffices", "Browse Government Offices Directory")}
                </Link>
              </p>
            )}
          </div>

          {/* Official Channels */}
          <div className="md:col-span-3">
            <h3 className="mb-4 text-base font-medium text-white">
              {t("footerChannels", "Official Channels")}
            </h3>
            <p className="mb-4 text-sm leading-relaxed text-stone-300 font-normal">
              {portalDesc}
            </p>
            {configuredSocials.length > 0 ? (
              <div className="flex flex-wrap gap-2.5">
                {configuredSocials.map((item) => (
                  <a
                    key={item.key}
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
            ) : (
              <div className="flex flex-wrap gap-2">
                <Link
                  to="/contact"
                  className="inline-flex items-center gap-2 rounded-full border border-[#E5A124]/60 px-4 py-2 text-xs font-medium text-[#E5A124] transition hover:bg-[#971A28] hover:text-white hover:border-[#E5A124]"
                >
                  <Mail size={14} />
                  <span>{t("contactFormBtn", "Contact Form")}</span>
                </Link>
                <Link
                  to="/track"
                  className="inline-flex items-center gap-2 rounded-full border border-stone-600 px-4 py-2 text-xs font-medium text-stone-200 transition hover:border-[#E5A124] hover:text-[#E5A124]"
                >
                  <span>{t("navTrack", "Track Status")}</span>
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Legal Bar */}
      <div className="border-t border-stone-700 bg-[#121417]">
        <div className="mx-auto flex max-w-[1240px] flex-col items-center justify-between gap-3 px-4 py-4 text-xs text-stone-300 sm:flex-row sm:px-6 font-normal">
          <span>
            © {getCurrentEcYearLabel(apiLang)} {portalName}. All Rights Reserved.
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/about" className="hover:text-[#E5A124]">
              {t("navAbout", "About Us")}
            </Link>
            <Link to="/woredas" className="hover:text-[#E5A124]">
              {t("navWoredas", "Woredas")}
            </Link>
            <Link to="/services" className="hover:text-[#E5A124]">
              {t("navServices", "Public Services")}
            </Link>
            <Link to="/track" className="hover:text-[#E5A124]">
              {t("navTrack", "Track Status")}
            </Link>
            <Link to="/verify" className="hover:text-[#E5A124]">
              Verify QR Seal
            </Link>
            <Link to="/privacy" className="hover:text-[#E5A124]">
              {t("footerPrivacy", "Privacy & Accessibility")}
            </Link>
            <Link to="/contact" className="hover:text-[#E5A124]">
              {t("navContact", "Contact")}
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
