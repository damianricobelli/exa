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
  format,
  formatFiat,
  isDestination,
  offrampCurrency,
  usdcFor,
  useOfframpDestination,
  useOfframpHolder,
  useOfframpQuote,
  useReach,
  useRetainedOrder,
  type OfframpAttempt,
} from "../../utils/offramp";
import parseAmount from "../../utils/parseAmount";
import useAsset from "../../utils/useAsset";
import useDraft from "../../utils/useDraft";
import AmountDisplay from "../shared/AmountDisplay";
import Chip from "../shared/Chip";
import Countdown from "../shared/Countdown";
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
  const { rate, minimum, error: quoteError, refreshAt, retry: retryQuote } = useOfframpQuote(currency);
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
  const reach = useReach();
  const shownRate = order ? parseAmount(order.price, 18) : rate;
  const usdc = order ? BigInt(order.amount) : usdcFor(fiat, rate);
  const insufficient = usdc > available;
  const hasError = insufficient || (!order && usdc > 0n && minimum !== undefined && usdc < minimum);

  if (!currency || !isDestination(destination, currency) || refused) {
    return <Redirect href="/send-funds" />;
  }

  const entered = fiat > 0n;
  const until = order ? order.expireAt - reach : quoteError ? undefined : refreshAt;

  const most = rate ? (available * rate) / WAD : 0n;

  return (
    <SafeView className="size-full bg-background">
      <Header
        title={name ? t("{{currency}} to {{name}}", { currency, name }) : t("Send {{symbol}}", { symbol: currency })}
        article="8950801"
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.replace({ pathname: "/send-funds/destination", params: { currency } });
        }}
      />
      <View className="flex-1 gap-4 px-4 pb-4">
        <View className="flex-1 items-center justify-center gap-2">
          <AmountDisplay prefix={`${currency} `} value={amount} className={hasError ? "text-danger" : undefined} />
          <Text subHeadline className="text-muted tabular-nums">
            {shownRate ? `${format(usdc, language)} USDC` : " "}
          </Text>
          <View className="min-h-10 justify-center">
            {holderFailed ? (
              <Retry message={t("Couldn't load the account holder.")} onRetry={retryHolder} />
            ) : quoteError && !order ? (
              <Retry message={t("Couldn't load the exchange rate.")} onRetry={retryQuote} />
            ) : hasError ? (
              <Text role="alert" footnote className="text-center text-danger">
                {insufficient
                  ? t("You don't have enough USDC for this amount.")
                  : t("Minimum amount is {{minimum}}.", {
                      minimum: `${currency} ${minimumFiat === undefined ? "—" : formatFiat(minimumFiat, language)}`,
                    })}
              </Text>
            ) : null}
          </View>
        </View>
        <View className="flex-row items-center justify-between gap-3">
          <View className="flex-1">
            <Text footnote className="text-muted">
              {t("Available")}
            </Text>
            <Text subHeadline sensitive className="tabular-nums">
              {`${format(available, language)} USDC`}
            </Text>
          </View>
          <Chip
            label={t("Max")}
            disabled={!most || !!order}
            onPress={() => {
              setAmount(formatUnits(most / 10_000n, 2));
            }}
          />
        </View>
        <Keypad decimals={2} value={amount} onChange={setAmount} />
        <Button
          disabled={!name || !shownRate || !entered || hasError || (!order && !!quoteError)}
          onPress={() => {
            router.push({ pathname: "/send-funds/offramp-review", params: { currency, amount } });
          }}
        >
          <Button.Label>{entered ? t("Review transfer") : t("Enter amount")}</Button.Label>
        </Button>
        <View className="flex-row items-center justify-center gap-2">
          <Text caption className="text-muted tabular-nums">
            {shownRate ? `1 USDC = ${currency} ${formatFiat(shownRate, language, 18)}` : t("Exchange rate unavailable")}
          </Text>
          {until !== undefined && <Countdown until={until} />}
        </View>
      </View>
    </SafeView>
  );
}

type AmountDraft = { amount: string; attempt?: OfframpAttempt; currency: string; destination: string };
