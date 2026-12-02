// client/src/pages/public/VerifyDocumentPage.jsx
import React, { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  ShieldCheck,
  ShieldAlert,
  Search,
  CheckCircle2,
  Building2,
  FileText,
  ArrowRight,
  Loader2,
  Hash,
} from "lucide-react";
import QRCode from "qrcode";
import PageHero from "../../components/common/PageHero";
import DualDateBadge from "../../components/common/DualDateBadge";
import { PageTransition } from "../../components/common/MotionPrimitives";
import portalService from "../../services/portalService";

export default function VerifyDocumentPage() {
  const { code: paramCode } = useParams();
  const navigate = useNavigate();

  const [inputCode, setInputCode] = useState(paramCode || "");
  const [result, setResult] = useState(null);
  const [recentRegistry, setRecentRegistry] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [qrUrl, setQrUrl] = useState("");

  useEffect(() => {
    portalService
      .getVerifiedDocuments()
      .then((list) => setRecentRegistry(Array.isArray(list) ? list : []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const clean = (paramCode || "").trim();
    setInputCode(clean);
    if (!clean) {
      setResult(null);
      setError("");
      return;
    }

    let active = true;
    setLoading(true);
    setError("");
    portalService
      .verifyDocument(clean)
      .then((res) => {
        if (!active) return;
        const data = res?.data || res;
        setResult(data);
        const verifyLink =
          typeof window !== "undefined"
            ? `${window.location.origin}/verify/${data.verificationCode}`
            : `https://hadiyazone.gov.et/verify/${data.verificationCode}`;
        QRCode.toDataURL(`${verifyLink}?hash=${data.documentHash}`, {
          width: 150,
          margin: 1,
        })
          .then((u) => active && setQrUrl(u))
          .catch(() => {});
      })
      .catch((err) => {
        if (!active) return;
        setResult(null);
        setError(
          err?.response?.data?.message ||
            "Document verification code not found in the Hadiya Zone Digital Vault.",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [paramCode]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = inputCode.trim().toUpperCase();
    if (!trimmed) return;
    navigate(`/verify/${encodeURIComponent(trimmed)}`);
  };

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#FAFAFA] text-[#141517]">
        <PageHero
          title="Official Document Authenticity Vault"
          subtitle="Verify Hadiya Zone public directives, tender award notices, service slips, and appointment QR seals instantaneously."
          backgroundImage="/images/lake-boyo-highlands.webp"
        />

        <section className="mx-auto max-w-[980px] px-4 py-10 sm:px-6 space-y-8">
          <form
            onSubmit={handleSubmit}
            className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm space-y-4"
          >
            <label className="block text-xs font-extrabold uppercase tracking-wider text-stone-700">
              Enter Document Verification Code, Reference Code, or SHA-256 Seal Hash
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search
                  size={17}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400"
                />
                <input
                  type="text"
                  value={inputCode}
                  onChange={(e) => setInputCode(e.target.value)}
                  placeholder="e.g., HZ-VER-DOC-0022, HZ-VER-ANN-0020, HZ-APT-..., or 24-char seal"
                  className="w-full rounded-xl border border-stone-300 py-3 pl-10 pr-4 font-mono text-sm focus:border-[#971A28] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#971A28] px-6 py-3 text-sm font-bold text-white hover:bg-[#7E1420] transition cursor-pointer disabled:opacity-60"
              >
                {loading ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
                <span>Verify Authenticity</span>
              </button>
            </div>
          </form>

          {error && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 flex items-start gap-3 text-rose-800">
              <ShieldAlert size={22} className="shrink-0 mt-0.5 text-rose-600" />
              <div>
                <h3 className="text-sm font-extrabold">Verification Failed — Unrecognized Seal</h3>
                <p className="text-xs mt-1">{error}</p>
              </div>
            </div>
          )}

          {result && (
            <div
              className={`rounded-3xl border p-6 sm:p-8 shadow-sm space-y-5 ${
                result.authentic
                  ? "border-emerald-300 bg-white"
                  : "border-amber-300 bg-amber-50/40"
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-200 pb-5">
                <div className="flex items-start gap-3.5">
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${
                      result.authentic
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {result.authentic ? <CheckCircle2 size={26} /> : <ShieldAlert size={26} />}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider ${
                          result.authentic
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {result.authentic ? "Verified Authentic Official Record" : `Seal ${result.status}`}
                      </span>
                      <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-bold text-stone-700">
                        {result.entityType}
                      </span>
                    </div>
                    <h2 className="mt-2 text-xl font-extrabold text-[#141517]">
                      {result.title}
                    </h2>
                  </div>
                </div>

                {qrUrl && (
                  <div className="shrink-0 rounded-2xl border border-stone-200 bg-white p-2 shadow-2xs self-start">
                    <img src={qrUrl} alt="Document QR Seal" className="h-24 w-24 object-contain" />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
                <div className="rounded-2xl bg-[#FAF8F5] border border-stone-200 p-4 space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                    Vault Verification Code &amp; Reference
                  </span>
                  <p className="font-mono text-sm font-black text-[#971A28]">
                    {result.verificationCode}
                  </p>
                  {result.referenceCode && (
                    <p className="font-mono text-stone-600">Ref: {result.referenceCode}</p>
                  )}
                </div>

                <div className="rounded-2xl bg-[#FAF8F5] border border-stone-200 p-4 space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 inline-flex items-center gap-1">
                    <Hash size={11} /> Cryptographic Seal Digest
                  </span>
                  <p className="font-mono text-sm font-bold text-stone-900 break-all">
                    {result.documentHash}
                  </p>
                </div>

                <div className="rounded-2xl bg-[#FAF8F5] border border-stone-200 p-4 space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 inline-flex items-center gap-1">
                    <Building2 size={11} /> Issuing Authority
                  </span>
                  <p className="font-bold text-stone-900">{result.issuingOffice}</p>
                  <p className="text-stone-500">{result.issuingOfficeAddress}</p>
                </div>

                <div className="rounded-2xl bg-[#FAF8F5] border border-stone-200 p-4 space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                    Official Issuance &amp; Expiry (GC / EC)
                  </span>
                  <div>
                    <DualDateBadge date={result.issuedAt} label="Issued" compact />
                  </div>
                  {result.expiresAt && (
                    <div>
                      <DualDateBadge date={result.expiresAt} label="Deadline/Expiry" compact />
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-950 leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <strong>Verification Scope Notice:</strong>{" "}
                  {result.scopeNotice ||
                    "This check confirms that the recorded code and SHA-256 checksum were generated by the Hadiya Zone Portal. Stored Fayda FIN values are format-checked only and do not represent a live national Fayda biometric check or physical legal notarization."}
                </div>
                {result.referenceCode &&
                  /^(HZ-SRV-|HZ-JOB-|HZ-BID-|HZ-APT-|HZ-FDB-)/.test(result.referenceCode) && (
                    <Link
                      to={`/track?ticket=${encodeURIComponent(result.referenceCode)}`}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#971A28] px-4 py-2 text-xs font-bold text-white hover:bg-[#7E1420] transition"
                    >
                      <span>Track Live Status</span>
                      <ArrowRight size={13} />
                    </Link>
                  )}
              </div>
            </div>
          )}

          {/* Public Registry of Recently Sealed Official Notices & Documents */}
          {recentRegistry.length > 0 && (
            <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-base font-extrabold text-[#141517] flex items-center gap-2">
                  <FileText size={18} className="text-[#971A28]" />
                  <span>Public Verified Notices, Awards &amp; Official Documents</span>
                </h3>
                <span className="text-xs text-stone-500">Click any seal to verify</span>
              </div>

              <div className="divide-y divide-stone-100">
                {recentRegistry.slice(0, 10).map((item) => (
                  <div
                    key={item.verification_code}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#971A28]">
                          {item.verification_code}
                        </span>
                        <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-bold text-stone-600">
                          {item.entity_type}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-stone-900 truncate mt-0.5">
                        {item.title}
                      </p>
                      <DualDateBadge date={item.issued_at} compact className="mt-1" />
                    </div>
                    <Link
                      to={`/verify/${encodeURIComponent(item.verification_code)}`}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-bold text-stone-800 hover:border-[#971A28] hover:text-[#971A28] transition"
                    >
                      <span>Inspect Seal</span>
                      <ArrowRight size={13} />
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </PageTransition>
  );
}
