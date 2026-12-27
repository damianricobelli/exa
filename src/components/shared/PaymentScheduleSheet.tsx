import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useLocalSearchParams } from "expo-router";

import { parse } from "valibot";

import { MATURITY_INTERVAL } from "@exactly/lib";

import AssetLogo from "./AssetLogo";
import ModalSheet, { Inset, ScrollView } from "./ModalSheet";
import { X } from "../../generated/icons/X";
import Loan from "../../utils/Loan";
import useAsset from "../../utils/useAsset";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function PaymentScheduleSheet({
  open,
  onClose,
  installmentsAmount,
}: {
  installmentsAmount: bigint;
  onClose: () => void;
  open: boolean;
}) {
  const { market: loanMarket, installments, maturity } = parse(Loan, useLocalSearchParams());
  const { market } = useAsset(loanMarket);
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const symbol = useMemo(() => {
    if (!market) return;
    return market.symbol.slice(3) === "WETH" ? "ETH" : market.symbol.slice(3);
  }, [market]);
  return (
    <ModalSheet open={open} onClose={onClose} scrollsUnderInset>
      <ScrollView className="web:max-h-screen">
        <SafeView className="bg-background px-6 web:pt-10">
          <View className="gap-10">
            <View className="gap-6">
              <Text emphasized headline>
                {t("Payment schedule")}
              </Text>
              <Text subHeadline className="text-muted">
                {t(
                  "Unlike monthly payments, our installments are due every 4 weeks, which means payments are aligned with a 28-day cycle rather than the calendar month.",
                )}
              </Text>

              {installments && maturity && market && symbol ? (
                <View className="gap-6">
                  {Array.from({ length: installments }).map((_, index) => {
                    const due = Number(maturity) + index * MATURITY_INTERVAL;
                    return (
                      <View key={due} className="flex-row gap-1 items-center justify-between">
                        <View className="flex-row gap-2 items-center">
                          <Text emphasized title3>
                            {index + 1}
                          </Text>
                          <AssetLogo symbol={symbol} width={16} height={16} />
                          <Text title3>
                            {(Number(installmentsAmount) / 10 ** market.decimals).toLocaleString(language, {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </Text>
                        </View>
                        <Text title3>
                          {new Date(due * 1000).toLocaleDateString(language, {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          })}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              ) : null}
            </View>
            <View className="gap-6">
              <Button onPress={onClose}>
                <Button.Label>{t("Close")}</Button.Label>
              </Button>
            </View>
          </View>
        </SafeView>
        <Inset />
      </ScrollView>
    </ModalSheet>
  );
}
