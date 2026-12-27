import React, { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, View, type TextInput } from "react-native";

import { selectionAsync } from "expo-haptics";
import { useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";
import { formatUnits } from "viem";

import { marketUSDCAddress } from "@exactly/common/generated/chain";
import { borrowLimit, MATURITY_INTERVAL, withdrawLimit } from "@exactly/lib";

import cn from "../../utils/cn";
import parseAmount from "../../utils/parseAmount";
import { getPromoMonths, isPromoActive, isPromoted } from "../../utils/promo";
import queryClient from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import useCardMode from "../../utils/useCardMode";
import useDraft from "../../utils/useDraft";
import useInsets from "../../utils/useInsets";
import useInstallmentRates from "../../utils/useInstallmentRates";
import useMarkets from "../../utils/useMarkets";
import ManualRepaymentSheet from "../pay/ManualRepaymentSheet";
import AmountField from "../shared/AmountField";
import Header from "../shared/Header";
import SafeView from "../shared/SafeView";
import Skeleton from "../shared/Skeleton";
import Text from "../shared/Text";

export default function NextPurchases() {
  const router = useRouter();
  const insets = useInsets();
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const restored = useDraft("next-purchases", (): string => input);
  const [input, setInput] = useState(restored ?? "100");
  const amount = useMemo(() => parseAmount(input, 6), [input]);
  const rates = useInstallmentRates(amount);
  const { markets } = useMarkets();
  const { mode, select } = useCardMode();
  const { data: acknowledged } = useQuery<boolean>({ queryKey: ["manual-repayment-acknowledged"] });
  const [confirming, setConfirming] = useState<number>();
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const spending = markets ? withdrawLimit(markets, marketUSDCAddress) : undefined;
  const credit = markets ? borrowLimit(markets, marketUSDCAddress) : undefined;
  const limit = mode > 0 ? credit : spending;
  const exceeds = limit !== undefined && amount > limit;
  const { promoEnd } = getPromoMonths(language);

  const usd = (value: bigint) =>
    `$${Number(formatUnits(value, 6)).toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const due = (count: number) =>
    rates &&
    new Date((rates.firstMaturity + (count - 1) * MATURITY_INTERVAL) * 1000).toLocaleDateString(language, {
      month: "long",
      day: "numeric",
    });

  function choose(selected: number) {
    selectionAsync().catch(reportError);
    if (selected === mode) return;
    if (selected > 0 && mode === 0 && !acknowledged) setConfirming(selected);
    else select(selected);
  }

  return (
    <SafeView className="size-full bg-background pb-0" keyboard>
      <Header
        title={t("Next purchases")}
        article="9465994"
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.dismissTo("/(main)/(home)");
        }}
      />
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-2 pb-4"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="items-center gap-1 px-4 py-6">
          <Text footnote className="text-muted">
            {t("Example with a purchase of")}
          </Text>
          <AmountField
            ref={inputRef}
            aria-label={t("Purchase amount")}
            className={exceeds ? "text-danger font-semibold" : "font-semibold"}
            decimals={2}
            symbol="$"
            value={input}
            selectTextOnFocus
            onChangeText={setInput}
          />
        </View>
        <View role="radiogroup" aria-label={t("Pay mode")}>
          <Option
            selected={mode === 0}
            title={t("Pay now")}
            subtitle={t("No interest")}
            value={usd(amount)}
            onPress={() => {
              choose(0);
            }}
          />
          {rates
            ? rates.installments.map(({ count, payments, rate, total }) => (
                <Option
                  key={count}
                  selected={mode === count}
                  title={
                    payments
                      ? t("{{count}} installments of {{amount}}", { count, amount: usd(payments[0] ?? 0n) })
                      : t("In {{count}} installments", { count })
                  }
                  subtitle={
                    isPromoted(count)
                      ? t("0% yearly until {{month}}", { month: promoEnd })
                      : t("{{rate}} yearly", {
                          rate: (Number(rate) / 1e18).toLocaleString(language, {
                            style: "percent",
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          }),
                        })
                  }
                  value={payments ? usd(total) : t("N/A")}
                  detail={payments && total > amount ? `+${usd(total - amount)}` : undefined}
                  onPress={() => {
                    choose(count);
                  }}
                />
              ))
            : Array.from({ length: 6 }, (_, index) => (
                <View key={index} className="min-h-15 flex-row items-center gap-3 px-3">
                  <Skeleton width={22} height={22} radius="round" />
                  <View className="flex-1 gap-1.5">
                    <Skeleton width={160} height={16} />
                    <Skeleton width={80} height={12} />
                  </View>
                  <Skeleton width={64} height={16} />
                </View>
              ))}
        </View>
        {isPromoActive() && (
          <Text caption className="px-3 pt-4 text-muted">
            {t("Interest on 1, 2 or 3 installments is reimbursed in early {{month}}.", {
              month: getPromoMonths(language).refund,
            })}
          </Text>
        )}
      </ScrollView>
      <View className="px-5 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 20) }}>
        <Text footnote role="status" className={exceeds ? "text-danger" : "text-muted"}>
          {exceeds
            ? mode > 0
              ? t("You can spend up to {{amount}} in installments today.", { amount: usd(limit) })
              : t("You can spend up to {{amount}} paying now today.", { amount: usd(limit) })
            : mode === 0
              ? t("Pay instantly using your available USDC.")
              : mode === 1
                ? t("Due {{date}}. You pay it from the app.", { date: due(1) })
                : t("First due {{first}}, last {{last}}. You pay each one from the app.", {
                    first: due(1),
                    last: due(mode),
                  })}
        </Text>
      </View>
      <ManualRepaymentSheet
        open={confirming !== undefined}
        onClose={() => {
          setConfirming(undefined);
        }}
        onActionPress={() => {
          queryClient.setQueryData(["manual-repayment-acknowledged"], true);
          if (confirming !== undefined) select(confirming);
          setConfirming(undefined);
        }}
        penaltyRate={markets?.find(({ market }) => market === marketUSDCAddress)?.penaltyRate}
      />
    </SafeView>
  );
}

function Option({
  detail,
  onPress,
  selected,
  subtitle,
  title,
  value,
}: {
  detail?: string;
  onPress: () => void;
  selected: boolean;
  subtitle: string;
  title: string;
  value: string;
}) {
  return (
    <Pressable
      role="radio"
      aria-checked={selected}
      aria-label={title}
      className={cn(
        "min-h-15 flex-row items-center gap-3 rounded-2xl px-3 py-2 active:bg-surface",
        selected && "bg-surface",
      )}
      onPress={onPress}
    >
      <View
        className={cn(
          "size-5.5 items-center justify-center rounded-full border-2",
          selected ? "border-accent bg-accent" : "border-subtle",
        )}
      >
        {selected && <View className="size-2 rounded-full bg-accent-foreground" />}
      </View>
      <View className="flex-1 gap-0.5">
        <Text subHeadline numberOfLines={1}>
          {title}
        </Text>
        <Text footnote className="text-muted" numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <View className="items-end gap-0.5">
        <Text subHeadline className="tabular-nums">
          {value}
        </Text>
        {detail && (
          <Text footnote className="text-muted tabular-nums">
            {detail}
          </Text>
        )}
      </View>
    </Pressable>
  );
}
