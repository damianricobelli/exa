import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { formatUnits } from "viem";

import usd from "../../utils/usd";
import PaneContext from "../context/pane-context";
import Term from "../shared/term";
import TextButton from "../shared/text-button";

export default function PayWith({
  available,
  decimals = 6,
  disabled,
  name,
  onAll,
  onPress,
}: {
  available: bigint;
  decimals?: number;
  disabled: boolean;
  name?: string;
  onAll: () => void;
  onPress?: () => void;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  return (
    <View className="mt-1 flex-row items-center gap-5">
      <View className="flex-1">
        <PaneContext value="form">
          <Term
            sensitive
            label={t("Pay with")}
            value={`${name ?? t("Your balance")}, ${usd(Number(formatUnits(available, decimals)), language)}`}
            onPress={onPress}
          />
        </PaneContext>
      </View>
      <TextButton className="leading-9" disabled={disabled} onPress={onAll}>
        {t("Use all")}
      </TextButton>
    </View>
  );
}
