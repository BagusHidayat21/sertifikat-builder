import { cva, type VariantProps } from "class-variance-authority";

/**
 * Button look for the redesigned site. Works on <button> and on <Link>, so a link that looks like
 * a button stays a real link: `<Link href="/search" className={buttonStyles({ variant: "secondary" })}>`.
 * Pressing shrinks it slightly, so a tap feels answered (not for visitors who prefer reduced motion).
 */
export const buttonStyles = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[10px] font-semibold transition-[color,background-color,border-color,transform] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-1 focus-visible:ring-offset-paper active:scale-[0.97] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-brand-strong text-brand-on hover:bg-brand-strong/90",
        secondary: "border border-line bg-paper text-ink hover:border-ink/30 hover:bg-surface",
        ghost: "text-ink hover:bg-surface",
      },
      size: {
        sm: "h-9 px-3 text-sm",
        md: "h-11 px-5 text-[0.9375rem]",
        lg: "h-12 px-6 text-base",
        icon: "size-9",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export type ButtonStyleProps = VariantProps<typeof buttonStyles>;
