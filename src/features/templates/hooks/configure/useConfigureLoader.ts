"use client";

import { useEffect, useRef } from "react";
import type { Route } from "next";
import type { AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { toast } from "sonner";
import { STANDARD_CANVAS_HEIGHT, STANDARD_CANVAS_WIDTH } from "@/lib/constants/canvas";
import type {
  NumberingConfig,
  PhotoLayerConfig,
  PrintSettings,
  QRCodeLayerConfig,
  TemplateLayoutConfig,
} from "@/types/template-layout";
import { getTemplate } from "../../queries";
import { getTemplateImageUrl, getTemplateScoreImageUrl } from "../../service";
import type { Template } from "../../types";
import { migrateLayoutToV11 } from "./migrate-layout";
import type { TextLayer } from "./types";
import {
  buildDefaultCertLayers,
  buildDefaultQRLayers,
  buildDefaultScoreLayers,
  normalizeLayers,
} from "./utils";

type Dimensions = { width: number; height: number };

/** Strips `textAlign` from fixed-position layers (e.g. `certificate_no`, `issue_date`). */
export function stripTextAlignForIds(layers: TextLayer[], ids: readonly string[]): TextLayer[] {
  const idSet = new Set(ids);
  return layers.map((layer) => {
    if (!idSet.has(layer.id)) return layer;
    const clean: TextLayer = { ...layer };
    delete clean.textAlign;
    return clean;
  });
}

function rescaleLayersForDimensions(layers: TextLayer[], dims: Dimensions): TextLayer[] {
  if (!layers.length) return layers;
  return layers.map((l) => {
    const xPct = l.xPercent ?? (l.x || 0) / (dims.width || STANDARD_CANVAS_WIDTH);
    const yPct = l.yPercent ?? (l.y || 0) / (dims.height || STANDARD_CANVAS_HEIGHT);
    return {
      ...l,
      x: Math.round(xPct * dims.width),
      y: Math.round(yPct * dims.height),
      xPercent: xPct,
      yPercent: yPct,
    };
  });
}

interface UseConfigureLoaderOptions {
  templateId: string | null | undefined;
  exitHref: Route;
  router: AppRouterInstance;
  t: (key: string) => string;
  template: Template | null;
  existingLayoutRef: React.RefObject<TemplateLayoutConfig | null>;
  certificateImageDimensions: Dimensions | null;
  scoreImageDimensions: Dimensions | null;
  setLoading: React.Dispatch<React.SetStateAction<boolean>>;
  setTemplate: React.Dispatch<React.SetStateAction<Template | null>>;
  setTemplateImageUrl: React.Dispatch<React.SetStateAction<string | null>>;
  setCertificateImageDimensions: React.Dispatch<React.SetStateAction<Dimensions | null>>;
  setScoreImageDimensions: React.Dispatch<React.SetStateAction<Dimensions | null>>;
  setImagesLoaded: React.Dispatch<React.SetStateAction<{ certificate: boolean; score: boolean }>>;
  setPrintSettings: React.Dispatch<React.SetStateAction<PrintSettings>>;
  setNumberingConfig: React.Dispatch<React.SetStateAction<NumberingConfig | null>>;
  setCertificateTextLayers: React.Dispatch<React.SetStateAction<TextLayer[]>>;
  setScoreTextLayers: React.Dispatch<React.SetStateAction<TextLayer[]>>;
  setCertificatePhotoLayers: React.Dispatch<React.SetStateAction<PhotoLayerConfig[]>>;
  setScorePhotoLayers: React.Dispatch<React.SetStateAction<PhotoLayerConfig[]>>;
  setCertificateQRLayers: React.Dispatch<React.SetStateAction<QRCodeLayerConfig[]>>;
  setScoreQRLayers: React.Dispatch<React.SetStateAction<QRCodeLayerConfig[]>>;
  setSelectedLayerId: React.Dispatch<React.SetStateAction<string | null>>;
}

/**
 * Loads the template, measures certificate/score background images, initializes layers,
 * preloads images, and rescales text layer coordinates when natural image dimensions change.
 */
export function useConfigureLoader({
  templateId,
  exitHref,
  router,
  t,
  template,
  existingLayoutRef,
  certificateImageDimensions,
  scoreImageDimensions,
  setLoading,
  setTemplate,
  setTemplateImageUrl,
  setCertificateImageDimensions,
  setScoreImageDimensions,
  setImagesLoaded,
  setPrintSettings,
  setNumberingConfig,
  setCertificateTextLayers,
  setScoreTextLayers,
  setCertificatePhotoLayers,
  setScorePhotoLayers,
  setCertificateQRLayers,
  setScoreQRLayers,
  setSelectedLayerId,
}: UseConfigureLoaderOptions): void {
  const lastCertDimensionsRef = useRef<Dimensions | null>(null);
  const lastScoreDimensionsRef = useRef<Dimensions | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timeoutId: NodeJS.Timeout;
    async function loadTemplate() {
      timeoutId = setTimeout(() => {
        if (!cancelled) setLoading(false);
      }, 10000);
      if (!templateId) {
        toast.error(t("configure.noTemplateId"));
        router.push(exitHref);
        return;
      }
      try {
        const tpl = await getTemplate(templateId);
        if (cancelled) return;
        if (!tpl) {
          toast.error(t("configure.templateNotFound"));
          router.push(exitHref);
          return;
        }
        setTemplate(tpl);

        const imgUrl = getTemplateImageUrl(tpl);
        setTemplateImageUrl(imgUrl);

        // getTemplate() already loads layout_config; skip the redundant second round-trip.
        const existingLayout = migrateLayoutToV11(tpl.layout_config ?? null);
        existingLayoutRef.current = existingLayout;
        setPrintSettings(existingLayout?.print ?? {});
        setNumberingConfig(existingLayout?.numbering ?? null);

        const certImgUrl = (imgUrl || tpl.certificate_image_url || tpl.image_path) as string;
        if (certImgUrl) {
          const certImg = new window.Image();
          certImg.crossOrigin = "anonymous";
          certImg.onerror = () => {
            clearTimeout(timeoutId);
            setLoading(false);
          };
          certImg.onload = () => {
            const dims = { width: certImg.naturalWidth, height: certImg.naturalHeight };
            setCertificateImageDimensions(dims);
            const layout = existingLayoutRef.current;
            if (layout?.certificate?.textLayers?.length) {
              const normalized = stripTextAlignForIds(
                normalizeLayers(layout.certificate.textLayers as TextLayer[], dims),
                ["certificate_no", "issue_date"],
              );
              setCertificateTextLayers(normalized);
              if (layout.certificate.photoLayers?.length)
                setCertificatePhotoLayers(layout.certificate.photoLayers);
              if (layout.certificate.qrLayers?.length)
                setCertificateQRLayers(layout.certificate.qrLayers);
            } else {
              const defaults = buildDefaultCertLayers(dims.width, dims.height);
              setCertificateTextLayers(defaults as TextLayer[]);
              setCertificateQRLayers(buildDefaultQRLayers(dims.width, dims.height));
              if (defaults.length) setSelectedLayerId(defaults[0].id);
            }
            clearTimeout(timeoutId);
            setLoading(false);
          };
          certImg.src = certImgUrl;
          if (certImg.complete) certImg.onload!(new Event("load"));
        } else {
          setCertificateImageDimensions({
            width: STANDARD_CANVAS_WIDTH,
            height: STANDARD_CANVAS_HEIGHT,
          });
          const defaults = buildDefaultCertLayers(STANDARD_CANVAS_WIDTH, STANDARD_CANVAS_HEIGHT);
          setCertificateTextLayers(defaults as TextLayer[]);
          setCertificateQRLayers(
            buildDefaultQRLayers(STANDARD_CANVAS_WIDTH, STANDARD_CANVAS_HEIGHT),
          );
          if (defaults.length) setSelectedLayerId(defaults[0].id);
          clearTimeout(timeoutId);
          setLoading(false);
        }

        if (tpl.is_dual_template && tpl.score_image_url) {
          const scoreImg = new window.Image();
          scoreImg.onerror = () => {};
          scoreImg.onload = () => {
            const dims = { width: scoreImg.naturalWidth, height: scoreImg.naturalHeight };
            setScoreImageDimensions(dims);
            const layout = existingLayoutRef.current;
            if (layout?.score?.textLayers?.length) {
              let normalized = normalizeLayers(layout.score.textLayers as TextLayer[], dims);
              if (layout.version !== "1.1" && !normalized.some((l) => l.id === "issue_date")) {
                normalized = [
                  ...normalized,
                  {
                    id: "issue_date",
                    x: Math.round(dims.width * 0.7),
                    y: Math.round(dims.height * 0.85),
                    xPercent: 0.7,
                    yPercent: 0.85,
                    fontSize: 20,
                    fontSizePercent: (20 / dims.height) * 100,
                    color: "#000000",
                    fontWeight: "normal",
                    fontFamily: "Arial",
                    maxWidth: Math.round(dims.width * 0.2),
                    lineHeight: 1.2,
                    visible: true,
                  } as TextLayer,
                ];
              }
              setScoreTextLayers(normalized);
              if (layout.score.photoLayers?.length) setScorePhotoLayers(layout.score.photoLayers);
              if (layout.score.qrLayers?.length) setScoreQRLayers(layout.score.qrLayers);
            } else {
              setScoreTextLayers(buildDefaultScoreLayers(dims.width, dims.height) as TextLayer[]);
            }
          };
          scoreImg.src = getTemplateScoreImageUrl(tpl) ?? tpl.score_image_url;
          if (scoreImg.complete) scoreImg.onload!(new Event("load"));
        }
      } catch {
        toast.error(t("configure.failedToLoad"));
        clearTimeout(timeoutId);
      }
    }
    loadTemplate();
    return () => {
      cancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [templateId, router]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!template) return;
    const preload = (src: string, type: "certificate" | "score") => {
      const img = new window.Image();
      img.onload = () => setImagesLoaded((p) => ({ ...p, [type]: true }));
      img.onerror = () => setImagesLoaded((p) => ({ ...p, [type]: true }));
      img.src = src;
    };
    if (template.certificate_image_url)
      preload(getTemplateImageUrl(template) ?? template.certificate_image_url, "certificate");
    else setImagesLoaded((p) => ({ ...p, certificate: true }));
    if (template.score_image_url)
      preload(getTemplateScoreImageUrl(template) ?? template.score_image_url, "score");
    else setImagesLoaded((p) => ({ ...p, score: true }));
  }, [template, setImagesLoaded]);

  useEffect(() => {
    if (!certificateImageDimensions) return;
    const last = lastCertDimensionsRef.current;
    if (
      last &&
      last.width === certificateImageDimensions.width &&
      last.height === certificateImageDimensions.height
    ) {
      return;
    }
    lastCertDimensionsRef.current = certificateImageDimensions;
    setCertificateTextLayers((prev) =>
      rescaleLayersForDimensions(prev, certificateImageDimensions),
    );
  }, [certificateImageDimensions?.width, certificateImageDimensions?.height]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!scoreImageDimensions) return;
    const last = lastScoreDimensionsRef.current;
    if (
      last &&
      last.width === scoreImageDimensions.width &&
      last.height === scoreImageDimensions.height
    ) {
      return;
    }
    lastScoreDimensionsRef.current = scoreImageDimensions;
    setScoreTextLayers((prev) => rescaleLayersForDimensions(prev, scoreImageDimensions));
  }, [scoreImageDimensions?.width, scoreImageDimensions?.height]); // eslint-disable-line react-hooks/exhaustive-deps
}
