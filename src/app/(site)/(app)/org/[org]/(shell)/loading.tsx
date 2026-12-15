import { getT } from "@/contexts/language/server";

/**
 * Calm token-based skeleton shown while switching between organization dashboard pages inside
 * `(shell)`. Not placed on public 404 routes so those keep real 404 HTTP status codes.
 */
export default async function OrganizationShellLoading() {
  const t = await getT();
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">{t("app.loading.page")}</span>

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="h-8 w-48 animate-pulse rounded-lg bg-surface motion-reduce:animate-none" />
          <div className="h-4 w-72 max-w-full animate-pulse rounded-lg bg-surface motion-reduce:animate-none" />
        </div>
        <div className="h-9 w-36 shrink-0 animate-pulse rounded-[10px] bg-surface motion-reduce:animate-none" />
      </div>

      <div className="overflow-hidden rounded-2xl border border-line bg-paper">
        <div className="grid grid-cols-2 gap-2 border-b border-line px-4 py-3 sm:grid-cols-6 sm:items-center sm:px-5 xl:flex">
          <div className="col-span-2 h-10 animate-pulse rounded-[10px] bg-surface motion-reduce:animate-none sm:col-span-4 xl:min-w-[13rem] xl:flex-1" />
          <div className="col-span-1 h-10 animate-pulse rounded-[10px] bg-surface motion-reduce:animate-none sm:col-span-2 xl:w-44" />
          <div className="col-span-1 h-10 animate-pulse rounded-[10px] bg-surface motion-reduce:animate-none sm:col-span-2 xl:w-40" />
          <div className="col-span-2 h-10 animate-pulse rounded-[10px] bg-surface motion-reduce:animate-none sm:col-span-2 xl:w-24" />
        </div>
        <div className="divide-y divide-line">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="flex items-center gap-4 px-4 py-3.5 sm:px-5">
              <div className="size-10 shrink-0 animate-pulse rounded-lg bg-surface motion-reduce:animate-none" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="h-4 w-56 max-w-full animate-pulse rounded bg-surface motion-reduce:animate-none" />
                <div className="h-3.5 w-40 max-w-full animate-pulse rounded bg-surface motion-reduce:animate-none" />
              </div>
              <div className="hidden h-7 w-20 animate-pulse rounded-lg bg-surface motion-reduce:animate-none sm:block" />
            </div>
          ))}
        </div>
        <div className="flex flex-col items-center gap-2.5 border-t border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="h-5 w-44 animate-pulse rounded bg-surface motion-reduce:animate-none" />
          <div className="flex w-full items-center justify-between gap-1.5 sm:w-auto sm:justify-end">
            <div className="h-9 w-20 animate-pulse rounded-lg bg-surface motion-reduce:animate-none" />
            <div className="h-9 w-24 animate-pulse rounded-lg bg-surface motion-reduce:animate-none" />
            <div className="h-9 w-20 animate-pulse rounded-lg bg-surface motion-reduce:animate-none" />
          </div>
        </div>
      </div>
    </div>
  );
}
