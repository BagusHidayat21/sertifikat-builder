import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SectionHeadingProps {
  /** id of the <h2>, referenced by the section's aria-labelledby. */
  id: string;
  title: string;
  lead?: ReactNode;
  className?: string;
}

/** Title and intro of a landing section. One look for all sections. */
export function SectionHeading({ id, title, lead, className }: SectionHeadingProps) {
  return (
    <div className={cn("max-w-2xl", className)}>
      <h2
        id={id}
        className="font-display text-[clamp(1.75rem,1.2rem+2vw,2.5rem)] font-bold leading-[1.15] tracking-[-0.01em] text-ink"
      >
        {title}
      </h2>
      {lead && <p className="mt-3 text-lg leading-relaxed text-ink-soft">{lead}</p>}
    </div>
  );
}
