import { cn } from "@/lib/utils";

export type StatusVariant = "not-found" | "forbidden" | "unauthorized" | "error" | "unavailable";

interface StatusTone {
  glow: string;
  bar: string;
  seal: string;
  innerRing: string;
  code: string;
}

function getTone(variant: StatusVariant): StatusTone {
  if (variant === "error") {
    return {
      glow: "bg-danger/15",
      bar: "fill-danger/25",
      seal: "fill-danger/10 stroke-danger",
      innerRing: "stroke-danger/45",
      code: "text-danger",
    };
  }
  if (variant === "forbidden" || variant === "unauthorized" || variant === "unavailable") {
    return {
      glow: "bg-warning/15",
      bar: "fill-warning/25",
      seal: "fill-warning/10 stroke-warning",
      innerRing: "stroke-warning/45",
      code: "text-ink",
    };
  }
  return {
    glow: "bg-brand/15",
    bar: "fill-brand/25",
    seal: "fill-brand/10 stroke-brand",
    innerRing: "stroke-brand/45",
    code: "text-ink",
  };
}

function SealEmblem({ variant }: { variant: StatusVariant }) {
  if (variant === "error") {
    return (
      <>
        <path d="M96 57.5v7" className="stroke-danger" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="96" cy="69.5" r="1.4" className="fill-danger" />
      </>
    );
  }
  if (variant === "forbidden" || variant === "unauthorized") {
    return (
      <>
        <rect
          x="90.5"
          y="63"
          width="11"
          height="8"
          rx="2"
          className="fill-warning/20 stroke-warning"
          strokeWidth="1.75"
        />
        <path
          d="M93 63v-2.2a3 3 0 0 1 6 0V63"
          className="stroke-warning"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
      </>
    );
  }
  if (variant === "unavailable") {
    return (
      <>
        <path
          d="M96 58.5V64l3.5 2.5"
          className="stroke-warning"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </>
    );
  }
  return (
    <>
      <circle cx="94.5" cy="62.5" r="4.75" className="stroke-brand-strong" strokeWidth="2" />
      <path d="M98 66l4 4" className="stroke-brand-strong" strokeWidth="2" strokeLinecap="round" />
    </>
  );
}

/**
 * Certificate-blueprint artwork + status code numeral for error and 404 screens.
 * Pure Server-compatible component (no hooks or client JS).
 */
export function StatusArtwork({
  code,
  variant,
  compact = false,
}: {
  code: string;
  variant: StatusVariant;
  compact?: boolean;
}) {
  const tone = getTone(variant);
  const dashedSheet = variant === "not-found" || variant === "unavailable";

  return (
    <div
      className={cn(
        "relative mx-auto flex flex-col items-center justify-center",
        compact ? "gap-2" : "gap-3 sm:flex-row sm:gap-6",
      )}
      aria-hidden="true"
    >
      <div className="relative flex items-center justify-center">
        <div className={cn("absolute -inset-4 rounded-full blur-2xl", tone.glow)} />
        <svg
          viewBox="0 0 144 108"
          className={cn(
            "relative drop-shadow-sm",
            compact ? "h-20 w-28" : "h-24 w-32 sm:h-28 sm:w-36",
          )}
          fill="none"
        >
          <rect
            x="22"
            y="14"
            width="108"
            height="78"
            rx="10"
            className="fill-surface stroke-line"
            strokeWidth="1.5"
            transform="rotate(4 76 53)"
          />
          <rect
            x="14"
            y="12"
            width="108"
            height="78"
            rx="10"
            className="fill-paper stroke-line"
            strokeWidth="1.5"
            strokeDasharray={dashedSheet ? "5 4" : undefined}
          />
          <rect x="26" y="26" width="46" height="6" rx="3" className={tone.bar} />
          <rect x="26" y="38" width="70" height="4" rx="2" className="fill-line" />
          <rect x="26" y="47" width="54" height="4" rx="2" className="fill-line" />
          <rect x="26" y="56" width="38" height="4" rx="2" className="fill-line" />
          <circle cx="96" cy="64" r="16" className={tone.seal} strokeWidth="1.75" />
          <circle
            cx="96"
            cy="64"
            r="11.5"
            className={tone.innerRing}
            strokeWidth="1"
            strokeDasharray="2.5 2.5"
          />
          <SealEmblem variant={variant} />
        </svg>
      </div>

      <p
        className={cn(
          "select-none font-extrabold leading-none tracking-[-0.04em] tabular-nums",
          compact ? "text-4xl" : "text-5xl sm:text-6xl",
          tone.code,
        )}
      >
        {code}
      </p>
    </div>
  );
}
