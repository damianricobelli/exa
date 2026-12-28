import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useRouter } from "expo-router";

import useDesktop from "../../utils/use-desktop";
import useIsBusiness from "../../utils/use-is-business";
import Lead from "../desktop/lead";
import CurrencyLogo from "../shared/currency-logo";
import Button from "../shared/styled-button";
import Text from "../shared/text";

import type { KYCState } from "../../utils/use-kyc";

export default function Welcome({ kyc }: { kyc: KYCState }) {
  const { t } = useTranslation();
  const router = useRouter();
  const business = useIsBusiness();
  const desktop = useDesktop();
  const approved = kyc === "approved";
  const review = kyc === "review";
  const logos = (business ? ["USD", "EUR", "USDC"] : ["ARS", "USD", "EUR", "BRL"]).map((currency, index) => (
    <View key={currency} className="rounded-full bg-surface p-0.75" style={index > 0 && { marginLeft: -16 }}>
      <CurrencyLogo currency={currency} size={48} />
    </View>
  ));
  const title = review
    ? business
      ? t("We're reviewing your business")
      : t("We're reviewing your identity")
    : approved
      ? t("Add money to send")
      : t("Send to banks and wallets");
  const description = approved
    ? undefined
    : review
      ? business
        ? t("It takes 3 to 5 business days. We'll let you know.")
        : t("It takes a moment. We'll let you know when it's ready.")
      : business
        ? t("We couldn't verify your business. See what to do.")
        : t("First verify your identity. It takes about 3 minutes.");
  const action = !review && (
    <Button
      onPress={() => {
        router.navigate(approved ? "/add-funds" : "/identity");
      }}
    >
      <Button.Label>{approved ? t("Deposit") : business ? t("See details") : t("Verify identity")}</Button.Label>
    </Button>
  );
  if (desktop) {
    return (
      <Lead art={<View className="mb-2 -ml-0.75 flex-row">{logos}</View>} title={title} description={description}>
        {action}
      </Lead>
    );
  }
  return (
    <View className="mx-5 items-center gap-2 rounded-2xl bg-surface px-4 py-8">
      <View className="mb-2 flex-row">{logos}</View>
      <Text headline emphasized role="heading" className="text-center web:text-balance">
        {title}
      </Text>
      {description && (
        <Text footnote className="max-w-70 text-center text-muted web:text-balance">
          {description}
        </Text>
      )}
      {action && <View className="mt-3 self-stretch">{action}</View>}
    </View>
  );
}
