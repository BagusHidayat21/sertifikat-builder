import type { ReactNode } from "react";

interface AuthHeadingProps {
  title: string;
  lead?: ReactNode;
}

/** Centered title and concise intro at the top of every auth page. */
export function AuthHeading({ title, lead }: AuthHeadingProps) {
  return (
    <div className="text-center">
      <h1 className="text-[1.625rem] font-bold leading-[1.2] tracking-[-0.025em] text-ink sm:text-[1.75rem]">
        {title}
      </h1>
      {lead && <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{lead}</p>}
    </div>
  );
}
