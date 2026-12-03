import Image from "next/image";
import { cn } from "@/lib/utils";

interface OrgMarkProps {
  name: string;
  logoUrl: string | null;
  size?: "sm" | "md";
}

/** Initials of an organization, from its name ("Universitas Bina Insani" → "UB"). */
export function orgInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? "?").slice(0, 2);
  return letters.toUpperCase();
}

/** The organization's logo, or its initials on a blue tile. Decorative: the name is next to it. */
export function OrgMark({ name, logoUrl, size = "md" }: OrgMarkProps) {
  const box = size === "sm" ? "size-7 rounded-md text-[0.625rem]" : "size-9 rounded-[10px] text-xs";
  if (logoUrl) {
    return (
      <Image
        src={logoUrl}
        alt=""
        width={36}
        height={36}
        unoptimized
        className={cn(box, "shrink-0 border border-line bg-paper object-contain")}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        box,
        "grid shrink-0 place-items-center bg-brand-strong font-bold tracking-wide text-brand-on",
      )}
    >
      {orgInitials(name)}
    </span>
  );
}
