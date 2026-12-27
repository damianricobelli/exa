import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import shortenHex from "@exactly/common/shortenHex";

import TransactionDetails from "./TransactionDetails";
import AssetLogo from "../../shared/AssetLogo";
import Text from "../../shared/Text";
import ActivityIcon from "../ActivityIcon";

import type { ActivityItem } from "../../../utils/queryClient";

export default function SentActivity({ item }: { item: Extract<ActivityItem, { type: "sent" }> }) {
  const { amount, usdAmount, currency } = item;
  const {
    t,
    i18n: { language },
  } = useTranslation();
  return (
    <>
      <View className="gap-10 pb-16">
        <View className="flex-row justify-center items-center">
          <ActivityIcon item={item} variant="details" />
        </View>
        <View className="gap-5 justify-center items-center">
          <Text className="text-muted" body>
            {t("Sent to")}
            <Text emphasized body>
              &nbsp;
              {shortenHex(item.receiver)}
            </Text>
          </Text>
          <Text title className="text-danger">
            {`$${usdAmount.toLocaleString(language, { style: "decimal", minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          </Text>
          <View className="flex-row gap-2 items-center">
            <Text emphasized subHeadline className="text-muted">
              {amount.toLocaleString(language, { maximumFractionDigits: 8, minimumFractionDigits: 0 })}
              &nbsp;
              {currency}
            </Text>
            <AssetLogo symbol={currency} width={16} height={16} />
          </View>
        </View>
      </View>
      <View className="flex-1 gap-10">
        <TransactionDetails item={item} />
      </View>
    </>
  );
}
