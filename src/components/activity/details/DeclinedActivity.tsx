import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { setStringAsync } from "expo-clipboard";

import { format } from "date-fns";
import { getName, registerLocale } from "i18n-iso-countries/index";
import en from "i18n-iso-countries/langs/en.json";
import es from "i18n-iso-countries/langs/es.json";
import pt from "i18n-iso-countries/langs/pt.json";
import { titleCase } from "title-case";

import shortenHex from "@exactly/common/shortenHex";

import { AlertTriangle } from "../../../generated/icons/AlertTriangle";
import { Copy } from "../../../generated/icons/Copy";
import runtimeKey from "../../../i18n/runtimeKey";
import reportError from "../../../utils/reportError";
import { toast } from "../../../utils/toast";
import Separator from "../../shared/Separator";
import Text from "../../shared/Text";
import ActivityIcon from "../ActivityIcon";

import type { PandaActivity } from "@exactly/server/api/activity";

registerLocale(en);
registerLocale(es);
registerLocale(pt);

export default function DeclinedActivity({ item }: { item: PandaActivity }) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const amount = `$${Math.abs(item.usdAmount).toLocaleString(language, { style: "decimal", minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const location = titleCase(
    [
      item.merchant.city,
      item.merchant.state,
      item.merchant.country && getName(item.merchant.country, language.split("-")[0] ?? "en"),
    ]
      .filter((field) => field && field !== "null")
      .join(", ")
      .toLowerCase(),
  );
  return (
    <>
      <View className="gap-10 pb-10">
        <View className="flex-row justify-center items-center">
          <ActivityIcon item={item} variant="details" />
        </View>
        <View className="gap-5 justify-center items-center">
          <Text body className="text-danger">
            {t("Failed")}
            <Text emphasized className="web:whitespace-normal" body>
              &nbsp;
              {item.merchant.name}
            </Text>
          </Text>
          <Text title className="line-through text-danger">
            {amount}
          </Text>
          {location ? (
            <Text className="text-muted" body>
              {location}
            </Text>
          ) : null}
        </View>
      </View>
      <View className="gap-10">
        <View className="flex-row rounded-xl bg-danger-soft overflow-hidden">
          <View className="p-4 bg-danger justify-center items-center self-stretch">
            <AlertTriangle size={32} className="text-danger-foreground" />
          </View>
          <View className="p-4 flex-1 justify-center">
            <Text subHeadline className="text-danger-soft-foreground">
              {t("There was an error when processing your payment: {{reason}}", {
                reason: t(runtimeKey(item.reason ?? "transaction declined")),
              })}
            </Text>
          </View>
        </View>
        <View className="gap-4">
          <View className="gap-4">
            <Text emphasized headline>
              {t("Purchase details")}
            </Text>
            <Separator className="h-px border-border" />
          </View>
          <View className="gap-3">
            <View className="flex-row justify-between">
              <Text emphasized footnote className="text-muted">
                {t("Amount")}
              </Text>
              <Text callout>{amount}</Text>
            </View>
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
      </View>
    </>
  );
}
