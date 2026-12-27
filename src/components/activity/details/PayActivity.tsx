import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { setStringAsync } from "expo-clipboard";

import { toast } from "../../../utils/toast";
import { format } from "date-fns";

import shortenHex from "@exactly/common/shortenHex";

import TransactionDetails from "./TransactionDetails";
import { Copy } from "../../../generated/icons/Copy";
import { QrCode } from "../../../generated/icons/QrCode";
import reportError from "../../../utils/reportError";
import Text from "../../shared/Text";
import ActivityIcon from "../ActivityIcon";
import payState from "../payState";
import cn from "../../../utils/cn";
import Separator from "../../shared/Separator";

import type { ActivityItem } from "../../../utils/queryClient";

export default function PayActivity({ item }: { item: Extract<ActivityItem, { type: "pay" }> }) {
  const { amount, currency, id, merchant, rate, timestamp, usdAmount } = item;
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const state = payState(item);
  return (
    <>
      <View className="gap-10 pb-16">
        <View className="flex-row justify-center items-center">
          <ActivityIcon item={item} pay={state} variant="details" />
        </View>
        <View className="gap-5 justify-center items-center">
          <Text
            body
            className={cn(
              "text-center",
              state === "failed" || state === "refundFailed"
                ? "text-danger"
                : state === "processing" || state === "refunding"
                  ? "text-warning-soft-foreground"
                  : state === "refunded"
                    ? "text-muted"
                    : "text-foreground",
            )}
          >
            {
              {
                completed: t("Paid"),
                failed: t("Payment failed"),
                processing: t("Processing..."),
                refundFailed: t("Refund failed"),
                refunded: t("Payment refunded"),
                refunding: t("Refunding..."),
              }[state]
            }
            {merchant && (
              <Text emphasized className="web:whitespace-normal" body>
                &nbsp;
                {merchant.name}
              </Text>
            )}
          </Text>
          <Text title className={cn(state === "refunded" && "line-through")}>
            {`$${usdAmount.toLocaleString(language, { style: "decimal", minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          </Text>
          {state === "refundFailed" && (
            <Text footnote className="text-muted text-center">
              {t("Contact our support team for more details.")}
            </Text>
          )}
        </View>
      </View>
      <View className="flex-1 gap-10">
        <View className="gap-4">
          <View className="gap-4">
            <Text emphasized headline>
              {t("Purchase details")}
            </Text>
            <Separator className="h-px border-border" />
          </View>
          <View className="gap-3">
            {amount !== undefined && currency && (
              <View className="flex-row justify-between">
                <Text emphasized footnote className="text-muted">
                  {t("Amount")}
                </Text>
                <Text callout>
                  {`${currency} ${amount.toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                </Text>
              </View>
            )}
            {rate !== undefined && currency && (
              <View className="flex-row justify-between">
                <Text emphasized footnote className="text-muted">
                  {t("Exchange rate")}
                </Text>
                <Text callout>
                  {`1 USD = ${rate.toLocaleString(language, { maximumFractionDigits: 2 })} ${currency}`}
                </Text>
              </View>
            )}
            <View className="flex-row justify-between">
              <Text emphasized footnote className="text-muted">
                {t("ID")}
              </Text>
              <Pressable
                onPress={() => {
                  setStringAsync(id)
                    .then(() => {
                      toast.success(t("Operation ID copied!"), { duration: 1000 });
                    })
                    .catch(reportError);
                }}
                hitSlop={15}
              >
                <View className="flex-row gap-2">
                  <Text callout>{shortenHex(id)}</Text>
                  <Copy size={20} className="text-foreground" />
                </View>
              </Pressable>
            </View>
            <View className="flex-row justify-between">
              <Text emphasized footnote className="text-muted">
                {t("Date")}
              </Text>
              <Text callout>{format(timestamp, "yyyy-MM-dd")}</Text>
            </View>
            <View className="flex-row justify-between">
              <Text emphasized footnote className="text-muted">
                {t("Time")}
              </Text>
              <Text callout>{format(timestamp, "HH:mm:ss")}</Text>
            </View>
          </View>
        </View>
        <View className="gap-4">
          <View className="gap-4">
            <Text emphasized headline>
              {t("Payment details")}
            </Text>
            <Separator className="h-px border-border" />
          </View>
          <View className="flex-row justify-between">
            <Text emphasized footnote className="text-muted">
              {t("Mode")}
            </Text>
            <View className="flex-row items-center gap-1">
              <Text callout>{t("QR code")}</Text>
              <QrCode size={20} className="text-link" />
            </View>
          </View>
        </View>
        <TransactionDetails item={item} />
      </View>
    </>
  );
}
