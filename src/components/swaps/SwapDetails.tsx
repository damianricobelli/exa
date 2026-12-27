import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import estimate from "../../utils/estimate";
import Skeleton from "../shared/Skeleton";
import Text from "../shared/Text";

export default function SwapDetails({
  exchange,
  fee,
  slippage,
  networkFeeUSD,
  ownerPays,
  duration,
}: {
  duration?: null | number;
  exchange: string;
  fee?: number;
  networkFeeUSD?: number;
  ownerPays?: boolean;
  slippage: bigint;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  return (
    <View className="gap-4">
      <View className="gap-3">
        <View className="flex-row justify-between">
          <Text subHeadline className="text-muted">
            {t("Network fee")}
          </Text>
          {ownerPays ? (
            <Text subHeadline>{t("Paid by your wallet")}</Text>
          ) : networkFeeUSD === undefined ? (
            <Skeleton width={60} height={17} />
          ) : networkFeeUSD ? (
            <Text subHeadline>
              {`$${networkFeeUSD.toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
            </Text>
          ) : (
            <Text subHeadline className="text-success">
              {t("FREE")}
            </Text>
          )}
        </View>
        {duration === undefined ? null : (
          <View className="flex-row justify-between">
            <Text subHeadline className="text-muted">
              {t("Estimated time")}
            </Text>
            {duration === null ? (
              <Skeleton width={60} height={17} />
            ) : (
              <Text subHeadline className={estimate(duration).slow ? "text-warning" : "text-foreground"}>
                {t("~{{minutes}} min", { minutes: estimate(duration).minutes })}
              </Text>
            )}
          </View>
        )}
        <View className="flex-row justify-between">
          <Text subHeadline className="text-muted">
            {t("Swap via")}
          </Text>
          <Text subHeadline>{exchange}</Text>
        </View>
        {fee === undefined ? null : (
          <View className="flex-row justify-between">
            <Text subHeadline className="text-muted">
              {t("Swap fee")}
            </Text>
            <Text subHeadline>
              {fee.toLocaleString(language, { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 3 })}
            </Text>
          </View>
        )}
        <View className="flex-row justify-between">
          <Text subHeadline className="text-muted">
            {t("Max slippage")}
          </Text>
          <Text subHeadline>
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
