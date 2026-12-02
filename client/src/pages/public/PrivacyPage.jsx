import React from "react";
import { ShieldCheck, FileCheck2, Accessibility, Mail } from "lucide-react";
import { Link } from "react-router-dom";
import PageHero from "../../components/common/PageHero";
import { PageTransition } from "../../components/common/MotionPrimitives";
import { useLanguage } from "../../context/LanguageContext";

export default function PrivacyPage() {
  const { t } = useLanguage();

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#FAFAFA] text-[#141517]">
        <PageHero
          title={t("privacyTitle")}
          subtitle={t("privacySubtitle")}
          backgroundImage="/images/lake-boyo-highlands.webp"
        />

        <section className="mx-auto max-w-[1000px] px-4 py-12 sm:px-6 space-y-6">
          <div className="rounded-3xl border border-stone-200 bg-white p-7 shadow-xs space-y-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FFF1F2] text-[#971A28]">
                <ShieldCheck size={20} />
              </span>
              <h2 className="text-xl font-bold text-[#141517]">
                Citizen Inquiry &amp; Feedback Privacy
              </h2>
            </div>
            <p className="text-sm sm:text-base leading-relaxed text-stone-700">
              Citizens may submit inquiries, suggestions, and service complaints
              anonymously or provide optional phone/email contact details solely
              for receiving an official follow-up from Hadiya Zone
              Administration. Contact details are never published publicly or
              shared with unauthorized parties.
            </p>
          </div>

          <div className="rounded-3xl border border-stone-200 bg-white p-7 shadow-xs space-y-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-50 text-[#B45309]">
                <FileCheck2 size={20} />
              </span>
              <h2 className="text-xl font-bold text-[#141517]">
                Verified Public Information Policy
              </h2>
            </div>
            <p className="text-sm sm:text-base leading-relaxed text-stone-700">
              All public news dispatches, announcements, service checklists, and
              downloadable documents published on this portal pass through an
              editorial verification and approval workflow prior to public
              display.
            </p>
          </div>

          <div className="rounded-3xl border border-stone-200 bg-white p-7 shadow-xs space-y-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                <Accessibility size={20} />
              </span>
              <h2 className="text-xl font-bold text-[#141517]">
                Accessibility &amp; Multilingual Commitment
              </h2>
            </div>
            <p className="text-sm sm:text-base leading-relaxed text-stone-700">
              This portal supports responsive mobile, tablet, and desktop
              navigation, clear contrast ratios, keyboard navigation, and
              language switching across English, Amharic (አማርኛ), and Hadiyyisa.
              If you experience any accessibility barrier, please notify the ICT
              Directorate or Zone Communication Affairs Office.
            </p>
            <div className="pt-2">
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 rounded-full bg-[#971A28] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#7E1420] transition"
              >
                <Mail size={14} />
                <span>{t("contactFormBtn")}</span>
              </Link>
            </div>
          </div>
        </section>
      </div>
    </PageTransition>
  );
}
