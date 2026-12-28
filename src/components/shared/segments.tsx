import React from "react";
import { Pressable, View } from "react-native";

import { selectionAsync } from "expo-haptics";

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
    <View
      className={cn(
        "flex-row rounded-2xl bg-surface p-1 web:desktop:grid web:desktop:auto-cols-fr web:desktop:grid-flow-col",
        className,
      )}
      role="tablist"
    >
      {items.map(({ key, label }) => {
        const selected = key === value;
        return (
          <Pressable
            key={key}
            role="tab"
            aria-selected={selected}
            className={cn(
              "h-11 flex-1 web:min-w-max web:desktop:h-9.5 web:desktop:px-3 items-center justify-center rounded-xl border",
              selected ? "border-border bg-segment" : "border-transparent",
            )}
            onPress={() => {
              if (selected) return;
              selectionAsync().catch(reportError);
              onChange(key);
            }}
          >
            <Text
              subHeadline
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              className={selected ? undefined : "text-muted"}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
