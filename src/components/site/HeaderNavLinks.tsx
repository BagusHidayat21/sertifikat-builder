"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { headerNav, isNavItemActive } from "./nav";

interface HeaderNavLinksProps {
  /** Translated labels, in the order of `headerNav`. */
  labels: string[];
}

/** Desktop menu links. Client only to know the current page (aria-current + underline). */
export function HeaderNavLinks({ labels }: HeaderNavLinksProps) {
  const pathname = usePathname();
  return (
    <ul className="flex items-center gap-6">
      {headerNav.map((item, index) => (
        <li key={item.href}>
          <Link
            href={item.href}
            aria-current={isNavItemActive(item, pathname) ? "page" : undefined}
            className="text-sm font-medium text-ink-soft decoration-brand decoration-2 underline-offset-[0.5rem] transition-colors hover:text-ink aria-[current=page]:text-ink aria-[current=page]:underline"
          >
            {labels[index]}
          </Link>
        </li>
      ))}
    </ul>
  );
}
