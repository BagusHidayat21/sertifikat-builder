"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Check, CheckCircle2, FileSpreadsheet, Link2, Mail, ShieldCheck } from "lucide-react";

interface HeroParallaxShowcaseProps {
  verifiedLabel: string;
}

const LIVE_CREDENTIALS = [
  {
    id: "CTV-2026-84F9",
    shortCode: "84f9",
    name: "Nadia Kusuma",
    program: "Product Design Summit 2026",
    issuer: "Studio Nusantara",
    date: "18 Aug 2026",
    scanMs: "0.18s",
  },
  {
    id: "CTV-2026-31C4",
    shortCode: "31c4",
    name: "Raka Pratama",
    program: "Cloud Engineering Track",
    issuer: "Bandung Tech Guild",
    date: "04 Sep 2026",
    scanMs: "0.21s",
  },
  {
    id: "CTV-2026-97E2",
    shortCode: "97e2",
    name: "Siti Rahmawati",
    program: "Data Literacy Bootcamp",
    issuer: "Akademi Data ID",
    date: "12 Oct 2026",
    scanMs: "0.19s",
  },
] as const;

const RECIPIENT_AVATARS = [
  { initials: "NK", tone: "bg-brand/10 text-brand" },
  { initials: "RP", tone: "bg-verified/10 text-verified" },
  { initials: "SR", tone: "bg-ink/10 text-ink" },
] as const;

/** Crisp architectural mini QR pattern (deterministic SVG, sharper than a generic icon). */
function MiniQrGraphic() {
  return (
    <svg
      viewBox="0 0 36 36"
      className="size-8 text-ink sm:size-9"
      fill="currentColor"
      aria-hidden="true"
    >
      {/* Top-left finder */}
      <path d="M2 2h10v10H2V2zm2 2v6h6V4H4zm2 2h2v2H6V6z" />
      {/* Top-right finder */}
      <path d="M24 2h10v10H24V2zm2 2v6h6V4h-6zm2 2h2v2h-2V6z" />
      {/* Bottom-left finder */}
      <path d="M2 24h10v10H2V24zm2 2v6h6v-6H4zm2 2h2v2H6v-2z" />
      {/* Data modules */}
      <rect x="15" y="3" width="2.5" height="2.5" rx="0.4" />
      <rect x="19" y="3" width="2.5" height="2.5" rx="0.4" />
      <rect x="15" y="7.5" width="2.5" height="2.5" rx="0.4" />
      <rect x="19" y="11" width="2.5" height="2.5" rx="0.4" />
      <rect x="3" y="15" width="2.5" height="2.5" rx="0.4" />
      <rect x="7.5" y="15" width="2.5" height="2.5" rx="0.4" />
      <rect x="12" y="15" width="4" height="2.5" rx="0.4" />
      <rect x="18" y="15" width="2.5" height="2.5" rx="0.4" />
      <rect x="23" y="15" width="2.5" height="2.5" rx="0.4" />
      <rect x="28" y="15" width="5" height="2.5" rx="0.4" />
      <rect x="5" y="19" width="2.5" height="2.5" rx="0.4" />
      <rect x="15" y="19" width="2.5" height="4" rx="0.4" />
      <rect x="20" y="19" width="4" height="2.5" rx="0.4" />
      <rect x="27" y="19" width="2.5" height="2.5" rx="0.4" />
      <rect x="31" y="19" width="2.5" height="4" rx="0.4" />
      <rect x="15" y="25" width="2.5" height="2.5" rx="0.4" />
      <rect x="19" y="24" width="2.5" height="2.5" rx="0.4" />
      <rect x="24" y="24" width="4" height="2.5" rx="0.4" />
      <rect x="15" y="29.5" width="4" height="2.5" rx="0.4" />
      <rect x="21.5" y="28.5" width="2.5" height="4" rx="0.4" />
      <rect x="26.5" y="29.5" width="2.5" height="2.5" rx="0.4" />
      <rect x="31" y="27.5" width="2.5" height="4.5" rx="0.4" />
    </svg>
  );
}

/**
 * Multi-layer parallax hero showcase:
 * - Architectural backdrop arch + transparent studio cutout portrait
 * - 3 purpose-built Certivo floating UI artifacts synced in real time:
 *   1) Authentic Mini Digital Certificate card (mid-left)
 *   2) Live QR Verification Toast synced to active credential (top-right)
 *   3) Bulk CSV Auto-Delivery status card (bottom-right)
 */
export function HeroParallaxShowcase({ verifiedLabel }: HeroParallaxShowcaseProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const portraitRef = useRef<HTMLDivElement>(null);
  const certCardRef = useRef<HTMLDivElement>(null);
  const deliveryCardRef = useRef<HTMLDivElement>(null);
  const verifyToastRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % LIVE_CREDENTIALS.length);
    }, 4800);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const target = { x: 0, y: 0, scroll: 0 };
    const current = { x: 0, y: 0, scroll: 0 };
    let rafId = 0;

    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / window.innerWidth - 0.5) * 2;
      const ny = (e.clientY / window.innerHeight - 0.5) * 2;
      target.x = nx;
      target.y = ny;
    };

    const onPointerLeave = () => {
      target.x = 0;
      target.y = 0;
    };

    const onScroll = () => {
      target.scroll = Math.min(window.scrollY, 500);
    };

    const resetTransforms = () => {
      for (const el of [
        backdropRef.current,
        portraitRef.current,
        certCardRef.current,
        deliveryCardRef.current,
        verifyToastRef.current,
      ]) {
        if (el) el.style.transform = "";
      }
    };

    const tick = () => {
      if (window.innerWidth < 640) {
        resetTransforms();
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      current.x += (target.x - current.x) * 0.075;
      current.y += (target.y - current.y) * 0.075;
      current.scroll += (target.scroll - current.scroll) * 0.1;

      const sx = current.x;
      const sy = current.y;
      const sc = current.scroll;

      if (backdropRef.current) {
        backdropRef.current.style.transform = `translate3d(${(-sx * 7).toFixed(2)}px, ${(-sy * 5 + sc * 0.035).toFixed(2)}px, 0)`;
      }
      if (portraitRef.current) {
        portraitRef.current.style.transform = `translate3d(${(sx * 6).toFixed(2)}px, ${(sy * 3.5 - sc * 0.025).toFixed(2)}px, 0)`;
      }
      if (certCardRef.current) {
        certCardRef.current.style.transform = `translate3d(${(sx * 15).toFixed(2)}px, ${(sy * 11 - sc * 0.07).toFixed(2)}px, 0)`;
      }
      if (deliveryCardRef.current) {
        deliveryCardRef.current.style.transform = `translate3d(${(sx * 18).toFixed(2)}px, ${(sy * 13 - sc * 0.085).toFixed(2)}px, 0)`;
      }
      if (verifyToastRef.current) {
        verifyToastRef.current.style.transform = `translate3d(${(sx * 12).toFixed(2)}px, ${(sy * 9 - sc * 0.05).toFixed(2)}px, 0)`;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointerleave", onPointerLeave, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const item = LIVE_CREDENTIALS[activeIndex];

  return (
    <div
      ref={stageRef}
      className="relative mx-auto flex w-full max-w-[580px] items-end justify-center pb-[104px] pt-4 sm:pb-0 sm:pt-8 lg:max-w-none lg:pt-4"
    >
      {/* Portrait & Architectural Arch Stage (clean and unobstructed on mobile) */}
      <div className="relative flex w-full items-end justify-center">
        {/* Layer 0: Architectural Backdrop Arch & Subtle Studio Aura */}
        <div
          ref={backdropRef}
          aria-hidden="true"
          className="pointer-events-none relative mx-auto h-[400px] w-[90%] max-w-[470px] rounded-t-[200px] rounded-b-[32px] border border-line/85 bg-gradient-to-b from-brand/[0.055] via-surface/90 to-paper shadow-[inset_0_1px_0_rgb(255_255_255/0.8),0_28px_70px_-34px_rgb(11_18_32/0.16)] will-change-transform sm:h-[460px] sm:w-[88%] sm:rounded-t-[210px] lg:h-[490px]"
        >
          <div
            className="absolute left-1/2 top-[22%] h-64 w-64 -translate-x-1/2 rounded-full blur-3xl"
            style={{
              background:
                "radial-gradient(circle, rgb(var(--c-brand) / 0.15) 0%, rgb(var(--c-verified) / 0.06) 52%, transparent 75%)",
            }}
          />
          <div
            className="absolute right-6 top-8 h-24 w-24 opacity-35"
            style={{
              backgroundImage:
                "radial-gradient(rgb(var(--c-brand) / 0.45) 1.25px, transparent 1.25px)",
              backgroundSize: "12px 12px",
            }}
          />
          <div className="absolute inset-3 rounded-t-[180px] rounded-b-[24px] border border-brand/10 sm:rounded-t-[188px]" />
        </div>

        {/* Layer 1: Transparent Cutout Portrait Subject */}
        <div
          ref={portraitRef}
          className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center will-change-transform"
        >
          <div className="relative flex items-end justify-center overflow-hidden rounded-b-[30px]">
            <Image
              src="/hero/organizer-cutout.webp"
              alt="Event organizer reviewing verified digital certificates on a tablet"
              width={603}
              height={916}
              priority
              className="h-[410px] w-auto select-none object-contain object-bottom drop-shadow-[0_24px_32px_rgb(11_18_32/0.14)] sm:h-[470px] lg:h-[500px]"
            />
            <div
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-paper/95 via-paper/45 to-transparent"
            />
          </div>
        </div>
      </div>

      {/* Layer 2: Authentic Mini Digital Certificate Artifact (floating mid-left below portrait's chin on mobile; mid-left on sm+) */}
      <div
        ref={certCardRef}
        className="absolute left-0 top-[174px] z-20 w-[236px] will-change-transform sm:-left-3 sm:top-[29%] sm:w-[276px] lg:-left-4 lg:top-[30%]"
      >
        <div className="animate-hero-float overflow-hidden rounded-2xl border border-line/95 bg-paper/95 shadow-[0_22px_50px_-16px_rgb(11_18_32/0.16),0_2px_6px_rgb(11_18_32/0.04)] backdrop-blur-xl transition-transform duration-300 lg:-rotate-[1.25deg] lg:hover:rotate-0">
          {/* Top formal certificate accent bar */}
          <div className="h-1 w-full bg-gradient-to-r from-brand-strong via-brand to-verified" />

          <div className="p-2.5 sm:p-3.5">
            {/* Certificate header row */}
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[0.625rem] font-bold uppercase tracking-[0.14em] text-ink-soft">
                <ShieldCheck className="size-3.5 text-brand" aria-hidden="true" />
                Certificate
              </span>
              <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-verified/10 px-2 py-0.5 text-[0.6rem] font-semibold text-verified sm:text-[0.65rem]">
                <CheckCircle2 className="size-3" aria-hidden="true" />
                {verifiedLabel}
              </span>
            </div>

            {/* Inner framed certificate paper preview */}
            <div className="mt-2 rounded-xl border border-line/80 bg-surface/75 p-2 sm:mt-2.5 sm:p-2.5">
              <div className="flex items-start justify-between gap-2.5">
                <div className="min-w-0">
                  <p className="text-[0.625rem] font-medium uppercase tracking-[0.08em] text-ink-soft">
                    Presented to
                  </p>
                  <p className="mt-0.5 truncate text-sm font-bold tracking-tight text-ink sm:text-[0.9375rem]">
                    {item.name}
                  </p>
                  <p className="mt-0.5 truncate text-[0.6875rem] font-medium text-ink-soft sm:text-xs">
                    {item.program}
                  </p>
                </div>

                {/* Real high-density SVG QR badge */}
                <div className="shrink-0 rounded-lg border border-line/90 bg-paper p-1 shadow-[0_1px_2px_rgb(11_18_32/0.05)]">
                  <MiniQrGraphic />
                </div>
              </div>

              {/* Signature & issuer strip */}
              <div className="mt-2 flex items-end justify-between border-t border-line/70 pt-1.5 sm:mt-2.5 sm:pt-2">
                <div className="min-w-0">
                  <p className="truncate text-[0.6875rem] font-semibold text-brand">
                    {item.issuer}
                  </p>
                  <p className="text-[0.625rem] text-ink-soft">{item.date}</p>
                </div>
                {/* Minimal handwritten signature stroke */}
                <svg
                  viewBox="0 0 64 20"
                  className="h-4 w-14 shrink-0 text-ink/70"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M3 15c6-9 10-12 13-8 2 3-3 8 2 8 5 0 9-10 14-10 3 0 1 8 6 8 4 0 8-5 13-5 3 0 6 2 10 1"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </div>

            {/* Footer serial + live cycle indicator */}
            <div className="mt-2 flex items-center justify-between gap-2 px-0.5 sm:mt-2.5">
              <span className="font-mono text-[0.65rem] font-medium text-ink-soft">{item.id}</span>
              <div className="flex items-center gap-1" aria-hidden="true">
                {LIVE_CREDENTIALS.map((cred, i) => (
                  <span
                    key={cred.id}
                    className={
                      i === activeIndex
                        ? "h-1.5 w-3.5 rounded-full bg-brand transition-all duration-300"
                        : "size-1.5 rounded-full bg-line transition-all duration-300"
                    }
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Layer 3: Live QR Scan Verification Toast (Top-Right, synced to active certificate) */}
      <div
        ref={verifyToastRef}
        className="absolute right-0 top-2 z-20 hidden w-[228px] will-change-transform sm:block lg:right-0 lg:top-8"
      >
        <div className="animate-hero-float-delayed rounded-2xl border border-line/95 bg-paper/95 p-3 shadow-[0_18px_42px_-16px_rgb(11_18_32/0.15),0_2px_6px_rgb(11_18_32/0.04)] backdrop-blur-xl">
          <div className="flex items-center gap-2.5">
            <span className="relative flex size-8 shrink-0 items-center justify-center rounded-xl bg-verified/10 text-verified">
              <Check className="size-4 stroke-[2.5]" aria-hidden="true" />
              <span
                aria-hidden="true"
                className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-verified ring-2 ring-paper"
              />
            </span>
            <div className="min-w-0 flex-1 leading-tight">
              <div className="flex items-center justify-between gap-1.5">
                <p className="truncate text-xs font-bold text-ink">QR Verified</p>
                <span className="rounded-md bg-surface px-1.5 py-0.5 font-mono text-[0.625rem] font-semibold text-verified">
                  {item.scanMs}
                </span>
              </div>
              <p className="mt-1 truncate font-mono text-[0.65rem] text-ink-soft">
                /verify/{item.shortCode}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Layer 4: Bulk CSV Auto-Delivery Status Card (floating bottom-right clear of Certificate on mobile; bottom-right on sm+) */}
      <div
        ref={deliveryCardRef}
        className="absolute bottom-0 right-0 z-20 w-[224px] will-change-transform sm:bottom-6 sm:right-0 sm:w-[252px] lg:bottom-7 lg:right-0"
      >
        <div className="animate-hero-float-delayed rounded-2xl border border-line/95 bg-paper/95 p-2.5 shadow-[0_22px_50px_-16px_rgb(11_18_32/0.17),0_2px_6px_rgb(11_18_32/0.04)] backdrop-blur-xl sm:p-3.5">
          {/* Header: CSV workflow + completion pill */}
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[0.6875rem] font-semibold text-ink">
              <span className="flex size-5 items-center justify-center rounded-md bg-brand/10 text-brand">
                <FileSpreadsheet className="size-3" aria-hidden="true" />
              </span>
              CSV Auto-Send
            </span>
            <span className="rounded-full bg-verified/10 px-2 py-0.5 text-[0.65rem] font-semibold text-verified">
              100% Sent
            </span>
          </div>

          {/* Recipient avatars + count */}
          <div className="mt-2 flex items-center justify-between gap-2 sm:mt-3">
            <div className="flex -space-x-1.5" aria-hidden="true">
              {RECIPIENT_AVATARS.map((av) => (
                <span
                  key={av.initials}
                  className={`flex size-6 items-center justify-center rounded-full text-[0.6rem] font-bold ring-2 ring-paper ${av.tone}`}
                >
                  {av.initials}
                </span>
              ))}
              <span className="flex size-6 items-center justify-center rounded-full bg-surface text-[0.58rem] font-semibold text-ink-soft ring-2 ring-paper">
                +1.2k
              </span>
            </div>
            <div className="text-right leading-tight">
              <p className="text-xs font-bold tracking-tight text-ink">1,240 sent</p>
              <p className="text-[0.625rem] text-ink-soft">in 42s · 0 failed</p>
            </div>
          </div>

          {/* Sleek delivery progress track */}
          <div
            className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface sm:mt-2.5"
            aria-hidden="true"
          >
            <div className="h-full w-full rounded-full bg-gradient-to-r from-brand-strong via-brand to-verified" />
          </div>

          {/* Delivery channels */}
          <div className="mt-2 flex items-center justify-between border-t border-line/70 pt-1.5 text-[0.65rem] font-medium text-ink-soft sm:mt-2.5 sm:pt-2">
            <span className="inline-flex items-center gap-1">
              <Mail className="size-3 text-brand" aria-hidden="true" />
              Email PDF
            </span>
            <span className="inline-flex items-center gap-1">
              <Link2 className="size-3 text-verified" aria-hidden="true" />
              Public Link
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
