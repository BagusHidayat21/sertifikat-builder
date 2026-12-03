"use client";

import * as TabsPrimitive from "@radix-ui/react-tabs";
import type { ReactNode } from "react";

export interface FeatureTabItem {
  id: string;
  /** Icon and label of the tab button, rendered on the server. */
  trigger: ReactNode;
  /** Text and picture of the panel, rendered on the server. */
  panel: ReactNode;
}

interface FeatureTabsViewProps {
  label: string;
  items: FeatureTabItem[];
}

/**
 * Tabs of the features section (Radix: arrow keys move between tabs). Every panel stays in the
 * HTML (`forceMount`), hidden when not chosen, so the text is there for search engines and
 * before JavaScript loads.
 */
export function FeatureTabsView({ label, items }: FeatureTabsViewProps) {
  return (
    <TabsPrimitive.Root defaultValue={items[0]?.id} className="mt-12">
      <TabsPrimitive.List
        aria-label={label}
        className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0"
      >
        {items.map((item) => (
          <TabsPrimitive.Trigger
            key={item.id}
            value={item.id}
            className="inline-flex shrink-0 items-center gap-2 rounded-full border border-line bg-paper px-4 py-2.5 text-sm font-semibold text-ink-soft transition-colors hover:border-ink/30 hover:text-ink data-[state=active]:border-brand-strong data-[state=active]:bg-brand-strong data-[state=active]:text-brand-on [&_svg]:size-4"
          >
            {item.trigger}
          </TabsPrimitive.Trigger>
        ))}
      </TabsPrimitive.List>

      {items.map((item) => (
        <TabsPrimitive.Content
          key={item.id}
          value={item.id}
          forceMount
          className="mt-8 rounded-[28px] border border-line bg-surface p-6 data-[state=inactive]:hidden motion-safe:data-[state=active]:duration-300 motion-safe:data-[state=active]:animate-in motion-safe:data-[state=active]:fade-in-0 sm:p-10 lg:p-12"
        >
          {item.panel}
        </TabsPrimitive.Content>
      ))}
    </TabsPrimitive.Root>
  );
}
