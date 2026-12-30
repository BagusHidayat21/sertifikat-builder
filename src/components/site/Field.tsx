"use client";

import { Eye, EyeOff } from "lucide-react";
import { type InputHTMLAttributes, type ReactNode, useId, useState } from "react";
import { useLanguage } from "@/contexts/language";
import { cn } from "@/lib/utils";
import { inputStyles } from "./input-styles";

export { inputStyles };

interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id"> {
  label: string;
  /** Short help under the input, e.g. "At least 8 characters". */
  hint?: string;
  /** Error under the input. Also marks the input invalid for screen readers. */
  error?: string;
  /** Something on the right of the label, e.g. a "Forgot password?" link. */
  labelAside?: ReactNode;
}

/**
 * Label, input, hint and error, wired together for screen readers (aria-describedby, aria-invalid).
 * type="password" adds a show/hide button.
 */
export function Field({ label, hint, error, labelAside, type, className, ...input }: FieldProps) {
  const id = useId();
  const { t } = useLanguage();
  const [reveal, setReveal] = useState(false);
  const isPassword = type === "password";
  // The error replaces the hint, so only one of them is described at a time.
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div className={className}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[0.8125rem] font-medium text-ink">
          {label}
        </label>
        {labelAside}
      </div>
      <div className="relative mt-1.5">
        <input
          id={id}
          type={isPassword && reveal ? "text" : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(inputStyles, isPassword && "pr-11")}
          {...input}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setReveal((value) => !value)}
            aria-label={t(reveal ? "login.hidePassword" : "login.showPassword")}
            aria-pressed={reveal}
            className="absolute right-1.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-ink-soft transition-colors hover:bg-surface hover:text-ink"
          >
            {reveal ? (
              <EyeOff className="size-4" aria-hidden="true" />
            ) : (
              <Eye className="size-4" aria-hidden="true" />
            )}
          </button>
        )}
      </div>
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-ink-soft">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-xs font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
