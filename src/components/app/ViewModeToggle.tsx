"use client";

import { LayoutGrid, List } from "lucide-react";
import { type ReactNode, useCallback, useSyncExternalStore } from "react";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";

export type ViewMode = "card" | "list";

const STORAGE_PREFIX = "certivo:view:";
const CHANGE_EVENT = "certivo:view-change";

function readStoredMode(key: string, fallback: ViewMode): ViewMode {
  try {
    const val = window.localStorage.getItem(`${STORAGE_PREFIX}${key}`);
    return val === "card" || val === "list" ? val : fallback;
  } catch {
    return fallback;
  }
}

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CHANGE_EVENT, callback);
  };
}

/** Persistent per-page card/list view preference (SSR-safe via useSyncExternalStore). */
export function useViewMode(storageKey: string, defaultMode: ViewMode = "list") {
  const mode = useSyncExternalStore(
    subscribe,
    () => readStoredMode(storageKey, defaultMode),
    () => defaultMode,
  );

  const setMode = useCallback(
    (next: ViewMode) => {
      try {
        window.localStorage.setItem(`${STORAGE_PREFIX}${storageKey}`, next);
      } catch {
        // Ignore storage errors (private mode / quota).
      }
      window.dispatchEvent(new Event(CHANGE_EVENT));
    },
    [storageKey],
  );

  return [mode, setMode] as const;
}

interface ViewModeToggleProps {
  mode: ViewMode;
  onChange: (next: ViewMode) => void;
  className?: string;
}

/** Segmented toggle for switching between Card and List layouts. */
export function ViewModeToggle({ mode, onChange, className }: ViewModeToggleProps) {
  const { t } = useLanguage();
  const options: Array<{ value: ViewMode; label: string; icon: typeof List }> = [
    { value: "list", label: t("app.batch.viewList"), icon: List },
    { value: "card", label: t("app.batch.viewCard"), icon: LayoutGrid },
  ];

  return (
    <div
      role="group"
      aria-label={t("app.batch.viewLabel")}
      className={cn(
        "inline-grid shrink-0 grid-cols-2 rounded-lg border border-line bg-surface p-0.5 text-xs",
        className,
      )}
    >
      {options.map(({ value, label, icon: Icon }) => {
        const active = mode === value;
        return (
          <button
            key={value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(value)}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1 font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40",
              active
                ? "bg-paper text-ink shadow-sm ring-1 ring-line/60"
                : "text-ink-soft hover:text-ink",
            )}
          >
            <Icon className="size-3.5 shrink-0" aria-hidden="true" />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}

interface ViewModeFrameProps {
  storageKey: string;
  defaultMode?: ViewMode;
  /** Optional metadata shown on the left side of the compact view toolbar. */
  meta?: ReactNode;
  list: ReactNode;
  card: ReactNode;
  toolbarClassName?: string;
}

/**
 * Lightweight client shell around server-rendered Card and List views.
 * Keeps data fetching on the server while making Card ↔ List switching instant and persistent.
 */
export function ViewModeFrame({
  storageKey,
  defaultMode = "list",
  meta,
  list,
  card,
  toolbarClassName,
}: ViewModeFrameProps) {
  const [mode, setMode] = useViewMode(storageKey, defaultMode);

  return (
    <>
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2 text-xs sm:px-4",
          toolbarClassName,
        )}
      >
        <div className="min-w-0 text-ink-soft">{meta}</div>
        <ViewModeToggle mode={mode} onChange={setMode} className="ml-auto" />
      </div>
      {mode === "card" ? card : list}
    </>
  );
}
