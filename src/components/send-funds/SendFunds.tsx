import React from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { useLocalSearchParams, useRouter } from "expo-router";

import { base } from "viem/chains";

import chain from "@exactly/common/generated/chain";

import { Banknote } from "../../generated/icons/Banknote";
import { Blocks } from "../../generated/icons/Blocks";
import useBusiness from "../../utils/useBusiness";
import useInsets from "../../utils/useInsets";
import useIsBusiness from "../../utils/useIsBusiness";
import useRampProviders from "../../utils/useRampProviders";
import AddFundsOption from "../add-funds/AddFundsOption";
import Transfers from "../business/Transfers";
import RampButton from "../ramp/RampButton";
import Header from "../shared/Header";
import SafeView from "../shared/SafeView";
import Skeleton from "../shared/Skeleton";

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
      <View>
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
          <Header
            className="-mt-2 px-0 py-0"
            title={t(type === "fiat" ? "Bank transfers" : "Send")}
            article={type === "fiat" ? (business ? "18925774" : "8950801") : business ? "18925786" : "9056481"}
            onBack={() => {
              if (type === "fiat") {
                if (router.canGoBack()) router.back();
                else router.replace("/send-funds");
              } else {
                router.dismissTo("/(main)/(home)");
              }
            }}
          />
        </View>
        <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}>
          <View className="flex-1">
            {type !== "fiat" && (
              <>
                <AddFundsOption
                  icon={<Blocks size={20} />}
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
                      icon={<Banknote size={20} />}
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
