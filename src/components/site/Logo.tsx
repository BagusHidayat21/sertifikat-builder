import Image from "next/image";
import type { Route } from "next";
import Link from "next/link";

interface LogoProps {
  /** Accessible name of the link, e.g. "Certify, home". */
  label: string;
  /** Where the logo leads: the home page by default, the dashboard inside the app. */
  href?: Route;
}

/** The Certify wordmark (public/headerdark.png, 1174×396), linking to the home page. */
export function Logo({ label, href = "/" }: LogoProps) {
  return (
    <Link href={href} aria-label={label} className="inline-flex shrink-0 items-center rounded-md">
      <Image
        src="/headerdark.png"
        alt=""
        width={1174}
        height={396}
        priority
        className="h-7 w-auto"
      />
    </Link>
  );
}
