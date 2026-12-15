"use client";
import { useEffect, useRef, useCallback, useState } from "react";
import type { Route } from "next";
import { useRouter, useSearchParams } from "next/navigation";
import {
  getTemplate,
  getTemplateImageUrl,
  getTemplateScoreImageUrl,
  saveTemplateLayout,
  getTemplateLayout,
} from "@/features/templates";
import { toast } from "sonner";
import type { TemplateLayoutConfig, TextLayerConfig, PrintSettings } from "@/types/template-layout";
import { STANDARD_CANVAS_WIDTH, STANDARD_CANVAS_HEIGHT } from "@/lib/constants/canvas";
import { useLanguage } from "@/contexts/language";

import { TextLayer, DUMMY_DATA } from "./configure/types";
import { layoutJsonFileName, parseLayoutJson } from "../layout-io";
export type { TextLayer };
export { DUMMY_DATA };

import {
  buildDefaultCertLayers,
  buildDefaultScoreLayers,
  findMissingRequiredFields,
  normalizeLayers,
} from "./configure/utils";
import { useConfigureState } from "./configure/useConfigureState";
import { useTextLayers } from "./configure/useTextLayers";
import { usePhotoLayers } from "./configure/usePhotoLayers";
import { useQRLayers } from "./configure/useQRLayers";
import { useConfigureDrag } from "./configure/useConfigureDrag";
import { centeredAnchorPercent, textLayerCenterOffsetXPercent } from "./configure/align";
import {
  canRedo as hasRedo,
  canUndo as hasUndo,
  cloneEditorSnapshot,
  createHistory,
  pushHistory,
  redoHistory,
  serializeEditorSnapshot,
  undoHistory,
  type EditorSnapshot,
  type HistoryState,
} from "./configure/history";

interface ConfigurePageOptions {
  /** The template to edit; by default read from ?template= (legacy /templates/configure). */
  templateId?: string;
  /** Where to go after saving or when the template is missing. Default: the legacy list. */
  exitHref?: Route;
}

export function useConfigurePage(options: ConfigurePageOptions = {}) {
  const { t } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const templateId = options.templateId ?? searchParams?.get("template");
  const exitHref: Route = options.exitHref ?? "/dashboard";
  // The new dashboard sets the title through metadata; only the legacy page sets it here.
  const managesTitle = options.templateId === undefined;

  const baseState = useConfigureState();
  const {
    configMode,
    template,
    loading,
    setLoading,
    saving,
    setSaving,
    setTemplate,
    setTemplateImageUrl,
    templateImageDimensions,
    certificateImageDimensions,
    setCertificateImageDimensions,
    scoreImageDimensions,
    setScoreImageDimensions,
    canvasRef,
    canvasScale,
    setCanvasScale,
    isDesktop,
    setImagesLoaded,
  } = baseState;

  const textState = useTextLayers(configMode, templateImageDimensions, baseState.previewTexts, t);
  const {
    certificateTextLayers,
    setCertificateTextLayers,
    scoreTextLayers,
    setScoreTextLayers,
    textLayers,
    selectedLayerId,
    setSelectedLayerId,
    renamingLayerId,
    updateLayer,
    duplicateLayer,
    deleteLayer,
  } = textState;

  const photoState = usePhotoLayers(configMode, template, t);
  const {
    photoLayers,
    setCertificatePhotoLayers,
    setScorePhotoLayers,
    selectedPhotoLayerId,
    updatePhotoLayer,
    deletePhotoLayer,
    clearPendingPhotoUploads,
  } = photoState;

  const qrState = useQRLayers(configMode, templateImageDimensions);
  const {
    qrLayers,
    setCertificateQRLayers,
    setScoreQRLayers,
    selectedQRLayerId,
    updateQRLayer,
    deleteQRLayer,
  } = qrState;

  const dragCtx = {
    configMode,
    canvasRef,
    canvasScale,
    templateImageDimensions,
    textLayers,
    photoLayers,
    qrLayers,
    setCertificateTextLayers,
    setScoreTextLayers,
    setCertificatePhotoLayers,
    setScorePhotoLayers,
    setCertificateQRLayers,
    setScoreQRLayers,
    setSelectedLayerId,
    setSelectedPhotoLayerId: photoState.setSelectedPhotoLayerId,
    setSelectedQRLayerId: qrState.setSelectedQRLayerId,
    updateQRLayer: qrState.updateQRLayer,
  };
  const dragState = useConfigureDrag(dragCtx);

  const existingLayoutRef = useRef<Awaited<ReturnType<typeof getTemplateLayout>> | null>(null);
  // Printing on pre-printed paper: edited in the sidebar, saved with the layout.
  const [printSettings, setPrintSettings] = useState<PrintSettings>({});
  const lastCertDimensionsRef = useRef<{ width: number; height: number } | null>(null);
  const lastScoreDimensionsRef = useRef<{ width: number; height: number } | null>(null);

  // Undo/redo history + dirty-state tracking (initialized once template finishes loading).
  const [history, setHistory] = useState<HistoryState<EditorSnapshot> | null>(null);
  const historyRef = useRef<HistoryState<EditorSnapshot> | null>(null);
  const [savedSerialized, setSavedSerialized] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const applyingHistoryRef = useRef(false);
  const latestPresentSerializedRef = useRef<string | null>(null);

  const currentSnapshot: EditorSnapshot = {
    certificateTextLayers,
    scoreTextLayers,
    certificatePhotoLayers: photoState.certificatePhotoLayers,
    scorePhotoLayers: photoState.scorePhotoLayers,
    certificateQRLayers: qrState.certificateQRLayers,
    scoreQRLayers: qrState.scoreQRLayers,
    printSettings,
  };
  const currentSerialized = serializeEditorSnapshot(currentSnapshot);
  const isDirty = savedSerialized !== null && currentSerialized !== savedSerialized;
  const canUndo = history !== null && hasUndo(history);
  const canRedo = history !== null && hasRedo(history);

  // Initialize history baseline once loading settles (including dual score image load).
  useEffect(() => {
    if (loading || !template) return;
    if (savedSerialized !== null) return;
    const timer = setTimeout(() => {
      const baseline = cloneEditorSnapshot(currentSnapshot);
      const serialized = serializeEditorSnapshot(baseline);
      const initial = createHistory(baseline);
      latestPresentSerializedRef.current = serialized;
      historyRef.current = initial;
      setHistory(initial);
      setSavedSerialized(serialized);
    }, 150);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, template, savedSerialized, currentSerialized]);

  // Debounce snapshot commits so continuous drags / repeated arrow nudges coalesce into 1 step.
  useEffect(() => {
    if (loading || !template || savedSerialized === null) return;
    if (applyingHistoryRef.current) {
      applyingHistoryRef.current = false;
      return;
    }
    if (currentSerialized === latestPresentSerializedRef.current) return;
    setJustSaved(false);
    const timer = setTimeout(() => {
      const nextSnap = cloneEditorSnapshot(currentSnapshot);
      latestPresentSerializedRef.current = currentSerialized;
      const nextHistory = historyRef.current
        ? pushHistory(historyRef.current, nextSnap)
        : createHistory(nextSnap);
      historyRef.current = nextHistory;
      setHistory(nextHistory);
    }, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSerialized, loading, template, savedSerialized]);

  const applySnapshot = useCallback(
    (snapshot: EditorSnapshot) => {
      applyingHistoryRef.current = true;
      latestPresentSerializedRef.current = serializeEditorSnapshot(snapshot);
      setCertificateTextLayers(snapshot.certificateTextLayers);
      setScoreTextLayers(snapshot.scoreTextLayers);
      setCertificatePhotoLayers(snapshot.certificatePhotoLayers);
      setScorePhotoLayers(snapshot.scorePhotoLayers);
      setCertificateQRLayers(snapshot.certificateQRLayers);
      setScoreQRLayers(snapshot.scoreQRLayers);
      setPrintSettings(snapshot.printSettings);
      setJustSaved(false);
    },
    [
      setCertificateTextLayers,
      setScoreTextLayers,
      setCertificatePhotoLayers,
      setScorePhotoLayers,
      setCertificateQRLayers,
      setScoreQRLayers,
    ],
  );

  const handleUndo = useCallback(() => {
    const prev = historyRef.current;
    if (!prev || !hasUndo(prev)) return;
    const next = undoHistory(prev);
    historyRef.current = next;
    setHistory(next);
    applySnapshot(cloneEditorSnapshot(next.present));
  }, [applySnapshot]);

  const handleRedo = useCallback(() => {
    const prev = historyRef.current;
    if (!prev || !hasRedo(prev)) return;
    const next = redoHistory(prev);
    historyRef.current = next;
    setHistory(next);
    applySnapshot(cloneEditorSnapshot(next.present));
  }, [applySnapshot]);

  // Warn before closing or refreshing the browser tab with unsaved layout edits.
  useEffect(() => {
    if (!isDirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  useEffect(() => {
    let timeoutId: NodeJS.Timeout;
    async function loadTemplate() {
      timeoutId = setTimeout(() => setLoading(false), 10000);
      if (!templateId) {
        toast.error(t("configure.noTemplateId"));
        router.push(exitHref);
        return;
      }
      try {
        const tpl = await getTemplate(templateId);
        if (!tpl) {
          toast.error(t("configure.templateNotFound"));
          router.push(exitHref);
          return;
        }
        setTemplate(tpl);
        const titleToSet = `Configure ${tpl.name} | Certify - Certificate Platform`;
        const setTitle = (title: string) => {
          if (typeof document !== "undefined") document.title = title;
        };
        if (managesTitle) {
          setTitle(titleToSet);
          [50, 200, 500].forEach((d) => setTimeout(() => setTitle(titleToSet), d));
        }

        const imgUrl = await getTemplateImageUrl(tpl);
        setTemplateImageUrl(imgUrl);

        const existingLayout = await getTemplateLayout(templateId);
        const isV11Layout = existingLayout?.version === "1.1";
        if (!isV11Layout && existingLayout?.certificate?.textLayers) {
          const hasDesc = existingLayout.certificate.textLayers.some(
            (l: TextLayerConfig) => l.id === "description",
          );
          existingLayout.certificate.textLayers = existingLayout.certificate.textLayers.map(
            (l: TextLayerConfig) =>
              l.id === "description"
                ? {
                    ...l,
                    defaultText:
                      l.defaultText ||
                      "Penghargaan diberikan kepada yang bersangkutan atas dedikasi dan kontribusinya",
                    useDefaultText: true,
                  }
                : l,
          );
          if (!hasDesc)
            existingLayout.certificate.textLayers.push({
              id: "description",
              x: 400,
              y: 390,
              xPercent: 400 / STANDARD_CANVAS_WIDTH,
              yPercent: 390 / STANDARD_CANVAS_HEIGHT,
              fontSize: 18,
              color: "#000000",
              fontWeight: "normal",
              fontFamily: "Arial",
              textAlign: "center",
              maxWidth: 480,
              lineHeight: 1.4,
              visible: true,
              defaultText:
                "Penghargaan diberikan kepada yang bersangkutan atas dedikasi dan kontribusinya",
              useDefaultText: true,
            } as TextLayerConfig);
        }
        if (!isV11Layout && existingLayout?.score?.textLayers) {
          const hasDesc = existingLayout.score.textLayers.some(
            (l: TextLayerConfig) => l.id === "description",
          );
          existingLayout.score.textLayers = existingLayout.score.textLayers.map(
            (l: TextLayerConfig) =>
              l.id === "description"
                ? {
                    ...l,
                    defaultText:
                      l.defaultText ||
                      "Penghargaan diberikan kepada yang bersangkutan atas dedikasi dan kontribusinya",
                    useDefaultText: true,
                  }
                : l,
          );
          if (!hasDesc)
            existingLayout.score.textLayers.push({
              id: "description",
              x: 400,
              y: 390,
              xPercent: 400 / STANDARD_CANVAS_WIDTH,
              yPercent: 390 / STANDARD_CANVAS_HEIGHT,
              fontSize: 18,
              color: "#000000",
              fontWeight: "normal",
              fontFamily: "Arial",
              textAlign: "center",
              maxWidth: 480,
              lineHeight: 1.4,
              visible: true,
              defaultText:
                "Penghargaan diberikan kepada yang bersangkutan atas dedikasi dan kontribusinya",
              useDefaultText: true,
            } as TextLayerConfig);
        }
        existingLayoutRef.current = existingLayout;
        setPrintSettings(existingLayout?.print ?? {});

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
              const normalized = normalizeLayers(
                layout.certificate.textLayers as TextLayer[],
                dims,
              ).map((l) => {
                if (l.id === "certificate_no" || l.id === "issue_date") {
                  const clean: TextLayer = { ...l };
                  delete clean.textAlign;
                  return clean;
                }
                return l;
              });
              setCertificateTextLayers(normalized);
              if (layout.certificate.photoLayers?.length)
                setCertificatePhotoLayers(layout.certificate.photoLayers);
              if (layout.certificate.qrLayers?.length)
                setCertificateQRLayers(layout.certificate.qrLayers);
            } else {
              const defaults = buildDefaultCertLayers(dims.width, dims.height);
              setCertificateTextLayers(defaults as TextLayer[]);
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
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((!selectedLayerId && !selectedPhotoLayerId && !selectedQRLayerId) || renamingLayerId)
        return;
      const active = document.activeElement;
      if (
        active &&
        (active.tagName === "INPUT" ||
          active.tagName === "TEXTAREA" ||
          (active as HTMLElement).isContentEditable ||
          (active as HTMLElement).contentEditable === "true")
      )
        return;

      if ((e.key === "Delete" || e.key === "Backspace") && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        if (selectedLayerId) deleteLayer(selectedLayerId);
        else if (selectedPhotoLayerId) deletePhotoLayer(selectedPhotoLayerId);
        else if (selectedQRLayerId) deleteQRLayer(selectedQRLayerId);
        return;
      }

      const isArrow = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key);
      if (!isArrow) return;
      e.preventDefault();

      let step = 1;
      if (e.shiftKey) step = 10;
      if (e.altKey) step = 0.1;
      const tw = templateImageDimensions?.width || STANDARD_CANVAS_WIDTH;
      const th = templateImageDimensions?.height || STANDARD_CANVAS_HEIGHT;
      const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
      const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;

      if (selectedLayerId) {
        const layer = textLayers.find((l) => l.id === selectedLayerId);
        if (!layer) return;
        const nx = Math.max(0, Math.min(tw, layer.x + dx));
        const ny = Math.max(0, Math.min(th, layer.y + dy));
        const setter = configMode === "certificate" ? setCertificateTextLayers : setScoreTextLayers;
        setter((prev) =>
          prev.map((l) =>
            l.id === selectedLayerId
              ? {
                  ...l,
                  x: Math.round(nx * 10) / 10,
                  y: Math.round(ny * 10) / 10,
                  xPercent: nx / tw,
                  yPercent: ny / th,
                }
              : l,
          ),
        );
      }
      if (selectedPhotoLayerId) {
        const photo = photoLayers.find((l) => l.id === selectedPhotoLayerId);
        if (!photo) return;
        const cx = photo.xPercent * tw,
          cy = photo.yPercent * th;
        const nx = Math.max(0, Math.min(tw, cx + dx));
        const ny = Math.max(0, Math.min(th, cy + dy));
        const setter =
          configMode === "certificate" ? setCertificatePhotoLayers : setScorePhotoLayers;
        setter((prev) =>
          prev.map((l) =>
            l.id === selectedPhotoLayerId
              ? {
                  ...l,
                  x: Math.round(nx * 10) / 10,
                  y: Math.round(ny * 10) / 10,
                  xPercent: nx / tw,
                  yPercent: ny / th,
                }
              : l,
          ),
        );
      }
      if (selectedQRLayerId) {
        const qr = qrLayers.find((l) => l.id === selectedQRLayerId);
        if (!qr) return;
        const cx = qr.xPercent * tw,
          cy = qr.yPercent * th;
        const nx = Math.max(0, Math.min(tw, cx + dx));
        const ny = Math.max(0, Math.min(th, cy + dy));
        const setter = configMode === "certificate" ? setCertificateQRLayers : setScoreQRLayers;
        setter((prev) =>
          prev.map((l) =>
            l.id === selectedQRLayerId
              ? {
                  ...l,
                  x: Math.round(nx * 10) / 10,
                  y: Math.round(ny * 10) / 10,
                  xPercent: nx / tw,
                  yPercent: ny / th,
                }
              : l,
          ),
        );
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    selectedLayerId,
    selectedPhotoLayerId,
    selectedQRLayerId,
    renamingLayerId,
    textLayers,
    photoLayers,
    qrLayers,
    configMode,
    templateImageDimensions,
    setCertificateTextLayers,
    setScoreTextLayers,
    setCertificatePhotoLayers,
    setScorePhotoLayers,
    setCertificateQRLayers,
    setScoreQRLayers,
    deleteLayer,
    deletePhotoLayer,
    deleteQRLayer,
  ]);

  useEffect(() => {
    if (!certificateImageDimensions) return;
    const last = lastCertDimensionsRef.current;
    if (
      last &&
      last.width === certificateImageDimensions.width &&
      last.height === certificateImageDimensions.height
    )
      return;
    lastCertDimensionsRef.current = certificateImageDimensions;
    setCertificateTextLayers((prev) => {
      if (!prev.length) return prev;
      return prev.map((l) => {
        const xPct =
          l.xPercent ?? (l.x || 0) / (certificateImageDimensions.width || STANDARD_CANVAS_WIDTH);
        const yPct =
          l.yPercent ?? (l.y || 0) / (certificateImageDimensions.height || STANDARD_CANVAS_HEIGHT);
        return {
          ...l,
          x: Math.round(xPct * certificateImageDimensions.width),
          y: Math.round(yPct * certificateImageDimensions.height),
          xPercent: xPct,
          yPercent: yPct,
        };
      });
    });
  }, [certificateImageDimensions?.width, certificateImageDimensions?.height]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!scoreImageDimensions) return;
    const last = lastScoreDimensionsRef.current;
    if (
      last &&
      last.width === scoreImageDimensions.width &&
      last.height === scoreImageDimensions.height
    )
      return;
    lastScoreDimensionsRef.current = scoreImageDimensions;
    setScoreTextLayers((prev) => {
      if (!prev.length) return prev;
      return prev.map((l) => {
        const xPct =
          l.xPercent ?? (l.x || 0) / (scoreImageDimensions.width || STANDARD_CANVAS_WIDTH);
        const yPct =
          l.yPercent ?? (l.y || 0) / (scoreImageDimensions.height || STANDARD_CANVAS_HEIGHT);
        return {
          ...l,
          x: Math.round(xPct * scoreImageDimensions.width),
          y: Math.round(yPct * scoreImageDimensions.height),
          xPercent: xPct,
          yPercent: yPct,
        };
      });
    });
  }, [scoreImageDimensions?.width, scoreImageDimensions?.height]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const updateScale = () => {
      if (!canvasRef.current) return;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (!canvasRef.current) return;
          const cw = canvasRef.current.offsetWidth;
          const ch = canvasRef.current.offsetHeight;
          if (cw <= 0 || (isDesktop && ch <= 0)) return;
          const tw = templateImageDimensions?.width || STANDARD_CANVAS_WIDTH;
          const th = templateImageDimensions?.height || STANDARD_CANVAS_HEIGHT;
          const sx = cw / tw,
            sy = ch / th;
          const scale = isDesktop ? Math.min(sx, sy) : sx;
          if (isNaN(scale) || !isFinite(scale) || scale <= 0) return;
          setCanvasScale(scale);
        });
      });
    };
    const t1 = setTimeout(updateScale, 50);
    const t2 = setTimeout(updateScale, 100);
    const t3 = setTimeout(updateScale, 200);
    window.addEventListener("resize", updateScale);
    let ro: ResizeObserver | null = null;
    const el = canvasRef.current;
    if (el && typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => requestAnimationFrame(updateScale));
      ro.observe(el);
    }
    updateScale();
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      window.removeEventListener("resize", updateScale);
      if (ro && el) ro.unobserve(el);
    };
  }, [
    template,
    baseState.templateImageUrl,
    textLayers.length,
    templateImageDimensions,
    isDesktop,
    canvasRef,
    setCanvasScale,
  ]);

  const centerLayer = useCallback(
    (kind: "text" | "photo" | "qr", id: string, axis: "x" | "y") => {
      const tw = templateImageDimensions?.width || STANDARD_CANVAS_WIDTH;
      const th = templateImageDimensions?.height || STANDARD_CANVAS_HEIGHT;

      if (kind === "text") {
        const layer = textLayers.find((l) => l.id === id);
        if (!layer) return;
        if (axis === "x") {
          const xPercent = centeredAnchorPercent(textLayerCenterOffsetXPercent(layer));
          updateLayer(id, { xPercent, x: Math.round(xPercent * tw) });
        } else {
          const yPercent = centeredAnchorPercent(0);
          updateLayer(id, { yPercent, y: Math.round(yPercent * th) });
        }
      } else if (kind === "photo") {
        const layer = photoLayers.find((l) => l.id === id);
        if (!layer) return;
        if (axis === "x") {
          const xPercent = centeredAnchorPercent((layer.widthPercent ?? 0) / 2);
          updatePhotoLayer(id, { xPercent, x: Math.round(xPercent * tw) });
        } else {
          const yPercent = centeredAnchorPercent((layer.heightPercent ?? 0) / 2);
          updatePhotoLayer(id, { yPercent, y: Math.round(yPercent * th) });
        }
      } else {
        const layer = qrLayers.find((l) => l.id === id);
        if (!layer) return;
        if (axis === "x") {
          const xPercent = centeredAnchorPercent((layer.widthPercent ?? 0) / 2);
          updateQRLayer(id, { xPercent, x: Math.round(xPercent * tw) });
        } else {
          const yPercent = centeredAnchorPercent((layer.heightPercent ?? 0) / 2);
          updateQRLayer(id, { yPercent, y: Math.round(yPercent * th) });
        }
      }
    },
    [
      templateImageDimensions,
      textLayers,
      photoLayers,
      qrLayers,
      updateLayer,
      updatePhotoLayer,
      updateQRLayer,
    ],
  );

  const initializeDefaultCertificateLayers = useCallback(() => {
    const layers = buildDefaultCertLayers(STANDARD_CANVAS_WIDTH, STANDARD_CANVAS_HEIGHT);
    setCertificateTextLayers(layers as TextLayer[]);
    if (layers.length) setSelectedLayerId(layers[0].id);
  }, [setCertificateTextLayers, setSelectedLayerId]);

  const buildLayoutConfig = useCallback((): TemplateLayoutConfig | null => {
    if (!template) return null;
    const cleanLayerForSave = (l: TextLayer, stripAlign: boolean): TextLayerConfig => {
      const clean: TextLayer = { ...l };
      delete clean.isDragging;
      delete clean.isEditing;
      if (stripAlign) delete clean.textAlign;
      return clean;
    };
    const layoutConfig: TemplateLayoutConfig = {
      certificate: {
        textLayers: certificateTextLayers.map((l) =>
          cleanLayerForSave(l, l.id === "certificate_no" || l.id === "issue_date"),
        ),
        photoLayers: photoState.certificatePhotoLayers,
        qrLayers: qrState.certificateQRLayers,
        // Lines are not drawn in this editor: keep the ones the template has.
        ...(existingLayoutRef.current?.certificate?.lineLayers
          ? { lineLayers: existingLayoutRef.current.certificate.lineLayers }
          : {}),
      },
      canvas: { width: STANDARD_CANVAS_WIDTH, height: STANDARD_CANVAS_HEIGHT },
      // Keep the template's own version: 1.1 layouts carry explicit nudges, and writing "1.0" back
      // would switch the renderer's built-in position adjustments on again.
      version: existingLayoutRef.current?.version ?? "1.0",
      lastSavedAt: new Date().toISOString(),
      // The editor does not manage numbering or PDF backgrounds; keep what the template already has.
      ...(existingLayoutRef.current?.numbering
        ? { numbering: existingLayoutRef.current.numbering }
        : {}),
      ...(existingLayoutRef.current?.pdfBackground
        ? { pdfBackground: existingLayoutRef.current.pdfBackground }
        : {}),
      ...(existingLayoutRef.current?.computed
        ? { computed: existingLayoutRef.current.computed }
        : {}),
      ...(existingLayoutRef.current?.dateVariables
        ? { dateVariables: existingLayoutRef.current.dateVariables }
        : {}),
      ...(existingLayoutRef.current?.issueDateFrom
        ? { issueDateFrom: existingLayoutRef.current.issueDateFrom }
        : {}),
      ...(existingLayoutRef.current?.defaultValidity
        ? { defaultValidity: existingLayoutRef.current.defaultValidity }
        : {}),
      ...(existingLayoutRef.current?.page ? { page: existingLayoutRef.current.page } : {}),
      ...(Object.keys(printSettings).length > 0 ? { print: printSettings } : {}),
    };
    if (template.is_dual_template) {
      layoutConfig.score = {
        textLayers: scoreTextLayers.map((l) => cleanLayerForSave(l, l.id === "issue_date")),
        photoLayers: photoState.scorePhotoLayers,
        qrLayers: qrState.scoreQRLayers,
        ...(existingLayoutRef.current?.score?.lineLayers
          ? { lineLayers: existingLayoutRef.current.score.lineLayers }
          : {}),
      };
    }
    return layoutConfig;
  }, [
    template,
    certificateTextLayers,
    scoreTextLayers,
    photoState.certificatePhotoLayers,
    photoState.scorePhotoLayers,
    qrState.certificateQRLayers,
    qrState.scoreQRLayers,
    printSettings,
  ]);

  const handleSave = useCallback(async () => {
    if (!template) return;
    const missing = findMissingRequiredFields(certificateTextLayers, {
      issueDateFrom: existingLayoutRef.current?.issueDateFrom,
    });
    if (missing.length) {
      toast.error(t("configure.missingRequiredFields").replace("{fields}", missing.join(", ")));
      return;
    }
    const layoutConfig = buildLayoutConfig();
    if (!layoutConfig) return;
    setSaving(true);
    try {
      await saveTemplateLayout(template.id, layoutConfig);
      clearPendingPhotoUploads();
      setSavedSerialized(currentSerialized);
      setJustSaved(true);
      toast.success(t("configure.saveSuccess"));
    } catch {
      toast.error(t("configure.saveFailed"));
    } finally {
      setSaving(false);
    }
  }, [
    template,
    certificateTextLayers,
    buildLayoutConfig,
    clearPendingPhotoUploads,
    currentSerialized,
    t,
    setSaving,
  ]);

  const handleExportLayout = useCallback(() => {
    const layoutConfig = buildLayoutConfig();
    if (!template || !layoutConfig) return;
    const blob = new Blob([`${JSON.stringify(layoutConfig, null, 2)}\n`], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = layoutJsonFileName(template.name);
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    toast.success(t("app.editor.exportSuccess"));
  }, [buildLayoutConfig, template, t]);

  const handleImportLayout = useCallback(
    (rawJson: string) => {
      const parsed = parseLayoutJson(rawJson);
      if (!parsed.ok) {
        toast.error(
          t(
            parsed.error === "invalidJson"
              ? "app.editor.importInvalidJson"
              : "app.editor.importInvalidLayout",
          ),
        );
        return;
      }

      const imported = parsed.layout;
      const merged: TemplateLayoutConfig = {
        ...imported,
        pdfBackground: imported.pdfBackground ?? existingLayoutRef.current?.pdfBackground,
      };
      existingLayoutRef.current = merged;

      const frontDims = certificateImageDimensions ?? {
        width: STANDARD_CANVAS_WIDTH,
        height: STANDARD_CANVAS_HEIGHT,
      };
      const frontText = normalizeLayers(
        (merged.certificate?.textLayers ?? []) as TextLayer[],
        frontDims,
      ).map((l) => {
        if (l.id === "certificate_no" || l.id === "issue_date") {
          const clean: TextLayer = { ...l };
          delete clean.textAlign;
          return clean;
        }
        return l;
      });

      setCertificateTextLayers(frontText);
      setCertificatePhotoLayers(merged.certificate?.photoLayers ?? []);
      setCertificateQRLayers(merged.certificate?.qrLayers ?? []);
      setPrintSettings(merged.print ?? {});

      if (template?.is_dual_template && merged.score) {
        const backDims = scoreImageDimensions ?? frontDims;
        const backText = normalizeLayers(
          (merged.score.textLayers ?? []) as TextLayer[],
          backDims,
        ).map((l) => {
          if (l.id === "issue_date") {
            const clean: TextLayer = { ...l };
            delete clean.textAlign;
            return clean;
          }
          return l;
        });
        setScoreTextLayers(backText);
        setScorePhotoLayers(merged.score.photoLayers ?? []);
        setScoreQRLayers(merged.score.qrLayers ?? []);
      }

      setJustSaved(false);
      toast.success(t("app.editor.importSuccess"));
    },
    [
      template?.is_dual_template,
      certificateImageDimensions,
      scoreImageDimensions,
      setCertificateTextLayers,
      setCertificatePhotoLayers,
      setCertificateQRLayers,
      setScoreTextLayers,
      setScorePhotoLayers,
      setScoreQRLayers,
      t,
    ],
  );

  useEffect(() => {
    const handleShortcuts = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const key = e.key.toLowerCase();

      if (!e.shiftKey && key === "s") {
        e.preventDefault();
        if (!saving) void handleSave();
        return;
      }

      // Let native undo/redo work inside text inputs and textareas.
      const active = document.activeElement;
      if (
        active &&
        (active.tagName === "INPUT" ||
          active.tagName === "TEXTAREA" ||
          (active as HTMLElement).isContentEditable)
      ) {
        return;
      }

      if (key === "z" && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if ((key === "z" && e.shiftKey) || (key === "y" && !e.shiftKey)) {
        e.preventDefault();
        handleRedo();
      } else if (key === "d" && !e.shiftKey && selectedLayerId && !renamingLayerId) {
        e.preventDefault();
        duplicateLayer(selectedLayerId);
      }
    };
    window.addEventListener("keydown", handleShortcuts);
    return () => window.removeEventListener("keydown", handleShortcuts);
  }, [
    handleSave,
    handleUndo,
    handleRedo,
    saving,
    selectedLayerId,
    renamingLayerId,
    duplicateLayer,
  ]);

  return {
    ...baseState,
    ...textState,
    ...photoState,
    ...qrState,
    ...dragState,
    centerLayer,
    initializeDefaultCertificateLayers,
    handleSave,
    handleExportLayout,
    handleImportLayout,
    handleUndo,
    handleRedo,
    canUndo,
    canRedo,
    isDirty,
    justSaved,
    printSettings,
    setPrintSettings,
    t,
    router,
  };
}
