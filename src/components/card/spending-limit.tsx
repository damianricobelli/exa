import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { ChevronRight } from "../../generated/icons/chevron-right";
import cn from "../../utils/cn";
import usd from "../../utils/usd";
import { edges, press } from "../shared/row-styles";
import Skeleton from "../shared/skeleton";
import Text from "../shared/text";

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
      className={cn(edges, press, "gap-2 py-2")}
      onPress={onPress}
    >
      <View className="min-h-7 flex-row items-center justify-between gap-4">
        <Text headline emphasized role="heading">
          {title}
        </Text>
        {onPress ? (
          <ChevronRight size={18} />
        ) : (
          limit !== undefined && (
            <Text subHeadline sensitive className="tabular-nums">
              {t("{{amount}} left", { amount: usd(Math.max(0, limit - spent), language) })}
            </Text>
          )
        )}
      </View>
      <View className="h-1.5 overflow-hidden rounded-full bg-surface-secondary">
        {limit !== undefined && limit > 0 && spent > 0 && (
          <View
            className={cn("h-full min-w-3.5 rounded-full", spent / limit >= 0.9 ? "bg-warning" : "bg-accent")}
            style={{ width: `${Math.max(0, Math.min(100, (spent / limit) * 100))}%` }}
          />
        )}
      </View>
      {limit === undefined ? (
        <Skeleton width={200} height={20} />
      ) : (
        <Text footnote sensitive className="text-muted tabular-nums">
          {onPress
            ? t("You have {{left}} left of {{limit}}", {
                left: usd(Math.max(0, limit - spent), language),
                limit: usd(limit, language),
              })
            : t("You used {{spent}} of {{limit}}", { spent: usd(spent, language), limit: usd(limit, language) })}
        </Text>
      )}
    </Pressable>
  );
}
