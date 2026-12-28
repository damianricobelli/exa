import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useRouter } from "expo-router";

import { base } from "viem/chains";

import chain from "@exactly/common/generated/chain";

import { Landmark } from "../../generated/icons/landmark";
import { byCurrency } from "../../utils/currencies";
import useBusiness from "../../utils/use-business";
import useIsBusiness from "../../utils/use-is-business";
import useRampProviders from "../../utils/use-ramp-providers";
import Transfers from "../business/transfers";
import RampButton from "../ramp/ramp-button";
import InfoSheet from "../shared/info-sheet";
import Row from "../shared/row";
import RowSkeleton from "../shared/row-skeleton";
import Text from "../shared/text";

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
    .sort((a, b) => byCurrency(a.currency, b.currency));
  return (
    <InfoSheet popover open={open} title={t("New account")} onClose={onClose}>
      <View className="-mx-5">
        {business && transfers !== "completed" ? (
          <Transfers onNavigate={onClose} />
        ) : hasFiat === false || (!business && chain.id === base.id) ? null : !isKYCApproved && !business ? (
          <Row
            icon={Landmark}
            title={t("Verify your identity to send to a bank")}
            onPress={() => {
              onClose();
              router.navigate("/identity");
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
