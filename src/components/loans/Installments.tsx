import React from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { parse } from "valibot";

import LoanSummary from "./LoanSummary";
import { ArrowLeft } from "../../generated/icons/ArrowLeft";
import { ArrowRight } from "../../generated/icons/ArrowRight";
import { CircleHelp } from "../../generated/icons/CircleHelp";
import { presentArticle } from "../../utils/intercom";
import Loan from "../../utils/Loan";
import reportError from "../../utils/reportError";
import useAsset from "../../utils/useAsset";
import useInsets from "../../utils/useInsets";
import IconButton from "../shared/IconButton";
import InstallmentSelector from "../shared/InstallmentSelector";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function Installments() {
  const router = useRouter();
  const insets = useInsets();
  const { t } = useTranslation();
  const { market, amount, installments: count } = parse(Loan, useLocalSearchParams());
  const { market: asset, markets, maxInstallments } = useAsset(market);
  const installments = count && count <= maxInstallments ? count : undefined;

  if (!market || !amount || (markets && !asset)) return <Redirect href="/loan" />;
  return (
    <SafeView className="size-full pb-0">
      <View className="p-4 flex-row gap-3 pb-4 justify-between items-center">
        <IconButton
          icon={ArrowLeft}
          aria-label={t("Back")}
          onBack={() => {
            if (router.canGoBack()) {
              router.back();
              return;
            }
            router.replace({ pathname: "/loan/amount", params: { market, amount: String(amount) } });
          }}
        />
        <IconButton
          icon={CircleHelp}
          aria-label={t("Help")}
          onPress={() => {
            presentArticle("11541409").catch(reportError);
          }}
        />
      </View>
      <ScrollView className="bg-background" showsVerticalScrollIndicator={false} contentContainerClassName="grow">
        <View className="p-4 gap-4 flex-1 justify-between">
          <View className="gap-4">
            <View className="gap-8">
              <View className="gap-5">
                <Text emphasized body>
                  {t("Select your funding installment plan")}
                </Text>
                <InstallmentSelector
                  value={installments ?? 0}
                  onSelect={(value) => {
                    router.setParams({ installments: String(value) });
                  }}
                  totalAmount={amount}
                  market={market}
                />
              </View>
            </View>
          </View>
        </View>
      </ScrollView>
      <View className="gap-4 p-4 bg-background" style={{ paddingBottom: insets.bottom + 16 }}>
        {installments ? <LoanSummary market={market} amount={amount} installments={installments} /> : null}
        <Button
          onPress={() => {
            router.push({
              pathname: "/loan/maturity",
              params: { market, amount: String(amount), installments: String(installments) },
            });
          }}
          disabled={!installments}
        >
          <Button.Label>{t("Continue")}</Button.Label>
        </Button>
      </View>
    </SafeView>
  );
}
