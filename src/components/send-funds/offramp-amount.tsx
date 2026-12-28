import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";
import { formatUnits } from "viem";

import { marketUSDCAddress } from "@exactly/common/generated/chain";
import { WAD } from "@exactly/lib";

import OfframpReview from "./offramp-review";
import PayWith from "./pay-with";
import Retry from "./retry";
import { payeeSummary } from "../../utils/bank-details";
import {
  fiatFor,
  fiatPrefix,
  formatFiat,
  isDestination,
  offrampCurrency,
  usdcFor,
  useOfframpDestination,
  useOfframpHolder,
  useOfframpLimit,
  useOfframpQuote,
} from "../../utils/offramp";
import parseAmount from "../../utils/parse-amount";
import plainAmount from "../../utils/plain-amount";
import usd from "../../utils/usd";
import useAsset from "../../utils/use-asset";
import useBack from "../../utils/use-back";
import useDesktop from "../../utils/use-desktop";
import useDraft from "../../utils/use-draft";
import useSettled from "../../utils/use-settled";
import MoneyField from "../desktop/money-field";
import Recipient from "../desktop/recipient";
import { Fields } from "../desktop/send-page";
import AmountDisplay from "../shared/amount-display";
import AmountSwitch from "../shared/amount-switch";
import Avatar from "../shared/avatar";
import CurrencyLogo from "../shared/currency-logo";
import Footer from "../shared/footer";
import Header from "../shared/header";
import Keypad from "../shared/keypad";
import SafeView from "../shared/safe-view";
import Button from "../shared/styled-button";
import Text from "../shared/text";

export default function OfframpAmount() {
  const desktop = useDesktop();
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const back = useBack();
  const { currency: currencyParameter, amount: amountParameter } = useLocalSearchParams();
  const currency = offrampCurrency(currencyParameter);
  const restored = useDraft("send-funds/offramp-amount", (): AmountDraft => ({
    currency: currency ?? "",
    destination,
    amount,
  }));
  const destination = useOfframpDestination(restored?.destination);
  const { account, name, refused, failed: holderFailed, retry: retryHolder } = useOfframpHolder(destination, currency);
  const { available } = useAsset(marketUSDCAddress);
  const { rate, minimum, error: quoteError, retry: retryQuote } = useOfframpQuote(currency);
  const minimumFiat = fiatFor(minimum, rate);
  const limit = useOfframpLimit(destination, currency, rate);

  const same = restored?.destination === destination && restored.currency === currency;
  const [amount, setAmount] = useState(() =>
    same ? restored.amount : typeof amountParameter === "string" ? amountParameter : "",
  );
  const [dollars, setDollars] = useState<string>();
  const settled = useSettled(amount);
  const fiat = parseAmount(amount);

  const usdc = usdcFor(fiat, rate);
  const insufficient = usdc > available;
  const over = !!limit && fiat > limit.fiat;
  const hasError = insufficient || over || (usdc > 0n && minimum !== undefined && usdc < minimum);

  const { data: hidden } = useQuery<boolean>({ queryKey: ["settings", "sensitive"] });

  if (!currency || !isDestination(destination, currency) || refused) {
    return <Redirect href="/send-funds" />;
  }

  const entered = fiat > 0n;
  const amountLeft = limit && formatFiat(limit.fiat, language, currency);
  const allowance =
    limit &&
    (limit.period === "day"
      ? t("You can send up to {{amount}} today", { amount: amountLeft })
      : limit.period === "month"
        ? t("You can send up to {{amount}} this month", { amount: amountLeft })
        : t("You can send up to {{amount}} this year", { amount: amountLeft }));
  const problem = insufficient
    ? hidden
      ? t("You don't have enough USDC for this amount.")
      : t("You need {{amount}} more in USDC for this amount.", {
          amount: usd(Math.ceil(Number(usdc - available) / 10_000) / 100, language),
        })
    : over
      ? allowance
      : t("Minimum amount is {{minimum}}.", {
          minimum: minimumFiat === undefined ? "—" : formatFiat(minimumFiat, language, currency),
        });
  const affordable = rate ? (available * rate) / WAD : 0n;
  const most = limit && limit.fiat < affordable ? limit.fiat : affordable;

  function changeDollars(value: string) {
    setDollars(value);
    setAmount(value && rate ? plainAmount((parseAmount(value) * rate) / WAD, 6, 2) : "");
  }
  function spendAll() {
    setDollars(desktop || dollars === undefined ? undefined : plainAmount(usdcFor(most, rate), 6, 2));
    setAmount((Number(most / 10_000n) / 100).toFixed(2));
  }
  if (desktop) {
    const first = name?.split(" ")[0] ?? "";
    return (
      <OfframpReview
        amount={settled}
        settling={settled !== amount}
        blocked={hasError}
        form={
          <>
            <Recipient
              leading={<Avatar name={name ?? destination} currency={currency} size={48} />}
              name={name ?? destination}
              detail={name ? payeeSummary({ account, destination }, t) : undefined}
              onChange={() => {
                router.dismissTo("/send-funds");
              }}
            />
            <Fields
              message={
                holderFailed ? (
                  <Retry message={t("Couldn't load the account holder.")} onRetry={retryHolder} />
                ) : quoteError ? (
                  <Retry message={t("Couldn't load the exchange rate.")} onRetry={retryQuote} />
                ) : hasError ? (
                  <Text role="alert" footnote className="text-danger">
                    {problem}
                  </Text>
                ) : (
                  !!allowance && (
                    <Text footnote className="text-muted">
                      {allowance}
                    </Text>
                  )
                )
              }
            >
              <MoneyField
                label={t("You send")}
                prefix={fiatPrefix("USD", language).trim()}
                decimals={2}
                danger={hasError}
                disabled={!rate}
                value={dollars ?? (usdc > 0n ? plainAmount(usdc, 6, 2) : "")}
                onChange={changeDollars}
              />
              <MoneyField
                focused
                label={first ? t("{{name}} receives", { name: first }) : t("They receive")}
                prefix={fiatPrefix(currency, language).trim()}
                decimals={2}
                danger={hasError}
                value={amount}
                trailing={<CurrencyLogo currency={currency} size={32} />}
                onChange={(value) => {
                  setDollars(undefined);
                  setAmount(value);
                }}
              />
            </Fields>
            <PayWith available={available} disabled={!most} onAll={spendAll} />
          </>
        }
      />
    );
  }

  return (
    <SafeView className="size-full bg-background">
      <Header
        title={name ?? t("Send", { context: "home" })}
        onBack={() => {
          back(() => {
            router.replace({ pathname: "/send-funds/destination", params: { currency } });
          });
        }}
      />
      <View className="flex-1 items-center justify-center gap-2 px-5">
        <AmountDisplay
          prefix={fiatPrefix(dollars === undefined ? currency : "USD", language)}
          value={dollars ?? amount}
          className={hasError ? "text-danger" : undefined}
        />
        {rate ? (
          <AmountSwitch
            onPress={() => {
              setDollars(dollars === undefined ? (usdc > 0n ? plainAmount(usdc, 6, 2) : "") : undefined);
            }}
          >
            {dollars === undefined ? usd(Number(formatUnits(usdc, 6)), language) : formatFiat(fiat, language, currency)}
          </AmountSwitch>
        ) : (
          <Text footnote className="text-muted tabular-nums">
            {" "}
          </Text>
        )}
        <View className="min-h-11 justify-center">
          {holderFailed ? (
            <Retry message={t("Couldn't load the account holder.")} onRetry={retryHolder} />
          ) : quoteError ? (
            <Retry message={t("Couldn't load the exchange rate.")} onRetry={retryQuote} />
          ) : hasError ? (
            <Text role="alert" footnote className="text-center text-danger">
              {problem}
            </Text>
          ) : (
            <Text footnote className="text-center text-muted">
              {allowance ?? t("Arrives in seconds")}
            </Text>
          )}
        </View>
      </View>
      <View className="flex-row gap-2 px-5 pb-2">
        <View className="min-h-15 flex-1 flex-row items-center gap-3 rounded-2xl bg-surface px-3.5 py-2">
          <CurrencyLogo currency="USDC" />
          <View className="flex-1">
            <Text subHeadline>{t("Your balance")}</Text>
            <Text footnote sensitive className="text-muted tabular-nums">
              {usd(Number(formatUnits(available, 6)), language)}
            </Text>
          </View>
        </View>
        <Button variant="secondary" disabled={!most} onPress={spendAll}>
          <Button.Label>{t("Use all")}</Button.Label>
        </Button>
      </View>
      <Keypad decimals={2} value={dollars ?? amount} onChange={dollars === undefined ? setAmount : changeDollars} />
      <Footer>
        <Button
          disabled={!name || !rate || !entered || hasError || !!quoteError}
          onPress={() => {
            router.navigate({ pathname: "/send-funds/offramp-review", params: { currency, amount } });
          }}
        >
          <Button.Label>{t("Review transfer")}</Button.Label>
        </Button>
      </Footer>
    </SafeView>
  );
}

type AmountDraft = { amount: string; currency: string; destination: string };
