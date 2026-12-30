/** Pure helpers of the organization overview. */

export interface OverviewCounts {
  templates: number;
  readyTemplates: number;
  certificates: number;
  certificatesThisMonth: number;
  recipients: number;
  /** Active members of the organization, the viewer included. */
  team: number;
}

export type ChecklistStep = "upload" | "layout" | "issue" | "invite";

export interface Checklist {
  steps: { id: ChecklistStep; done: boolean }[];
  /** The first step not done yet, or null when everything is done. */
  next: ChecklistStep | null;
}

/** "Get started" for a new organization, worked out from what already exists. */
export function checklistFrom(counts: OverviewCounts): Checklist {
  const steps: Checklist["steps"] = [
    { id: "upload", done: counts.templates > 0 },
    { id: "layout", done: counts.readyTemplates > 0 },
    { id: "issue", done: counts.certificates > 0 },
    { id: "invite", done: counts.team > 1 },
  ];
  return { steps, next: steps.find((step) => !step.done)?.id ?? null };
}

export type OverviewRange = "30d" | "3m" | "6m" | "12m" | "ytd";

export const OVERVIEW_RANGES: readonly OverviewRange[] = ["30d", "3m", "6m", "12m", "ytd"];

export function parseOverviewRange(raw: string | string[] | undefined): OverviewRange {
  const val = Array.isArray(raw) ? raw[0] : raw;
  return OVERVIEW_RANGES.includes(val as OverviewRange) ? (val as OverviewRange) : "6m";
}

export interface RangeBucket {
  start: Date;
  end: Date;
}

/** Midnight on the first day of the month of `date`, in the server's time zone. */
export function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

/**
 * The first day of each of the last `count` months, oldest first, ending with the current one,
 * plus the first day of next month as the upper bound of the last range.
 */
export function monthRanges(now: Date, count: number): RangeBucket[] {
  return Array.from({ length: count }, (_, index) => {
    const offset = index - (count - 1);
    return {
      start: new Date(now.getFullYear(), now.getMonth() + offset, 1),
      end: new Date(now.getFullYear(), now.getMonth() + offset + 1, 1),
    };
  });
}

/**
 * Buckets for the overview chart: 6 five-day buckets for `30d`, monthly buckets for `3m`, `6m`,
 * `12m`, and year-to-date (`ytd`).
 */
export function overviewRanges(
  now: Date,
  range: OverviewRange,
): { buckets: RangeBucket[]; granularity: "day" | "month" } {
  if (range === "30d") {
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const buckets: RangeBucket[] = Array.from({ length: 6 }, (_, i) => {
      const daysBackEnd = (5 - i) * 5;
      const daysBackStart = daysBackEnd + 5;
      return {
        start: new Date(
          endOfToday.getFullYear(),
          endOfToday.getMonth(),
          endOfToday.getDate() - daysBackStart,
        ),
        end: new Date(
          endOfToday.getFullYear(),
          endOfToday.getMonth(),
          endOfToday.getDate() - daysBackEnd,
        ),
      };
    });
    return { buckets, granularity: "day" };
  }
  if (range === "3m") return { buckets: monthRanges(now, 3), granularity: "month" };
  if (range === "12m") return { buckets: monthRanges(now, 12), granularity: "month" };
  if (range === "ytd") {
    const count = Math.max(1, now.getMonth() + 1);
    return { buckets: monthRanges(now, count), granularity: "month" };
  }
  return { buckets: monthRanges(now, 6), granularity: "month" };
}

/** Counts ISO timestamps falling into each `[start, end)` month range, preserving `months` order. */
export function bucketCreatedAtByMonth(
  timestamps: readonly string[],
  months: readonly { start: Date; end: Date }[],
): number[] {
  const counts = new Array<number>(months.length).fill(0);
  if (months.length === 0 || timestamps.length === 0) return counts;
  const bounds = months.map(({ start, end }) => ({
    startMs: start.getTime(),
    endMs: end.getTime(),
  }));
  for (const iso of timestamps) {
    const ms = Date.parse(iso);
    if (Number.isNaN(ms)) continue;
    for (let i = 0; i < bounds.length; i++) {
      if (ms >= bounds[i].startMs && ms < bounds[i].endMs) {
        counts[i]++;
        break;
      }
    }
  }
  return counts;
}

import { DEFAULT_TIMEZONE, resolveTimeZone } from "@/lib/i18n/timezone";

export type DayPart = "morning" | "midday" | "afternoon" | "evening";

/** Part of the day in any IANA timezone for localized greetings. */
export function dayPartInTimeZone(now: Date, timeZone: string = DEFAULT_TIMEZONE): DayPart {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone: resolveTimeZone(timeZone, DEFAULT_TIMEZONE),
    }).format(now),
  );
  if (hour >= 4 && hour < 11) return "morning";
  if (hour >= 11 && hour < 15) return "midday";
  if (hour >= 15 && hour < 18) return "afternoon";
  return "evening";
}

/** Part of the day in Indonesia (WIB) for the greeting: pagi, siang, sore, malam. */
export function dayPartInJakarta(now: Date): DayPart {
  return dayPartInTimeZone(now, "Asia/Jakarta");
}

/**
 * Address of a template's picture for an <img>: stored files go through /api/template-image
 * (same origin, works for self-hosted storage), older rows keep their full URL.
 */
export function templateImageSrc(template: {
  image_path: string | null;
  certificate_image_url: string | null;
}): string | null {
  if (template.image_path) {
    return `/api/template-image?path=${encodeURIComponent(template.image_path)}&bucket=templates`;
  }
  const url = template.certificate_image_url;
  if (!url) return null;
  if (/^https?:\/\//i.test(url) || url.startsWith("/")) return url;
  return `/${url}`;
}

/** Height of a bar as a percentage of the tallest one; a non-zero value stays visible. */
export function barHeight(value: number, max: number): number {
  if (value <= 0 || max <= 0) return 0;
  return Math.max(4, Math.round((value / max) * 100));
}
