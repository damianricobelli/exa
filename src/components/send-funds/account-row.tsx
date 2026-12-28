import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { ChainType } from "@lifi/sdk";
import { useQuery } from "@tanstack/react-query";

import { currencies } from "../../utils/currencies";
import { lifiChainsOptions } from "../../utils/lifi";
import ChainLogo from "../shared/chain-logo";
import CurrencyLogo from "../shared/currency-logo";
import Row from "../shared/row";

import type { Contact } from "../../utils/use-contacts";

export default function AccountRow({
  account: { chainType = ChainType.EVM, currency, detail },
  onPress,
}: {
  account: Contact["accounts"][number];
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const { data: chain } = useQuery({
    ...lifiChainsOptions,
    enabled: chainType !== ChainType.EVM,
    select: (chains) => chains.find((item) => item.chainType === chainType),
  });
  const { shortName: name } = currency in currencies ? currencies[currency as keyof typeof currencies] : {};
  return (
    <Row
      leading={
        chainType === ChainType.EVM ? (
          <CurrencyLogo currency={currency} />
        ) : (
          <View className="overflow-hidden rounded-full">
            <ChainLogo chainId={chain?.id} size={40} />
          </View>
        )
      }
      title={name ? t(name) : chain ? t("Crypto on {{network}}", { network: chain.name }) : t("Crypto")}
      subtitle={detail}
      onPress={onPress}
    />
  );
}
