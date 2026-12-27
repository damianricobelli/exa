import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import Skeleton from "../shared/Skeleton";
import Text from "../shared/Text";

export default function SpendingLimit({ title, limit, spent }: { limit?: number; spent: number; title: string }) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const percent =
    limit !== undefined && Number.isFinite(limit) && limit > 0
      ? Math.max(0, Math.min(100, (spent / limit) * 100))
      : undefined;
  return (
    <View className="justify-start px-2">
      <View className="flex-row flex-1 h-11.5 items-center justify-between">
        <View className="flex-row gap-1 items-center">
          <Text emphasized callout>
            {title}
          </Text>
          <Text callout className="text-muted">
            →
          </Text>
          {limit ? (
            <Text callout sensitive className="text-muted">
              {`$${limit.toLocaleString(language, { style: "decimal", maximumFractionDigits: 0 })}`}
            </Text>
          ) : (
            <Skeleton width={100} height={16} />
          )}
        </View>
        <View className="flex-row gap-1 items-center">
          {limit ? (
            <Text callout sensitive className="text-link">
              {t("{{amount}} left", {
                amount: `$${(limit - spent).toLocaleString(language, {
                  style: "decimal",
                  maximumFractionDigits: 0,
                })}`,
              })}
            </Text>
          ) : (
            <Skeleton width={100} height={16} />
          )}
        </View>
      </View>
      <View className="flex-row flex-1 h-2 items-center justify-between">
        <View className="flex-row w-full h-2 rounded-full bg-accent-soft">
          {percent === undefined ? null : (
            <View className="flex-row h-2 rounded-full bg-accent" style={{ width: `${percent}%` }} />
          )}
        </View>
      </View>
    </View>
  );
}
