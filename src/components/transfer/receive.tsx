import React from "react";
import { useTranslation } from "react-i18next";

import { useRouter } from "expo-router";

import { byCurrency } from "../../utils/currencies";
import useBusiness from "../../utils/use-business";
import useIsBusiness from "../../utils/use-is-business";
import useRampProviders from "../../utils/use-ramp-providers";
import Transfers from "../business/transfers";
import RampButton from "../ramp/ramp-button";
import CryptoRow from "../shared/crypto-row";
import Section from "../shared/section";

export default function Receive({ fresh = false }: { fresh?: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { providers } = useRampProviders("onramp");
  const business = useIsBusiness();
  const { transfers } = useBusiness();
  const setup = business && transfers !== "completed";
  const banks = (["bridge", "manteca"] as const)
    .flatMap((provider) =>
      (providers?.[provider].on.currencies ?? []).flatMap((currency) =>
        typeof currency === "string" ? [{ currency, provider, status: providers?.[provider].status }] : [],
      ),
    )
    .filter(({ currency }, index, all) => all.findIndex((other) => other.currency === currency) === index)
    .sort((a, b) => byCurrency(a.currency, b.currency))
    .slice(0, 3);

  return (
    <Section
      title={fresh ? (setup ? t("Receive") : t("You can already receive")) : t("Receive")}
      action={fresh ? undefined : t("View all", { context: "items" })}
      onPress={() => {
        router.navigate("/add-funds");
      }}
    >
      {setup ? (
        <Transfers />
      ) : (
        banks.map(
          ({ currency, provider, status }) =>
            status && (
              <RampButton key={currency} currency={currency} direction="onramp" provider={provider} status={status} />
            ),
        )
      )}
      <CryptoRow
        onPress={() => {
          router.navigate("/add-funds/add-crypto");
        }}
      />
    </Section>
  );
}
