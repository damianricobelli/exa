import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";
import { formatUnits } from "viem";

import { marketUSDCAddress } from "@exactly/common/generated/chain";
import { WAD } from "@exactly/lib";

import MissingTransferSheet from "./MissingTransferSheet";
import PayWith from "./PayWith";
import Retry from "./Retry";
import Review from "./Review";
import { externalSummary } from "../../utils/bankDetails";
import { bridgeTime } from "../../utils/currencies";
import { fiatPrefix } from "../../utils/offramp";
import parseAmount from "../../utils/parseAmount";
import plainAmount from "../../utils/plainAmount";
import reportError from "../../utils/reportError";
import { APIError, listExternalAccounts } from "../../utils/server";
import usd from "../../utils/usd";
import useAsset from "../../utils/useAsset";
import useBack from "../../utils/useBack";
import useDesktop from "../../utils/useDesktop";
import useDraft from "../../utils/useDraft";
import useSettled from "../../utils/useSettled";
import withdrawQuoteOptions, { isBridgeCurrency, minimumWithdraw } from "../../utils/withdrawQuoteOptions";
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

export default function SendAmount() {
  const desktop = useDesktop();
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const router = useRouter();
  const back = useBack();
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
  const [dollars, setDollars] = useState<string>();
  const settled = useSettled(amount);
  const fiat = parseAmount(amount);
  const usdc = rate ? (fiat * WAD + rate - 1n) / rate : 0n;
  const insufficient = usdc > available;
  const low = usdc > 0n && usdc < minimumWithdraw;

  if (!currency || !contact || provider !== "bridge") return <Redirect href="/send-funds" />;

  const name = recipient?.verifiedName ?? recipient?.ownerName;
  const problem = insufficient
    ? t("You don't have enough USDC for this amount.")
    : t("Minimum amount is {{minimum}}.", { minimum: usd(Number(formatUnits(minimumWithdraw, 6)), language) });
  function spendAll() {
    setDollars(undefined);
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
                  onChange={(value) => {
                    setDollars(value);
                    setAmount(value && rate ? plainAmount((parseAmount(value) * rate) / WAD, 6, 2) : "");
                  }}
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
      <Keypad decimals={2} value={amount} onChange={setAmount} />
      <Footer>
        <Button
          disabled={!rate || fiat === 0n || insufficient || low || missing}
          onPress={() => {
            router.navigate({ pathname: "/send-funds/review", params: { currency, provider, contactId, amount } });
          }}
        >
          <Button.Label>{t("Review transfer")}</Button.Label>
        </Button>
      </Footer>
      <MissingTransferSheet open={missing} contactId={contact} currency={currency} provider={provider} />
    </SafeView>
  );
}
