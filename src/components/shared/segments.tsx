import React from "react";

import { selectionAsync } from "expo-haptics";

import { Tabs } from "heroui-native/tabs";

import Text from "./text";
import cn from "../../utils/cn";
import reportError from "../../utils/report-error";

export default function Segments<T extends string>({
  className,
  items,
  onChange,
  value,
}: {
  className?: string;
  items: readonly { key: T; label: string }[];
  onChange: (key: T) => void;
  value: T;
}) {
  return (
    <Tabs
      value={value}
      className={cn("gap-0", className)}
      onValueChange={(key) => {
        const next = items.find((item) => item.key === key)?.key;
        if (!next || next === value) return;
        selectionAsync().catch(reportError);
        onChange(next);
      }}
    >
      <Tabs.List className="self-stretch gap-0 rounded-2xl bg-surface p-1">
        <Tabs.Indicator className="top-1 rounded-xl border border-border bg-segment shadow-none" />
        {items.map(({ key, label }) => (
          <Tabs.Trigger key={key} value={key} className="h-11 flex-1 px-0 py-0">
            <Text
              subHeadline
              numberOfLines={1}
              maxFontSizeMultiplier={1.5}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              className={key === value ? undefined : "text-muted"}
            >
              {label}
            </Text>
          </Tabs.Trigger>
        ))}
      </Tabs.List>
    </Tabs>
  );
}
