import React, { useDeferredValue, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, View } from "react-native";

import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { parse } from "valibot";
import { formatUnits } from "viem";
import { useBytecode } from "wagmi";

import chain from "@exactly/common/generated/chain";
import { MATURITY_INTERVAL } from "@exactly/lib";

import { Check } from "../../generated/icons/Check";
import Loan from "../../utils/Loan";
import parseAmount from "../../utils/parseAmount";
import useAccount from "../../utils/useAccount";
import useAsset from "../../utils/useAsset";
import useDraft from "../../utils/useDraft";
import useLoan from "../../utils/useLoan";
import useMarkets from "../../utils/useMarkets";
import AmountDisplay from "../shared/AmountDisplay";
import Checkbox from "../shared/Checkbox";
import Chip from "../shared/Chip";
import Header from "../shared/Header";
import InfoSheet from "../shared/InfoSheet";
import InstallmentSelector from "../shared/InstallmentSelector";
import Keypad from "../shared/Keypad";
import Row from "../shared/Row";
import SafeView from "../shared/SafeView";
import Skeleton from "../shared/Skeleton";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function Amount() {
  const router = useRouter();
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
    fee,
    installment,
    pending,
    tooSmall,
    total,
    unavailable: rejected,
  } = useLoan({ amount: quoted, installments, market, maturity });

  const warning = amount > 0n && amount >= (borrowAvailable * 75n) / 100n;
  const insufficient = amount > borrowAvailable;
  const unavailable = amount > 0n && !pending && rejected;

  function change(value: string) {
    setInput(value);
    setAcknowledged(false);
  }
  function money(value: bigint) {
    return Number(formatUnits(value, decimals)).toLocaleString(language, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  function date(value: bigint | number) {
    return new Date(Number(value) * 1000).toLocaleDateString(language, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }

  if (!market || (markets && !asset)) return <Redirect href="/loan" />;
  return (
    <SafeView className="size-full bg-background">
      <Header
        title={t("Borrow {{symbol}}", { symbol })}
        article="11541409"
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.replace("/loan");
        }}
      />
      <ScrollView className="flex-1" contentContainerClassName="grow pb-2" showsVerticalScrollIndicator={false}>
        <View className="min-h-28 flex-1 items-center justify-center gap-1 px-4">
          <AmountDisplay
            value={input}
            suffix={` ${symbol}`}
            className={insufficient || unavailable ? "text-danger" : undefined}
          />
          {insufficient ? (
            <Text role="alert" footnote className="text-center text-danger">
              {t("Your collateral allows up to {{amount}} {{symbol}}.", { amount: money(borrowAvailable), symbol })}
            </Text>
          ) : unavailable ? (
            <Text role="alert" footnote className="text-center text-danger">
              {tooSmall
                ? t("Amount too small for {{count}} installments.", { count: installments })
                : t("These terms aren't available right now. Try again in a moment.")}
            </Text>
          ) : markets ? (
            <Text footnote sensitive className="text-muted tabular-nums">
              {t("{{amount}} {{symbol}} available", { amount: money(borrowAvailable), symbol })}
            </Text>
          ) : (
            <Skeleton width={140} height={18} />
          )}
        </View>
        <Row
          title={t("{{count}} installments", { count: installments })}
          subtitle={
            total && !pending
              ? t("You repay {{total}}, {{fee}} in interest", { total: money(total), fee: money(fee) })
              : t("Choose how to repay")
          }
          value={total && installment && !pending ? money(installment) : undefined}
          onPress={() => {
            setSheet("installments");
          }}
        />
        <Row
          title={t("First payment")}
          value={date(maturity)}
          onPress={() => {
            setSheet("maturity");
          }}
        />
        {warning && !insufficient && (
          <Pressable
            role="checkbox"
            aria-checked={acknowledged}
            className="min-h-11 flex-row items-center gap-3 px-4 py-2"
            onPress={() => {
              setAcknowledged(!acknowledged);
            }}
          >
            <Checkbox checked={acknowledged} />
            <Text footnote className="flex-1">
              {t("I acknowledge the risks of borrowing this much against my collateral.")}
            </Text>
          </Pressable>
        )}
      </ScrollView>
      <View className="gap-2 px-4 pb-4">
        <View className="flex-row justify-between gap-2">
          {[5, 25, 50, 75].map((percent) => {
            const portion = (borrowAvailable * BigInt(percent)) / 100n;
            return (
              <Chip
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
        <Keypad decimals={decimals} value={input} onChange={change} />
        <Button
          disabled={amount === 0n || insufficient || unavailable || (warning && !acknowledged)}
          onPress={() => {
            router.push({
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
          <Button.Label>{amount > 0n ? t("Review loan") : t("Enter amount")}</Button.Label>
        </Button>
      </View>
      <InfoSheet
        open={sheet === "installments"}
        title={t("Installments")}
        onClose={() => {
          setSheet(undefined);
        }}
      >
        <InstallmentSelector
          value={installments}
          market={market}
          totalAmount={quoted}
          onSelect={(value) => {
            setChosen(value);
            setSheet(undefined);
          }}
        />
      </InfoSheet>
      <InfoSheet
        open={sheet === "maturity"}
        title={t("First payment")}
        onClose={() => {
          setSheet(undefined);
        }}
      >
        <View role="radiogroup" className="-mx-4">
          {Array.from({ length: maxInstallments - installments + 1 }, (_, index) => {
            const option = BigInt(firstMaturity + index * MATURITY_INTERVAL);
            return (
              <Row
                key={option}
                role="radio"
                aria-checked={option === maturity}
                title={date(option)}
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
    </SafeView>
  );
}

type LoanDraft = { acknowledged: boolean; input: string; installments: number; maturity: bigint };
