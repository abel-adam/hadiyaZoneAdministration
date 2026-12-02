import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { portalApi } from "../services/api";

const USER_KEY = "hadiya_admin_user";

const AuthContext = createContext(null);

function getStoredUser() {
  try {
    // Migrate/purge any legacy localStorage token from prior releases
    localStorage.removeItem("hadiya_admin_token");
    localStorage.removeItem("hadiya_admin_user");
    const raw = sessionStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser());
  const [sessionReady, setSessionReady] = useState(false);

  const logout = useCallback(async ({ notifyServer = true } = {}) => {
    if (notifyServer) {
      try {
        await portalApi.logout();
      } catch {
        // Proceed with local cleanup even if cookie already expired
      }
    }
    sessionStorage.removeItem(USER_KEY);
    setUser(null);
  }, []);

  // Listen for 401 session expiration events emitted by the Axios interceptor
  useEffect(() => {
    const handleExpired = () => logout({ notifyServer: false });
    window.addEventListener("hadiya:auth-expired", handleExpired);
    return () => window.removeEventListener("hadiya:auth-expired", handleExpired);
  }, [logout]);

  const refreshUser = useCallback(async () => {
    try {
      const res = await portalApi.getCurrentUser();
      const verified = res.data?.user;
      if (verified) {
        const normalized = {
          ...verified,
          office: verified.office || verified.officeName || "Zone Administration",
        };
        sessionStorage.setItem(USER_KEY, JSON.stringify(normalized));
        setUser(normalized);
        return normalized;
      }
    } catch {
      // Interceptor handles 401 expiration; preserve state on transient errors
    }
    return null;
  }, []);

  // Verify HttpOnly session cookie against /auth/me only on /admin or when a session hint cookie/user exists
  useEffect(() => {
    const hasSessionHint =
      typeof window !== "undefined" &&
      (window.location.pathname.startsWith("/admin") ||
        Boolean(sessionStorage.getItem(USER_KEY)) ||
        document.cookie.includes("hadiya_csrf_token="));

    if (!hasSessionHint) {
      setSessionReady(true);
      return undefined;
    }

    let active = true;
    portalApi
      .getCurrentUser()
      .then((res) => {
        if (!active) return;
        const verified = res.data?.user;
        if (verified) {
          const normalized = {
            ...verified,
            office: verified.office || verified.officeName || "Zone Administration",
          };
          sessionStorage.setItem(USER_KEY, JSON.stringify(normalized));
          setUser(normalized);
        }
      })
      .catch(() => {
        if (!active) return;
        sessionStorage.removeItem(USER_KEY);
        setUser(null);
      })
      .finally(() => {
        if (active) setSessionReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Keep user permissions & profile synchronized across focus and role permission edits
  useEffect(() => {
    if (!user) return undefined;
    const handleSync = () => {
      refreshUser();
    };
    window.addEventListener("hadiya:permissions-updated", handleSync);
    window.addEventListener("focus", handleSync);
    return () => {
      window.removeEventListener("hadiya:permissions-updated", handleSync);
      window.removeEventListener("focus", handleSync);
    };
  }, [Boolean(user), refreshUser]);

  const login = async (email, password) => {
    const response = await portalApi.login(email, password);
    const { user: nextUser } = response.data;

    sessionStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    setUser(nextUser);

    return nextUser;
  };

  const updateProfile = async (payload) => {
    const response = await portalApi.updateProfile(payload);
    const updatedUser = response.data?.user;
    if (updatedUser) {
      sessionStorage.setItem(USER_KEY, JSON.stringify(updatedUser));
      setUser(updatedUser);
    }
    return response.data;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        sessionReady,
        isAuthenticated: Boolean(user),
        login,
        logout,
        updateProfile,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
