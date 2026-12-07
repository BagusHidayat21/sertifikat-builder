import { FileText, Link2, Send } from "lucide-react";
import { getT } from "@/contexts/language/server";
import { specimenRows } from "../../../content";
import { FakeButton, Window } from "./Window";

/** Email: a message to one participant with the certificate attached. */
export async function EmailVisual() {
  const t = await getT();
  const row = specimenRows[0];
  const file = `${row.name.replace(/\s+/g, "-")}.pdf`;

  return (
    <Window
      title={t("landing.visual.subjectValue")}
      aside={
        <FakeButton>
          <Send />
          {t("landing.visual.send")}
        </FakeButton>
      }
    >
      <dl className="divide-y divide-line border-b border-line text-sm">
        <div className="flex min-w-0 gap-3 px-4 py-2.5 sm:px-6">
          <dt className="w-14 shrink-0 text-ink-soft">{t("landing.visual.to")}</dt>
          <dd className="min-w-0 flex-1 truncate text-ink">{row.email}</dd>
        </div>
        <div className="flex min-w-0 gap-3 px-4 py-2.5 sm:px-6">
          <dt className="w-14 shrink-0 text-ink-soft">{t("landing.visual.subject")}</dt>
          <dd className="min-w-0 flex-1 truncate font-medium text-ink">
            {t("landing.visual.subjectValue")}
          </dd>
        </div>
      </dl>
      <div className="p-4 sm:p-6">
        <p className="text-sm leading-relaxed text-ink">{t("landing.visual.message")}</p>
        <span className="mt-5 inline-flex max-w-full items-center gap-2.5 rounded-xl border border-line bg-surface py-2 pl-2 pr-4 text-sm">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand-strong">
            <FileText className="size-4" />
          </span>
          <span className="truncate font-medium text-ink">{file}</span>
        </span>
      </div>
    </Window>
  );
}

/** Team: members of one organization with their roles. Names are the fictional sample rows. */
export async function TeamVisual() {
  const t = await getT();
  const members = [
    { name: specimenRows[1].name, role: t("landing.visual.owner") },
    { name: specimenRows[2].name, role: t("landing.visual.manager") },
    { name: specimenRows[3].name, role: t("landing.visual.staff") },
  ];

  return (
    <Window
      title={t("landing.visual.members")}
      aside={
        <FakeButton>
          <Link2 />
          {t("landing.visual.invite")}
        </FakeButton>
      }
    >
      <ul className="divide-y divide-line">
        {members.map((member) => (
          <li key={member.name} className="flex items-center gap-3 px-4 py-3 sm:px-6">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand/10 text-xs font-bold text-brand-strong">
              {member.name
                .split(" ")
                .slice(0, 2)
                .map((part) => part[0])
                .join("")}
            </span>
            <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">
              {member.name}
            </span>
            <span className="rounded-full border border-line px-2.5 py-0.5 text-xs font-semibold text-ink-soft">
              {member.role}
            </span>
          </li>
        ))}
      </ul>
    </Window>
  );
}
