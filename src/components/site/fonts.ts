import { Domine, Plus_Jakarta_Sans } from "next/font/google";

// Body text. Made by an Indonesian type foundry for the city of Jakarta.
const sans = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-sans", display: "swap" });

// Headings: a sturdy serif that sits well next to the slab "C" of the logo.
const display = Domine({ subsets: ["latin"], variable: "--font-display", display: "swap" });

/** Put on <body> of every root that uses site.css: defines --font-sans and --font-display. */
export const siteFontVariables = `${sans.variable} ${display.variable}`;
