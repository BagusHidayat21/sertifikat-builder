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
      className={buttonStyles({ className: "w-full" })}
    >
      {busy && <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />}
      {label}
    </button>
  );
}
