import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useRouter } from "expo-router";

import { formatUnits } from "viem";
import { useBytecode } from "wagmi";

import chain, { marketUSDCAddress } from "@exactly/common/generated/chain";
import { borrowLimit } from "@exactly/lib";

import formatDate from "../../utils/formatDate";
import useAccount from "../../utils/useAccount";
import useMarkets from "../../utils/useMarkets";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function CreditLine() {
  const { address } = useAccount();
  const router = useRouter();
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { data: bytecode } = useBytecode({ address, chainId: chain.id, query: { enabled: !!address } });
  const { markets, firstMaturity } = useMarkets({ enabled: !!bytecode });
  return (
    <View className="gap-6">
      <View className="gap-1">
        <Text footnote className="text-muted">
          {t("Available to borrow")}
        </Text>
        <Text emphasized largeTitle sensitive className="tabular-nums">
          {`${(markets ? Number(formatUnits(borrowLimit(markets, marketUSDCAddress), 6)) : 0).toLocaleString(language, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })} USDC`}
        </Text>
        <Text subHeadline className="pt-2 text-muted">
          {t("Fixed rate, with your assets as collateral. No credit check.")}
        </Text>
        <Text subHeadline className="text-muted">
          {t("First payment on {{date}}, then every 28 days.", {
            date: formatDate(firstMaturity * 1000, language, {
              year: "numeric",
              month: "short",
              day: "numeric",
            }),
          })}
        </Text>
      </View>
      <Button
        onPress={() => {
          router.push({ pathname: "/loan/amount", params: { market: marketUSDCAddress } });
        }}
      >
        <Button.Label>{t("Choose an amount")}</Button.Label>
      </Button>
    </View>
  );
}
