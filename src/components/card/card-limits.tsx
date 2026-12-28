import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import cn from "../../utils/cn";
import usd from "../../utils/usd";
import Section from "../shared/section";
import Skeleton from "../shared/skeleton";
import Text from "../shared/text";
import TextButton from "../shared/text-button";

export default function CardLimits({
  limit,
  onIncrease,
  period,
  processing,
  spent,
}: {
  limit?: number;
  onIncrease: () => void;
  period: string;
  processing: boolean;
  spent: number;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  return (
    <Section title={t("Limits")}>
      <View className="gap-2 px-5 pt-3">
        <View className="min-h-5 flex-row items-center justify-between gap-3">
          <Text footnote>{period}</Text>
          {limit === undefined ? (
            <Skeleton width={180} height={16} />
          ) : (
            <Text footnote sensitive numberOfLines={1} className="shrink text-muted tabular-nums">
              {t("{{left}} left of {{limit}}", {
                left: usd(Math.max(0, limit - spent), language),
                limit: usd(limit, language),
              })}
            </Text>
          )}
        </View>
        <View className="h-1.5 overflow-hidden rounded-full bg-surface-secondary">
          {!!limit && spent > 0 && (
            <View
              className={cn("h-full min-w-3.5 rounded-full", spent / limit >= 0.9 ? "bg-warning" : "bg-accent")}
              style={{ width: `${Math.max(0, Math.min(100, (spent / limit) * 100))}%` }}
            />
          )}
        </View>
        {processing ? (
          <Text footnote className="pt-1 text-muted">
            {t("Your increase request is under review.")}
          </Text>
        ) : (
          <View className="min-h-9 items-start justify-center">
            <TextButton footnote align="start" onPress={onIncrease}>
              {t("Request an increase")}
            </TextButton>
          </View>
        )}
      </View>
    </Section>
  );
}
