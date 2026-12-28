import React from "react";
import { useTranslation } from "react-i18next";
import type { ViewProps } from "react-native";
import { Pressable, View } from "react-native";

import { router } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import ActivityIcon from "./activity-icon";
import { activityTitle, depositNote, localAmount, money } from "./activity-sheet";
import payState from "./pay-state";
import cn from "../../utils/cn";
import formatDay from "../../utils/format-day";
import { useProcessing } from "../../utils/is-processing";
import overcharge from "../../utils/overcharge";
import usd from "../../utils/usd";
import useRecipients from "../../utils/use-recipients";
import { chosen, edges, inset, press } from "../shared/row-styles";
import Text from "../shared/text";

import type { ActivityItem as Item } from "../../utils/query-client";

export default function ActivityItem({
  columns,
  localized = false,
  item,
  height,
  selected,
  stackProps,
}: {
  columns?: "activity" | "home" | "purchases";
  height?: number;
  item: Item;
  localized?: boolean;
  selected?: boolean;
  stackProps?: ViewProps;
}) {
  const { data: country } = useQuery({ queryKey: ["user", "country"] });
  const deposit = item.type === "deposit" ? item.status : undefined;
  const pay = item.type === "pay" ? payState(item) : undefined;
  const declined = (item.type === "panda" && item.status === "declined") || pay === "failed";
  const refundFailed = pay === "refundFailed";
  const payout = item.type === "sent" ? item.offramp?.status : undefined;
  const recent = useProcessing(item.type === "panda" && !declined && country === "US" ? item.timestamp : undefined);
  const processing =
    recent ||
    (!!deposit && deposit !== "failed" && deposit !== "returned") ||
    pay === "processing" ||
    pay === "refunding" ||
    (!!payout && payout !== "CANCELLED" && payout !== "COMPLETED");
  const refund = (item.type === "panda" && item.usdAmount < 0) || pay === "refunded";
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const extra =
    !declined && "markup" in item && item.markup && item.usdAmount > 0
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
    : deposit
      ? depositNote(deposit, t)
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
            : payout === "CANCELLED"
              ? t("Returned")
              : undefined;
  const incoming =
    (item.type === "deposit" && processing && deposit !== "returning") || item.type === "received" || refund;
  const local = columns && localAmount(item, language);
  return (
    <Pressable
      role="button"
      aria-current={selected ? true : undefined}
      className={cn(
        edges,
        selected !== undefined && inset,
        press,
        "min-h-15 flex-row items-center gap-3",
        columns && "gap-4",
        selected && chosen,
      )}
      style={{ height }}
      onPress={() => {
        router.setParams({ activity: item.id });
      }}
      {...stackProps}
    >
      <View className="min-w-0 flex-1 flex-row items-center gap-3">
        <ActivityIcon item={item} pay={pay} processing={processing} refund={refund} variant="row" />
        <View className="min-w-0 flex-1">
          <Text subHeadline numberOfLines={columns && !note ? 2 : 1}>
            {item.type === "sent" ? <Recipient item={item} /> : activityTitle(item, t)}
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
      </View>
      {columns && (columns !== "purchases" || localized) && (
        <Text
          subHeadline
          numberOfLines={1}
          sensitive={columns === "purchases"}
          className="w-31 text-muted tabular-nums web:split:max-[1400px]:hidden"
        >
          {columns === "purchases" ? (local ?? "") : activityKind(item, refund, t)}
        </Text>
      )}
      {columns && (columns !== "activity" || localized) && (
        <Text
          subHeadline
          numberOfLines={1}
          sensitive={columns === "activity"}
          className={cn("text-muted tabular-nums", columns === "activity" ? "w-32" : "w-24")}
        >
          {columns === "activity" ? (local ?? "") : formatDay(item.timestamp, language, t, true)}
        </Text>
      )}
      {problem ? (
        <Text subHeadline className={cn("text-danger", columns && "w-31 text-right")}>
          {problem}
        </Text>
      ) : (
        <Text
          sensitive
          subHeadline
          numberOfLines={1}
          className={cn(
            "tabular-nums",
            columns && "w-31 text-right",
            deposit ? "text-muted" : incoming ? "text-link" : "text-foreground",
          )}
        >
          {`${incoming ? "+" : ""}${item.type === "deposit" ? money(item.amount, item.currency, language) : usd(Math.abs(item.usdAmount), language)}`}
        </Text>
      )}
    </Pressable>
  );
}

function Recipient({ item }: { item: Item }) {
  const { t } = useTranslation();
  return activityTitle(item, t, useRecipients()(item)?.name);
}

function activityKind(item: Item, refund: boolean, t: ReturnType<typeof useTranslation>["t"]) {
  if (refund) return t("Refund");
  switch (item.type) {
    case "convert":
      return t("Conversion");
    case "pay":
      return t("QR payment");
    case "deposit":
    case "received":
      return t("Deposit", { context: "kind" });
    case "repay":
      return t("Installment payment");
    case "sent":
      return t("Send", { context: "kind" });
    default:
      return t("Purchase");
  }
}
