import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { formatUnits } from "viem";

import { marketUSDCAddress } from "@exactly/common/generated/chain";
import { WAD } from "@exactly/lib";

import OfframpReview from "./OfframpReview";
import PayWith from "./PayWith";
import Retry from "./Retry";
import { payeeSummary } from "../../utils/bankDetails";
import {
  fiatFor,
  fiatPrefix,
  formatFiat,
  isDestination,
  offrampCurrency,
  usdcFor,
  useOfframpAttempt,
  useOfframpDestination,
  useOfframpHolder,
  useOfframpQuote,
  useRetainedOrder,
  type OfframpAttempt,
} from "../../utils/offramp";
import parseAmount from "../../utils/parseAmount";
import plainAmount from "../../utils/plainAmount";
import usd from "../../utils/usd";
import useAsset from "../../utils/useAsset";
import useDesktop from "../../utils/useDesktop";
import useDraft from "../../utils/useDraft";
import useSettled from "../../utils/useSettled";
import MoneyField from "../desktop/MoneyField";
import Recipient from "../desktop/Recipient";
import { Fields } from "../desktop/SendPage";
import AmountDisplay from "../shared/AmountDisplay";
import Avatar from "../shared/Avatar";
import CurrencyLogo from "../shared/CurrencyLogo";
import Footer from "../shared/Footer";
import Header from "../shared/Header";
import Keypad from "../shared/Keypad";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function OfframpAmount() {
  const desktop = useDesktop();
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const { currency: currencyParameter, amount: amountParameter } = useLocalSearchParams();
  const currency = offrampCurrency(currencyParameter);
  const restored = useDraft("send-funds/offramp-amount", (): AmountDraft => ({
    currency: currency ?? "",
    destination,
    amount,
    attempt,
  }));
  const destination = useOfframpDestination(restored?.destination);
  const { account, name, refused, failed: holderFailed, retry: retryHolder } = useOfframpHolder(destination, currency);
  const { available } = useAsset(marketUSDCAddress);
  const { rate, minimum, error: quoteError, retry: retryQuote } = useOfframpQuote(currency);
  const minimumFiat = fiatFor(minimum, rate);

  const same = restored?.destination === destination && restored.currency === currency;
  const [amount, setAmount] = useState(() =>
    same ? restored.amount : typeof amountParameter === "string" ? amountParameter : "",
  );
  const [dollars, setDollars] = useState<string>();
  const settled = useSettled(amount);
  const fiat = parseAmount(amount);
  const attempt = useOfframpAttempt({ currency, destination, fiat, restored });
  const order = useRetainedOrder(attempt.order);
  const shownRate = order ? parseAmount(order.price, 18) : rate;
  const usdc = order ? BigInt(order.amount) : usdcFor(fiat, rate);
  const insufficient = usdc > available;
  const hasError = insufficient || (!order && usdc > 0n && minimum !== undefined && usdc < minimum);

  if (!currency || !isDestination(destination, currency) || refused) {
    return <Redirect href="/send-funds" />;
  }

  const entered = fiat > 0n;
  const problem = insufficient
    ? t("You don't have enough USDC for this amount.")
    : t("Minimum amount is {{minimum}}.", {
        minimum: minimumFiat === undefined ? "—" : formatFiat(minimumFiat, language, currency),
      });
  const most = rate ? (available * rate) / WAD : 0n;

  function spendAll() {
    setDollars(undefined);
    setAmount(formatUnits(most / 10_000n, 2));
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
                ) : quoteError && !order ? (
                  <Retry message={t("Couldn't load the exchange rate.")} onRetry={retryQuote} />
                ) : (
                  hasError && (
                    <Text role="alert" footnote className="text-danger">
                      {problem}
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
                disabled={!!order || !shownRate}
                value={dollars ?? (usdc > 0n ? plainAmount(usdc, 6, 2) : "")}
                onChange={(value) => {
                  setDollars(value);
                  setAmount(value && rate ? plainAmount((parseAmount(value) * rate) / WAD, 6, 2) : "");
                }}
              />
              <MoneyField
                focused
                label={first ? t("{{name}} receives", { name: first }) : t("They receive")}
                prefix={fiatPrefix(currency, language).trim()}
                decimals={2}
                danger={hasError}
                disabled={!!order}
                value={amount}
                trailing={<CurrencyLogo currency={currency} size={32} />}
                onChange={(value) => {
                  setDollars(undefined);
                  setAmount(value);
                }}
              />
            </Fields>
            <PayWith available={available} disabled={!most || !!order} onAll={spendAll} />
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
          if (router.canGoBack()) router.back();
          else router.replace({ pathname: "/send-funds/destination", params: { currency } });
        }}
      />
      <View className="flex-1 items-center justify-center gap-2 px-5">
        <AmountDisplay
          editable={!order}
          prefix={fiatPrefix(currency, language)}
          value={amount}
          className={hasError ? "text-danger" : undefined}
        />
        <Text footnote className="text-muted tabular-nums">
          {shownRate ? usd(Number(formatUnits(usdc, 6)), language) : " "}
        </Text>
        <View className="min-h-11 justify-center">
          {holderFailed ? (
            <Retry message={t("Couldn't load the account holder.")} onRetry={retryHolder} />
          ) : quoteError && !order ? (
            <Retry message={t("Couldn't load the exchange rate.")} onRetry={retryQuote} />
          ) : hasError ? (
            <Text role="alert" footnote className="text-center text-danger">
              {problem}
            </Text>
          ) : (
            <Text footnote className="text-center text-muted">
              {t("Arrives in about 1 minute")}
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
        <Button variant="secondary" disabled={!most || !!order} onPress={spendAll}>
          <Button.Label>{t("Use all")}</Button.Label>
        </Button>
      </View>
      <Keypad decimals={2} value={amount} onChange={setAmount} />
      <Footer>
        <Button
          disabled={!name || !shownRate || !entered || hasError || (!order && !!quoteError)}
          onPress={() => {
            router.push({ pathname: "/send-funds/offramp-review", params: { currency, amount } });
          }}
        >
          <Button.Label>{t("Review transfer")}</Button.Label>
        </Button>
      </Footer>
    </SafeView>
  );
}

type AmountDraft = { amount: string; attempt?: OfframpAttempt; currency: string; destination: string };
