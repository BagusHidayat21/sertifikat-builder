import Image from "next/image";

/**
 * Right-hand white-framed inset architectural photograph panel (desktop only).
 */
export function AuthShowcase() {
  return (
    <aside aria-label="Certivo" className="hidden lg:flex lg:p-3.5 xl:p-4">
      <div className="relative h-full w-full overflow-hidden rounded-[22px] border border-line/60 bg-surface">
        <Image
          src="/auth/auth-showcase.webp"
          alt="Modern glass campus architecture with sunlit courtyard trees"
          fill
          priority
          sizes="(max-width: 1024px) 0vw, 560px"
          className="object-cover object-center"
        />
      </div>
    </aside>
  );
}
