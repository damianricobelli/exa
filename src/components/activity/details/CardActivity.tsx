import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { useQuery } from "@tanstack/react-query";

import PaymentDetails from "./PaymentDetails";
import PurchaseDetails from "./PurchaseDetails";
import TransactionDetails from "./TransactionDetails";
import { Info } from "../../../generated/icons/Info";
import isProcessing from "../../../utils/isProcessing";
import overcharge from "../../../utils/overcharge";
import LocalCurrencySheet from "../../home/LocalCurrencySheet";
import Text from "../../shared/Text";
import ActivityIcon from "../ActivityIcon";
import cn from "../../../utils/cn";

import type { CreditActivity, DebitActivity, InstallmentsActivity, PandaActivity } from "@exactly/server/api/activity";

export default function CardActivity({
  item,
}: {
  item: CreditActivity | DebitActivity | InstallmentsActivity | PandaActivity;
}) {
  const { data: country } = useQuery({ queryKey: ["user", "country"] });
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const [learn, setLearn] = useState(false);
  const processing = country === "US" && isProcessing(item.timestamp);
  const refund = item.usdAmount < 0;
  const extra =
    item.usdAmount > 0 && "markup" in item && item.markup && !("status" in item && item.status === "declined")
      ? overcharge(item.usdAmount, item.markup, language)
      : undefined;
  return (
    <>
      <View className="gap-10 pb-16">
        <View className="flex-row justify-center items-center">
          <ActivityIcon item={item} processing={processing} refund={refund} variant="details" />
        </View>
        <View className="gap-5 justify-center items-center">
          <Text
            body
            className={refund ? "text-muted" : processing ? "text-warning-soft-foreground" : "text-foreground"}
          >
            {refund ? t("Refund") : processing ? t("Processing...") : t("Paid")}
            <Text emphasized className="web:whitespace-normal" body>
              &nbsp;
              {item.merchant.name}
            </Text>
          </Text>
          <Text title className={refund ? "text-success" : "text-foreground"}>
            {`$${Math.abs(item.usdAmount).toLocaleString(language, { style: "decimal", minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          </Text>
          <Text className="text-muted" body>
            {item.merchant.name}
          </Text>
        </View>
      </View>
      <View className="gap-10">
        {extra && (
          <View className="flex-row gap-4 p-4 rounded-xl bg-warning-soft">
            <Info size={16} className="text-warning-soft-foreground" />
            <View className="gap-2 flex-1">
              <Text emphasized subHeadline>
                {extra.exact
                  ? t("You paid about {{extra}} extra", { extra: extra.low })
                  : t("You paid {{low}} to {{high}} extra", { low: extra.low, high: extra.high })}
              </Text>
              <Text footnote className="text-muted">
                {extra.exact
                  ? t(
                      "This purchase was charged in dollars instead of local currency. Next time, choose local currency to pay about {{price}}.",
                      { price: extra.price },
                    )
                  : t(
                      "This purchase was charged in dollars instead of local currency. Next time, choose local currency to pay less.",
                    )}
              </Text>
              <Pressable
                role="button"
                onPress={() => {
                  setLearn(true);
                }}
              >
                <Text emphasized footnote className="text-warning-soft-foreground">
                  {t("Learn more")}
                </Text>
              </Pressable>
            </View>
          </View>
        )}
        {item.type === "panda" ? (
          <>
            {item.operations.map((operation) => (
              <View key={operation.transactionHash} className="gap-10">
                <PurchaseDetails item={operation} />
                {item.usdAmount > 0 && <PaymentDetails item={operation} />}
              </View>
            ))}
            {item.operations[0] && <TransactionDetails item={item.operations[0]} />}
          </>
        ) : (
          <>
            <PurchaseDetails item={item} />
            <PaymentDetails item={item} />
            <TransactionDetails item={item} />
          </>
        )}
      </View>
      <LocalCurrencySheet
        open={learn}
        onClose={() => {
          setLearn(false);
        }}
      />
    </>
  );
}
