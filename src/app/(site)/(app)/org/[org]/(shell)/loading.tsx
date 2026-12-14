import { getT } from "@/contexts/language/server";

/**
 * Calm token-based skeleton shown while switching between organization dashboard pages inside
 * `(shell)`. Not placed on public 404 routes so those keep real 404 HTTP status codes.
 */
export default async function OrganizationShellLoading() {
  const t = await getT();
  return (
    <div role="status" aria-busy="true" className="space-y-5">
      <span className="sr-only">{t("app.loading.page")}</span>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-48 animate-pulse rounded-lg bg-surface motion-reduce:animate-none" />
          <div className="h-4 w-72 max-w-full animate-pulse rounded-lg bg-surface motion-reduce:animate-none" />
        </div>
        <div className="h-9 w-36 animate-pulse rounded-[10px] bg-surface motion-reduce:animate-none" />
      </div>

      <div className="overflow-hidden rounded-2xl border border-line bg-paper">
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3 sm:px-5">
          <div className="h-9 w-64 max-w-full animate-pulse rounded-[10px] bg-surface motion-reduce:animate-none" />
          <div className="h-9 w-28 animate-pulse rounded-[10px] bg-surface motion-reduce:animate-none" />
        </div>
        <div className="divide-y divide-line">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="flex items-center gap-4 px-4 py-4 sm:px-5">
              <div className="size-10 shrink-0 animate-pulse rounded-lg bg-surface motion-reduce:animate-none" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="h-4 w-56 max-w-full animate-pulse rounded bg-surface motion-reduce:animate-none" />
                <div className="h-3.5 w-40 max-w-full animate-pulse rounded bg-surface motion-reduce:animate-none" />
              </div>
              <div className="hidden h-7 w-20 animate-pulse rounded-lg bg-surface motion-reduce:animate-none sm:block" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
