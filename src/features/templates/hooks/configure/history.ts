import type {
  NumberingConfig,
  PhotoLayerConfig,
  PrintSettings,
  QRCodeLayerConfig,
} from "@/types/template-layout";
import type { TextLayer } from "./types";

export interface EditorSnapshot {
  certificateTextLayers: TextLayer[];
  scoreTextLayers: TextLayer[];
  certificatePhotoLayers: PhotoLayerConfig[];
  scorePhotoLayers: PhotoLayerConfig[];
  certificateQRLayers: QRCodeLayerConfig[];
  scoreQRLayers: QRCodeLayerConfig[];
  printSettings: PrintSettings;
  numberingConfig?: NumberingConfig | null;
}

export interface HistoryState<T> {
  past: T[];
  present: T;
  future: T[];
}

export const MAX_EDITOR_HISTORY = 50;

/**
 * Produces a stable JSON string for dirty-checking and history deduplication,
 * stripping ephemeral drag/edit UI flags from text layers.
 */
export function serializeEditorSnapshot(snapshot: EditorSnapshot): string {
  const cleanText = (layers: TextLayer[]) =>
    layers.map((layer) => {
      const rest = { ...layer };
      delete rest.isDragging;
      delete rest.isEditing;
      return rest;
    });

  return JSON.stringify({
    certificateTextLayers: cleanText(snapshot.certificateTextLayers),
    scoreTextLayers: cleanText(snapshot.scoreTextLayers),
    certificatePhotoLayers: snapshot.certificatePhotoLayers,
    scorePhotoLayers: snapshot.scorePhotoLayers,
    certificateQRLayers: snapshot.certificateQRLayers,
    scoreQRLayers: snapshot.scoreQRLayers,
    printSettings: snapshot.printSettings,
    numberingConfig: snapshot.numberingConfig ?? null,
  });
}

export function cloneEditorSnapshot(snapshot: EditorSnapshot): EditorSnapshot {
  return structuredClone(snapshot);
}

export function createHistory<T>(initial: T): HistoryState<T> {
  return { past: [], present: initial, future: [] };
}

export function pushHistory<T>(
  state: HistoryState<T>,
  next: T,
  maxEntries: number = MAX_EDITOR_HISTORY,
): HistoryState<T> {
  const past = [...state.past, state.present];
  const trimmedPast = past.length > maxEntries ? past.slice(past.length - maxEntries) : past;
  return { past: trimmedPast, present: next, future: [] };
}

export function undoHistory<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.past.length === 0) return state;
  const previous = state.past[state.past.length - 1];
  return {
    past: state.past.slice(0, -1),
    present: previous,
    future: [state.present, ...state.future],
  };
}

export function redoHistory<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.future.length === 0) return state;
  const next = state.future[0];
  return {
    past: [...state.past, state.present],
    present: next,
    future: state.future.slice(1),
  };
}

export function canUndo<T>(state: HistoryState<T>): boolean {
  return state.past.length > 0;
}

export function canRedo<T>(state: HistoryState<T>): boolean {
  return state.future.length > 0;
}
