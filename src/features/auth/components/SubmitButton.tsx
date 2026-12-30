import { Loader2 } from "lucide-react";
import { buttonStyles } from "@/components/site/button-styles";

interface SubmitButtonProps {
  busy: boolean;
  label: string;
}

/** Full-width primary submit button with a spinner while the request runs. */
export function SubmitButton({ busy, label }: SubmitButtonProps) {
  return (
    <button
      type="submit"
      disabled={busy}
      aria-busy={busy}
      className={buttonStyles({
        className:
          "w-full shadow-[0_2px_4px_rgb(var(--c-brand-strong)/0.22),0_12px_24px_-10px_rgb(var(--c-brand-strong)/0.45)]",
      })}
    >
      {busy && (
        <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
      )}
      <span>{label}</span>
    </button>
  );
}
