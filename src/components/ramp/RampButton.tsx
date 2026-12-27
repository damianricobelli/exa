import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useRouter } from "expo-router";

import chain from "@exactly/common/generated/chain";

import { bridgeMethods, currencies } from "../../utils/currencies";
import networkLogos from "../../utils/networkLogos";
import useIsBusiness from "../../utils/useIsBusiness";
import AssetLogo from "../shared/AssetLogo";
import CurrencyLogo from "../shared/CurrencyLogo";
import Image from "../shared/Image";
import Row from "../shared/Row";

export default function RampButton({
  contact,
  currency,
  direction,
  network,
  onNavigate,
  provider,
  status,
  verification,
}: {
  contact?: string;
  currency: string;
  direction: "offramp" | "onramp";
  network?: string;
  onNavigate?: () => void;
  provider: "bridge" | "manteca";
  status: "ACTIVE" | "CONTACT_SUPPORT" | "NOT_AVAILABLE" | "NOT_STARTED" | "ONBOARDING";
  verification?: "needed" | "review";
}) {
  const business = useIsBusiness();
  const { t } = useTranslation();
  const router = useRouter();
  const isCrypto = !!network;
  const offramp = direction === "offramp";

  if (status === "NOT_AVAILABLE") return null;

  function handlePress() {
    onNavigate?.();
    if (business && status !== "ACTIVE") {
      router.push("/business");
      return;
    }
    const params = { currency, provider, ...(network && { network }), ...(contact && { contact }) };
    switch (status) {
      case "NOT_STARTED":
        router.push({ pathname: offramp ? "/send-funds/onboard" : "/add-funds/onboard", params });
        break;
      case "ONBOARDING":
        router.push({
          pathname: offramp ? "/send-funds/status" : "/add-funds/status",
          params: { ...params, status: "ONBOARDING", direction },
        });
        break;
      case "CONTACT_SUPPORT":
        router.push({
          pathname: offramp ? "/send-funds/status" : "/add-funds/status",
          params: { ...params, status: "CONTACT_SUPPORT", direction },
        });
        break;
      case "ACTIVE":
        router.push({
          pathname: offramp
            ? provider === "manteca"
              ? "/send-funds/destination"
              : "/send-funds/new-recipient"
            : isCrypto
              ? "/add-funds/add-crypto"
              : "/add-funds/ramp",
          params,
        });
        break;
    }
  }

  if (isCrypto) {
    return (
      <Row
        disabled={offramp}
        leading={
          <View className="size-10">
            <AssetLogo symbol={currency} width={40} height={40} />
            {network && network in networkLogos && (
              <View className="absolute -bottom-1 -right-1 rounded-full border border-white overflow-hidden">
                <Image source={{ uri: networkLogos[network] }} className="w-3.5 h-3.5 rounded-full" />
              </View>
            )}
          </View>
        }
        title={
          offramp
            ? t("{{currency}} via {{network}}", { currency, network })
            : t("{{currency}} from {{network}}", { currency, network })
        }
        subtitle={offramp ? t("Send USDC") : t("Receive USDC on {{chain}}", { chain: chain.name })}
        onPress={handlePress}
      />
    );
  }

  const info = currency in currencies ? currencies[currency as keyof typeof currencies] : undefined;
  const method = currency in bridgeMethods ? bridgeMethods[currency as keyof typeof bridgeMethods] : undefined;
  return (
    <Row
      leading={<CurrencyLogo currency={currency} />}
      title={info && offramp ? t(info.account) : info ? t(info.shortName) : currency}
      subtitle={
        verification === "needed"
          ? t("Verification needed")
          : verification === "review"
            ? t("Verification in review")
            : info && offramp
              ? t(info.country)
              : provider === "bridge" && method
                ? t(method)
                : currency === "ARS"
                  ? t("Alias, CBU or CVU")
                  : currency === "BRL"
                    ? t("Pix key")
                    : currency === "COP"
                      ? t("Bre-B key")
                      : t("From Argentina")
      }
      onPress={handlePress}
    />
  );
}
