"use client";

import { Gift } from "lucide-react";
import { useActionState } from "react";
import { Field } from "@/components/site/Field";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { CURRENCY_OPTIONS } from "@/features/billing";
import { formatMoney } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";
import { createOrganization, type CreateOrganizationState } from "../../actions";
import { organizationTypes } from "../../content";

/** Name, kind, and billing currency of the new organization; auto-grants 1x welcome bonus. */
export function CreateOrganizationForm() {
  const { t, language } = useLanguage();
  const [state, action, pending] = useActionState<CreateOrganizationState, FormData>(
    createOrganization,
    {},
  );
  const defaultCurrency = language === "id" ? "IDR" : "USD";

  const errorMessage =
    state.error === "email_unconfirmed"
      ? t("app.org.emailUnconfirmed")
      : state.error === "org_limit"
        ? t("app.org.limitReached")
        : state.error === "forbidden"
          ? t("app.org.forbidden")
          : state.error === "failed"
            ? t("app.org.createFailed")
            : null;

  return (
    <form action={action} className="space-y-6">
      <Field
        label={t("app.org.name")}
        name="name"
        required
        minLength={2}
        maxLength={100}
        autoComplete="organization"
        defaultValue={state.name}
        hint={t("app.org.nameHint")}
        error={state.error === "name" ? t("app.org.nameError") : undefined}
      />

      <fieldset>
        <legend className="text-sm font-semibold text-ink">{t("app.org.type")}</legend>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {organizationTypes.map((type, index) => (
            <label
              key={type.value}
              className="flex cursor-pointer items-center gap-3 rounded-[10px] border border-line bg-paper px-3.5 py-3 text-sm text-ink transition-colors hover:border-ink/30 has-[:checked]:border-brand has-[:checked]:bg-brand/5"
            >
              <input
                type="radio"
                name="type"
                value={type.value}
                defaultChecked={index === 0}
                className="size-4 accent-[rgb(var(--c-brand-strong))]"
              />
              {t(type.label)}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-semibold text-ink">{t("app.org.currency")}</legend>
        <p className="mt-1 text-xs text-ink-soft">{t("app.org.currencyHint")}</p>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {CURRENCY_OPTIONS.map((opt) => (
            <label
              key={opt.code}
              className="flex cursor-pointer items-center justify-between gap-2 rounded-[10px] border border-line bg-paper px-3.5 py-2.5 text-sm text-ink transition-colors hover:border-ink/30 has-[:checked]:border-brand has-[:checked]:bg-brand/5"
            >
              <span className="flex items-center gap-2.5">
                <input
                  type="radio"
                  name="currency"
                  value={opt.code}
                  defaultChecked={opt.code === defaultCurrency}
                  className="size-4 accent-[rgb(var(--c-brand-strong))]"
                />
                <span className="font-medium">{t(opt.regionLabelKey)}</span>
              </span>
              <span className="text-xs font-semibold tabular-nums text-ink-soft">
                {formatMoney(opt.unitPriceMinor, opt.code, language)}/cert
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex items-start gap-2.5 rounded-xl border border-brand/25 bg-brand/5 px-3.5 py-3 text-xs leading-relaxed text-ink">
        <Gift className="mt-0.5 size-4 shrink-0 text-brand-strong" aria-hidden="true" />
        <span>{t("app.org.welcomeNote")}</span>
      </div>

      {errorMessage && (
        <p
          role="alert"
          className="rounded-[10px] border border-danger/40 bg-danger/5 px-3.5 py-3 text-sm text-ink"
        >
          {errorMessage}
        </p>
      )}

      <button type="submit" disabled={pending} className={cn(buttonStyles(), "w-full sm:w-auto")}>
        {t(pending ? "app.org.creating" : "app.org.createSubmit")}
      </button>
    </form>
  );
}
