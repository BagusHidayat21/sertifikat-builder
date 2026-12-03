import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface StageNoteProps {
  icon: LucideIcon;
  tone: "verified" | "brand";
  title: string;
  note?: string;
  className?: string;
}

/** A small floating card on a product picture ("Valid certificate", "Sent by email"). */
export function StageNote({ icon: Icon, tone, title, note, className }: StageNoteProps) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-2xl border border-line bg-paper py-2.5 pl-2.5 pr-4 text-left shadow-[0_16px_32px_-16px_rgb(14_42_71/0.35)]",
        className,
      )}
    >
      <span
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-xl",
          tone === "verified" ? "bg-verified/10 text-verified" : "bg-brand/10 text-brand-strong",
        )}
      >
        <Icon className="size-[1.15rem]" aria-hidden="true" />
      </span>
      <span>
        <span className="block text-sm font-semibold text-ink">{title}</span>
        {note && <span className="block text-xs text-ink-soft">{note}</span>}
      </span>
    </div>
  );
}
