import React, { useDeferredValue, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { parse } from "valibot";
import { formatUnits } from "viem";
import { useBytecode } from "wagmi";

import chain from "@exactly/common/generated/chain";
import { MATURITY_INTERVAL } from "@exactly/lib";

import { Check } from "../../generated/icons/Check";
import formatDate from "../../utils/formatDate";
import Loan from "../../utils/Loan";
import parseAmount from "../../utils/parseAmount";
import usd, { dollar } from "../../utils/usd";
import useAccount from "../../utils/useAccount";
import useAsset from "../../utils/useAsset";
import useDraft from "../../utils/useDraft";
import useLoan from "../../utils/useLoan";
import useMarkets from "../../utils/useMarkets";
import AmountDisplay from "../shared/AmountDisplay";
import Checkbox from "../shared/Checkbox";
import Chip from "../shared/Chip";
import Footer from "../shared/Footer";
import Header from "../shared/Header";
import InfoSheet from "../shared/InfoSheet";
import InstallmentSelector from "../shared/InstallmentSelector";
import Keypad from "../shared/Keypad";
import Row from "../shared/Row";
import SafeView from "../shared/SafeView";
import Skeleton from "../shared/Skeleton";
import Button from "../shared/StyledButton";
import Term from "../shared/Term";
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
    installment,
    pending,
    tooSmall,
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
    const units = Number(formatUnits(value, decimals));
    return symbol === "USDC"
      ? usd(units, language)
      : `${units.toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${symbol}`;
  }
  function date(value: bigint | number) {
    return formatDate(Number(value) * 1000, language, { month: "long", day: "numeric" });
  }

  if (!market || (markets && !asset)) return <Redirect href="/loan" />;
  return (
    <SafeView className="size-full bg-background">
      <Header
        title={t("Loan")}
        topic="loan"
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.replace("/loan");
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
        {insufficient ? (
          <Text role="alert" footnote className="text-center text-danger">
            {t("Your assets back up to {{amount}}.", { amount: money(borrowAvailable) })}
          </Text>
        ) : unavailable ? (
          <Text role="alert" footnote className="text-center text-danger">
            {tooSmall
              ? t("Amount too small for {{count}} installments.", { count: installments })
              : t("These terms aren't available right now. Try again in a moment.")}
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
        {[5, 25, 50, 75].map((percent) => {
          const share = (borrowAvailable * BigInt(percent)) / 100n;
          const portion = symbol === "USDC" ? share - (share % 10n ** BigInt(decimals - 2)) : share;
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
        {warning && !insufficient && (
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
        )}
      </View>
      <Keypad decimals={decimals} value={input} onChange={change} />
      <Footer>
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
      <InfoSheet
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
    </SafeView>
  );
}

type LoanDraft = { acknowledged: boolean; input: string; installments: number; maturity: bigint };
