import { BadgeCheck, CalendarX2, ChevronRight, FileImage } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { NumberWithBreaks } from "@/components/site/NumberWithBreaks";
import { checkPath } from "@/features/verification";
import { cn } from "@/lib/utils";

export interface ResultCardData {
  certificateNo: string;
  recipient: string;
  type: string | null;
  issued: string | null;
  expired: boolean;
  thumbnail: string | null;
  portrait: boolean;
}

interface SearchResultCardProps {
  result: ResultCardData;
  labels: { valid: string; expired: string; open: string };
}

/** One found certificate: its picture, status, number and date. Opens the check page. */
export function SearchResultCard({ result, labels }: SearchResultCardProps) {
  return (
    <Link
      href={checkPath(result.certificateNo)}
      className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-paper transition-colors hover:border-brand/60 sm:flex-row"
    >
      <div className="relative aspect-[4/3] shrink-0 border-b border-line bg-surface sm:aspect-auto sm:min-h-48 sm:w-60 sm:border-b-0 sm:border-r">
        {result.thumbnail ? (
          <Image
            src={result.thumbnail}
            alt=""
            fill
            sizes="(min-width: 640px) 15rem, 100vw"
            className={cn(
              "object-contain drop-shadow-[0_6px_12px_rgb(14_42_71/0.18)]",
              result.portrait ? "p-4" : "p-5",
            )}
          />
        ) : (
          <FileImage
            className="absolute left-1/2 top-1/2 size-8 -translate-x-1/2 -translate-y-1/2 text-ink-soft"
            aria-hidden="true"
          />
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col p-5 sm:p-6">
        <p
          className={cn(
            "inline-flex items-center gap-1.5 self-start rounded-full px-2.5 py-0.5 text-xs font-semibold",
            result.expired ? "bg-destructive/10 text-destructive" : "bg-verified/10 text-verified",
          )}
        >
          {result.expired ? (
            <CalendarX2 className="size-3.5" aria-hidden="true" />
          ) : (
            <BadgeCheck className="size-3.5" aria-hidden="true" />
          )}
          {result.expired ? labels.expired : labels.valid}
        </p>
        <h3 className="mt-3 break-words text-lg font-semibold leading-snug text-ink">
          {result.recipient}
        </h3>
        {result.type && <p className="mt-0.5 text-sm text-ink-soft">{result.type}</p>}
        <p className="mt-3 break-words text-sm text-ink">
          <NumberWithBreaks value={result.certificateNo} />
        </p>
        {result.issued && <p className="mt-0.5 text-sm text-ink-soft">{result.issued}</p>}
        <p className="mt-auto flex items-center gap-1 pt-4 text-sm font-semibold text-brand-strong">
          {labels.open}
          <ChevronRight
            className="size-4 transition-transform motion-safe:group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </p>
      </div>
    </Link>
  );
}
