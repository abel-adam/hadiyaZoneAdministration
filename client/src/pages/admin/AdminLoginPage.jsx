import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Landmark,
  Lock,
  Mail,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  ShieldCheck,
  Loader2,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { portalApi, getMediaUrl } from "../../services/api";

export default function AdminLoginPage({ onLoginSuccess, onBackToPublic }) {
  const { login } = useAuth();
  const navigate = useNavigate();

  // View state: 'LOGIN' | 'FORGOT_PASSWORD'
  const [view, setView] = useState("LOGIN");

  // Logo state
  const [logoUrl, setLogoUrl] = useState("");

  useEffect(() => {
    portalApi
      .getHomeData()
      .then((res) => {
        const s = res.data?.data?.settings || res.data?.data?.portalSettings;
        if (s?.logo_url) setLogoUrl(s.logo_url);
      })
      .catch(() => {});
  }, []);

  // Login form state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Forgot password state
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [recoveryNote, setRecoveryNote] = useState("");
  const [recoverySent, setRecoverySent] = useState(false);
  const [recoveryResponseMsg, setRecoveryResponseMsg] = useState("");
  const [recoveryLoading, setRecoveryLoading] = useState(false);

  const handleBackToPublic = () => {
    if (onBackToPublic) {
      onBackToPublic();
    } else {
      navigate("/");
    }
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Please enter both your official email/username and password.");
      return;
    }

    setLoading(true);
    try {
      // Backend authenticates credentials and returns the user's true role from MySQL
      const user = await login(email.trim(), password);
      if (onLoginSuccess) {
        onLoginSuccess(user);
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Invalid email or password. Please verify your credentials.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const identifierTrimmed = recoveryEmail.trim();
    if (!identifierTrimmed || identifierTrimmed.length < 3) {
      setError("Please enter your official email address or username.");
      return;
    }
    if (
      identifierTrimmed.includes("@") &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifierTrimmed)
    ) {
      setError("Please enter a valid official email address.");
      return;
    }

    setRecoveryLoading(true);
    try {
      const res = await portalApi.forgotPassword({
        email: identifierTrimmed,
        note: recoveryNote.trim(),
      });
      setRecoveryResponseMsg(
        res.data?.message ||
          "Password reset ticket queued for the ICT Super Administrator desk.",
      );
      setRecoverySent(true);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to process password reset request at this time.",
      );
    } finally {
      setRecoveryLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] flex flex-col justify-between relative overflow-hidden font-sans">
      {/* Unified Responsive Top Header Bar */}
      <header className="relative z-10 w-full bg-[#FFFDF9] border-b-2 border-[#653D34] shadow-xs">
        <div className="max-w-7xl w-full mx-auto px-3.5 sm:px-8 py-3.5 sm:py-5 min-h-[76px] sm:min-h-[92px] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
            <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-2xl bg-white flex items-center justify-center text-[#653D34] shadow-xs overflow-hidden border border-[#653D34]/25 p-1.5 shrink-0">
              {logoUrl ? (
                <img
                  src={getMediaUrl(logoUrl)}
                  alt="Official Emblem"
                  className="w-full h-full object-contain"
                  onError={() => setLogoUrl("")}
                />
              ) : (
                <Landmark className="w-6 h-6 sm:w-7 sm:h-7 text-[#653D34]" />
              )}
            </div>
            <div className="min-w-0">
              <span className="text-[#18191C] font-bold text-sm sm:text-lg md:text-xl tracking-tight block truncate">
                Hadiya Zone Administration
              </span>
              <span className="text-[#653D34] text-[11px] sm:text-sm font-medium block truncate">
                System Management &amp; Official Website Access
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleBackToPublic}
            className="shrink-0 inline-flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-medium text-white bg-[#653D34] hover:bg-[#7E1420] border border-[#653D34] px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-full transition cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#E5A124]" />
            <span className="sm:hidden">Website</span>
            <span className="hidden sm:inline">Back to Live Website</span>
          </button>
        </div>
      </header>

      {/* Center Card */}
      <div className="relative z-10 flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border-2 border-[#E5A124] overflow-hidden">
          {view === "LOGIN" ? (
            <div className="p-6 sm:p-8">
              {/* Prominent Official Emblem on Login Card */}
              <div className="w-20 h-20 sm:w-22 sm:h-22 mx-auto mb-4 rounded-2xl bg-[#181B20] flex items-center justify-center text-white shadow-xl overflow-hidden border-2 border-[#E5A124] p-2">
                {logoUrl ? (
                  <img
                    src={getMediaUrl(logoUrl)}
                    alt="Official Emblem"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <Landmark className="w-9 h-9 text-[#E5A124]" />
                )}
              </div>

              <div className="flex items-center justify-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#971A28] mb-2">
                <ShieldCheck className="w-3.5 h-3.5 text-[#B45309]" />
                Centralized Staff Authentication
              </div>

              <h1 className="text-2xl font-medium text-stone-900 tracking-tight text-center">
                Administrator Sign In
              </h1>
              <p className="text-xs text-[#525B65] mt-1.5 leading-relaxed text-center font-normal">
                Enter your official credentials. The system will verify your
                role and open your assigned workspace.
              </p>

              {error && (
                <div
                  className={`mt-4 p-3 rounded-xl border flex items-start gap-2.5 text-xs ${
                    error.includes("Too many failed") || error.includes("retry")
                      ? "bg-amber-50 border-amber-300 text-amber-900"
                      : "bg-rose-50 border-rose-200 text-rose-800"
                  }`}
                >
                  <AlertCircle
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      error.includes("Too many failed") || error.includes("retry")
                        ? "text-amber-600"
                        : "text-rose-600"
                    }`}
                  />
                  <span className="leading-relaxed font-normal">{error}</span>
                </div>
              )}

              <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-stone-700 uppercase tracking-wider mb-1.5">
                    Official Email or Username
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      autoComplete="username"
                      maxLength={150}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="e.g. superadmin@hadiyazone.gov.et"
                      className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#971A28]/35 focus:border-[#971A28] text-stone-900 font-normal transition"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-medium text-stone-700 uppercase tracking-wider">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setError("");
                        setRecoverySent(false);
                        setView("FORGOT_PASSWORD");
                      }}
                      className="text-xs font-medium text-[#971A28] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      maxLength={128}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-10 pr-10 py-2.5 text-sm bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#971A28]/35 focus:border-[#971A28] text-stone-900 font-normal transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                      aria-label="Toggle password visibility"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 px-4 rounded-xl bg-[#971A28] hover:bg-[#7E1420] text-white font-semibold text-sm shadow-md flex items-center justify-center gap-2 transition disabled:opacity-60 border border-[#E5A124] cursor-pointer"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-[#E5A124]" />
                      Authenticating Account...
                    </>
                  ) : (
                    "Sign In to Workspace"
                  )}
                </button>
              </form>
            </div>
          ) : (
            <div className="p-6 sm:p-8">
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setView("LOGIN");
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#525B65] hover:text-stone-900 mb-4 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Sign In
              </button>

              <h1 className="text-xl font-medium text-stone-900 tracking-tight">
                Request Password Reset
              </h1>
              <p className="text-xs text-[#525B65] mt-1.5 leading-relaxed font-normal">
                Enter your official email or username to send a reset ticket to
                the ICT Super Administrator desk (no automated email is sent;
                ICT staff will issue a temporary password).
              </p>

              {error && (
                <div className="mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-xs text-rose-700 font-normal">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {recoverySent ? (
                <div className="mt-6 p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-3">
                  <div className="flex items-start gap-2.5 text-stone-800 text-xs font-normal">
                    <CheckCircle2 className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-stone-900">
                        Reset Request Sent to ICT Admin Desk
                      </p>
                      <p className="mt-1 text-[#525B65] leading-relaxed">
                        {recoveryResponseMsg ||
                          `If ${recoveryEmail} matches an active account, a reset request is now waiting in the ICT Super Administrator's Password Resets queue. Contact ICT Directorate if urgent, then sign in with your temporary password and change it in your profile menu.`}
                      </p>
                      <p className="mt-1.5 text-[11px] text-amber-800">
                        ICT Super Admin locked out? Run{" "}
                        <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">
                          npm run reset-superadmin
                        </code>{" "}
                        on the server.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setRecoverySent(false);
                      setRecoveryNote("");
                      setView("LOGIN");
                    }}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#181B20] to-[#3B2025] text-white text-xs font-medium hover:brightness-110 transition cursor-pointer"
                  >
                    Return to Sign In
                  </button>
                </div>
              ) : (
                <form onSubmit={handleForgotSubmit} className="mt-6 space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-stone-700 uppercase tracking-wider mb-1.5">
                      Official Email or Username
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={recoveryEmail}
                        onChange={(e) => setRecoveryEmail(e.target.value)}
                        placeholder="name@hadiyazone.gov.et or username"
                        className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#971A28]/35 focus:border-[#971A28] text-stone-900 font-normal transition"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-700 uppercase tracking-wider mb-1.5">
                      Reason / Verification Note (Optional)
                    </label>
                    <input
                      type="text"
                      value={recoveryNote}
                      onChange={(e) => setRecoveryNote(e.target.value)}
                      placeholder="Department office or verification details..."
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#971A28]/35 focus:border-[#971A28] text-stone-900 font-normal transition"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={recoveryLoading}
                    className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#6B141E] to-[#8C1C29] hover:brightness-115 text-white font-medium text-sm shadow-md flex items-center justify-center gap-2 transition disabled:opacity-60 cursor-pointer"
                  >
                    {recoveryLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Submitting Request...
                      </>
                    ) : (
                      "Request Password Reset"
                    )}
                  </button>
                </form>
              )}
            </div>
          )}

          <div className="bg-stone-100 px-6 py-3.5 border-t border-stone-200 flex items-center justify-between text-[11px] text-stone-600 font-normal">
            <span>Hadiya Zone ICT Directorate</span>
            <span>Rate-Limited Secure Access</span>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="relative z-10 text-center pb-5 text-xs text-stone-600 font-normal">
        © {new Date().getFullYear()} Hadiya Zone Administration. Authorized
        Personnel Only.
      </div>
    </div>
  );
}
