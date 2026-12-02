// client/src/components/common/QrConfirmationSlip.jsx
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import QRCode from "qrcode";
import {
  CheckCircle2,
  Printer,
  ArrowRight,
  X,
  Calendar,
  Building2,
  ShieldCheck,
} from "lucide-react";

import { toEthiopianDate } from "../../utils/ethiopianCalendar";

export default function QrConfirmationSlip({ slip, onClose }) {
  const [qrDataUrl, setQrDataUrl] = useState("");

  const primaryCode =
    slip?.referenceCode || slip?.appointmentCode || slip?.confirmationCode || "";

  useEffect(() => {
    if (!primaryCode) return;
    let active = true;
    const verifyUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/verify/${primaryCode}`
        : `https://hadiyazone.gov.et/verify/${primaryCode}`;
    const payload = slip?.qrVerificationHash
      ? `${verifyUrl}?hash=${slip.qrVerificationHash}`
      : verifyUrl;

    QRCode.toDataURL(payload, {
      width: 196,
      margin: 1,
      color: { dark: "#141517", light: "#FFFFFF" },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });

    return () => {
      active = false;
    };
  }, [primaryCode, slip?.qrVerificationHash]);

  if (!slip) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 print:static print:bg-white print:p-0"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-2xl print:max-w-full print:border print:shadow-none"
      >
        {/* Clean Confirmation Header */}
        <div className="flex items-start justify-between gap-4 border-b border-stone-200 bg-white px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 size={22} />
            </span>
            <div>
              <h3 className="text-base font-bold text-stone-900">
                Digital Confirmation &amp; Office Pass
              </h3>
              <p className="text-xs text-stone-500">Hadiya Zone Administration</p>
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 print:hidden cursor-pointer"
              aria-label="Close receipt"
            >
              <X size={18} />
            </button>
          )}
        </div>

        <div className="space-y-5 p-6">
          {/* Code + QR Matrix Row */}
          <div className="flex flex-col items-center gap-4 rounded-2xl border border-stone-200 bg-[#FAF8F5] p-4 sm:flex-row">
            <div className="flex h-36 w-36 shrink-0 items-center justify-center rounded-2xl border border-stone-200 bg-white p-2 shadow-2xs">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR pass for ${primaryCode}`}
                  className="h-full w-full object-contain"
                />
              ) : (
                <ShieldCheck size={40} className="text-[#971A28]" />
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-2 text-center sm:text-left">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                  Primary Tracking Code
                </p>
                <p className="mt-0.5 font-mono text-xl font-black tracking-wide text-[#971A28]">
                  {primaryCode}
                </p>
              </div>

              {(slip.appointmentCode || slip.confirmationCode) &&
                slip.referenceCode &&
                slip.appointmentCode !== slip.referenceCode && (
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                      Reserved Office Pass Code
                    </p>
                    <p className="font-mono text-sm font-extrabold text-stone-900">
                      {slip.appointmentCode || slip.confirmationCode}
                    </p>
                  </div>
                )}

              {slip.qrVerificationHash && (
                <p className="font-mono text-[10px] text-stone-500 break-all">
                  Verification Seal: {slip.qrVerificationHash}
                </p>
              )}
            </div>
          </div>

          {/* Metadata Breakdown */}
          <div className="space-y-2.5 rounded-2xl border border-stone-200 bg-white p-4 text-xs">
            <div className="flex justify-between gap-3 border-b border-stone-100 pb-2">
              <span className="font-semibold text-stone-500">Service / Purpose</span>
              <span className="font-bold text-right text-[#141517]">
                {slip.serviceTitle || slip.title || "Citizen E-Service"}
              </span>
            </div>

            {slip.applicantName && (
              <div className="flex justify-between gap-3 border-b border-stone-100 pb-2">
                <span className="font-semibold text-stone-500">Applicant Name</span>
                <span className="font-bold text-right text-[#141517]">
                  {slip.applicantName}
                </span>
              </div>
            )}

            {slip.officeName && (
              <div className="flex justify-between gap-3 border-b border-stone-100 pb-2">
                <span className="inline-flex items-center gap-1 font-semibold text-stone-500">
                  <Building2 size={12} /> Target Desk
                </span>
                <span className="font-bold text-right text-[#141517]">
                  {slip.officeName}
                </span>
              </div>
            )}

            {(slip.appointmentDate || slip.date) && (
              <div className="flex justify-between gap-3 border-b border-stone-100 pb-2">
                <span className="inline-flex items-center gap-1 font-semibold text-stone-500">
                  <Calendar size={12} /> Office Visit Slot
                </span>
                <span className="font-bold text-right text-emerald-700">
                  {String(slip.appointmentDate || slip.date).slice(0, 10)} •{" "}
                  {slip.timeSlot}
                  {toEthiopianDate(slip.appointmentDate || slip.date)?.ecFormatted && (
                    <span className="block text-[10px] font-semibold text-[#971A28]">
                      {toEthiopianDate(slip.appointmentDate || slip.date).ecFormatted}
                    </span>
                  )}
                </span>
              </div>
            )}

            <div className="flex justify-between gap-3">
              <span className="font-semibold text-stone-500">Current Status</span>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-amber-900">
                {slip.status || "SUBMITTED"}
              </span>
            </div>
          </div>

          <p className="text-[11px] leading-relaxed text-stone-500">
            Save or print this confirmation slip. Present this QR pass at the
            responsible Hadiya Zone office desk in Hosaena, or verify its authenticity
            anytime via <span className="font-mono text-stone-700">/verify/{primaryCode}</span>.
          </p>

          {/* Footer Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-3 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-bold text-[#141517] hover:bg-stone-50 cursor-pointer"
            >
              <Printer size={14} />
              <span>Print Receipt / Pass</span>
            </button>

            <div className="flex items-center gap-2">
              <Link
                to={`/verify/${primaryCode}`}
                onClick={onClose}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition"
              >
                <ShieldCheck size={13} />
                <span>Verify Seal</span>
              </Link>

              <Link
                to={`/track/${primaryCode}`}
                onClick={onClose}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#971A28] px-4 py-2 text-xs font-bold text-white hover:bg-[#7E1420] transition"
              >
                <span>Track Live Status</span>
                <ArrowRight size={13} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
