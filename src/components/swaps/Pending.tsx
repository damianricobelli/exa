import React from "react";
import { Trans, useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { ArrowDown } from "../../generated/icons/ArrowDown";
import { X } from "../../generated/icons/X";
import estimate from "../../utils/estimate";
import formatTokenAmount from "../../utils/formatTokenAmount";
import AssetLogo from "../shared/AssetLogo";
import IconButton from "../shared/IconButton";
import SafeView from "../shared/SafeView";
import ExaSpinner from "../shared/Spinner";
import Text from "../shared/Text";

import type { Token } from "@lifi/sdk";

export default function Pending({
  fromUsdAmount,
  fromAmount,
  fromToken,
  toUsdAmount,
  toAmount,
  toToken,
  network,
  duration,
  onClose,
}: {
  duration?: number;
  fromAmount: bigint;
  fromToken: Token;
  fromUsdAmount: number;
  network?: string;
  onClose: () => void;
  toAmount: bigint;
  toToken: Token;
  toUsdAmount: number;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  return (
    <View className="size-full bg-background">
      <SafeView className="flex-1">
        <ScrollView showsVerticalScrollIndicator={false} className="flex-1 p-4">
          <View className="gap-10 pb-16">
            <IconButton className="self-start" icon={X} aria-label={t("Close")} onPress={onClose} />
            <View className="flex-row justify-center items-center">
              <View className="items-center justify-center rounded-xl bg-surface-secondary size-20">
                <ExaSpinner size="lg" className="text-foreground" />
              </View>
            </View>
            <View className="gap-5 justify-center items-center">
              <Text className="text-muted" body>
                <Trans
                  i18nKey="Processing <em>swap request</em>"
                  components={{ em: <Text className="text-muted" body emphasized /> }}
                />
              </Text>
              {network ? (
                <Text footnote className="text-muted text-center">
                  {duration
                    ? t("Funds are on their way to {{network}}. This can take ~{{minutes}} min.", {
                        network,
                        minutes: estimate(duration).minutes,
                      })
                    : t("Funds are on their way to {{network}}. This can take a few minutes.", { network })}
                </Text>
              ) : null}
              <Text title>
                {`$${fromUsdAmount.toLocaleString(language, { style: "decimal", minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              </Text>
              <View className="flex-row gap-1 items-center">
                <AssetLogo
                  uri={fromToken.logoURI}
                  symbol={fromToken.symbol}
                  chainId={fromToken.chainId}
                  width={16}
                  height={16}
                />
                <Text emphasized className="text-muted" subHeadline>
                  {formatTokenAmount(fromAmount, fromToken.decimals, language)}
                </Text>
              </View>
              <ArrowDown size={24} className="text-link" />
              <Text title>
                {`$${toUsdAmount.toLocaleString(language, { style: "decimal", minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              </Text>
              <View className="flex-row gap-1 items-center">
                <AssetLogo
                  uri={toToken.logoURI}
                  symbol={toToken.symbol}
                  chainId={toToken.chainId}
                  width={16}
                  height={16}
                />
                <Text emphasized className="text-muted" subHeadline>
                  {formatTokenAmount(toAmount, toToken.decimals, language)}
                </Text>
              </View>
            </View>
          </View>
        </ScrollView>
      </SafeView>
    </View>
  );
}
