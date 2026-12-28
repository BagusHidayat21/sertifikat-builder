"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useUnsavedChangesWarning } from "@/hooks/useUnsavedChangesWarning";
import type {
  NumberingConfig,
  PhotoLayerConfig,
  PrintSettings,
  QRCodeLayerConfig,
} from "@/types/template-layout";
import type { Template } from "../../types";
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
} from "./history";
import type { TextLayer } from "./types";

interface UseConfigureHistoryOptions {
  loading: boolean;
  template: Template | null;
  snapshot: EditorSnapshot;
  setCertificateTextLayers: React.Dispatch<React.SetStateAction<TextLayer[]>>;
  setScoreTextLayers: React.Dispatch<React.SetStateAction<TextLayer[]>>;
  setCertificatePhotoLayers: React.Dispatch<React.SetStateAction<PhotoLayerConfig[]>>;
  setScorePhotoLayers: React.Dispatch<React.SetStateAction<PhotoLayerConfig[]>>;
  setCertificateQRLayers: React.Dispatch<React.SetStateAction<QRCodeLayerConfig[]>>;
  setScoreQRLayers: React.Dispatch<React.SetStateAction<QRCodeLayerConfig[]>>;
  setPrintSettings: React.Dispatch<React.SetStateAction<PrintSettings>>;
  setNumberingConfig: React.Dispatch<React.SetStateAction<NumberingConfig | null>>;
}

/**
 * Manages undo/redo snapshot history, dirty-state tracking, and the unsaved-changes tab warning.
 */
export function useConfigureHistory({
  loading,
  template,
  snapshot,
  setCertificateTextLayers,
  setScoreTextLayers,
  setCertificatePhotoLayers,
  setScorePhotoLayers,
  setCertificateQRLayers,
  setScoreQRLayers,
  setPrintSettings,
  setNumberingConfig,
}: UseConfigureHistoryOptions) {
  const [history, setHistory] = useState<HistoryState<EditorSnapshot> | null>(null);
  const historyRef = useRef<HistoryState<EditorSnapshot> | null>(null);
  const [savedSerialized, setSavedSerialized] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const applyingHistoryRef = useRef(false);
  const latestPresentSerializedRef = useRef<string | null>(null);

  const currentSerialized = serializeEditorSnapshot(snapshot);
  const isDirty = savedSerialized !== null && currentSerialized !== savedSerialized;
  const canUndo = history !== null && hasUndo(history);
  const canRedo = history !== null && hasRedo(history);

  // Initialize history baseline once loading settles (including dual score image load).
  useEffect(() => {
    if (loading || !template) return;
    if (savedSerialized !== null) return;
    const timer = setTimeout(() => {
      const baseline = cloneEditorSnapshot(snapshot);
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
      const nextSnap = cloneEditorSnapshot(snapshot);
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
    (next: EditorSnapshot) => {
      applyingHistoryRef.current = true;
      latestPresentSerializedRef.current = serializeEditorSnapshot(next);
      setCertificateTextLayers(next.certificateTextLayers);
      setScoreTextLayers(next.scoreTextLayers);
      setCertificatePhotoLayers(next.certificatePhotoLayers);
      setScorePhotoLayers(next.scorePhotoLayers);
      setCertificateQRLayers(next.certificateQRLayers);
      setScoreQRLayers(next.scoreQRLayers);
      setPrintSettings(next.printSettings);
      setNumberingConfig(next.numberingConfig ?? null);
      setJustSaved(false);
    },
    [
      setCertificateTextLayers,
      setScoreTextLayers,
      setCertificatePhotoLayers,
      setScorePhotoLayers,
      setCertificateQRLayers,
      setScoreQRLayers,
      setPrintSettings,
      setNumberingConfig,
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

  const markSaved = useCallback(() => {
    setSavedSerialized(currentSerialized);
    setJustSaved(true);
  }, [currentSerialized]);

  const markUnsaved = useCallback(() => {
    setJustSaved(false);
  }, []);

  useUnsavedChangesWarning(isDirty);

  return {
    handleUndo,
    handleRedo,
    canUndo,
    canRedo,
    isDirty,
    justSaved,
    markSaved,
    markUnsaved,
  };
}
