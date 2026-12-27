import React from "react";
import { Trans, useTranslation } from "react-i18next";
import { Pressable, ScrollView, View } from "react-native";
import { useRouter } from "expo-router";

import { ArrowDown } from "../../generated/icons/ArrowDown";
import { ArrowRight } from "../../generated/icons/ArrowRight";
import { Check } from "../../generated/icons/Check";
import { X } from "../../generated/icons/X";
import formatTokenAmount from "../../utils/formatTokenAmount";
import queryClient from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import AssetLogo from "../shared/AssetLogo";
import IconButton from "../shared/IconButton";
import SafeView from "../shared/SafeView";
import ExaSpinner from "../shared/Spinner";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";
import TransactionDetails from "../shared/TransactionDetails";
import cn from "../../utils/cn";

import type { Token } from "@lifi/sdk";

export default function Success({
  chainId,
  completed,
  fee,
  fromUsdAmount,
  fromAmount,
  fromToken,
  hash,
  toUsdAmount,
  toAmount,
  toToken,
  onClose,
}: {
  chainId: number;
  completed: boolean;
  fee?: string;
  fromAmount: bigint;
  fromToken: Token;
  fromUsdAmount: number;
  hash?: string;
  onClose: () => void;
  toAmount: bigint;
  toToken: Token;
  toUsdAmount: number;
}) {
  const router = useRouter();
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
                invalidateSwap();
                onClose();
              }}
            />
            <View className="flex-row justify-center items-center">
              <View
                className={cn(
                  "items-center justify-center rounded-xl size-20",
                  completed ? "bg-success-soft" : "bg-info-soft",
                )}
              >
                {completed ? (
                  <Check size={48} className="text-success" strokeWidth={2} />
                ) : (
                  <ExaSpinner size="lg" className="text-info" />
                )}
              </View>
            </View>
            <View className="gap-5 justify-center items-center">
              <Text className="text-muted" body>
                <Trans
                  i18nKey={completed ? "Swap <em>completed</em>" : "Swap request <em>sent</em>"}
                  components={{ em: <Text className="text-muted" body emphasized /> }}
                />
              </Text>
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
          <TransactionDetails chainId={chainId} fee={fee} hash={hash} />
        </ScrollView>
        <View className="items-center gap-4 p-4">
          {!completed && (
            <Button
              onPress={() => {
                invalidateSwap();
                router.dismissTo("/pending-proposals");
              }}
            >
              <Button.Label>{t("View pending request")}</Button.Label>
            </Button>
          )}
          <Pressable
            onPress={() => {
              invalidateSwap();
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

function invalidateSwap() {
  queryClient.invalidateQueries({ queryKey: ["swap"] }).catch(reportError);
}
