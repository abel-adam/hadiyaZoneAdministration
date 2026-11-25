import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { portalApi } from "../services/api";

const TOKEN_KEY = "hadiya_admin_token";
const USER_KEY = "hadiya_admin_user";

const AuthContext = createContext(null);

function getStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(() => getStoredUser());

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  }, []);

  // Listen for 401 session expiration events emitted by the Axios interceptor
  useEffect(() => {
    const handleExpired = () => logout();
    window.addEventListener("hadiya:auth-expired", handleExpired);
    return () => window.removeEventListener("hadiya:auth-expired", handleExpired);
  }, [logout]);

  // Verify existing stored token against /auth/me on mount so stale sessions clear cleanly
  useEffect(() => {
    if (!token) return;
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
          localStorage.setItem(USER_KEY, JSON.stringify(normalized));
          setUser(normalized);
        }
      })
      .catch(() => {
        // 401 is handled by interceptor; ignore transient network failure
      });
    return () => {
      active = false;
    };
  }, [token]);

  const login = async (email, password) => {
    const response = await portalApi.login(email, password);
    const { token: nextToken, user: nextUser } = response.data;

    localStorage.setItem(TOKEN_KEY, nextToken);
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser));

    setToken(nextToken);
    setUser(nextUser);

    return nextUser;
  };

  const updateProfile = async (payload) => {
    const response = await portalApi.updateProfile(payload);
    const updatedUser = response.data?.user;
    if (updatedUser) {
      localStorage.setItem(USER_KEY, JSON.stringify(updatedUser));
      setUser(updatedUser);
    }
    return response.data;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(token && user),
        login,
        logout,
        updateProfile,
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
