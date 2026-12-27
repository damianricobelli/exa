import React from "react";
import { useTranslation } from "react-i18next";
import type { ViewProps } from "react-native";
import { Pressable, View } from "react-native";

import { router } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import ActivityIcon from "./ActivityIcon";
import { activityTitle } from "./ActivitySheet";
import payState from "./payState";
import cn from "../../utils/cn";
import isProcessing from "../../utils/isProcessing";
import overcharge from "../../utils/overcharge";
import usd from "../../utils/usd";
import Text from "../shared/Text";

import type { ActivityItem as Item } from "../../utils/queryClient";

export default function ActivityItem({
  item,
  height,
  stackProps,
}: {
  height?: number;
  item: Item;
  stackProps?: ViewProps;
}) {
  const { data: country } = useQuery({ queryKey: ["user", "country"] });
  const pay = item.type === "pay" ? payState(item) : undefined;
  const declined = (item.type === "panda" && item.status === "declined") || pay === "failed";
  const refundFailed = pay === "refundFailed";
  const processing =
    (item.type === "panda" && !declined && country === "US" && isProcessing(item.timestamp)) ||
    pay === "processing" ||
    pay === "refunding";
  const refund = (item.type === "panda" && item.usdAmount < 0) || pay === "refunded";
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const extra =
    !declined && item.usdAmount > 0 && "markup" in item && item.markup
      ? overcharge(item.usdAmount, item.markup, language)
      : undefined;
  const problem = declined
    ? pay
      ? t("Payment failed")
      : t("Declined")
    : refundFailed
      ? t("Refund failed")
      : undefined;
  const note = problem
    ? undefined
    : refund
      ? t("Refund")
      : processing
        ? pay === "refunding"
          ? t("Refunding...")
          : t("Processing...")
        : extra
          ? extra.exact
            ? t("Likely {{extra}} extra", { extra: extra.low })
            : t("Likely {{low}} to {{high}} extra", { low: extra.low, high: extra.high })
          : undefined;
  const incoming = item.type === "received" || refund;
  return (
    <Pressable
      role="button"
      className="mx-2 min-h-15 flex-row items-center gap-3 rounded-2xl px-3 active:bg-surface web:hover:bg-surface"
      style={{ height }}
      onPress={() => {
        router.setParams({ activity: item.id });
      }}
      {...stackProps}
    >
      <ActivityIcon item={item} pay={pay} processing={processing} refund={refund} variant="row" />
      <View className="flex-1">
        <Text subHeadline numberOfLines={1}>
          {activityTitle(item, t)}
        </Text>
        {note && (
          <Text
            footnote
            numberOfLines={1}
            sensitive={!!extra && !processing}
            className={processing || extra ? "text-warning" : "text-muted"}
          >
            {note}
          </Text>
        )}
      </View>
      {problem ? (
        <Text subHeadline className="text-danger">
          {problem}
        </Text>
      ) : (
        "usdAmount" in item && (
          <Text sensitive subHeadline className={cn("tabular-nums", incoming ? "text-link" : "text-foreground")}>
            {`${incoming ? "+" : ""}${usd(Math.abs(item.usdAmount), language)}`}
          </Text>
        )
      )}
    </Pressable>
  );
}
