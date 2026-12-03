import { Check, CalendarX2 } from "lucide-react";
import { Container } from "@/components/site/Container";
import { cn } from "@/lib/utils";

interface CheckStatusBandProps {
  expired: boolean;
  title: string;
  lead: string;
  /** "Checked 3 Dec 2026, 14:05 WIB". */
  checkedAt: string;
  checkedAtIso: string;
}

/**
 * First thing on the check page: is this certificate real and still valid? Green band for a valid
 * certificate. An expired one is still genuine, so it gets a calm band with a red mark, not an alarm.
 */
export function CheckStatusBand({
  expired,
  title,
  lead,
  checkedAt,
  checkedAtIso,
}: CheckStatusBandProps) {
  const Icon = expired ? CalendarX2 : Check;
  return (
    <div
      className={cn(
        "border-b",
        expired ? "border-line bg-surface" : "border-verified/20 bg-verified/10",
      )}
    >
      <Container className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
        <div className="flex items-start gap-3.5">
          <span
            className={cn(
              "mt-0.5 grid size-9 shrink-0 place-items-center rounded-full text-paper",
              expired ? "bg-destructive" : "bg-verified",
            )}
          >
            <Icon className="size-5" strokeWidth={2.5} aria-hidden="true" />
          </span>
          <div>
            <p className="text-lg font-semibold leading-snug text-ink">{title}</p>
            <p className="mt-0.5 max-w-[62ch] text-sm leading-relaxed text-ink-soft">{lead}</p>
          </div>
        </div>
        <p className="shrink-0 pl-[3.125rem] text-sm text-ink-soft sm:pl-0">
          <time dateTime={checkedAtIso}>{checkedAt}</time>
        </p>
      </Container>
    </div>
  );
}
