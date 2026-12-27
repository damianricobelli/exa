import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useRouter } from "expo-router";

import { formatUnits } from "viem";
import { useBytecode } from "wagmi";

import chain, { marketUSDCAddress } from "@exactly/common/generated/chain";
import { borrowLimit } from "@exactly/lib";

import { ArrowRight } from "../../generated/icons/ArrowRight";
import useAccount from "../../utils/useAccount";
import useMarkets from "../../utils/useMarkets";
import AssetLogo from "../shared/AssetLogo";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";
import Separator from "../shared/Separator";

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
    <View className="bg-surface rounded-xl">
      <View className="flex-row p-4">
        <Text emphasized body>
          {t("Available funding")}
        </Text>
      </View>
      <View className="p-4 pt-0">
        <View className="flex-row items-center gap-1">
          <AssetLogo symbol="USDC" width={20} height={20} />
          <Text emphasized title2 sensitive>
            {(markets ? Number(formatUnits(borrowLimit(markets, marketUSDCAddress), 6)) : 0).toLocaleString(language, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </Text>
        </View>
        <Separator className="h-px border-border my-4" />
        <View className="gap-6">
          <View className="gap-1">
            <View className="flex-row items-center flex-wrap">
              <Text className="text-muted" footnote>
                {t("Next due date:")}{" "}
              </Text>
              <Text footnote>
                {useMemo(
                  () =>
                    new Date(firstMaturity * 1000).toLocaleDateString(language, {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    }),
                  [firstMaturity, language],
                )}
              </Text>
            </View>
            <View className="flex-row items-center flex-wrap">
              <Text className="text-muted" footnote>
                {t("Installments due:")}{" "}
              </Text>
              <Text footnote>{t("Every 28 days")}</Text>
            </View>
          </View>
          <Button
            aria-label={t("Explore funding options")}
            onPress={() => {
              router.push({ pathname: "/loan/amount", params: { market: marketUSDCAddress } });
            }}
          >
            <Button.Label>{t("Explore funding options")}</Button.Label>
          </Button>
        </View>
      </View>
    </View>
  );
}
