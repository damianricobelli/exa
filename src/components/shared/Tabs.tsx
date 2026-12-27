import type { ComponentPropsWithoutRef, ComponentType, ReactNode } from "react";
import React from "react";
import { Pressable, View } from "react-native";

import { selectionAsync } from "expo-haptics";

import Text from "./Text";
import reportError from "../../utils/reportError";
import cn from "../../utils/cn";

import type { ArrowRight } from "../../generated/icons/ArrowRight";

export default function Tabs<T extends string>({
  items,
  value,
  onChange,
}: {
  items: readonly {
    badge?: ReactNode;
    Icon: ComponentType<ComponentPropsWithoutRef<typeof ArrowRight>>;
    key: T;
    label: string;
  }[];
  onChange: (key: T) => void;
  value: T;
}) {
  return (
    <View className="flex-row self-stretch items-end" role="tablist">
      {items.map(({ key, label, Icon, badge }) => {
        const selected = key === value;
        const color = selected ? "text-foreground" : "text-muted";
        return (
          <Pressable
            key={key}
            className={cn(
              "flex-row flex-1 gap-1 items-center justify-center px-2 py-3",
              selected ? "border-b-2 border-b-accent" : "border-b border-b-border",
            )}
            role="tab"
            aria-selected={selected}
            onPress={() => {
              if (selected) return;
              selectionAsync().catch(reportError);
              onChange(key);
            }}
          >
            <Icon size={16} className={color} />
            <Text footnote numberOfLines={1} className={color}>
              {label}
            </Text>
            {badge}
          </Pressable>
        );
      })}
    </View>
  );
}
