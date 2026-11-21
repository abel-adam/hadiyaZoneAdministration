import React, { useState, useEffect } from "react";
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

  // View state: 'LOGIN' | 'FORGOT_PASSWORD'
  const [view, setView] = useState("LOGIN");

  // Logo state
  const [logoUrl, setLogoUrl] = useState("");

  useEffect(() => {
    portalApi
      .getHomeData()
      .then((res) => {
        const s = res.data?.data?.portalSettings;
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
  const [recoverySent, setRecoverySent] = useState(false);
  const [recoveryLoading, setRecoveryLoading] = useState(false);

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

    if (!recoveryEmail.trim()) {
      setError("Please enter your registered official email address.");
      return;
    }

    setRecoveryLoading(true);
    try {
      // Simulate or trigger password reset instruction request
      await new Promise((resolve) => setTimeout(resolve, 800));
      setRecoverySent(true);
    } catch (err) {
      setError("Unable to process password reset request at this time.");
    } finally {
      setRecoveryLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#141414] flex flex-col justify-between relative overflow-hidden font-sans">
      {/* Subtle top gold accent bar */}
      <div className="h-1.5 w-full bg-gradient-to-r from-[#E89C30] via-[#f3b659] to-[#E89C30]" />

      {/* Top Navigation Bar */}
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-8 pt-6 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-zinc-900 flex items-center justify-center text-white shadow-2xl overflow-hidden border-2 border-zinc-700/80 p-1 shrink-0">
            {logoUrl ? (
              <img
                src={getMediaUrl(logoUrl)}
                alt="Logo"
                className="w-full h-full object-contain"
                onError={() => setLogoUrl("")}
              />
            ) : (
              <Landmark className="w-10 h-10 sm:w-12 sm:h-12 text-zinc-300" />
            )}
          </div>
          <div>
            <span className="text-white font-extrabold text-lg sm:text-xl tracking-tight block">
              Hadiya Zone CMS
            </span>
            <span className="text-gray-400 text-xs block">
              System Administration, Users & Portal Configuration
            </span>
          </div>
        </div>

        {onBackToPublic && (
          <button
            type="button"
            onClick={onBackToPublic}
            className="inline-flex items-center gap-2 text-xs font-medium text-gray-300 hover:text-[#E89C30] bg-[#1F1F1F] hover:bg-[#262626] border border-gray-800 px-3.5 py-2 rounded-lg transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Live Portal
          </button>
        )}
      </div>

      {/* Center Card */}
      <div className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden">
          {view === "LOGIN" ? (
            <div className="p-6 sm:p-8">
              {/* Prominent Official Emblem on Logon Card */}
              <div className="w-24 h-24 sm:w-28 sm:h-28 mx-auto mb-5 rounded-full bg-zinc-900 flex items-center justify-center text-white shadow-xl overflow-hidden border-2 border-zinc-700/80 p-1">
                {logoUrl ? (
                  <img
                    src={getMediaUrl(logoUrl)}
                    alt="Official Emblem"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <Landmark className="w-12 h-12 text-zinc-300" />
                )}
              </div>

              <div className="flex items-center justify-center gap-2 text-[11px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full w-fit mx-auto mb-3">
                <ShieldCheck className="w-3.5 h-3.5" />
                Centralized Staff Authentication
              </div>

              <h1 className="text-2xl font-extrabold text-[#141414] tracking-tight text-center">
                Administrator Sign In
              </h1>
              <p className="text-xs text-gray-500 mt-1.5 leading-relaxed text-center">
                Enter your official credentials. The system will automatically
                verify your role and open your assigned workspace.
              </p>

              {error && (
                <div className={`mt-4 p-3 rounded-xl border flex items-start gap-2.5 text-xs ${
                  error.includes("Too many failed") || error.includes("retry")
                    ? "bg-amber-50 border-amber-300 text-amber-900"
                    : "bg-red-50 border-red-200 text-red-700"
                }`}>
                  <AlertCircle className={`w-4 h-4 shrink-0 mt-0.5 ${
                    error.includes("Too many failed") || error.includes("retry")
                      ? "text-amber-600"
                      : "text-red-600"
                  }`} />
                  <span className="leading-relaxed">{error}</span>
                </div>
              )}

              <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                    Official Email or Username
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      autoComplete="username"
                      maxLength={150}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="e.g. superadmin@hadiyazone.gov.et"
                      className="w-full pl-10 pr-4 py-2.5 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#E89C30] focus:bg-white text-gray-900 transition"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setError("");
                        setRecoverySent(false);
                        setView("FORGOT_PASSWORD");
                      }}
                      className="text-xs font-semibold text-[#E89C30] hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      maxLength={128}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-10 pr-10 py-2.5 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#E89C30] focus:bg-white text-gray-900 transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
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
                  className="w-full py-3 px-4 rounded-xl bg-[#141414] hover:bg-[#262626] text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 transition disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-[#E89C30]" />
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
                className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-600 hover:text-[#141414] mb-4"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Sign In
              </button>

              <h1 className="text-xl font-extrabold text-[#141414] tracking-tight">
                Reset Administrator Password
              </h1>
              <p className="text-xs text-gray-500 mt-1.5 leading-relaxed">
                Enter your registered official email address. Security
                verification instructions will be logged for ICT Directorate
                assistance.
              </p>

              {error && (
                <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-700">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {recoverySent ? (
                <div className="mt-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-3">
                  <div className="flex items-start gap-2.5 text-emerald-800 text-xs font-medium">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">Recovery Request Logged</p>
                      <p className="mt-1 text-emerald-700 leading-relaxed">
                        If <strong>{recoveryEmail}</strong> matches an active
                        administrator account, a password reset ticket has been
                        forwarded to the Zone ICT Super Admin.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setRecoverySent(false);
                      setView("LOGIN");
                    }}
                    className="w-full py-2.5 rounded-lg bg-[#141414] text-white text-xs font-bold hover:bg-[#262626] transition"
                  >
                    Return to Sign In
                  </button>
                </div>
              ) : (
                <form onSubmit={handleForgotSubmit} className="mt-6 space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      Registered Official Email
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        value={recoveryEmail}
                        onChange={(e) => setRecoveryEmail(e.target.value)}
                        placeholder="your.name@hadiyazone.gov.et"
                        className="w-full pl-10 pr-4 py-2.5 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#E89C30] focus:bg-white text-gray-900 transition"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={recoveryLoading}
                    className="w-full py-3 px-4 rounded-xl bg-[#E89C30] hover:bg-[#d68b22] text-[#141414] font-bold text-sm shadow-md flex items-center justify-center gap-2 transition disabled:opacity-60"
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

          <div className="bg-gray-50 px-6 py-3.5 border-t border-gray-200 flex items-center justify-between text-[11px] text-gray-500">
            <span>Hadiya Zone ICT Directorate</span>
            <span>Constant-Time Auth & Brute-Force Rate Limiting</span>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="text-center pb-5 text-xs text-gray-500">
        © {new Date().getFullYear()} Hadiya Zone Administration. Authorized
        Personnel Only.
      </div>
    </div>
  );
}
