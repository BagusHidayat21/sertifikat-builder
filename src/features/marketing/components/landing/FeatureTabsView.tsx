"use client";

import * as TabsPrimitive from "@radix-ui/react-tabs";
import type { ReactNode } from "react";

export interface FeatureTabItem {
  id: string;
  /** Icon and label of the tab button, rendered on the server. */
  trigger: ReactNode;
  /** Screenshot stage and horizontal step walkthrough, rendered on the server. */
  panel: ReactNode;
}

interface FeatureTabsViewProps {
  label: string;
  items: FeatureTabItem[];
}

/**
 * Centered segmented pill dock for the Cinema Product Stage (Radix: arrow keys move between tabs).
 * Every panel stays in the HTML (`forceMount`), hidden when inactive, for SEO and no-JS support.
 */
export function FeatureTabsView({ label, items }: FeatureTabsViewProps) {
  return (
    <TabsPrimitive.Root defaultValue={items[0]?.id} className="mt-8 lg:mt-10">
      <div className="-mx-4 flex justify-start overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:justify-center sm:px-0">
        <TabsPrimitive.List
          aria-label={label}
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line/90 bg-surface/90 p-1.5 shadow-[0_8px_24px_-16px_rgb(11_18_32/0.14)] backdrop-blur-md"
        >
          {items.map((item) => (
            <TabsPrimitive.Trigger
              key={item.id}
              value={item.id}
              className="inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-ink-soft transition-all duration-200 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60 data-[state=active]:bg-paper data-[state=active]:font-semibold data-[state=active]:text-ink data-[state=active]:shadow-[0_2px_10px_-2px_rgb(11_18_32/0.14),0_0_0_1px_rgb(var(--c-line)/0.75)] sm:px-5 sm:text-sm [&_svg]:size-4 data-[state=active]:[&_svg]:text-brand"
            >
              {item.trigger}
            </TabsPrimitive.Trigger>
          ))}
        </TabsPrimitive.List>
      </div>

      {items.map((item) => (
        <TabsPrimitive.Content
          key={item.id}
          value={item.id}
          forceMount
          className="mt-8 data-[state=inactive]:hidden motion-safe:data-[state=active]:duration-300 motion-safe:data-[state=active]:animate-in motion-safe:data-[state=active]:fade-in-0 motion-safe:data-[state=active]:slide-in-from-bottom-2 lg:mt-10"
        >
          {item.panel}
        </TabsPrimitive.Content>
      ))}
    </TabsPrimitive.Root>
  );
}
