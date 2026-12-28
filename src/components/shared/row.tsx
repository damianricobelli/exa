import React from "react";
import { Pressable, View, type PressableProps } from "react-native";

import Text from "./text";
import { ChevronRight } from "../../generated/icons/chevron-right";
import cn from "../../utils/cn";

import type icon from "./icon";

export default function Row({
  className,
  detail,
  emphasized,
  icon: Icon,
  leading,
  loading,
  sensitive = false,
  subtitle,
  title,
  titleClassName,
  trailing,
  value,
  ...properties
}: Omit<PressableProps, "children" | "style"> & {
  className?: string;
  detail?: React.ReactNode;
  emphasized?: boolean;
  icon?: ReturnType<typeof icon>;
  leading?: React.ReactNode;
  loading?: boolean;
  sensitive?: boolean;
  subtitle?: React.ReactNode;
  title: string;
  titleClassName?: string;
  trailing?: React.ReactNode;
  value?: string;
}) {
  return (
    <Pressable
      role={properties.onPress ? "button" : "none"}
      aria-busy={loading}
      className={cn(
        "mx-2 min-h-15 web:desktop:min-h-14.5 flex-row items-center gap-3 rounded-2xl px-3 py-2 disabled:opacity-50",
        properties.onPress && "active:bg-surface web:hover:bg-surface",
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
      <View className="flex-1">
        <Text subHeadline emphasized={emphasized} className={titleClassName} numberOfLines={2}>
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
        <View className="max-w-[50%] items-end">
          <Text subHeadline sensitive={sensitive} numberOfLines={1} className="tabular-nums">
            {value}
          </Text>
          {typeof detail === "string"
            ? !!detail && (
                <Text footnote sensitive={sensitive} className="text-muted tabular-nums" numberOfLines={1}>
                  {detail}
                </Text>
              )
            : detail}
        </View>
      )}
      {trailing === undefined ? properties.onPress && <ChevronRight size={18} className="text-subtle" /> : trailing}
    </Pressable>
  );
}
