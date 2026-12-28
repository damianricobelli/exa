import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";
import { formatUnits } from "viem";

import { marketUSDCAddress } from "@exactly/common/generated/chain";
import { WAD } from "@exactly/lib";

import MissingTransferSheet from "./missing-transfer-sheet";
import PayWith from "./pay-with";
import Retry from "./retry";
import Review from "./review";
import { externalSummary } from "../../utils/bank-details";
import { bridgeTime } from "../../utils/currencies";
import { fiatPrefix, formatFiat } from "../../utils/offramp";
import parseAmount from "../../utils/parse-amount";
import plainAmount from "../../utils/plain-amount";
import reportError from "../../utils/report-error";
import { APIError, listExternalAccounts } from "../../utils/server";
import usd from "../../utils/usd";
import useAsset from "../../utils/use-asset";
import useBack from "../../utils/use-back";
import useDesktop from "../../utils/use-desktop";
import useDraft from "../../utils/use-draft";
import useSettled from "../../utils/use-settled";
import withdrawQuoteOptions, { isBridgeCurrency, minimumWithdraw } from "../../utils/withdraw-quote-options";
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

export default function SendAmount() {
  const desktop = useDesktop();
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const back = useBack();
  const { currency: currencyParameter, provider, contactId, amount: scanned, transferId } = useLocalSearchParams();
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
  const [dollars, setDollars] = useState<string>();
  const settled = useSettled(amount);
  const fiat = parseAmount(amount);
  const usdc = rate ? (fiat * WAD + rate - 1n) / rate : 0n;
  const insufficient = usdc > available;
  const low = usdc > 0n && usdc < minimumWithdraw;

  const { data: hidden } = useQuery<boolean>({ queryKey: ["settings", "sensitive"] });

  if (!currency || !contact || provider !== "bridge") return <Redirect href="/send-funds" />;

  const name = recipient?.verifiedName ?? recipient?.ownerName;
  const problem = insufficient
    ? hidden
      ? t("You don't have enough USDC for this amount.")
      : t("You need {{amount}} more in USDC for this amount.", {
          amount: usd(Math.ceil(Number(usdc - available) / 10_000) / 100, language),
        })
    : t("Minimum amount is {{minimum}}.", { minimum: usd(Number(formatUnits(minimumWithdraw, 6)), language) });
  function changeDollars(value: string) {
    setDollars(value);
    setAmount(value && rate ? plainAmount((parseAmount(value) * rate) / WAD, 6, 2) : "");
  }
  function spendAll() {
    setDollars(desktop || dollars === undefined ? undefined : plainAmount(available, 6, 2));
    if (rate) setAmount(formatUnits((available * rate) / WAD / 10_000n, 2));
  }
  if (desktop) {
    const first = name?.split(" ")[0];
    return (
      <Review
        amount={settled}
        settling={settled !== amount}
        blocked={insufficient || low}
        form={
          <>
            <Recipient
              leading={<Avatar name={name ?? ""} currency={currency} size={48} />}
              name={name ?? ""}
              detail={(recipient && externalSummary(recipient, t)) ?? t("Bank account")}
              onChange={() => {
                router.dismissTo("/send-funds");
              }}
            />
            <Fields
              message={
                error && !missing ? (
                  <Retry
                    message={t("Couldn't load the exchange rate.")}
                    onRetry={() => {
                      refetch().catch(reportError);
                    }}
                  />
                ) : (
                  (insufficient || low) && (
                    <Text role="alert" footnote className="text-danger">
                      {problem}
                    </Text>
                  )
                )
              }
            >
              {currency !== "USD" && (
                <MoneyField
                  label={t("You send")}
                  prefix={fiatPrefix("USD", language).trim()}
                  decimals={2}
                  danger={insufficient || low}
                  disabled={!rate}
                  value={dollars ?? (usdc > 0n ? plainAmount(usdc, 6, 2) : "")}
                  onChange={changeDollars}
                />
              )}
              <MoneyField
                focused
                label={first ? t("{{name}} receives", { name: first }) : t("They receive")}
                prefix={fiatPrefix(currency, language).trim()}
                decimals={2}
                danger={insufficient || low}
                value={amount}
                trailing={<CurrencyLogo currency={currency} size={32} />}
                onChange={(value) => {
                  setDollars(undefined);
                  setAmount(value);
                }}
              />
            </Fields>
            <PayWith available={available} disabled={!rate || available === 0n} onAll={spendAll} />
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
            router.replace("/send-funds");
          });
        }}
      />
      <View className="flex-1 items-center justify-center gap-2 px-5">
        <AmountDisplay
          editable
          prefix={fiatPrefix(dollars === undefined ? currency : "USD", language)}
          value={dollars ?? amount}
          className={insufficient || low ? "text-danger" : undefined}
        />
        {rate && currency !== "USD" ? (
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
          {error && !missing ? (
            <Retry
              message={t("Couldn't load the exchange rate.")}
              onRetry={() => {
                refetch().catch(reportError);
              }}
            />
          ) : insufficient || low ? (
            <Text role="alert" footnote className="text-center text-danger">
              {problem}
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
        <Button variant="secondary" disabled={!rate || available === 0n} onPress={spendAll}>
          <Button.Label>{t("Use all")}</Button.Label>
        </Button>
      </View>
      <Keypad decimals={2} value={dollars ?? amount} onChange={dollars === undefined ? setAmount : changeDollars} />
      <Footer>
        <Button
          disabled={!rate || fiat === 0n || insufficient || low || missing}
          onPress={() => {
            router.navigate({
              pathname: "/send-funds/review",
              params: { currency, provider, contactId, amount, transferId },
            });
          }}
        >
          <Button.Label>{t("Review transfer")}</Button.Label>
        </Button>
      </Footer>
      <MissingTransferSheet open={missing} contactId={contact} currency={currency} provider={provider} />
    </SafeView>
  );
}
