"use client";

import { Hash } from "lucide-react";
import { useId } from "react";
import { inputStyles } from "@/components/site/input-styles";
import {
  formatDatePrefix,
  formatDefaultCertificateNo,
} from "@/features/certificates/default-numbering";
import { formatNumberPattern } from "@/features/certificates/numbering";
import { cn } from "@/lib/utils";
import type { NumberingConfig } from "@/types/template-layout";

interface NumberingSettingsSectionProps {
  value: NumberingConfig | null;
  templateId: string;
  tenantId?: string | null;
  tenantCode?: string | null;
  onChange: (value: NumberingConfig | null) => void;
  t: (key: string) => string;
}

type ResetPeriod = "yearly" | "monthly" | "daily" | "never";

const DEFAULT_CUSTOM_PATTERN = "CERT/{YYYY}/{SEQ:3}";

function baseScope(templateId: string): string {
  const shortId =
    templateId
      .replace(/[^a-z0-9]/gi, "")
      .slice(0, 8)
      .toLowerCase() || "tpl";
  return `tpl-${shortId}`;
}

function scopeForPeriod(templateId: string, period: ResetPeriod): string {
  const base = baseScope(templateId);
  if (period === "daily") return `${base}-{YY}{MM}{DD}`;
  if (period === "monthly") return `${base}-{YYYY}{MM}`;
  if (period === "yearly") return `${base}-{YYYY}`;
  return base;
}

function detectResetPeriod(sequenceKey: string): ResetPeriod {
  if (sequenceKey.includes("{DD}")) return "daily";
  if (sequenceKey.includes("{MM}")) return "monthly";
  if (sequenceKey.includes("{YYYY}") || sequenceKey.includes("{YY}")) return "yearly";
  return "never";
}

/**
 * Certificate numbering mode inside the template editor sidebar:
 * - Default: uses the organization's automatic daily format (`{CODE}-{YYMMDD}-{001}`).
 * - Custom: edits `certificateNo` pattern and reset period (hiding internal counter keys).
 */
export function NumberingSettingsSection({
  value,
  templateId,
  tenantCode,
  onChange,
  t,
}: NumberingSettingsSectionProps) {
  const id = useId();
  const isCustom = value !== null;
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const datePrefix = formatDatePrefix(now);
  const defaultNumberPreview = formatDefaultCertificateNo(datePrefix, 1, tenantCode || "ORG");
  const preview = isCustom ? formatNumberPattern(value.certificateNo || "", 1, todayIso) : null;
  const resetPeriod = isCustom ? detectResetPeriod(value.sequenceKey) : "yearly";

  function selectMode(custom: boolean) {
    if (!custom) {
      onChange(null);
      return;
    }
    onChange({
      ...(value ?? {}),
      certificateNo: value?.certificateNo || DEFAULT_CUSTOM_PATTERN,
      sequenceKey: value?.sequenceKey || scopeForPeriod(templateId, "yearly"),
    });
  }

  const inputClass = cn(inputStyles, "mt-1 h-9 px-2.5 text-xs");

  return (
    <section className="space-y-3 border-t border-line pt-4">
      <div>
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
          <Hash className="size-4 text-brand-strong" aria-hidden="true" />
          {t("app.editor.numbering.title")}
        </h3>
        <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
          {t("app.editor.numbering.lead")}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-lg bg-surface p-1">
        <button
          type="button"
          aria-pressed={!isCustom}
          onClick={() => selectMode(false)}
          className={cn(
            "h-8 rounded-md px-2 text-xs font-semibold transition-colors",
            !isCustom ? "bg-paper text-ink shadow-sm" : "text-ink-soft hover:text-ink",
          )}
        >
          {t("app.editor.numbering.modeDefault")}
        </button>
        <button
          type="button"
          aria-pressed={isCustom}
          onClick={() => selectMode(true)}
          className={cn(
            "h-8 rounded-md px-2 text-xs font-semibold transition-colors",
            isCustom ? "bg-paper text-ink shadow-sm" : "text-ink-soft hover:text-ink",
          )}
        >
          {t("app.editor.numbering.modeCustom")}
        </button>
      </div>

      {!isCustom ? (
        <div className="space-y-2">
          <p className="text-xs leading-relaxed text-ink-soft">
            {t("app.editor.numbering.defaultHint")}
          </p>
          <div className="flex items-center justify-between gap-2 rounded-lg border border-line bg-surface/60 px-3 py-2 text-xs">
            <span className="shrink-0 text-ink-soft">{t("app.editor.numbering.preview")}</span>
            <span className="truncate font-mono font-semibold text-ink">
              {defaultNumberPreview}
            </span>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div>
            <label htmlFor={`${id}-pattern`} className="text-xs font-semibold text-ink">
              {t("app.editor.numbering.pattern")}
            </label>
            <input
              id={`${id}-pattern`}
              type="text"
              value={value.certificateNo}
              onChange={(event) => onChange({ ...value, certificateNo: event.target.value })}
              placeholder={DEFAULT_CUSTOM_PATTERN}
              spellCheck={false}
              className={cn(inputClass, "font-mono")}
            />
          </div>
          <div>
            <label htmlFor={`${id}-reset`} className="text-xs font-semibold text-ink">
              {t("app.editor.numbering.reset")}
            </label>
            <select
              id={`${id}-reset`}
              value={resetPeriod}
              onChange={(event) =>
                onChange({
                  ...value,
                  sequenceKey: scopeForPeriod(templateId, event.target.value as ResetPeriod),
                })
              }
              className={cn(inputClass, "pr-7")}
            >
              <option value="yearly">{t("app.editor.numbering.resetYearly")}</option>
              <option value="monthly">{t("app.editor.numbering.resetMonthly")}</option>
              <option value="daily">{t("app.editor.numbering.resetDaily")}</option>
              <option value="never">{t("app.editor.numbering.resetNever")}</option>
            </select>
          </div>
          <p className="text-[0.6875rem] leading-relaxed text-ink-soft">
            {t("app.editor.numbering.tokensHint")}
          </p>
          {preview && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-line bg-surface/60 px-3 py-2 text-xs">
              <span className="shrink-0 text-ink-soft">{t("app.editor.numbering.preview")}</span>
              <span className="truncate font-mono font-semibold text-ink">{preview}</span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
