import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, View } from "react-native";

import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { parse } from "valibot";

import { MATURITY_INTERVAL } from "@exactly/lib";

import LoanSummary from "./LoanSummary";
import { ArrowLeft } from "../../generated/icons/ArrowLeft";
import { ArrowRight } from "../../generated/icons/ArrowRight";
import { Check } from "../../generated/icons/Check";
import { CircleHelp } from "../../generated/icons/CircleHelp";
import { presentArticle } from "../../utils/intercom";
import Loan from "../../utils/Loan";
import reportError from "../../utils/reportError";
import useAsset from "../../utils/useAsset";
import useInsets from "../../utils/useInsets";
import IconButton from "../shared/IconButton";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";
import cn from "../../utils/cn";

export default function Maturity() {
  const router = useRouter();
  const insets = useInsets();
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { market, amount, installments, maturity } = parse(Loan, useLocalSearchParams());
  const { market: asset, markets, firstMaturity, maxInstallments } = useAsset(market);

  if (!market || !amount || !installments || (markets && !asset)) return <Redirect href="/loan" />;
  if (markets && installments > maxInstallments)
    return <Redirect href={{ pathname: "/loan/installments", params: { market, amount: String(amount) } }} />;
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
            router.replace({
              pathname: "/loan/installments",
              params: { market, amount: String(amount), installments: String(installments) },
            });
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
        <View className="gap-4 justify-between">
          <View className="gap-4 p-4">
            <View className="gap-5">
              <View className="gap-5">
                <Text emphasized body>
                  {t("Select first due date")}
                </Text>
                <View className="gap-2">
                  {Array.from({ length: maxInstallments }).map((_, index) => {
                    const option = firstMaturity + index * MATURITY_INTERVAL;
                    const selected = option === Number(maturity);
                    const invalid = index + installments > maxInstallments;
                    return (
                      <Pressable
                        key={option}
                        onPress={() => {
                          if (invalid) return;
                          router.setParams({ maturity: String(option) });
                        }}
                        className={cn(
                          "flex-row flex-1 gap-4 min-h-15 rounded-xl items-center pr-4 pl-4 py-5",
                          selected ? "bg-accent-soft" : invalid ? "bg-surface-secondary" : "bg-surface",
                        )}
                      >
                        <View
                          className={cn(
                            "flex-row w-5 h-5 rounded-xl items-center justify-center",
                            selected ? "bg-accent" : "bg-surface-secondary",
                          )}
                        >
                          {selected && <Check size={12} className="text-accent-foreground" />}
                        </View>
                        <View>
                          <Text headline className={invalid ? "text-subtle" : "text-foreground"}>
                            {new Date(option * 1000).toLocaleDateString(language, {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                            })}
                          </Text>
                          {invalid ? (
                            <Text footnote className="text-subtle">
                              {t("Available for {{count}} installments or less", { count: maxInstallments - index })}
                            </Text>
                          ) : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>
      <View className="gap-4 p-4 bg-background" style={{ paddingBottom: insets.bottom + 16 }}>
        <LoanSummary market={market} amount={amount} installments={installments} maturity={maturity} />
        <Button
          onPress={() => {
            router.push({
              pathname: "/loan/receiver",
              params: {
                market,
                amount: String(amount),
                installments: String(installments),
                maturity: String(maturity),
              },
            });
          }}
          disabled={!maturity}
        >
          <Button.Label>{t("Continue")}</Button.Label>
        </Button>
      </View>
    </SafeView>
  );
}
