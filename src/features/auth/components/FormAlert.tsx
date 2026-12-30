import { AlertCircle, MailCheck } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface FormAlertProps {
  tone: "error" | "info";
  children: ReactNode;
}

/** A message above a form. Errors are announced at once (role="alert"), info politely. */
export function FormAlert({ tone, children }: FormAlertProps) {
  const Icon = tone === "error" ? AlertCircle : MailCheck;
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex gap-3 rounded-lg border px-3.5 py-3 text-sm leading-relaxed",
        tone === "error"
          ? "border-destructive/30 bg-destructive/10 text-ink"
          : "border-brand/30 bg-brand/10 text-ink",
      )}
    >
      <Icon
        className={cn(
          "mt-0.5 size-4 shrink-0",
          tone === "error" ? "text-destructive" : "text-brand-strong",
        )}
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
