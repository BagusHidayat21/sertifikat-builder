"use client";

import { usePathname } from "next/navigation";
import { HashLink } from "./HashLink";
import { headerNav, isNavItemActive } from "./nav";

interface HeaderNavLinksProps {
  /** Translated labels, in the order of `headerNav`. */
  labels: string[];
}

/**
 * Editorial desktop navigation with crisp hover underline transition
 * and active cobalt dot indicator (no heavy double-pill nesting).
 */
export function HeaderNavLinks({ labels }: HeaderNavLinksProps) {
  const pathname = usePathname();
  return (
    <ul className="flex items-center gap-1">
      {headerNav.map((item, index) => {
        const active = isNavItemActive(item, pathname);
        return (
          <li key={item.href}>
            <HashLink
              href={item.href}
              aria-current={active ? "page" : undefined}
              className="group relative inline-flex h-10 items-center gap-1.5 px-3.5 text-[0.875rem] font-medium text-ink-soft transition-colors duration-200 hover:text-ink aria-[current=page]:font-semibold aria-[current=page]:text-ink"
            >
              {active && (
                <span aria-hidden="true" className="size-1.5 rounded-full bg-brand" />
              )}
              <span>{labels[index]}</span>
              {/* Smooth editorial underline reveal */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-1.5 left-3.5 right-3.5 h-[1.5px] origin-left scale-x-0 rounded-full bg-brand transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-x-100 group-aria-[current=page]:scale-x-100"
              />
            </HashLink>
          </li>
        );
      })}
    </ul>
  );
}
