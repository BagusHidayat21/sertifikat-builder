"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  BadgeCheck,
  CheckCircle2,
  Hash,
  Link2,
  QrCode,
  Search,
} from "lucide-react";
import { useState } from "react";
import { buttonStyles } from "@/components/site/button-styles";
import { cn } from "@/lib/utils";

export type VerifyChannelId = "number" | "qr" | "link";

export interface VerifyChannelItem {
  id: VerifyChannelId;
  step: string;
  title: string;
  description: string;
}

export interface VerifyDetailItem {
  label: string;
  value: string;
  mono?: boolean;
}

interface VerifyShowcaseStageProps {
  channels: VerifyChannelItem[];
  ctaLabel: string;
  validLabel: string;
  noAccountLabel: string;
  certificateTitle: string;
  issuerName: string;
  certificateNumber: string;
  details: VerifyDetailItem[];
  qrSvg: string;
  caption: string;
}

const CHANNEL_ICON = {
  number: Hash,
  qr: QrCode,
  link: Link2,
} as const;

/**
 * Interactive 12-column verification stage on the landing page (#verify):
 * Visitors can switch between the 3 verification channels (number, QR, link) and watch the
 * live proof composition on the right highlight the corresponding input signal & record field.
 */
export function VerifyShowcaseStage({
  channels,
  ctaLabel,
  validLabel,
  noAccountLabel,
  certificateTitle,
  issuerName,
  certificateNumber,
  details,
  qrSvg,
  caption,
}: VerifyShowcaseStageProps) {
  const [active, setActive] = useState<VerifyChannelId>("number");

  return (
    <div className="mt-10 grid grid-cols-1 items-center gap-10 lg:mt-12 lg:grid-cols-12 lg:gap-12 xl:gap-14">
      {/* Left 5 Cols: Interactive 3-Channel Editorial Selector + Hero-style Pill CTA */}
      <div className="lg:col-span-5">
        <div role="group" aria-label={ctaLabel} className="space-y-2.5">
          {channels.map((channel) => {
            const Icon = CHANNEL_ICON[channel.id];
            const isActive = active === channel.id;
            return (
              <button
                key={channel.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => setActive(channel.id)}
                className={cn(
                  "group relative flex w-full items-start gap-3.5 overflow-hidden rounded-2xl border p-4 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50",
                  isActive
                    ? "border-brand/35 bg-paper shadow-[0_14px_34px_-20px_rgb(11_18_32/0.18),0_1px_3px_rgb(11_18_32/0.04)]"
                    : "border-transparent bg-paper/45 hover:border-line/90 hover:bg-paper/80",
                )}
              >
                {/* Active vertical brand -> verified accent bar */}
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute inset-y-3 left-0 w-[3px] rounded-r-full bg-gradient-to-b from-brand-strong via-brand to-verified transition-opacity duration-200",
                    isActive ? "opacity-100" : "opacity-0",
                  )}
                />

                <span
                  className={cn(
                    "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl transition-colors",
                    isActive
                      ? channel.id === "qr"
                        ? "bg-verified/10 text-verified"
                        : "bg-brand/10 text-brand"
                      : "bg-surface text-ink-soft group-hover:text-ink",
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" />
                </span>

                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="font-mono text-[0.6875rem] font-bold text-brand">
                      {channel.step}
                    </span>
                    <span className="text-sm font-bold tracking-[-0.015em] text-ink sm:text-[0.9375rem]">
                      {channel.title}
                    </span>
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-ink-soft sm:text-[0.8125rem]">
                    {channel.description}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <Link
            href="/search"
            className={buttonStyles({
              size: "lg",
              className:
                "group h-12 rounded-full px-7 text-[0.9375rem] shadow-[0_2px_4px_rgb(var(--c-brand-strong)/0.25),0_16px_32px_-12px_rgb(var(--c-brand-strong)/0.55)]",
            })}
          >
            <span>{ctaLabel}</span>
            <ArrowUpRight
              aria-hidden="true"
              className="size-4 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
            />
          </Link>
        </div>
      </div>

      {/* Right 7 Cols: Sculptural 2-Layer Proof Stage (Hero-sibling craft, zero browser chrome) */}
      <figure className="relative lg:col-span-7">
        {/* Soft ambient Cobalt/Emerald studio glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-4 z-0 rounded-[40px] opacity-75 blur-3xl"
          style={{
            background:
              "radial-gradient(ellipse at 52% 48%, rgb(var(--c-brand) / 0.12) 0%, rgb(var(--c-verified) / 0.07) 54%, transparent 76%)",
          }}
        />

        {/* Architectural rounded stage backdrop */}
        <div className="relative z-10 overflow-hidden rounded-[26px] border border-line/85 bg-gradient-to-b from-brand/[0.045] via-paper to-paper p-4 shadow-[inset_0_1px_0_rgb(255_255_255/0.8),0_28px_70px_-34px_rgb(11_18_32/0.16)] sm:rounded-[30px] sm:p-6">
          {/* Layer 1: Live Input Signal Strip synced to the selected channel */}
          <div
            aria-hidden="true"
            className="mx-auto flex max-w-[480px] items-center justify-between gap-3 rounded-2xl border border-line/95 bg-paper/95 px-3.5 py-2.5 shadow-[0_14px_34px_-18px_rgb(11_18_32/0.18),0_1px_3px_rgb(11_18_32/0.04)] backdrop-blur-xl"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-lg",
                  active === "qr" ? "bg-verified/10 text-verified" : "bg-brand/10 text-brand",
                )}
              >
                {active === "number" && <Search className="size-3.5" />}
                {active === "qr" && <QrCode className="size-3.5" />}
                {active === "link" && <Link2 className="size-3.5" />}
              </span>
              <span className="truncate font-mono text-xs font-semibold text-ink sm:text-[0.8125rem]">
                {active === "number" && certificateNumber}
                {active === "qr" && `QR → /verify/${certificateNumber}`}
                {active === "link" && `certivo.cloud/verify/${certificateNumber}`}
              </span>
            </div>

            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-verified/10 px-2.5 py-0.5 text-[0.6875rem] font-semibold text-verified">
              <CheckCircle2 className="size-3" />
              {validLabel}
            </span>
          </div>

          {/* Crisp vertical connector line linking signal -> verified record */}
          <div
            aria-hidden="true"
            className="mx-auto h-5 w-px bg-gradient-to-b from-brand/55 to-verified/70"
          />

          {/* Layer 2: Authoritative Verified Credential Proof Card */}
          <div className="overflow-hidden rounded-2xl border border-line/95 bg-paper shadow-[0_24px_54px_-22px_rgb(11_18_32/0.2),0_2px_6px_rgb(11_18_32/0.04)]">
            {/* Signature Brand -> Verified Top Accent Hairline */}
            <div
              aria-hidden="true"
              className="h-1 w-full bg-gradient-to-r from-brand-strong via-brand to-verified"
            />

            {/* Status Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-verified/20 bg-verified/[0.06] px-5 py-3">
              <p className="inline-flex items-center gap-1.5 rounded-full bg-paper px-3 py-1 text-xs font-semibold text-verified ring-1 ring-verified/25">
                <BadgeCheck className="size-3.5 shrink-0" aria-hidden="true" />
                {validLabel}
              </p>
              <span className="font-mono text-[0.6875rem] font-medium text-ink-soft">
                {noAccountLabel}
              </span>
            </div>

            {/* Credential Identity + Real SVG QR */}
            <div className="p-5 sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-lg font-bold leading-snug tracking-[-0.025em] text-ink sm:text-[1.375rem]">
                    {certificateTitle}
                  </p>
                  <p className="mt-1 text-sm font-medium text-brand">{issuerName}</p>
                </div>

                <div
                  aria-hidden="true"
                  className={cn(
                    "theme-light size-14 shrink-0 rounded-xl border bg-paper p-1.5 transition-all duration-200 sm:size-16 [&_svg]:size-full",
                    active === "qr"
                      ? "border-verified ring-4 ring-verified/15"
                      : "border-line shadow-[0_2px_8px_-4px_rgb(11_18_32/0.12)]",
                  )}
                  dangerouslySetInnerHTML={{ __html: qrSvg }}
                />
              </div>

              {/* Clean 2x2 Structured Metadata Grid */}
              <dl className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {details.map((item) => {
                  const highlightNumber = item.mono && active === "number";
                  return (
                    <div
                      key={item.label}
                      className={cn(
                        "rounded-xl border px-3.5 py-2.5 transition-colors duration-200",
                        highlightNumber
                          ? "border-brand/45 bg-brand/[0.04]"
                          : "border-line/80 bg-surface/55",
                      )}
                    >
                      <dt className="text-[0.6875rem] font-medium text-ink-soft">{item.label}</dt>
                      <dd
                        className={cn(
                          "mt-0.5 truncate text-sm font-semibold text-ink",
                          item.mono && "font-mono text-[0.8125rem] tabular-nums",
                        )}
                      >
                        {item.value}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </div>
          </div>
        </div>

        <figcaption className="mt-3.5 text-center text-xs font-medium text-ink-soft sm:text-sm">
          {caption}
        </figcaption>
      </figure>
    </div>
  );
}
