import { getT } from "@/contexts/language/server";
import { CreateOrganizationForm } from "./CreateOrganizationForm";

/** "Create your organization": what an organization is, then the form. */
export async function CreateOrganizationPanel({ first = false }: { first?: boolean }) {
  const t = await getT();
  return (
    <section
      aria-labelledby="org-create"
      className="rounded-2xl border border-line bg-paper p-6 sm:p-7"
    >
      <h1 id="org-create" className="font-display text-[1.75rem] font-bold leading-tight text-ink">
        {t(first ? "app.org.firstTitle" : "app.org.createTitle")}
      </h1>
      <p className="mt-3 max-w-[58ch] leading-relaxed text-ink-soft">{t("app.org.createLead")}</p>
      <div className="mt-6">
        <CreateOrganizationForm />
      </div>
    </section>
  );
}
