import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useRouter } from "expo-router";

import CurrencyLogo from "../shared/CurrencyLogo";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

import type { KYCState } from "../../utils/useKYC";

export default function Welcome({ kyc }: { kyc: KYCState }) {
  const { t } = useTranslation();
  const router = useRouter();
  const approved = kyc === "approved";
  const review = kyc === "review";
  return (
    <View className="mx-5 items-center gap-2 rounded-2xl bg-surface px-4 py-8 web:desktop:rounded-[22px] web:desktop:py-14">
      <View className="mb-2 flex-row">
        {["ARS", "USD", "EUR", "BRL"].map((currency, index) => (
          <View key={currency} className="rounded-full bg-surface p-0.75" style={index > 0 && { marginLeft: -16 }}>
            <CurrencyLogo currency={currency} size={48} />
          </View>
        ))}
      </View>
      <Text headline emphasized role="heading" className="text-center web:text-balance">
        {review
          ? t("We're reviewing your identity")
          : approved
            ? t("Add money to send")
            : t("Send to banks and wallets")}
      </Text>
      {!approved && (
        <Text footnote className="max-w-70 text-center text-muted web:text-balance">
          {review
            ? t("It takes a moment. We'll let you know when it's ready.")
            : t("First verify your identity. It takes about 3 minutes.")}
        </Text>
      )}
      {!review && (
        <Button
          className="mt-3 self-stretch"
          onPress={() => {
            router.push(approved ? "/add-funds" : "/identity");
          }}
        >
          <Button.Label>{approved ? t("Deposit") : t("Verify identity")}</Button.Label>
        </Button>
      )}
    </View>
  );
}
