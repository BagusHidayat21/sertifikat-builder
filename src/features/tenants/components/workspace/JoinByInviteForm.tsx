"use client";

import type { Route } from "next";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { useId, useState } from "react";
import { inputStyles } from "@/components/site/Field";
import { buttonStyles } from "@/components/site/button-styles";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";

/** Extracts an invite token from either a full `/invite/<token>` URL or a raw token string. */
function parseInviteToken(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const pathMatch = trimmed.match(/\/invite\/([A-Za-z0-9_-]{8,128})(?:[/?#]|$)/);
  if (pathMatch?.[1]) return pathMatch[1];
  if (/^[A-Za-z0-9_-]{8,128}$/.test(trimmed)) return trimmed;
  return null;
}

/** Interactive form that lets a user paste an invitation link or code and open `/invite/<token>`. */
export function JoinByInviteForm() {
  const { t } = useLanguage();
  const router = useRouter();
  const inputId = useId();
  const errorId = useId();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = parseInviteToken(value);
    if (!token) {
      setError(t("app.access.inviteInvalid"));
      return;
    }
    setError(null);
    router.push(`/invite/${encodeURIComponent(token)}` as Route);
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 space-y-2.5" noValidate>
      <div>
        <label htmlFor={inputId} className="sr-only">
          {t("app.access.inviteInputLabel")}
        </label>
        <input
          id={inputId}
          type="text"
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            if (error) setError(null);
          }}
          placeholder={t("app.access.invitePlaceholder")}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          className={cn(inputStyles, "h-10 text-sm", error && "border-danger")}
        />
      </div>
      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-danger">
          {error}
        </p>
      )}
      <div className="flex justify-end">
        <button
          type="submit"
          className={buttonStyles({ variant: "secondary", size: "sm" })}
        >
          {t("app.access.inviteOpen")}
          <ArrowRight aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}
