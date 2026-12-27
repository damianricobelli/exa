import React from "react";
import { useTranslation } from "react-i18next";
import type { ViewProps } from "react-native";
import { Pressable, View } from "react-native";

import { router } from "expo-router";

import { useQuery } from "@tanstack/react-query";
import { getName, registerLocale } from "i18n-iso-countries/index";
import en from "i18n-iso-countries/langs/en.json";
import es from "i18n-iso-countries/langs/es.json";
import pt from "i18n-iso-countries/langs/pt.json";
import { titleCase } from "title-case";

import ActivityIcon from "./ActivityIcon";
import payState from "./payState";
import cn from "../../utils/cn";
import formatDate from "../../utils/formatDate";
import formatDay from "../../utils/formatDay";
import isProcessing from "../../utils/isProcessing";
import overcharge from "../../utils/overcharge";
import Text from "../shared/Text";

import type { ActivityItem as Item } from "../../utils/queryClient";
import type { TFunction } from "i18next";

registerLocale(en);
registerLocale(es);
registerLocale(pt);

export default function ActivityItem({
  item,
  height,
  grouped = false,
  isLast,
  stackProps,
}: {
  grouped?: boolean;
  height?: number;
  isLast: boolean;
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
  return (
    <Pressable
      className={cn("flex-row items-center gap-3 px-4 pt-2 active:bg-surface", isLast ? "pb-4" : "pb-2")}
      style={{ height }}
      onPress={() => {
        if (["card", "pay", "received", "sent", "repay", "panda"].includes(item.type)) {
          router.push({ pathname: "/activity-details", params: { id: item.id } });
        }
      }}
      {...stackProps}
    >
      <ActivityIcon item={item} pay={pay} processing={processing} refund={refund} variant="row" />
      <View className="flex-1 gap-1">
        <View className="flex-row justify-between items-center gap-4">
          <View className="gap-1 shrink">
            <Text subHeadline numberOfLines={1}>
              {getActivityTitle(item, t)}
            </Text>
            <Text
              className={cn(
                "text-muted",
                processing || extra
                  ? "text-warning-soft-foreground"
                  : declined || refundFailed
                    ? "text-danger"
                    : "text-muted",
              )}
              caption
              numberOfLines={1}
              sensitive={!!extra && !processing}
            >
              {declined
                ? t("Payment failed")
                : refundFailed
                  ? t("Refund failed")
                  : refund
                    ? pay
                      ? t("Payment refunded")
                      : t("Refund")
                    : processing
                      ? pay === "refunding"
                        ? t("Refunding...")
                        : t("Processing...")
                      : extra
                        ? extra.exact
                          ? t("Likely {{extra}} extra", { extra: extra.low })
                          : t("Likely {{low}} to {{high}} extra", { low: extra.low, high: extra.high })
                        : (item.type === "card" || item.type === "panda") &&
                          titleCase(
                            [
                              item.merchant.city,
                              item.merchant.state,
                              item.merchant.country && getName(item.merchant.country, language.split("-")[0] ?? "en"),
                            ]
                              .filter((field) => field && field !== "null")
                              .join(", ")
                              .toLowerCase(),
                          )}
              {item.type !== "card" &&
                item.type !== "panda" &&
                (!pay || pay === "completed") &&
                "timestamp" in item &&
                (grouped
                  ? formatDate(item.timestamp, language, { hour: "numeric", minute: "2-digit" })
                  : formatDay(item.timestamp, language, t))}
            </Text>
          </View>
          {"usdAmount" in item ? (
            <View className="gap-1">
              <View className="flex-row items-center justify-end">
                <Text
                  sensitive
                  emphasized
                  subHeadline
                  className={cn("text-right", (item.type === "pay" ? refund : declined) && "line-through")}
                >
                  {`$${Math.abs(item.usdAmount).toLocaleString(language, {
                    style: "decimal",
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}`}
                </Text>
              </View>
              {"amount" in item && item.amount ? (
                <Text sensitive className="text-muted text-right" caption>
                  {`${"currency" in item && item.currency ? item.currency : ""} ${Math.abs(item.amount).toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: item.type === "pay" || ("currency" in item && item.currency === "USDC") ? 2 : 8 })}`}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

function getActivityTitle(item: Item, t: TFunction) {
  let title;
  switch (item.type) {
    case "card":
    case "panda":
      title = item.merchant.name;
      break;
    case "received":
      title = t("Received");
      break;
    case "sent":
      title = t("Sent");
      break;
    case "repay":
      title = t("Debt payment");
      break;
    case "pay":
      title = item.merchant?.name ?? t("Payment");
      break;
    default:
      title = undefined;
  }
  title ??= t("Unknown");
  return title;
}
