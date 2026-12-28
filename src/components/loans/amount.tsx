import React, { useDeferredValue, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { parse } from "valibot";
import { formatUnits } from "viem";
import { useBytecode } from "wagmi";

import chain from "@exactly/common/generated/chain";
import { MATURITY_INTERVAL, min } from "@exactly/lib";

import Review from "./review";
import { Check } from "../../generated/icons/check";
import cn from "../../utils/cn";
import formatDate from "../../utils/format-date";
import Loan from "../../utils/loan";
import parseAmount from "../../utils/parse-amount";
import usd, { dollar } from "../../utils/usd";
import useAccount from "../../utils/use-account";
import useAsset from "../../utils/use-asset";
import useBack from "../../utils/use-back";
import useDesktop from "../../utils/use-desktop";
import useDraft from "../../utils/use-draft";
import useLoan from "../../utils/use-loan";
import useMarkets from "../../utils/use-markets";
import useSettled from "../../utils/use-settled";
import MoneyField from "../desktop/money-field";
import PlanTable, { PlanRow } from "../desktop/plan-table";
import AmountDisplay from "../shared/amount-display";
import AssetLogo from "../shared/asset-logo";
import Checkbox from "../shared/checkbox";
import Chip from "../shared/chip";
import Footer from "../shared/footer";
import Header from "../shared/header";
import InfoSheet from "../shared/info-sheet";
import InstallmentSelector from "../shared/installment-selector";
import Keypad from "../shared/keypad";
import Row from "../shared/row";
import SafeView from "../shared/safe-view";
import Skeleton from "../shared/skeleton";
import Button from "../shared/styled-button";
import Term from "../shared/term";
import Text from "../shared/text";

import type { Hex } from "@exactly/common/validation";

export default function Amount() {
  const desktop = useDesktop();
  const router = useRouter();
  const back = useBack();
  const { address } = useAccount();
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { data: bytecode } = useBytecode({ address, chainId: chain.id, query: { enabled: !!address } });
  const { markets } = useMarkets({ enabled: !!bytecode });
  const { market, amount: preset, installments: count, maturity: due } = parse(Loan, useLocalSearchParams());
  const { market: asset, borrowAvailable, firstMaturity, maxInstallments } = useAsset(market);
  const decimals = asset?.decimals ?? 6;
  const symbol = asset?.symbol.slice(3) === "WETH" ? "ETH" : (asset?.symbol.slice(3) ?? "USDC");

  const restored = useDraft(`loan/amount/${String(market)}`, (): LoanDraft => ({
    acknowledged,
    input,
    installments,
    maturity,
  }));
  const [acknowledged, setAcknowledged] = useState(restored?.acknowledged ?? false);
  const [input, setInput] = useState(() => restored?.input ?? (preset ? formatUnits(preset, decimals) : ""));
  const [chosen, setChosen] = useState(restored?.installments ?? count ?? 1);
  const [first, setFirst] = useState(restored?.maturity ?? due);
  const [sheet, setSheet] = useState<"installments" | "maturity">();

  const amount = parseAmount(input, decimals);
  const installments = Math.min(chosen, maxInstallments);
  const last = firstMaturity + (maxInstallments - installments) * MATURITY_INTERVAL;
  const maturity = first && Number(first) >= firstMaturity && Number(first) <= last ? first : BigInt(firstMaturity);
  const quoted = useDeferredValue(amount);
  const {
    installment,
    pending,
    tooSmall,
    unavailable: rejected,
  } = useLoan({ amount: quoted, installments, market, maturity });

  const settled = useSettled(amount);
  const warning = amount > 0n && amount >= (borrowAvailable * 75n) / 100n;
  const insufficient = amount > borrowAvailable;
  const unavailable = amount > 0n && !pending && rejected;

  function change(value: string) {
    setInput(value);
    setAcknowledged(false);
  }
  function money(value: bigint) {
    const units = Number(formatUnits(value, decimals));
    return symbol === "USDC"
      ? usd(units, language)
      : `${units.toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${symbol}`;
  }
  function date(value: bigint | number) {
    return formatDate(Number(value) * 1000, language, { month: "long", day: "numeric" });
  }

  if (!market || (markets && !asset)) return <Redirect href="/loan" />;
  const maturitySheet = (
    <InfoSheet
      popover
      open={sheet === "maturity"}
      title={t("First installment")}
      onClose={() => {
        setSheet(undefined);
      }}
    >
      <View role="radiogroup" className="-mx-5">
        {Array.from({ length: maxInstallments }, (_, index) => {
          const option = BigInt(firstMaturity + index * MATURITY_INTERVAL);
          const allowed = maxInstallments - index;
          return (
            <Row
              key={option}
              role="radio"
              aria-checked={option === maturity}
              disabled={installments > allowed}
              title={date(option)}
              subtitle={
                installments > allowed ? t("With {{count}} installments or fewer", { count: allowed }) : undefined
              }
              trailing={option === maturity ? <Check size={20} className="text-link" /> : null}
              onPress={() => {
                setFirst(option);
                setSheet(undefined);
              }}
            />
          );
        })}
      </View>
    </InfoSheet>
  );
  const acknowledgement = warning && !insufficient && (
    <Pressable
      role="checkbox"
      aria-checked={acknowledged}
      className="min-h-12 flex-row items-center gap-3 py-1"
      onPress={() => {
        setAcknowledged(!acknowledged);
      }}
    >
      <Checkbox checked={acknowledged} />
      <Text footnote className="flex-1">
        {t("I acknowledge the risks of borrowing this much against my collateral.")}
      </Text>
    </Pressable>
  );
  const portions = [5, 25, 50, 75].map((percent) => {
    const share = (borrowAvailable * BigInt(percent)) / 100n;
    return { percent, portion: symbol === "USDC" ? share - (share % 10n ** BigInt(decimals - 2)) : share };
  });
  const message = insufficient
    ? t("Your assets back up to {{amount}}.", { amount: money(borrowAvailable) })
    : unavailable
      ? tooSmall
        ? t("Amount too small for {{count}} installments.", { count: installments })
        : t("These terms aren't available right now. Try again in a moment.")
      : undefined;
  if (desktop)
    return (
      <>
        <Review
          acknowledgement={acknowledgement}
          blocked={insufficient || unavailable || settled !== amount || (warning && !acknowledged)}
          params={{ amount: insufficient ? 0n : settled, installments, maturity }}
          onMaturity={() => {
            setSheet("maturity");
          }}
          form={
            <View className="gap-3">
              <MoneyField
                focused
                label={t("You receive")}
                decimals={decimals}
                danger={insufficient || unavailable}
                prefix={symbol === "USDC" ? dollar(language) : undefined}
                value={input}
                trailing={<AssetLogo symbol={symbol} width={32} height={32} />}
                onChange={change}
              />
              <View className="min-h-9.5 flex-row items-center justify-between gap-4">
                {message ? (
                  <Text role="alert" footnote className="shrink text-danger">
                    {message}
                  </Text>
                ) : markets ? (
                  <Text
                    footnote
                    role="status"
                    sensitive={!warning}
                    className={cn("shrink tabular-nums", warning ? "text-warning" : "text-muted")}
                  >
                    {warning
                      ? t("There's little margin left if your assets drop")
                      : t("Available {{amount}}", { amount: money(borrowAvailable) })}
                  </Text>
                ) : (
                  <Skeleton width={140} height={18} />
                )}
                <View className="flex-row gap-1.5">
                  {portions.map(({ percent, portion }) => (
                    <Chip
                      key={percent}
                      label={`${percent}%`}
                      disabled={borrowAvailable === 0n}
                      selected={amount > 0n && amount === portion}
                      onPress={() => {
                        change(formatUnits(portion, decimals));
                      }}
                    />
                  ))}
                </View>
              </View>
            </View>
          }
          options={
            <View className="mt-8 gap-4">
              <Text headline emphasized role="heading">
                {t("How many installments")}
              </Text>
              <PlanTable
                label={t("How many installments")}
                labels={[t("Installments"), t("Each one"), t("Annual rate"), t("Total")]}
              >
                {Array.from({ length: maxInstallments }, (_, index) => (
                  <Plan
                    key={index}
                    amount={insufficient ? 0n : quoted}
                    format={money}
                    installments={index + 1}
                    market={market}
                    maturity={min(maturity, BigInt(firstMaturity + (maxInstallments - index - 1) * MATURITY_INTERVAL))}
                    selected={installments === index + 1}
                    unit={100n * 10n ** BigInt(decimals)}
                    onSelect={setChosen}
                  />
                ))}
              </PlanTable>
            </View>
          }
        />
        {maturitySheet}
      </>
    );
  return (
    <SafeView className="size-full bg-background">
      <Header
        title={t("Loan")}
        topic="loan"
        onBack={() => {
          back(() => {
            router.replace("/loan");
          });
        }}
      />
      <View className="flex-1 items-center justify-center gap-1 px-5">
        <AmountDisplay
          editable
          prefix={symbol === "USDC" ? dollar(language) : ""}
          value={input}
          suffix={symbol === "USDC" ? "" : ` ${symbol}`}
          className={insufficient || unavailable ? "text-danger" : undefined}
        />
        {message ? (
          <Text role="alert" footnote className="text-center text-danger">
            {message}
          </Text>
        ) : markets ? (
          <Text footnote sensitive className="text-muted tabular-nums">
            {t("{{amount}} available", { amount: money(borrowAvailable) })}
          </Text>
        ) : (
          <Skeleton width={140} height={18} />
        )}
      </View>
      <View className="flex-row gap-2 px-5">
        {portions.map(({ percent, portion }) => {
          return (
            <Chip
              fill
              key={percent}
              label={`${percent}%`}
              disabled={borrowAvailable === 0n}
              selected={amount > 0n && amount === portion}
              onPress={() => {
                change(formatUnits(portion, decimals));
              }}
            />
          );
        })}
      </View>
      <View className="px-5 pt-2">
        <Term
          label={t("You repay")}
          loading={pending && amount > 0n && !installment}
          value={
            installment && amount > 0n
              ? t("{{count}} installments of {{amount}}", { count: installments, amount: money(installment) })
              : t("{{count}} installments", { count: installments })
          }
          onPress={() => {
            setSheet("installments");
          }}
        />
        <Term
          label={t("First installment")}
          value={date(maturity)}
          onPress={() => {
            setSheet("maturity");
          }}
        />
        {acknowledgement}
      </View>
      <Keypad decimals={decimals} value={input} onChange={change} />
      <Footer>
        <Button
          disabled={amount === 0n || insufficient || unavailable || (warning && !acknowledged)}
          onPress={() => {
            router.navigate({
              pathname: "/loan/review",
              params: {
                market,
                amount: String(amount),
                installments: String(installments),
                maturity: String(maturity),
              },
            });
          }}
        >
          <Button.Label>{t("Review loan", { context: "action" })}</Button.Label>
        </Button>
      </Footer>
      <InfoSheet
        open={sheet === "installments"}
        title={t("How many installments")}
        onClose={() => {
          setSheet(undefined);
        }}
      >
        <InstallmentSelector
          value={installments}
          count={maxInstallments}
          format={money}
          market={market}
          maturity={maturity}
          totalAmount={quoted}
          onSelect={(value) => {
            setChosen(value);
            setSheet(undefined);
          }}
        />
      </InfoSheet>
      {maturitySheet}
    </SafeView>
  );
}

function Plan({
  amount,
  format,
  installments,
  market,
  maturity,
  onSelect,
  selected,
  unit,
}: {
  amount: bigint;
  format: (amount: bigint) => string;
  installments: number;
  market: Hex;
  maturity: bigint;
  onSelect: (value: number) => void;
  selected: boolean;
  unit: bigint;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { installment, pending, rate, tooSmall, total, unavailable } = useLoan({
    amount: amount || unit,
    installments,
    market,
    maturity,
  });
  const rejected = amount > 0n && !pending && unavailable;
  return (
    <PlanRow
      disabled={rejected}
      loading={pending && !total}
      note={rejected ? (tooSmall ? t("Amount too small") : t("Not available")) : undefined}
      selected={selected}
      title={t("{{count}} installments", { count: installments })}
      values={[
        amount && installment ? format(installment) : "",
        rate?.toLocaleString(language, { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2 }) ?? "",
        amount && total ? format(total) : "",
      ]}
      onPress={() => {
        onSelect(installments);
      }}
    />
  );
}

type LoanDraft = { acknowledged: boolean; input: string; installments: number; maturity: bigint };
