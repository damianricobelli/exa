import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { CalendarClock } from "../../../generated/icons/CalendarClock";
import { CircleHelp } from "../../../generated/icons/CircleHelp";
import { CreditCard } from "../../../generated/icons/CreditCard";
import { presentArticle } from "../../../utils/intercom";
import reportError from "../../../utils/reportError";
import IconButton from "../../shared/IconButton";
import Separator from "../../shared/Separator";
import Text from "../../shared/Text";

import type { CreditActivity, DebitActivity, InstallmentsActivity } from "@exactly/server/api/activity";

export default function PaymentDetails({ item }: { item: CreditActivity | DebitActivity | InstallmentsActivity }) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  return (
    <View className="gap-4">
      <View className="gap-4">
        <View className="flex-row gap-2 items-center">
          <Text emphasized headline>
            {t("Payment details")}
          </Text>
          <IconButton
            icon={CircleHelp}
            size={18}
            aria-label={t("Help")}
            onPress={() => {
              presentArticle("11498255").catch(reportError);
            }}
          />
        </View>
        <Separator className="h-px border-border" />
      </View>
      <View className="gap-3">
        <View className="flex-row justify-between">
          <Text emphasized footnote className="text-muted">
            {t("Mode")}
          </Text>
          <View className="flex-row items-center gap-1">
            <Text callout>{item.mode > 0 ? t("Pay Later") : t("Card")}</Text>
            {item.mode > 0 ? (
              <CalendarClock size={20} className="text-link" />
            ) : (
              <CreditCard size={20} className="text-link" />
            )}
          </View>
        </View>
        {item.mode > 0 && (
          <View className="flex-row justify-between">
            <Text emphasized footnote className="text-muted">
              {t("Fixed rate APR")}
            </Text>
            <Text callout>
              {(item as CreditActivity).borrow.rate.toLocaleString(language, {
                style: "percent",
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </Text>
          </View>
        )}
        {item.mode !== 0 && (
          <View className="flex-row justify-between">
            <Text emphasized footnote className="text-muted">
              {t("Installments")}
            </Text>
            <View className="flex-row items-center">
              <Text emphasized callout>
                {item.mode === 1 && `1x`}
                {item.mode > 1 && `${(item as InstallmentsActivity).borrow.installments.length}x`}
                &nbsp;
              </Text>
              <Text callout>
                {item.mode === 1 &&
                  (item.usdAmount + item.borrow.fee).toLocaleString(language, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                {item.mode > 1 &&
                  (
                    (item.usdAmount + (item as InstallmentsActivity).borrow.fee) /
                    (item as InstallmentsActivity).borrow.installments.length
                  ).toLocaleString(language, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                &nbsp;USDC
              </Text>
            </View>
          </View>
        )}
        <View className="flex-row justify-between">
          <Text emphasized footnote className="text-muted">
            {t("Total")}
          </Text>
          <Text callout>
            {item.mode === 0 &&
              `${Math.abs(item.usdAmount).toLocaleString(language, { maximumFractionDigits: 2 })} USDC`}
            {item.mode === 1 &&
              `${Math.abs(item.usdAmount + item.borrow.fee).toLocaleString(language, { maximumFractionDigits: 2 })} USDC`}
            {item.mode > 1 &&
              `${Math.abs(
                (item as InstallmentsActivity).borrow.installments.reduce(
                  (accumulator, installment) => accumulator + installment.fee,
                  item.usdAmount,
                ),
              ).toLocaleString(language, { maximumFractionDigits: 2 })} USDC`}
          </Text>
        </View>
      </View>
    </View>
  );
}
