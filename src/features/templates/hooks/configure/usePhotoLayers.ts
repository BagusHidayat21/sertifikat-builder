import { useState, useCallback, useEffect, useRef } from "react";
import { toast } from "sonner";
import { PhotoLayerConfig } from "@/types/template-layout";
import { Template } from "@/features/templates";
import {
  uploadTemplatePhoto,
  deleteTemplatePhoto,
  validateImageFile,
} from "@/features/templates/photo-storage";

export function usePhotoLayers(
  configMode: "certificate" | "score",
  template: Template | null,
  t: (key: string) => string,
) {
  const [certificatePhotoLayers, setCertificatePhotoLayers] = useState<PhotoLayerConfig[]>([]);
  const [scorePhotoLayers, setScorePhotoLayers] = useState<PhotoLayerConfig[]>([]);
  const [selectedPhotoLayerId, setSelectedPhotoLayerId] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Track photos uploaded in this unsaved editing session so abandoned uploads are cleaned up
  // on unmount, while already-saved / shared assets are only safely cleaned up on Save.
  const pendingUploadedPathsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const pendingRef = pendingUploadedPathsRef;
    return () => {
      const abandoned = [...pendingRef.current];
      pendingRef.current.clear();
      for (const path of abandoned) {
        void deleteTemplatePhoto(path).catch((err) =>
          console.error("[templates] abandoned photo cleanup failed:", err),
        );
      }
    };
  }, []);

  const clearPendingPhotoUploads = useCallback(() => {
    pendingUploadedPathsRef.current.clear();
  }, []);

  const photoLayers = configMode === "certificate" ? certificatePhotoLayers : scorePhotoLayers;
  const setPhotoLayers =
    configMode === "certificate" ? setCertificatePhotoLayers : setScorePhotoLayers;

  const handlePhotoUpload = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file || !template) return;
      try {
        setUploadingPhoto(true);
        const dims = await validateImageFile(file);
        const { url, path } = await uploadTemplatePhoto(file, template.id);
        pendingUploadedPathsRef.current.add(path);
        const ts = Date.now();
        const newLayer: PhotoLayerConfig = {
          id: `photo_${ts}`,
          type: "photo",
          src: url,
          storagePath: path,
          x: 0,
          y: 0,
          xPercent: 0.5,
          yPercent: 0.3,
          width: 0,
          height: 0,
          widthPercent: 0.2,
          heightPercent: 0.2 * (dims.height / dims.width),
          zIndex: 0,
          fitMode: "fill",
          opacity: 1,
          rotation: 0,
          maintainAspectRatio: false,
          originalWidth: dims.width,
          originalHeight: dims.height,
        };
        setPhotoLayers((prev) => [...prev, newLayer]);
        setSelectedPhotoLayerId(newLayer.id);
        toast.success(`Photo uploaded! ${t("configure.rememberToSave") || "Remember to save."}`);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : t("configure.failedToUpload"));
      } finally {
        setUploadingPhoto(false);
        event.target.value = "";
      }
    },
    [template, setPhotoLayers, t],
  );

  const updatePhotoLayer = useCallback(
    (layerId: string, updates: Partial<PhotoLayerConfig>) => {
      setPhotoLayers((prev) => prev.map((l) => (l.id === layerId ? { ...l, ...updates } : l)));
    },
    [setPhotoLayers],
  );

  const deletePhotoLayer = useCallback(
    async (layerId: string) => {
      const layer = photoLayers.find((l) => l.id === layerId);
      if (!layer) return;
      try {
        // Only remove from Storage immediately if it was uploaded in this unsaved session.
        // Saved assets (which may also be shared across templates) are safely cleaned up when
        // saveTemplateLayout persists the change.
        if (layer.storagePath && pendingUploadedPathsRef.current.has(layer.storagePath)) {
          await deleteTemplatePhoto(layer.storagePath);
          pendingUploadedPathsRef.current.delete(layer.storagePath);
        }
        setPhotoLayers((prev) => prev.filter((l) => l.id !== layerId));
        if (selectedPhotoLayerId === layerId) setSelectedPhotoLayerId(null);
        toast.success(
          `Photo layer deleted. ${t("configure.rememberToSave") || "Remember to save."}`,
        );
      } catch {
        toast.error(t("configure.failedToDeletePhoto"));
      }
    },
    [photoLayers, selectedPhotoLayerId, setPhotoLayers, t],
  );

  return {
    certificatePhotoLayers,
    setCertificatePhotoLayers,
    scorePhotoLayers,
    setScorePhotoLayers,
    photoLayers,
    setPhotoLayers,
    selectedPhotoLayerId,
    setSelectedPhotoLayerId,
    uploadingPhoto,
    setUploadingPhoto,
    handlePhotoUpload,
    updatePhotoLayer,
    deletePhotoLayer,
    clearPendingPhotoUploads,
  };
}
