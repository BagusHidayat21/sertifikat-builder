import Link from "next/link";
import type { ReactNode } from "react";
import { buttonStyles } from "./button-styles";

interface StatusMessageProps {
  code: string;
  title: string;
  description: string;
  homeLabel: string;
  /** Extra actions, e.g. a "Try again" button on error pages. */
  children?: ReactNode;
}

/** Centred message for 404 and error pages of the site. Plain props, so server and client can use it. */
export function StatusMessage({
  code,
  title,
  description,
  homeLabel,
  children,
}: StatusMessageProps) {
  return (
    <div className="mx-auto flex min-h-[50vh] max-w-xl flex-col items-start justify-center px-5 py-14">
      <p className="font-display text-5xl font-bold text-brand">{code}</p>
      <h1 className="mt-4 font-display text-3xl font-bold text-ink">{title}</h1>
      <p className="mt-3 text-lg leading-relaxed text-ink-soft">{description}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        {children}
        <Link href="/" className={buttonStyles()}>
          {homeLabel}
        </Link>
      </div>
    </div>
  );
}
