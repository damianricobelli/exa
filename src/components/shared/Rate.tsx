import React from "react";
import { Trans, useTranslation } from "react-i18next";
import { Pressable, type PressableProps } from "react-native";

import Text from "./Text";
import { TrendingUp } from "../../generated/icons/TrendingUp";
import cn from "../../utils/cn";

export default function Rate({
  compact = false,
  onPress,
  rate,
}: {
  compact?: boolean;
  onPress?: PressableProps["onPress"];
  rate: bigint;
}) {
  const {
    i18n: { language },
  } = useTranslation();
  return (
    <Pressable
      className={cn("flex-row items-center py-1 rounded-full bg-success-soft", compact ? "gap-2 px-2" : "gap-1 px-3")}
      onPress={onPress}
    >
      <TrendingUp size={compact ? 16 : 20} className="text-success-soft-foreground" />
      <Text caption={compact} subHeadline={!compact} className="text-success-soft-foreground">
        <Trans
          i18nKey="<rate>{{rate}}</rate> APR"
          values={{
            rate: (Number(rate) / 1e18).toLocaleString(language, {
              style: "percent",
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            }),
          }}
          components={{
            rate: <Text caption={compact} subHeadline={!compact} emphasized className="text-success-soft-foreground" />,
          }}
        />
      </Text>
    </Pressable>
  );
}
