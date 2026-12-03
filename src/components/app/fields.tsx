"use client";

import { type SelectHTMLAttributes, type TextareaHTMLAttributes, useId } from "react";
import { inputStyles } from "@/components/site/Field";
import { cn } from "@/lib/utils";

interface Wrapped {
  label: string;
  hint?: string;
  error?: string;
}

function Describe({ id, hint, error }: { id: string; hint?: string; error?: string }) {
  if (error) {
    return (
      <p id={`${id}-error`} className="mt-1.5 text-sm font-medium text-destructive">
        {error}
      </p>
    );
  }
  return hint ? (
    <p id={`${id}-hint`} className="mt-1.5 text-sm text-ink-soft">
      {hint}
    </p>
  ) : null;
}

function describedBy(id: string, hint?: string, error?: string) {
  return error ? `${id}-error` : hint ? `${id}-hint` : undefined;
}

/** Multi-line text with label, hint and error, like `Field`. */
export function TextareaField({
  label,
  hint,
  error,
  className,
  ...textarea
}: Wrapped & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id">) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="text-sm font-semibold text-ink">
        {label}
      </label>
      <textarea
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={cn(inputStyles, "mt-2 h-auto min-h-24 py-2.5 leading-relaxed")}
        {...textarea}
      />
      <Describe id={id} hint={hint} error={error} />
    </div>
  );
}

/** A native select with label, hint and error, like `Field`. */
export function SelectField({
  label,
  hint,
  error,
  className,
  children,
  ...select
}: Wrapped & Omit<SelectHTMLAttributes<HTMLSelectElement>, "id">) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className="text-sm font-semibold text-ink">
        {label}
      </label>
      <select
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={cn(inputStyles, "mt-2 pr-8")}
        {...select}
      >
        {children}
      </select>
      <Describe id={id} hint={hint} error={error} />
    </div>
  );
}
