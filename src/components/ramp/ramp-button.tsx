import React from "react";
import { useTranslation } from "react-i18next";

import { bridgeMethods, currencies } from "../../utils/currencies";
import queryClient from "../../utils/query-client";
import useOpenRamp from "../../utils/use-open-ramp";
import CurrencyLogo from "../shared/currency-logo";
import Row from "../shared/row";

export default function RampButton({
  contact,
  currency,
  destination,
  direction,
  onNavigate,
  provider,
  selected,
  status,
  verification,
}: {
  contact?: string;
  currency: string;
  destination?: string;
  direction: "offramp" | "onramp";
  onNavigate?: () => void;
  provider: "bridge" | "manteca";
  selected?: boolean;
  status: "ACTIVE" | "CONTACT_SUPPORT" | "NOT_AVAILABLE" | "NOT_STARTED" | "ONBOARDING";
  verification?: "needed" | "review";
}) {
  const { t } = useTranslation();
  const open = useOpenRamp(direction);
  const offramp = direction === "offramp";

  if (status === "NOT_AVAILABLE" && offramp) return null;

  const info = currency in currencies ? currencies[currency as keyof typeof currencies] : undefined;
  const method = currency in bridgeMethods ? bridgeMethods[currency as keyof typeof bridgeMethods] : undefined;
  return (
    <Row
      className={offramp ? "web:desktop:min-h-12 web:desktop:py-1" : undefined}
      selected={selected}
      trailing={selected === undefined ? undefined : null}
      leading={<CurrencyLogo currency={currency} />}
      title={info && offramp ? t(info.account) : info ? t(info.shortName) : currency}
      subtitle={
        status === "NOT_AVAILABLE"
          ? t("Not available")
          : verification === "needed"
            ? t("Verification needed")
            : verification === "review"
              ? t("Verification in review")
              : info && offramp
                ? t(info.country)
                : !offramp && status === "NOT_STARTED"
                  ? t("Open account")
                  : !offramp && status === "ONBOARDING"
                    ? t("Being opened")
                    : provider === "bridge" && method
                      ? t(method)
                      : currency === "ARS"
                        ? t("Alias and CVU")
                        : currency === "BRL"
                          ? t("Pix key")
                          : currency === "COP"
                            ? t("Bre-B key")
                            : t("From Argentina")
      }
      onPress={() => {
        onNavigate?.();
        if (offramp) {
          if (destination) queryClient.setQueryData(["offramp", "destination"], destination);
          else queryClient.removeQueries({ queryKey: ["offramp", "destination"], exact: true });
        }
        open({ contact, currency, provider, status });
      }}
    />
  );
}
