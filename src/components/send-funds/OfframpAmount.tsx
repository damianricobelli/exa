import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";
import { formatUnits } from "viem";

import { marketUSDCAddress } from "@exactly/common/generated/chain";
import { WAD } from "@exactly/lib";

import Retry from "./Retry";
import {
  fiatFor,
  fiatPrefix,
  formatFiat,
  isDestination,
  offrampCurrency,
  usdcFor,
  useOfframpDestination,
  useOfframpHolder,
  useOfframpQuote,
  useRetainedOrder,
  type OfframpAttempt,
} from "../../utils/offramp";
import parseAmount from "../../utils/parseAmount";
import usd from "../../utils/usd";
import useAsset from "../../utils/useAsset";
import useDraft from "../../utils/useDraft";
import AmountDisplay from "../shared/AmountDisplay";
import CurrencyLogo from "../shared/CurrencyLogo";
import Footer from "../shared/Footer";
import Header from "../shared/Header";
import Keypad from "../shared/Keypad";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function OfframpAmount() {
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
  const { name, refused, failed: holderFailed, retry: retryHolder } = useOfframpHolder(destination, currency);
  const { available } = useAsset(marketUSDCAddress);
  const { rate, minimum, error: quoteError, retry: retryQuote } = useOfframpQuote(currency);
  const minimumFiat = fiatFor(minimum, rate);

  const same = restored?.destination === destination && restored.currency === currency;
  const [amount, setAmount] = useState(() =>
    same ? restored.amount : typeof amountParameter === "string" ? amountParameter : "",
  );
  const fiat = parseAmount(amount);
  const { data: attempt } = useQuery<OfframpAttempt>({
    queryKey: ["offramp", "attempt", currency, destination, String(fiat)],
    initialData: () => (same && parseAmount(restored.amount) === fiat ? restored.attempt : undefined),
  });
  const order = useRetainedOrder(attempt?.order);
  const shownRate = order ? parseAmount(order.price, 18) : rate;
  const usdc = order ? BigInt(order.amount) : usdcFor(fiat, rate);
  const insufficient = usdc > available;
  const hasError = insufficient || (!order && usdc > 0n && minimum !== undefined && usdc < minimum);

  if (!currency || !isDestination(destination, currency) || refused) {
    return <Redirect href="/send-funds" />;
  }

  const entered = fiat > 0n;
  const most = rate ? (available * rate) / WAD : 0n;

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
              {insufficient
                ? t("You don't have enough USDC for this amount.")
                : t("Minimum amount is {{minimum}}.", {
                    minimum: minimumFiat === undefined ? "—" : formatFiat(minimumFiat, language, currency),
                  })}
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
        <Button
          variant="secondary"
          disabled={!most || !!order}
          onPress={() => {
            setAmount(formatUnits(most / 10_000n, 2));
          }}
        >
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
