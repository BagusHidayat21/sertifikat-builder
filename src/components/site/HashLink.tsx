"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps, MouseEvent } from "react";

type HashLinkProps = ComponentProps<typeof Link>;

const isPlainClick = (event: MouseEvent<HTMLAnchorElement>) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

/**
 * Link wrapper that reliably scrolls to `#hash` targets on the current page, including
 * repeated clicks on the same hash (Next.js App Router `<Link>` skips scrolling when the
 * URL already matches). Cross-page links fall through to normal Next.js navigation.
 */
export function HashLink({ href, onClick, ...props }: HashLinkProps) {
  const pathname = usePathname();

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented || !isPlainClick(event) || typeof href !== "string") return;

    const hashIdx = href.indexOf("#");
    if (hashIdx === -1) return;

    const targetPath = href.slice(0, hashIdx) || pathname;
    const targetId = href.slice(hashIdx + 1);
    if (!targetId || targetPath !== pathname) return;

    const target = document.getElementById(targetId);
    if (!target) return;

    event.preventDefault();
    const nextUrl = `${pathname}#${targetId}`;
    if (window.location.pathname + window.location.hash !== nextUrl) {
      window.history.pushState(null, "", nextUrl);
    }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  };

  return <Link href={href} onClick={handleClick} {...props} />;
}
