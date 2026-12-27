import React from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { useLocalSearchParams, useRouter } from "expo-router";

import { base } from "viem/chains";

import chain from "@exactly/common/generated/chain";

import { ArrowLeft } from "../../generated/icons/ArrowLeft";
import { Banknote } from "../../generated/icons/Banknote";
import { Blocks } from "../../generated/icons/Blocks";
import { CircleHelp } from "../../generated/icons/CircleHelp";
import { presentArticle } from "../../utils/intercom";
import reportError from "../../utils/reportError";
import useBusiness from "../../utils/useBusiness";
import useInsets from "../../utils/useInsets";
import useIsBusiness from "../../utils/useIsBusiness";
import useRampProviders from "../../utils/useRampProviders";
import AddFundsOption from "../add-funds/AddFundsOption";
import Transfers from "../business/Transfers";
import RampButton from "../ramp/RampButton";
import IconButton from "../shared/IconButton";
import SafeView from "../shared/SafeView";
import Skeleton from "../shared/Skeleton";
import Text from "../shared/Text";

export default function SendFunds() {
  const business = useIsBusiness();
  const { type } = useLocalSearchParams();
  const router = useRouter();
  const insets = useInsets();
  const { t } = useTranslation();

  const { isKYCApproved, countryCode, hasFiat, isPending, providers } = useRampProviders("offramp");
  const { transfers: step, locked, profile } = useBusiness();
  const transfers = locked ? profile : step;

  function renderProviders(filter: "crypto" | "fiat") {
    if ((business || countryCode) && isPending) {
      return (
        <View className="justify-center items-center">
          <Skeleton width="100%" height={82} />
        </View>
      );
    }
    if (!providers) return null;
    return (
      <View className="gap-3">
        {Object.entries(providers).flatMap(([providerKey, provider]) => {
          if (!("off" in provider)) return [];
          return [
            ...provider.off.currencies
              .filter((item) => (filter === "crypto") === (typeof item === "object"))
              .map((item) => {
                const isCrypto = typeof item === "object";
                const currency = isCrypto ? item.currency : item;
                const network = isCrypto ? item.network : undefined;
                return (
                  <RampButton
                    key={`${providerKey}-${currency}-${network ?? "fiat"}`}
                    currency={currency}
                    direction="offramp"
                    network={network}
                    provider={providerKey as "bridge" | "manteca"}
                    status={provider.status}
                  />
                );
              }),
            ...(filter === "fiat" && "kycCurrencies" in provider ? (provider.kycCurrencies?.off ?? []) : []).map(
              (currency) => (
                <RampButton
                  key={`${providerKey}-${currency}-kyc`}
                  currency={currency}
                  direction="offramp"
                  provider={providerKey as "bridge" | "manteca"}
                  status="ONBOARDING"
                  verification="needed"
                />
              ),
            ),
            ...(filter === "fiat" && "reviewCurrencies" in provider ? (provider.reviewCurrencies?.off ?? []) : []).map(
              (currency) => (
                <RampButton
                  key={`${providerKey}-${currency}-review`}
                  currency={currency}
                  direction="offramp"
                  provider={providerKey as "bridge" | "manteca"}
                  status="ONBOARDING"
                  verification="review"
                />
              ),
            ),
          ];
        })}
      </View>
    );
  }

  return (
    <SafeView className="size-full bg-background pb-0">
      <View className="gap-8 size-full p-4 pb-0">
        <View className="gap-5">
          <View className="flex-row gap-3 justify-between items-center">
            <IconButton
              icon={ArrowLeft}
              aria-label={t("Back")}
              onBack={() => {
                if (type === "fiat") {
                  if (router.canGoBack()) router.back();
                  else router.replace("/send-funds");
                } else {
                  router.dismissTo("/(main)/(home)");
                }
              }}
            />
            <Text emphasized subHeadline>
              {t(type === "fiat" ? "Bank transfers" : "Send")}
            </Text>
            <IconButton
              icon={CircleHelp}
              aria-label={t("Help")}
              onPress={() => {
                presentArticle(
                  type === "fiat" ? (business ? "18925774" : "8950801") : business ? "18925786" : "9056481",
                ).catch(reportError);
              }}
            />
          </View>
        </View>
        <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}>
          <View className="flex-1 gap-3">
            {type !== "fiat" && (
              <>
                <AddFundsOption
                  icon={<Blocks size={24} className="text-link" />}
                  title={t("Digital assets")}
                  subtitle={t("USDC, ETH, stocks, and more")}
                  onPress={() => {
                    router.push("/send-funds/receiver");
                  }}
                />
                {business && transfers !== "completed" && (
                  <Transfers
                    step={transfers}
                    onPress={() => {
                      router.push("/business");
                    }}
                  />
                )}
                {(!business || transfers === "completed") &&
                  (business ? hasFiat : hasFiat !== false && chain.id !== base.id) && (
                    <AddFundsOption
                      icon={<Banknote size={24} className="text-link" />}
                      title={t("Bank transfers")}
                      subtitle={t("Pesos, dollars, or euros")}
                      disabled={isKYCApproved && !hasFiat}
                      onPress={() => {
                        router.push(
                          isKYCApproved ? { pathname: "/send-funds", params: { type: "fiat" } } : "/send-funds/welcome",
                        );
                      }}
                    />
                  )}
              </>
            )}
            {type === "fiat" && renderProviders("fiat")}
          </View>
        </ScrollView>
      </View>
    </SafeView>
  );
}
