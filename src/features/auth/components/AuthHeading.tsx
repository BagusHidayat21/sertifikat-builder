import type { ReactNode } from "react";

interface AuthHeadingProps {
  title: string;
  lead?: ReactNode;
}

/** Title and intro at the top of every auth page. */
export function AuthHeading({ title, lead }: AuthHeadingProps) {
  return (
    <div>
      <h1 className="font-display text-[1.875rem] font-bold leading-tight tracking-[-0.01em] text-ink">
        {title}
      </h1>
      {lead && <p className="mt-2 leading-relaxed text-ink-soft">{lead}</p>}
    </div>
  );
}
