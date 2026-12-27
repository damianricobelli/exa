import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { useRouter } from "expo-router";

import { MATURITY_INTERVAL } from "@exactly/lib";

import { Coins } from "../../generated/icons/Coins";
import { CreditCard } from "../../generated/icons/CreditCard";
import { FileText } from "../../generated/icons/FileText";
import { ReceiptText } from "../../generated/icons/ReceiptText";
import reportError from "../../utils/reportError";
import statement from "../../utils/statement";
import useStatement from "../../utils/useStatement";
import InfoAlert from "../shared/InfoAlert";
import Skeleton from "../shared/Skeleton";
import Text from "../shared/Text";
import Separator from "../shared/Separator";

export default function Breakdown({
  maturity,
  onBack,
  onClose,
}: {
  maturity: number;
  onBack: () => void;
  onClose: () => void;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const { data, isLoading, isError, isFetching, refetch } = useStatement(maturity);
  const { cards, paid, discount, due } = useMemo(() => statement(data ?? []), [data]);

  const money = (value: number) => value.toLocaleString(language, { style: "currency", currency: "USD" });
  const day = (value: number) =>
    new Date(value * 1000).toLocaleDateString(language, { year: "numeric", month: "long", day: "numeric" });

  return (
    <View className="gap-6">
      <View className="gap-1">
        <View className="flex-row justify-between items-center">
          <Text emphasized title3>
            {t("Summary")}
          </Text>
          <Pressable
            className="flex-row gap-1 items-center"
            onPress={() => {
              onClose();
              router.navigate({ pathname: "/statement", params: { maturity: String(maturity) } });
            }}
          >
            <Text emphasized subHeadline className="text-link">
              {t("View statement")}
            </Text>
            <FileText size={20} className="text-link" />
          </Pressable>
        </View>
        <Text footnote className="text-muted">
          {t("{{start}} to {{end}}", { start: day(maturity - MATURITY_INTERVAL), end: day(maturity) })}
        </Text>
      </View>

      {isLoading ? (
        <View className="gap-2">
          <Skeleton height={44} width="100%" radius={12} />
          <Skeleton height={44} width="100%" radius={12} />
          <Skeleton height={44} width="100%" radius={12} />
        </View>
      ) : isError && !data ? (
        <InfoAlert
          variant="error"
          exiting={null}
          title={t("Couldn't load your statement. Please try again.")}
          actionText={t("Retry")}
          loading={isFetching}
          onPress={() => {
            refetch().catch(reportError);
          }}
        />
      ) : (
        <View className="gap-4">
          {cards.map((card) => (
            <View key={card.id} className="flex-row gap-2 items-center">
              <CreditCard size={16} className="text-muted" />
              <Text className="flex-1" subHeadline>
                {t("**** {{lastFour}} installments", { lastFour: card.lastFour })}
              </Text>
              <Text sensitive emphasized subHeadline>
                {money(card.total)}
              </Text>
            </View>
          ))}
          <Separator className="border-border" />
          {paid > 0 && (
            <>
              <View className="flex-row gap-2 items-center">
                <Coins size={16} className="text-muted" />
                <View className="flex-1 gap-0.5">
                  <Text subHeadline>{t("Payments")}</Text>
                  {discount >= 0.01 && (
                    <Text footnote className="text-success">
                      {t("{{amount}} discount", { amount: money(discount) })}
                    </Text>
                  )}
                </View>
                <Text sensitive emphasized subHeadline>
                  {money(-paid)}
                </Text>
              </View>
              <Separator className="border-border" />
            </>
          )}
          <View className="flex-row gap-2 items-center">
            <ReceiptText size={16} className="text-muted" />
            <View className="flex-1 gap-0.5">
              <Text emphasized subHeadline>
                {t("Total due")}
              </Text>
              <Text footnote className="text-muted">
                {day(maturity)}
              </Text>
            </View>
            <Text sensitive emphasized title3>
              {money(due)}
            </Text>
          </View>
        </View>
      )}

      <Text emphasized subHeadline className="text-link self-center py-2" onPress={onBack}>
        {t("Back")}
      </Text>
    </View>
  );
}
