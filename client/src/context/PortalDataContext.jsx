import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { portalService } from "../services/portalService";
import { useLanguage } from "./LanguageContext";

const INITIAL_DATA = {
  settings: {},
  initiatives: [],
  news: [],
  announcements: [],
  events: [],
  services: [],
  offices: [],
  documents: [],
  gallery: [],
  tourism: [],
  woredas: [],
};

const PortalDataContext = createContext(null);

export function PortalDataProvider({ children }) {
  const { apiLang } = useLanguage();
  const [data, setData] = useState(INITIAL_DATA);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refreshHomeData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await portalService.getHomeData(apiLang);
      if (res) {
        setData({
          ...INITIAL_DATA,
          ...res,
          news: res.news || res.latestNews || [],
        });
      }
    } catch (err) {
      setError(err?.response?.data?.message || "Unable to refresh portal data.");
    } finally {
      setLoading(false);
    }
  }, [apiLang]);

  useEffect(() => {
    refreshHomeData();
  }, [refreshHomeData]);

  const updateSettingsLocal = useCallback((newLogoOrSettings) => {
    setData((prev) => {
      const currentSettings = prev.settings || {};
      const nextSettings =
        typeof newLogoOrSettings === "string"
          ? { ...currentSettings, logo_url: newLogoOrSettings }
          : newLogoOrSettings && typeof newLogoOrSettings === "object"
            ? { ...currentSettings, ...newLogoOrSettings }
            : currentSettings;
      return { ...prev, settings: nextSettings };
    });
  }, []);

  return (
    <PortalDataContext.Provider
      value={{ data, loading, error, refreshHomeData, updateSettingsLocal }}
    >
      {children}
    </PortalDataContext.Provider>
  );
}

export function usePortalData() {
  const ctx = useContext(PortalDataContext);
  if (!ctx) {
    return {
      data: INITIAL_DATA,
      loading: false,
      error: "",
      refreshHomeData: async () => {},
      updateSettingsLocal: () => {},
    };
  }
  return ctx;
}
