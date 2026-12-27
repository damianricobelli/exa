import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";
import { formatUnits } from "viem";

import { marketUSDCAddress } from "@exactly/common/generated/chain";
import { WAD } from "@exactly/lib";

import MissingTransferSheet from "./MissingTransferSheet";
import Retry from "./Retry";
import { bridgeTime } from "../../utils/currencies";
import { fiatPrefix } from "../../utils/offramp";
import parseAmount from "../../utils/parseAmount";
import reportError from "../../utils/reportError";
import { APIError, listExternalAccounts } from "../../utils/server";
import usd from "../../utils/usd";
import useAsset from "../../utils/useAsset";
import useDraft from "../../utils/useDraft";
import withdrawQuoteOptions, { isBridgeCurrency, minimumWithdraw } from "../../utils/withdrawQuoteOptions";
import AmountDisplay from "../shared/AmountDisplay";
import CurrencyLogo from "../shared/CurrencyLogo";
import Footer from "../shared/Footer";
import Header from "../shared/Header";
import Keypad from "../shared/Keypad";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function SendAmount() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const { currency: currencyParameter, provider, contactId, amount: scanned } = useLocalSearchParams();
  const currency = isBridgeCurrency(currencyParameter) ? currencyParameter : undefined;
  const contact = typeof contactId === "string" ? contactId : "";
  const { available } = useAsset(marketUSDCAddress);
  const { data: recipients } = useQuery({ queryKey: ["ramp", "external-accounts"], queryFn: listExternalAccounts });
  const recipient = recipients?.find(({ id }) => id === contact);
  const { data: quote, error, refetch } = useQuery(withdrawQuoteOptions(currency, contact));
  const missing = error instanceof APIError && error.text === "transfer not found";
  const deposit = quote?.depositInfo[0];
  const rate = quote?.quote?.buy ? parseAmount(quote.quote.buy, 18) : undefined;

  const restored = useDraft(`send-funds/send-amount/${contact}`, (): string => amount);
  const [amount, setAmount] = useState(restored ?? (typeof scanned === "string" ? scanned : ""));
  const fiat = parseAmount(amount);
  const usdc = rate ? (fiat * WAD + rate - 1n) / rate : 0n;
  const insufficient = usdc > available;
  const low = usdc > 0n && usdc < minimumWithdraw;

  if (!currency || !contact || provider !== "bridge") return <Redirect href="/send-funds" />;

  return (
    <SafeView className="size-full bg-background">
      <Header
        title={recipient?.verifiedName ?? recipient?.ownerName ?? t("Send", { context: "home" })}
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.replace("/send-funds");
        }}
      />
      <View className="flex-1 items-center justify-center gap-2 px-5">
        <AmountDisplay
          editable
          prefix={fiatPrefix(currency, language)}
          value={amount}
          className={insufficient || low ? "text-danger" : undefined}
        />
        <Text footnote className="text-muted tabular-nums">
          {rate && currency !== "USD" ? usd(Number(formatUnits(usdc, 6)), language) : " "}
        </Text>
        <View className="min-h-11 justify-center">
          {error && !missing ? (
            <Retry
              message={t("Couldn't load the exchange rate.")}
              onRetry={() => {
                refetch().catch(reportError);
              }}
            />
          ) : insufficient || low ? (
            <Text role="alert" footnote className="text-center text-danger">
              {insufficient
                ? t("You don't have enough USDC for this amount.")
                : t("Minimum amount is {{minimum}}.", {
                    minimum: usd(Number(formatUnits(minimumWithdraw, 6)), language),
                  })}
            </Text>
          ) : (
            <Text footnote className="text-center text-muted">
              {t("Arrives: {{time}}", {
                time: t(bridgeTime(currency, deposit && "rail" in deposit ? deposit.rail : undefined)),
              })}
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
          disabled={!rate || available === 0n}
          onPress={() => {
            if (rate) setAmount(formatUnits((available * rate) / WAD / 10_000n, 2));
          }}
        >
          <Button.Label>{t("Use all")}</Button.Label>
        </Button>
      </View>
      <Keypad decimals={2} value={amount} onChange={setAmount} />
      <Footer>
        <Button
          disabled={!rate || fiat === 0n || insufficient || low || missing}
          onPress={() => {
            router.push({ pathname: "/send-funds/review", params: { currency, provider, contactId, amount } });
          }}
        >
          <Button.Label>{t("Review transfer")}</Button.Label>
        </Button>
      </Footer>
      <MissingTransferSheet open={missing} contactId={contact} currency={currency} provider={provider} />
    </SafeView>
  );
}
