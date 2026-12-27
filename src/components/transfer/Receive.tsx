import React from "react";
import { useTranslation } from "react-i18next";

import { useRouter } from "expo-router";

import useRampProviders from "../../utils/useRampProviders";
import RampButton from "../ramp/RampButton";
import CryptoRow from "../shared/CryptoRow";
import Section from "../shared/Section";

export default function Receive({ fresh = false }: { fresh?: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { providers } = useRampProviders("onramp");
  const banks = (["manteca", "bridge"] as const)
    .flatMap((provider) =>
      (providers?.[provider].on.currencies ?? []).flatMap((currency) =>
        typeof currency === "string" ? [{ currency, provider, status: providers?.[provider].status }] : [],
      ),
    )
    .filter(({ currency }, index, all) => all.findIndex((other) => other.currency === currency) === index)
    .slice(0, 3);

  return (
    <Section
      title={fresh ? t("You can already receive") : t("Receive")}
      action={fresh ? undefined : t("View all", { context: "items" })}
      onPress={() => {
        router.push("/add-funds");
      }}
    >
      {banks.map(
        ({ currency, provider, status }) =>
          status && (
            <RampButton key={currency} currency={currency} direction="onramp" provider={provider} status={status} />
          ),
      )}
      <CryptoRow
        onPress={() => {
          router.push("/add-funds/add-crypto");
        }}
      />
    </Section>
  );
}
