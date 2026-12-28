import React, { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, ScrollView, View, type TextInput } from "react-native";

import { selectionAsync } from "expo-haptics";
import { useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";
import { formatUnits } from "viem";

import chain, { marketUSDCAddress } from "@exactly/common/generated/chain";
import { borrowLimit, MATURITY_INTERVAL, withdrawLimit } from "@exactly/lib";

import cn from "../../utils/cn";
import parseAmount from "../../utils/parse-amount";
import { getPromoMonths, isPromoActive, isPromoted } from "../../utils/promo";
import queryClient from "../../utils/query-client";
import reportError from "../../utils/report-error";
import formatUsd, { dollar } from "../../utils/usd";
import useBack from "../../utils/use-back";
import useCardMode from "../../utils/use-card-mode";
import useDesktop from "../../utils/use-desktop";
import useDraft from "../../utils/use-draft";
import useInsets from "../../utils/use-insets";
import useInstallmentRates from "../../utils/use-installment-rates";
import useMarkets from "../../utils/use-markets";
import MoneyField from "../desktop/money-field";
import Page from "../desktop/page";
import Pane from "../desktop/pane";
import PlanTable, { PlanRow } from "../desktop/plan-table";
import Split, { Sticky } from "../desktop/split";
import ManualRepaymentSheet from "../pay/manual-repayment-sheet";
import AmountField from "../shared/amount-field";
import Header from "../shared/header";
import SafeView from "../shared/safe-view";
import Skeleton from "../shared/skeleton";
import Term from "../shared/term";
import Text from "../shared/text";

export default function NextPurchases() {
  const desktop = useDesktop();
  const router = useRouter();
  const back = useBack();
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
  const exceeds = !!limit && amount > limit;
  const { promoEnd } = getPromoMonths(language);

  const usd = (value: bigint) => formatUsd(Number(formatUnits(value, 6)), language);
  const percent = (value: bigint) =>
    (Number(value) / 1e18).toLocaleString(language, {
      style: "percent",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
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

  const promo = isPromoActive() && (
    <Text caption className="text-muted">
      {t("Interest on 1, 2 or 3 installments is reimbursed in early {{month}}.", {
        month: getPromoMonths(language).refund,
      })}
    </Text>
  );
  const sheet = (
    <ManualRepaymentSheet
      open={confirming !== undefined}
      onClose={() => {
        setConfirming(undefined);
      }}
      onAccept={() => {
        queryClient.setQueryData(["manual-repayment-acknowledged"], true);
        if (confirming !== undefined) select(confirming);
        setConfirming(undefined);
      }}
      penaltyRate={markets?.find(({ market }) => market === marketUSDCAddress)?.penaltyRate}
    />
  );
  if (desktop) {
    const plan = rates?.installments.find(({ count }) => count === mode);
    return (
      <Page
        title={t("Next purchases")}
        topic="installments"
        onBack={() => {
          back(() => {
            router.dismissTo("/card");
          });
        }}
      >
        <Split
          layout="flow"
          aside={
            <Sticky>
              <Pane
                title={
                  mode > 0
                    ? t("Your purchases go in {{count}} installments", { count: mode })
                    : t("Your purchases are paid right away")
                }
              >
                <View>
                  <Term
                    sensitive
                    label={t("You can spend up to")}
                    loading={limit === undefined}
                    value={usd(limit ?? 0n)}
                  />
                  {mode > 0 && (
                    <>
                      <Term
                        label={t("Fixed annual rate")}
                        loading={!plan}
                        value={plan ? (isPromoted(mode) ? t("No interest") : percent(plan.rate)) : ""}
                      />
                      <Term
                        label={mode === 1 ? t("Due") : t("First installment")}
                        loading={!rates}
                        value={due(1) ?? ""}
                      />
                      {mode > 1 && <Term label={t("Last installment")} loading={!rates} value={due(mode) ?? ""} />}
                    </>
                  )}
                </View>
                <Text footnote role="status" className={exceeds ? "text-danger" : "text-muted"}>
                  {exceeds
                    ? mode > 0
                      ? t("This purchase is more than you can spend in installments.")
                      : t("This purchase is more than you can spend paying now.")
                    : limit === 0n
                      ? t("Add money to start buying.")
                      : mode === 0
                        ? t("It's taken from your dollars on {{chain}}.", { chain: chain.name })
                        : t("You don't sell your assets: they stay as collateral.")}
                </Text>
                <Text footnote className="text-muted">
                  {t("It applies to what you buy from now on. Purchases you already made don't change.")}
                </Text>
                {promo}
              </Pane>
            </Sticky>
          }
        >
          <View className="gap-5 px-5">
            <MoneyField
              label={t("Example with a purchase of")}
              prefix={dollar(language)}
              decimals={2}
              danger={exceeds}
              value={input}
              onChange={setInput}
            />
            <PlanTable
              label={t("Pay mode")}
              labels={[t("Payment method"), t("Each installment"), t("Interest"), t("Total")]}
            >
              <PlanRow
                selected={mode === 0}
                title={t("Pay now")}
                values={["", t("No interest"), usd(amount)]}
                onPress={() => {
                  choose(0);
                }}
              />
              {rates
                ? rates.installments.map(({ count, payments, total }) => (
                    <PlanRow
                      key={count}
                      selected={mode === count}
                      title={t("{{count}} installments", { count })}
                      note={payments ? undefined : t("Not available")}
                      values={[
                        payments ? usd(payments[0] ?? 0n) : "",
                        payments ? (isPromoted(count) ? t("No interest") : usd(total - amount)) : "",
                        payments ? usd(isPromoted(count) ? amount : total) : "",
                      ]}
                      onPress={() => {
                        choose(count);
                      }}
                    />
                  ))
                : Array.from({ length: 6 }, (_, index) => (
                    <View key={index} className="min-h-12.5 flex-row items-center gap-3">
                      <Skeleton width={24} height={24} radius="round" />
                      <Skeleton width={90} height={16} />
                    </View>
                  ))}
            </PlanTable>
          </View>
        </Split>
        {sheet}
      </Page>
    );
  }

  return (
    <SafeView className="size-full bg-background pb-0" keyboard>
      <Header
        title={t("Next purchases")}
        topic="installments"
        onBack={() => {
          back(() => {
            router.dismissTo("/(main)/(tabs)");
          });
        }}
      />
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-2 pb-8"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="items-center gap-1 px-5 py-6">
          <Text footnote className="text-muted">
            {t("Example with a purchase of")}
          </Text>
          <AmountField
            ref={inputRef}
            aria-label={t("Purchase amount")}
            className={exceeds ? "text-danger font-semibold" : "font-semibold"}
            decimals={2}
            symbol={dollar(language)}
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
                          rate: percent(rate),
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
        {promo && <View className="px-3 pt-4">{promo}</View>}
      </ScrollView>
      <View
        className="px-5 pt-3"
        style={{ paddingBottom: Platform.OS === "android" ? insets.bottom + 16 : Math.max(insets.bottom, 20) }}
      >
        <View
          aria-hidden
          pointerEvents="none"
          className="absolute inset-x-0 -top-8 h-8 bg-linear-to-t from-background to-background/0"
        />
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
      {sheet}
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
        <Text subHeadline numberOfLines={2}>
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
