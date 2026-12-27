import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import estimate from "../../utils/estimate";
import Skeleton from "../shared/Skeleton";
import Text from "../shared/Text";
import cn from "../../utils/cn";

import type { Token } from "@lifi/sdk";

export default function SwapDetails({
  exchange,
  fee,
  slippage,
  exchangeRate,
  fromToken,
  toToken,
  networkFeeUSD,
  ownerPays,
  duration,
}: {
  duration?: null | number;
  exchange: string;
  exchangeRate: number;
  fee?: number;
  fromToken: Token;
  networkFeeUSD?: number;
  ownerPays?: boolean;
  slippage: bigint;
  toToken: Token;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  return (
    <View className="gap-4 px-4">
      <View className="gap-3">
        <View className="flex-row justify-between">
          <Text caption className="text-muted">
            {t("Exchange rate")}
          </Text>
          <Text caption>
            1 {fromToken.symbol} = {exchangeRate.toLocaleString(language, { maximumSignificantDigits: 6 })}{" "}
            {toToken.symbol}
          </Text>
        </View>
        <View className="flex-row justify-between">
          <Text caption className="text-muted">
            {t("Network fee")}
          </Text>
          {ownerPays ? (
            <Text caption>{t("Paid by your wallet")}</Text>
          ) : networkFeeUSD === undefined ? (
            <Skeleton width={60} height={17} />
          ) : networkFeeUSD ? (
            <Text caption>
              {`$${networkFeeUSD.toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
            </Text>
          ) : (
            <Text caption className="text-success">
              {t("FREE")}
            </Text>
          )}
        </View>
        {duration === undefined ? null : (
          <View className="flex-row justify-between">
            <Text caption className="text-muted">
              {t("Estimated time")}
            </Text>
            {duration === null ? (
              <Skeleton width={60} height={17} />
            ) : (
              <Text caption className={estimate(duration).slow ? "text-warning" : "text-foreground"}>
                {t("~{{minutes}} min", { minutes: estimate(duration).minutes })}
              </Text>
            )}
          </View>
        )}
        <View className="flex-row justify-between">
          <Text caption className="text-muted">
            {t("Swap via")}
          </Text>
          <Text caption className="uppercase">
            {exchange}
          </Text>
        </View>
        {fee === undefined ? null : (
          <View className="flex-row justify-between">
            <Text caption className="text-muted">
              {t("Swap fee")}
            </Text>
            <Text caption>
              {fee.toLocaleString(language, { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 3 })}
            </Text>
          </View>
        )}
        <View className="flex-row justify-between">
          <Text caption className="text-muted">
            {t("Max slippage")}
          </Text>
          <Text caption>
            {(Number(slippage) / 1000).toLocaleString(language, {
              style: "percent",
              minimumFractionDigits: 1,
              maximumFractionDigits: 2,
            })}
          </Text>
        </View>
      </View>
    </View>
  );
}
