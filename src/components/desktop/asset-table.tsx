import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { ChevronDown } from "../../generated/icons/chevron-down";
import cn from "../../utils/cn";
import { chosen, edges, inset, press } from "../shared/row-styles";
import Text from "../shared/text";

export default function AssetTableHeader<T extends string>({
  labels,
  onSort,
  sort,
}: {
  labels: { key?: T; label: string }[];
  onSort?: (key: T) => void;
  sort?: T;
}) {
  return (
    <View role="row" className="mt-3 mb-1 min-h-9 flex-row items-center gap-4 px-8">
      {labels.map(({ key, label }, index) => {
        const active = key !== undefined && key === sort;
        const cell = cn("flex-row items-center gap-0.5", cells[index], index > 0 && "justify-end");
        const text = (
          <Text caption numberOfLines={1} className={cn("text-muted", active && "text-foreground")}>
            {label}
          </Text>
        );
        return key === undefined || !onSort ? (
          <View key={label} role="columnheader" className={cell}>
            {text}
          </View>
        ) : (
          <View key={label} role="columnheader" aria-sort={active ? "descending" : "none"} className={cell}>
            <Pressable
              role="button"
              aria-pressed={active}
              className="-mx-1.5 h-8 flex-row items-center gap-0.5 rounded-item px-1.5"
              onPress={() => {
                onSort(key);
              }}
            >
              {text}
              {active && <ChevronDown size={14} />}
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

export function AssetTableRow({
  dimmed = false,
  logo,
  onPress,
  price,
  rate,
  selected = false,
  subtitle,
  title,
  trailing,
  trend,
  value,
}: {
  dimmed?: boolean;
  logo: React.ReactNode;
  onPress: () => void;
  price: string;
  rate?: string;
  selected?: boolean;
  subtitle: string;
  title: string;
  trailing?: React.ReactNode;
  trend?: React.ReactNode;
  value?: string;
}) {
  const { t } = useTranslation();
  return (
    <Pressable
      role="button"
      aria-label={[title, price, value].filter(Boolean).join(", ")}
      aria-current={selected ? true : undefined}
      className={cn(
        edges,
        inset,
        press,
        "min-h-15 flex-row items-center gap-4 py-1.5",
        selected && chosen,
        dimmed && "opacity-50",
      )}
      onPress={onPress}
    >
      <View className={cn("flex-row items-center gap-3", cells[0])}>
        {logo}
        <View className="min-w-0 flex-1">
          <Text subHeadline numberOfLines={1}>
            {title}
          </Text>
          <Text caption sensitive={value !== undefined} numberOfLines={2} className="text-muted tabular-nums">
            {subtitle}
          </Text>
        </View>
      </View>
      <View className={cn("items-end", cells[1])}>
        <Text subHeadline numberOfLines={1} className="tabular-nums">
          {price}
        </Text>
        {trend}
      </View>
      <Text
        subHeadline
        numberOfLines={1}
        aria-label={rate && t("Earns {{rate}}", { rate })}
        className={cn("text-right text-muted tabular-nums", cells[2])}
      >
        {rate ?? ""}
      </Text>
      <View className={cn("flex-row items-center justify-end gap-2", cells[3])}>
        {trailing}
        <Text subHeadline sensitive={value !== undefined} numberOfLines={1} className="tabular-nums">
          {value ?? ""}
        </Text>
      </View>
    </Pressable>
  );
}

const cells = ["min-w-0 flex-1", "w-27", "w-17", "w-28"];
