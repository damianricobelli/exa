import React, { type ComponentProps } from "react";

import { Tabs } from "@heroui/react/tabs";

import cn from "../../utils/cn";

import type NativeSegments from "./segments";

export default function Segments<T extends string>({
  className,
  items,
  onChange,
  value,
}: ComponentProps<typeof NativeSegments<T>>) {
  return (
    <Tabs
      selectedKey={value}
      className={cn("gap-0", className)}
      onSelectionChange={(key) => {
        const next = items.find((item) => item.key === key)?.key;
        if (next && next !== value) onChange(next);
      }}
    >
      <Tabs.ListContainer className="rounded-2xl desktop:rounded-[14px]">
        <Tabs.List
          aria-label={items.map(({ label }) => label).join(", ")}
          className="desktop:grid desktop:auto-cols-fr desktop:grid-flow-col"
        >
          {items.map(({ key, label }) => (
            <Tabs.Tab
              key={key}
              id={key}
              className="h-11 min-w-max flex-1 rounded-xl px-2 desktop:px-3 font-normal text-subheadline desktop:h-8.5 desktop:rounded-[10px] desktop:text-[1rem]"
            >
              {label}
              <Tabs.Indicator className="rounded-xl border border-border desktop:rounded-[10px]" />
            </Tabs.Tab>
          ))}
        </Tabs.List>
      </Tabs.ListContainer>
    </Tabs>
  );
}
