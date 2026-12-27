import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, View } from "react-native";

import { ArrowDown } from "../../generated/icons/ArrowDown";
import { X } from "../../generated/icons/X";
import formatTokenAmount from "../../utils/formatTokenAmount";
import queryClient from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import AssetLogo from "../shared/AssetLogo";
import IconButton from "../shared/IconButton";
import SafeView from "../shared/SafeView";
import Text from "../shared/Text";

import type { Token } from "@lifi/sdk";

export default function Failure({
  fromUsdAmount,
  fromAmount,
  fromToken,
  toUsdAmount,
  toAmount,
  toToken,
  onClose,
}: {
  fromAmount: bigint;
  fromToken: Token;
  fromUsdAmount: number;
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
            <IconButton
              className="self-start"
              icon={X}
              aria-label={t("Close")}
              onPress={() => {
                queryClient.invalidateQueries({ queryKey: ["swap"] }).catch(reportError);
                onClose();
              }}
            />
            <View className="flex-row justify-center items-center">
              <View className="items-center justify-center rounded-xl bg-danger-soft size-20">
                <X size={48} className="text-danger" strokeWidth={2} />
              </View>
            </View>
            <View className="gap-5 justify-center items-center">
              <Text className="text-muted" body>
                {t("Failed")}
              </Text>
              <Text title>
                {`$${fromUsdAmount.toLocaleString(language, { style: "decimal", minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              </Text>
              <View className="flex-row gap-1 items-center">
                <Text emphasized className="text-muted" subHeadline>
                  {formatTokenAmount(fromAmount, fromToken.decimals, language)}
                </Text>
                <Text emphasized className="text-muted" subHeadline>
                  {fromToken.symbol}
                </Text>
                <AssetLogo
                  uri={fromToken.logoURI}
                  symbol={fromToken.symbol}
                  chainId={fromToken.chainId}
                  width={16}
                  height={16}
                />
              </View>
              <ArrowDown size={24} className="text-foreground" />
              <Text title>
                {`$${toUsdAmount.toLocaleString(language, { style: "decimal", minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
              </Text>
              <View className="flex-row gap-1 items-center">
                <Text emphasized className="text-muted" subHeadline>
                  {formatTokenAmount(toAmount, toToken.decimals, language)}
                </Text>
                <Text emphasized className="text-muted" subHeadline>
                  {toToken.symbol}
                </Text>
                <AssetLogo
                  uri={toToken.logoURI}
                  symbol={toToken.symbol}
                  chainId={toToken.chainId}
                  width={16}
                  height={16}
                />
              </View>
            </View>
          </View>
        </ScrollView>
        <View className="items-center gap-4 p-4">
          <Pressable
            onPress={() => {
              queryClient.invalidateQueries({ queryKey: ["swap"] }).catch(reportError);
              onClose();
            }}
          >
            <Text emphasized footnote className="text-link">
              {t("Close")}
            </Text>
          </Pressable>
        </View>
      </SafeView>
    </View>
  );
}
