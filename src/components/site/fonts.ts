import { Domine, Plus_Jakarta_Sans } from "next/font/google";

// Made by an Indonesian type foundry for the city of Jakarta.
const sans = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-sans", display: "swap" });

// Body text AND headings: the whole interface uses one family (docs/DESIGN_SYSTEM.md §3).
// The serif is only for drawings of a printed certificate (specimen, editor mock-up), as
// `font-certificate`; it is never used for interface text.
const certificate = Domine({
  subsets: ["latin"],
  variable: "--font-certificate",
  display: "swap",
});

/** Put on <body> of every root that uses site.css: defines --font-sans and --font-certificate. */
export const siteFontVariables = `${sans.variable} ${certificate.variable}`;
