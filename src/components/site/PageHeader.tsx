import type { ReactNode } from "react";
import { Container } from "./Container";

interface PageHeaderProps {
  title: string;
  lead?: ReactNode;
  /** Extra content under the lead, e.g. a search form. */
  children?: ReactNode;
}

/** Top of an inner page (FAQ, About, Search): the page's only <h1> and a short intro. */
export function PageHeader({ title, lead, children }: PageHeaderProps) {
  return (
    <div className="border-b border-line bg-surface">
      <Container className="py-10 lg:py-14">
        <h1 className="max-w-3xl font-display text-[clamp(2.1rem,1.5rem+2vw,3rem)] font-bold leading-[1.1] tracking-[-0.02em] text-ink">
          {title}
        </h1>
        {lead && <p className="mt-4 max-w-[60ch] text-lg leading-relaxed text-ink-soft">{lead}</p>}
        {children}
      </Container>
    </div>
  );
}
