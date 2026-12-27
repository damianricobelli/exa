import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useRouter } from "expo-router";

import { base } from "viem/chains";

import chain from "@exactly/common/generated/chain";

import { Landmark } from "../../generated/icons/Landmark";
import useBusiness from "../../utils/useBusiness";
import useIsBusiness from "../../utils/useIsBusiness";
import useRampProviders from "../../utils/useRampProviders";
import Transfers from "../business/Transfers";
import RampButton from "../ramp/RampButton";
import InfoSheet from "../shared/InfoSheet";
import Row from "../shared/Row";
import RowSkeleton from "../shared/RowSkeleton";
import Text from "../shared/Text";

export default function NewAccountSheet({
  contact,
  onClose,
  open,
}: {
  contact?: string;
  onClose: () => void;
  open: boolean;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const business = useIsBusiness();
  const { isKYCApproved, countryCode, hasFiat, isPending, providers } = useRampProviders("offramp");
  const { transfers: step, locked, profile } = useBusiness();
  const transfers = locked ? profile : step;
  const banks = Object.entries(providers ?? {})
    .flatMap(([key, provider]) => {
      if (!("off" in provider)) return [];
      const shared = { direction: "offramp", provider: key as "bridge" | "manteca" } as const;
      return [
        ...provider.off.currencies
          .filter((currency) => typeof currency === "string")
          .map((currency) => ({ ...shared, currency, status: provider.status })),
        ...("kycCurrencies" in provider ? (provider.kycCurrencies?.off ?? []) : []).map((currency) => ({
          ...shared,
          currency,
          status: "ONBOARDING" as const,
          verification: "needed" as const,
        })),
        ...("reviewCurrencies" in provider ? (provider.reviewCurrencies?.off ?? []) : []).map((currency) => ({
          ...shared,
          currency,
          status: "ONBOARDING" as const,
          verification: "review" as const,
        })),
      ];
    })
    .sort((a, b) => order.indexOf(a.currency) - order.indexOf(b.currency));
  return (
    <InfoSheet open={open} title={t("New account")} onClose={onClose}>
      <View className="-mx-5">
        {business && transfers !== "completed" ? (
          <View className="px-5">
            <Transfers
              step={transfers}
              onPress={() => {
                onClose();
                router.push("/business");
              }}
            />
          </View>
        ) : hasFiat === false || (!business && chain.id === base.id) ? null : !isKYCApproved && !business ? (
          <Row
            icon={Landmark}
            title={t("Verify your identity to send to a bank")}
            onPress={() => {
              onClose();
              router.push("/send-funds/welcome");
            }}
          />
        ) : (business || countryCode) && isPending ? (
          <>
            <RowSkeleton />
            <RowSkeleton />
          </>
        ) : (
          banks.map((bank) => (
            <RampButton
              key={["verification" in bank && bank.verification, bank.provider, bank.currency].join(":")}
              {...bank}
              contact={contact}
              onNavigate={onClose}
            />
          ))
        )}
      </View>
      <Text footnote className="text-muted">
        {t("To send crypto, paste the address in the search.")}
      </Text>
    </InfoSheet>
  );
}

const order = ["ARS", "USD", "EUR", "BRL", "GBP", "MXN", "COP"];
