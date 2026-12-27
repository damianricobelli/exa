import React from "react";
import { Pressable, View, type PressableProps } from "react-native";

import Text from "./Text";
import { ChevronRight } from "../../generated/icons/ChevronRight";
import cn from "../../utils/cn";

import type icon from "./icon";

export default function Row({
  className,
  detail,
  icon: Icon,
  leading,
  loading,
  sensitive = false,
  subtitle,
  title,
  trailing,
  value,
  ...properties
}: Omit<PressableProps, "children" | "style"> & {
  className?: string;
  detail?: string;
  icon?: ReturnType<typeof icon>;
  leading?: React.ReactNode;
  loading?: boolean;
  sensitive?: boolean;
  subtitle?: React.ReactNode;
  title: string;
  trailing?: React.ReactNode;
  value?: string;
}) {
  return (
    <Pressable
      role="button"
      aria-busy={loading}
      className={cn(
        "min-h-15 flex-row items-center gap-3 rounded-2xl px-4 py-2 active:bg-surface web:hover:bg-surface disabled:opacity-50",
        className,
      )}
      {...properties}
    >
      {leading ??
        (Icon && (
          <View className="size-10 items-center justify-center rounded-full bg-surface">
            <Icon size={20} />
          </View>
        ))}
      <View className="flex-1 gap-0.5">
        <Text subHeadline numberOfLines={2}>
          {title}
        </Text>
        {typeof subtitle === "string" ? (
          <Text footnote sensitive={sensitive} className="text-muted" numberOfLines={2}>
            {subtitle}
          </Text>
        ) : (
          subtitle
        )}
      </View>
      {value !== undefined && (
        <View className="max-w-[50%] items-end gap-0.5">
          <Text subHeadline sensitive={sensitive} numberOfLines={1} className="tabular-nums">
            {value}
          </Text>
          {!!detail && (
            <Text footnote sensitive={sensitive} className="text-muted tabular-nums" numberOfLines={1}>
              {detail}
            </Text>
          )}
        </View>
      )}
      {trailing === undefined ? properties.onPress && <ChevronRight size={18} className="text-subtle" /> : trailing}
    </Pressable>
  );
}
