import React, { useState, useEffect, useCallback } from "react";
import { portalApi } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { hasAnyPerm } from "../../utils/adminPermissions";
import OfficesDirectoryTab from "../../components/admin/directory/OfficesDirectoryTab";
import WoredasDirectoryTab from "../../components/admin/directory/WoredasDirectoryTab";
import MediaLibraryTab from "../../components/admin/directory/MediaLibraryTab";
import DirectoryContentTab from "../../components/admin/directory/DirectoryContentTab";

export default function DirectoryAndMediaPage({ activeModule = "offices" }) {
  const { user } = useAuth();
  const [offices, setOffices] = useState([]);
  const [contents, setContents] = useState([]);
  const [mediaAssets, setMediaAssets] = useState([]);
  const [loading, setLoading] = useState(true);

  const canReadContents = hasAnyPerm(user, "create_content", "edit_content", "review_content");
  const canReadMedia = hasAnyPerm(user, "manage_media", "create_content", "review_content");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const tasks = [portalApi.getOffices()];
      tasks.push(canReadContents ? portalApi.getAdminContents() : Promise.resolve(null));
      tasks.push(canReadMedia ? portalApi.getMediaLibrary() : Promise.resolve(null));

      const [offRes, cntRes, medRes] = await Promise.allSettled(tasks);

      if (offRes.status === "fulfilled" && offRes.value) {
        setOffices(offRes.value.data?.data || []);
      }
      if (cntRes.status === "fulfilled" && cntRes.value) {
        setContents(cntRes.value.data?.data || []);
      }
      if (medRes.status === "fulfilled" && medRes.value) {
        setMediaAssets(medRes.value.data?.data || []);
      }
    } catch (err) {
      console.error("Error loading directory and media records:", err);
    } finally {
      setLoading(false);
    }
  }, [canReadContents, canReadMedia]);

  useEffect(() => {
    loadData();
  }, [activeModule, loadData]);

  if (activeModule === "offices") {
    return (
      <OfficesDirectoryTab
        offices={offices}
        loading={loading}
        isSuperAdmin={user?.role === "SUPER_ADMIN"}
        onRefresh={loadData}
      />
    );
  }

  if (activeModule === "woredas") {
    return <WoredasDirectoryTab isSuperAdmin={user?.role === "SUPER_ADMIN"} />;
  }

  if (activeModule === "media") {
    return (
      <MediaLibraryTab
        mediaAssets={mediaAssets}
        loading={loading}
        user={user}
        onRefresh={loadData}
      />
    );
  }

  return (
    <DirectoryContentTab
      activeModule={activeModule}
      contents={contents}
      offices={offices}
      loading={loading}
      user={user}
      onRefresh={loadData}
    />
  );
}
