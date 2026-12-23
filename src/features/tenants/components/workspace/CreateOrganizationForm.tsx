"use client";

import type { Route } from "next";
import Link from "next/link";
import { Loader2, Plus } from "lucide-react";
import { useActionState } from "react";
import { SelectField } from "@/components/app/fields";
import { Field } from "@/components/site/Field";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { FormAlert } from "@/features/auth";
import { CURRENCY_OPTIONS } from "@/features/billing";
import { formatMoney } from "@/lib/i18n/format";
import { createOrganization, type CreateOrganizationState } from "../../actions";
import { organizationTypes } from "../../content";

interface CreateOrganizationFormProps {
  showBackLink?: boolean;
}

/**
 * Name, kind, and billing currency of the new organization; matches OrganizationSettingsForm
 * layout and auto-grants the 1x welcome bonus on the user's first organization.
 */
export function CreateOrganizationForm({ showBackLink = false }: CreateOrganizationFormProps) {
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
    <form action={action} noValidate>
      {errorMessage && (
        <div className="border-b border-line px-4 py-4 sm:px-5">
          <FormAlert tone="error">{errorMessage}</FormAlert>
        </div>
      )}

      <div className="space-y-5 px-4 py-4 sm:px-5 sm:py-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
          <SelectField
            label={t("app.org.type")}
            name="type"
            defaultValue={organizationTypes[0]?.value ?? "company"}
          >
            {organizationTypes.map((type) => (
              <option key={type.value} value={type.value}>
                {t(type.label)}
              </option>
            ))}
          </SelectField>
        </div>

        <fieldset className="border-t border-line pt-5">
          <legend className="text-sm font-semibold text-ink">{t("app.org.currency")}</legend>
          <p className="mt-0.5 text-xs text-ink-soft">{t("app.org.currencyHint")}</p>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {CURRENCY_OPTIONS.map((opt) => (
              <label
                key={opt.code}
                className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm text-ink transition-colors hover:border-ink/30 has-[:checked]:border-brand has-[:checked]:bg-brand/5"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <input
                    type="radio"
                    name="currency"
                    value={opt.code}
                    defaultChecked={opt.code === defaultCurrency}
                    className="size-4 shrink-0 accent-[rgb(var(--c-brand-strong))]"
                  />
                  <span className="truncate font-medium">{t(opt.regionLabelKey)}</span>
                </span>
                <span className="shrink-0 text-xs font-semibold tabular-nums text-ink-soft">
                  {formatMoney(opt.unitPriceMinor, opt.code, language)}/cert
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-surface/40 px-4 py-3 sm:px-5">
        {showBackLink && (
          <Link
            href={"/dashboard?semua=1" as Route}
            className={buttonStyles({ variant: "secondary", size: "sm" })}
          >
            {t("common.cancel")}
          </Link>
        )}
        <button
          type="submit"
          disabled={pending}
          aria-busy={pending}
          className={buttonStyles({ size: "sm" })}
        >
          {pending ? (
            <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />
          ) : (
            <Plus aria-hidden="true" />
          )}
          {t(pending ? "app.org.creating" : "app.org.createSubmit")}
        </button>
      </div>
    </form>
  );
}
