import React from "react";
import { Pressable, View } from "react-native";

import cn from "../../utils/cn";
import { chosen, edges, press } from "../shared/row-styles";
import Skeleton from "../shared/skeleton";
import Text from "../shared/text";

export default function PlanTable({
  children,
  label,
  labels,
}: {
  children: React.ReactNode;
  label: string;
  labels: string[];
}) {
  return (
    <View>
      <View className="min-h-9 flex-row items-center gap-4 px-3">
        {labels.map((title, index) => (
          <Text caption key={title} numberOfLines={1} className={cn("text-muted", cells[index])}>
            {title}
          </Text>
        ))}
      </View>
      <View role="radiogroup" aria-label={label}>
        {children}
      </View>
    </View>
  );
}

export function PlanRow({
  disabled = false,
  loading = false,
  note,
  onPress,
  selected,
  title,
  values,
}: {
  disabled?: boolean;
  loading?: boolean;
  note?: string;
  onPress: () => void;
  selected: boolean;
  title: string;
  values: [each: string, rate: string, total: string];
}) {
  return (
    <Pressable
      role="radio"
      aria-checked={selected}
      aria-label={[title, ...values, note].filter(Boolean).join(", ")}
      disabled={disabled}
      className={cn(
        edges,
        press,
        "min-h-12.5 mx-0 flex-row items-center gap-4",
        selected && chosen,
        disabled && "opacity-50",
      )}
      onPress={onPress}
    >
      <View className={cn("flex-row items-center gap-3", cells[0])}>
        <View
          className={cn(
            "size-6 items-center justify-center rounded-full border-2",
            selected ? "border-accent bg-accent" : "border-subtle",
          )}
        >
          {selected && <View className="size-2.5 rounded-full bg-white" />}
        </View>
        <Text subHeadline numberOfLines={1}>
          {title}
        </Text>
        {!!note && (
          <Text caption numberOfLines={1} className="shrink text-muted">
            {note}
          </Text>
        )}
      </View>
      {values.map((value, index) =>
        loading ? (
          <View key={cells[index + 1]} className={cn("items-end", cells[index + 1])}>
            <Skeleton width={64} height={16} />
          </View>
        ) : (
          <Text
            subHeadline
            key={cells[index + 1]}
            numberOfLines={1}
            className={cn("tabular-nums", cells[index + 1], index === 1 && "text-muted")}
          >
            {value}
          </Text>
        ),
      )}
    </Pressable>
  );
}

const cells = ["min-w-0 flex-1", "w-29 text-right", "w-26 text-right", "w-29.5 text-right"];
