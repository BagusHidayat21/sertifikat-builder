"use client";

import { ImageIcon, QrCode, SlidersHorizontal, Type } from "lucide-react";
import { cn } from "@/lib/utils";

export type InspectorTab = "text" | "photo" | "qr" | "settings";

interface ConfigureSidebarHeaderProps {
  isDualTemplate: boolean;
  configMode: "certificate" | "score";
  setConfigMode: (mode: "certificate" | "score") => void;
  activeTab: InspectorTab;
  onSelectTab: (tab: InspectorTab) => void;
  textCount: number;
  photoCount: number;
  qrCount: number;
  hasSettingsTab: boolean;
  t: (key: string) => string;
}

export function ConfigureSidebarHeader({
  isDualTemplate,
  configMode,
  setConfigMode,
  activeTab,
  onSelectTab,
  textCount,
  photoCount,
  qrCount,
  hasSettingsTab,
  t,
}: ConfigureSidebarHeaderProps) {
  const tabs: Array<{
    key: InspectorTab;
    label: string;
    icon: typeof Type;
    count?: number;
  }> = [
    { key: "text", label: t("app.editor.tab.text"), icon: Type, count: textCount },
    { key: "photo", label: t("app.editor.tab.photo"), icon: ImageIcon, count: photoCount },
    { key: "qr", label: t("app.editor.tab.qr"), icon: QrCode, count: qrCount },
    ...(hasSettingsTab
      ? [{ key: "settings" as const, label: t("app.editor.tab.settings"), icon: SlidersHorizontal }]
      : []),
  ];

  return (
    <div className="shrink-0 space-y-2.5 border-b border-line bg-paper px-3 py-3 sm:px-4">
      {isDualTemplate && (
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface p-1">
          <button
            type="button"
            aria-pressed={configMode === "certificate"}
            onClick={() => setConfigMode("certificate")}
            className={cn(
              "h-8 rounded-lg px-3 text-xs font-semibold transition-colors",
              configMode === "certificate"
                ? "bg-brand-strong text-on-brand shadow-sm"
                : "text-ink-soft hover:text-ink",
            )}
          >
            {t("configure.front")}
          </button>
          <button
            type="button"
            aria-pressed={configMode === "score"}
            onClick={() => setConfigMode("score")}
            className={cn(
              "h-8 rounded-lg px-3 text-xs font-semibold transition-colors",
              configMode === "score"
                ? "bg-brand-strong text-on-brand shadow-sm"
                : "text-ink-soft hover:text-ink",
            )}
          >
            {t("configure.back")}
          </button>
        </div>
      )}

      <div
        role="tablist"
        aria-label={t("app.editor.tab.label")}
        className={cn(
          "grid gap-1 rounded-xl bg-surface p-1",
          tabs.length === 4 ? "grid-cols-4" : "grid-cols-3",
        )}
      >
        {tabs.map(({ key, label, icon: Icon, count }) => {
          const active = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectTab(key)}
              className={cn(
                "flex h-9 min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-[0.6875rem] font-semibold transition-colors",
                active
                  ? "bg-paper text-ink shadow-sm"
                  : "text-ink-soft hover:bg-paper/60 hover:text-ink",
              )}
            >
              <span className="flex items-center gap-1">
                <Icon className="size-3.5 shrink-0" aria-hidden="true" />
                {typeof count === "number" && (
                  <span className={cn("tabular-nums", active ? "text-brand-strong" : "")}>
                    {count}
                  </span>
                )}
              </span>
              <span className="max-w-full truncate leading-none">{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
