"use client";

import { useActionState } from "react";
import { Field } from "@/components/site/Field";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";
import { createOrganization, type CreateOrganizationState } from "../../actions";
import { organizationTypes } from "../../content";

/** Name and kind of the new organization; the Server Action opens it when it is created. */
export function CreateOrganizationForm() {
  const { t } = useLanguage();
  const [state, action, pending] = useActionState<CreateOrganizationState, FormData>(
    createOrganization,
    {},
  );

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

      {state.error && state.error !== "name" && (
        <p
          role="alert"
          className="rounded-[10px] border border-danger/40 bg-danger/5 px-3.5 py-3 text-sm text-ink"
        >
          {t(state.error === "forbidden" ? "app.org.forbidden" : "app.org.createFailed")}
        </p>
      )}

      <button type="submit" disabled={pending} className={cn(buttonStyles(), "w-full sm:w-auto")}>
        {t(pending ? "app.org.creating" : "app.org.createSubmit")}
      </button>
    </form>
  );
}
