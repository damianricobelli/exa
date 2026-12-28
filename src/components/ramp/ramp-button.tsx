import React from "react";
import { useTranslation } from "react-i18next";

import cn from "../../utils/cn";
import { bridgeMethods, currencies } from "../../utils/currencies";
import useOpenRamp from "../../utils/use-open-ramp";
import CurrencyLogo from "../shared/currency-logo";
import Row from "../shared/row";

export default function RampButton({
  contact,
  currency,
  direction,
  onNavigate,
  provider,
  selected,
  status,
  verification,
}: {
  contact?: string;
  currency: string;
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

  if (status === "NOT_AVAILABLE") return null;

  const info = currency in currencies ? currencies[currency as keyof typeof currencies] : undefined;
  const method = currency in bridgeMethods ? bridgeMethods[currency as keyof typeof bridgeMethods] : undefined;
  return (
    <Row
      aria-current={selected ? true : undefined}
      className={cn(selected && "bg-surface")}
      trailing={selected === undefined ? undefined : null}
      leading={<CurrencyLogo currency={currency} />}
      title={info && offramp ? t(info.account) : info ? t(info.shortName) : currency}
      subtitle={
        verification === "needed"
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
        open({ contact, currency, provider, status });
      }}
    />
  );
}
