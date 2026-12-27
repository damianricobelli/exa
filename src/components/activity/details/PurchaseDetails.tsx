import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { setStringAsync } from "expo-clipboard";

import { format } from "date-fns";

import shortenHex from "@exactly/common/shortenHex";

import { CalendarSync } from "../../../generated/icons/CalendarSync";
import { Copy } from "../../../generated/icons/Copy";
import reportError from "../../../utils/reportError";
import { toast } from "../../../utils/toast";
import Separator from "../../shared/Separator";
import Text from "../../shared/Text";
import { categoryIcon } from "../CategoryIcon";

import type { CreditActivity, DebitActivity, InstallmentsActivity, PandaActivity } from "@exactly/server/api/activity";

export default function PurchaseDetails({
  item,
}: {
  item: CreditActivity | DebitActivity | InstallmentsActivity | PandaActivity;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const refund = item.usdAmount < 0;
  return (
    <View className="gap-4">
      <View className="gap-4">
        <Text emphasized headline>
          {refund
            ? t("Refund details")
            : categoryIcon(item.merchant.mcc) === CalendarSync
              ? t("Subscription details")
              : t("Purchase details")}
        </Text>
        <Separator className="h-px border-border" />
      </View>
      <View className="gap-3">
        <View className="flex-row justify-between">
          <Text emphasized footnote className="text-muted">
            {t("Amount")}
          </Text>
          <Text callout>
            {Math.abs(item.amount).toLocaleString(language, {
              maximumFractionDigits: 8,
              minimumFractionDigits: 0,
            })}
            &nbsp;{item.currency}
          </Text>
        </View>
        {!refund && (
          <View className="flex-row justify-between">
            <Text emphasized footnote className="text-muted">
              {t("ID")}
            </Text>
            <Pressable
              onPress={() => {
                setStringAsync(item.id)
                  .then(() => {
                    toast.success(t("Operation ID copied!"), { duration: 1000 });
                  })
                  .catch(reportError);
              }}
              hitSlop={15}
            >
              <View className="flex-row gap-2">
                <Text callout>{shortenHex(item.id)}</Text>
                <Copy size={20} className="text-foreground" />
              </View>
            </Pressable>
          </View>
        )}
        {!refund && Math.abs(item.usdAmount) > 0 && (
          <View className="flex-row justify-between">
            <Text emphasized footnote className="text-muted">
              {t("Exchange rate")}
            </Text>
            <Text callout>
              1 USD&nbsp;=&nbsp;
              {(Math.abs(item.amount) / Math.abs(item.usdAmount)).toLocaleString(language, {
                maximumFractionDigits: 2,
              })}
              &nbsp;{item.currency}
            </Text>
          </View>
        )}
        <View className="flex-row justify-between">
          <Text emphasized footnote className="text-muted">
            {t("Date")}
          </Text>
          <Text callout>{format(item.timestamp, "yyyy-MM-dd")}</Text>
        </View>
        <View className="flex-row justify-between">
          <Text emphasized footnote className="text-muted">
            {t("Time")}
          </Text>
          <Text callout>{format(item.timestamp, "HH:mm:ss")}</Text>
        </View>
      </View>
    </View>
  );
}
