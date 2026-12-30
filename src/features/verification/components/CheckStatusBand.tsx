import { BadgeCheck, CalendarX2 } from "lucide-react";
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
 * Compact top verification status bar on /verify/[...certificate_no]:
 * flat, high-clarity verdict + timestamp so the certificate itself sits immediately above the fold.
 */
export function CheckStatusBand({
  expired,
  title,
  lead,
  checkedAt,
  checkedAtIso,
}: CheckStatusBandProps) {
  const Icon = expired ? CalendarX2 : BadgeCheck;

  return (
    <div
      className={cn(
        "border-b",
        expired ? "border-line bg-surface" : "border-verified/20 bg-verified/[0.06]",
      )}
    >
      <Container className="flex flex-col gap-1.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <div className="flex items-start gap-2.5 sm:items-center">
          <Icon
            className={cn(
              "mt-0.5 size-[1.125rem] shrink-0 sm:mt-0",
              expired ? "text-danger" : "text-verified",
            )}
            aria-hidden="true"
          />
          <p className="text-sm leading-snug text-ink-soft">
            <span className={cn("font-semibold", expired ? "text-danger" : "text-verified")}>
              {title}
            </span>
            <span aria-hidden="true" className="mx-2 text-line">
              ·
            </span>
            <span>{lead}</span>
          </p>
        </div>

        <time
          dateTime={checkedAtIso}
          className="shrink-0 pl-7 font-mono text-xs tabular-nums text-ink-soft sm:pl-0"
        >
          {checkedAt}
        </time>
      </Container>
    </div>
  );
}
