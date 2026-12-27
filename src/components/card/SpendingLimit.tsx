import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { ChevronRight } from "../../generated/icons/ChevronRight";
import usd from "../../utils/usd";
import Skeleton from "../shared/Skeleton";
import Text from "../shared/Text";

export default function SpendingLimit({
  limit,
  onPress,
  spent,
  title,
}: {
  limit?: number;
  onPress?: () => void;
  spent: number;
  title: string;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  return (
    <Pressable
      role={onPress ? "button" : undefined}
      disabled={!onPress || !limit}
      className="mx-2 gap-2 rounded-2xl px-3 py-2 active:bg-surface web:hover:bg-surface"
      onPress={onPress}
    >
      <View className="min-h-7 flex-row items-center justify-between gap-4">
        <Text headline emphasized role="heading">
          {title}
        </Text>
        {onPress && <ChevronRight size={18} />}
      </View>
      <View className="h-1.5 overflow-hidden rounded-full bg-surface-secondary">
        {limit !== undefined && limit > 0 && (
          <View
            className="h-full min-w-3.5 rounded-full bg-accent"
            style={{ width: `${Math.max(0, Math.min(100, (spent / limit) * 100))}%` }}
          />
        )}
      </View>
      {limit === undefined ? (
        <Skeleton width={200} height={20} />
      ) : (
        <Text footnote sensitive className="text-muted tabular-nums">
          {t("You have {{left}} left of {{limit}}", {
            left: usd(Math.max(0, limit - spent), language),
            limit: usd(limit, language),
          })}
        </Text>
      )}
    </Pressable>
  );
}
