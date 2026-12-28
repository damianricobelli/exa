import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import chain from "@exactly/common/generated/chain";

import ChainLogo from "./chain-logo";
import CurrencyLogo from "./currency-logo";
import Row from "./row";
import cn from "../../utils/cn";

export default function CryptoRow({ onPress, selected }: { onPress: () => void; selected?: boolean }) {
  const { t } = useTranslation();
  return (
    <Row
      aria-current={selected ? true : undefined}
      className={cn(selected && "bg-surface")}
      trailing={selected === undefined ? undefined : null}
      leading={
        <View className="size-10">
          <CurrencyLogo currency="USDC" />
          <View className="absolute -right-0.5 -bottom-0.5 overflow-hidden rounded-full border-2 border-background">
            <ChainLogo chainId={chain.id} size={14} />
          </View>
        </View>
      }
      title={t("Digital assets")}
      subtitle={t("USDC, ETH and more, on several networks")}
      onPress={onPress}
    />
  );
}
