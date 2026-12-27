import React from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";
import { BaseError, CallExecutionError, ContractFunctionRevertedError, isAddress } from "viem";
import { base, mainnet } from "viem/chains";
import { useEnsName } from "wagmi";

import chain from "@exactly/common/generated/chain";
import shortenHex from "@exactly/common/shortenHex";

import AddFundsOption from "./AddFundsOption";
import { ArrowLeft } from "../../generated/icons/ArrowLeft";
import { Banknote } from "../../generated/icons/Banknote";
import { Blocks } from "../../generated/icons/Blocks";
import { CircleHelp } from "../../generated/icons/CircleHelp";
import { Info } from "../../generated/icons/Info";
import { Wallet } from "../../generated/icons/Wallet";
import fundingExit from "../../utils/fundingExit";
import { newMessage, presentArticle } from "../../utils/intercom";
import reportError from "../../utils/reportError";
import useBusiness from "../../utils/useBusiness";
import useIsBusiness from "../../utils/useIsBusiness";
import useRampProviders from "../../utils/useRampProviders";
import ownerConfig from "../../utils/wagmi/owner";
import Transfers from "../business/Transfers";
import RampButton from "../ramp/RampButton";
import IconButton from "../shared/IconButton";
import InfoAlert from "../shared/InfoAlert";
import SafeView from "../shared/SafeView";
import Skeleton from "../shared/Skeleton";
import Text from "../shared/Text";

import type { AuthMethod } from "../../utils/queryClient";
import type { Credential } from "@exactly/common/validation";

export default function AddFunds() {
  const business = useIsBusiness();
  const { type } = useLocalSearchParams();
  const router = useRouter();
  const { t } = useTranslation();
  const { data: credential } = useQuery<Credential>({ queryKey: ["credential"] });
  const ownerAccount = credential && isAddress(credential.credentialId) ? credential.credentialId : undefined;
  const { data: ensName } = useEnsName({
    config: ownerConfig,
    chainId: mainnet.id,
    address: ownerAccount,
    query: {
      staleTime: 24 * 60 * 60 * 1000,
      retry: false,
      meta: {
        dropError: (error) => {
          if (!(error instanceof BaseError)) return false;
          const revert = error.walk((cause) => cause instanceof ContractFunctionRevertedError);
          if (
            revert instanceof ContractFunctionRevertedError &&
            (revert.raw !== undefined || !revert.reason || revert.reason.startsWith("execution reverted"))
          ) {
            return true;
          }
          const lookup = error.walk((cause) => cause instanceof BaseError && cause.name === "OffchainLookupError"); // cspell:ignore offchain
          const callback =
            lookup instanceof BaseError ? lookup.walk((cause) => cause instanceof CallExecutionError) : null;
          if (callback) reportError(callback.cause ?? callback);
          return !!lookup;
        },
      },
    },
  });

  const { data: method } = useQuery<AuthMethod>({ queryKey: ["method"] });
  const { isKYCApproved, countryCode, hasFiat, isPending, providers } = useRampProviders("onramp");
  const { transfers: step, locked, profile } = useBusiness();
  const transfers = locked ? profile : step;
  if (type === "crypto") return <Redirect href="/add-funds/assets" />;
  return (
    <SafeView className="size-full bg-background">
      <View className="gap-8 size-full p-4">
        <View className="gap-5">
          <View className="flex-row gap-3 justify-between items-center">
            <IconButton
              icon={ArrowLeft}
              aria-label={t("Back")}
              onBack={() => {
                if (type === "fiat") {
                  if (router.canGoBack()) {
                    router.back();
                  } else {
                    router.replace("/add-funds");
                  }
                } else {
                  router.dismissTo(fundingExit("/(main)/(home)"));
                }
              }}
            />
            <Text emphasized subHeadline>
              {t(type === "fiat" ? "Bank transfers" : "Deposit")}
            </Text>
            <IconButton
              icon={CircleHelp}
              aria-label={t("Help")}
              onPress={() => {
                presentArticle(business ? (type === "fiat" ? "18925772" : "18925906") : "8950801").catch(reportError);
              }}
            />
          </View>
        </View>
        <ScrollView className="flex-1">
          <View className="flex-1 gap-3">
            {type !== "crypto" && type !== "fiat" && (
              <>
                {method === "siwe" && (
                  <AddFundsOption
                    icon={<Wallet size={40} className="text-link" />}
                    title={t("With connected wallet")}
                    subtitle={
                      ownerAccount &&
                      (ensName ? `${ensName} | ${shortenHex(ownerAccount, 4, 6)}` : shortenHex(ownerAccount, 4, 6))
                    }
                    onPress={() => {
                      router.push("/add-funds/bridge");
                    }}
                  />
                )}
                <AddFundsOption
                  icon={<Blocks size={24} className="text-link" />}
                  title={t("Digital assets")}
                  subtitle={t("USDC, ETH, stocks, and more")}
                  onPress={() => {
                    router.push("/add-funds/assets");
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
                          isKYCApproved ? { pathname: "/add-funds", params: { type: "fiat" } } : "/add-funds/welcome",
                        );
                      }}
                    />
                  )}
              </>
            )}
            {type === "fiat" && (business || countryCode) && isPending && (
              <View className="justify-center items-center">
                <Skeleton width="100%" height={82} />
              </View>
            )}
            {type === "fiat" && providers && (
              <View className="gap-6">
                {(["manteca", "bridge"] as const).map((key) => {
                  const provider = providers[key];
                  if (provider.status === "NOT_AVAILABLE") return null;
                  if (key === "bridge" && provider.status === "CONTACT_SUPPORT") {
                    return (
                      <View key={key} className="gap-3">
                        <Text footnote className="text-muted">
                          {t("From any account")}
                        </Text>
                        <InfoAlert
                          title={t("Bank deposits aren’t available for your account.")}
                          actionText={t("Contact support")}
                          onPress={() => {
                            newMessage(t("Bank deposits aren’t available for my account.")).catch(reportError);
                          }}
                        />
                      </View>
                    );
                  }
                  const fiatCurrencies = provider.on.currencies.filter((item) => typeof item === "string");
                  const kycCurrencies = "kycCurrencies" in provider ? (provider.kycCurrencies?.on ?? []) : [];
                  const reviewCurrencies = "reviewCurrencies" in provider ? (provider.reviewCurrencies?.on ?? []) : [];
                  if (fiatCurrencies.length === 0 && kycCurrencies.length === 0 && reviewCurrencies.length === 0) {
                    return null;
                  }
                  return (
                    <View key={key} className="gap-3">
                      <Text footnote className="text-muted">
                        {key === "manteca"
                          ? countryCode === "AR"
                            ? t("From any Argentine bank account in your name")
                            : t("From any account in your name")
                          : t("From any account")}
                      </Text>
                      <View className="gap-3">
                        {fiatCurrencies.map((item) => {
                          if (typeof item !== "string") return null;
                          return (
                            <RampButton
                              key={item}
                              currency={item}
                              direction="onramp"
                              provider={key}
                              status={provider.status}
                            />
                          );
                        })}
                        {kycCurrencies.map((item) => (
                          <RampButton
                            key={item}
                            currency={item}
                            direction="onramp"
                            provider={key}
                            status="ONBOARDING"
                            verification="needed"
                          />
                        ))}
                        {reviewCurrencies.map((item) => (
                          <RampButton
                            key={item}
                            currency={item}
                            direction="onramp"
                            provider={key}
                            status="ONBOARDING"
                            verification="review"
                          />
                        ))}
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </ScrollView>
        <View className="flex-row gap-4 items-start border-t border-t-border pt-2">
          <View>
            <Info size={16} className="text-info" />
          </View>
          <View className="flex-row flex-1">
            <Text emphasized caption2 className="text-subtle">
              {t("Only collateral assets on {{chain}} earn yield and increase your credit limit.", {
                chain: chain.name,
              })}
              <Text
                role="link"
                className="text-link"
                emphasized
                caption2
                onPress={() => {
                  presentArticle(business ? "18925786" : "8950805").catch(reportError);
                }}
              >
                &nbsp;{t("Learn more about collateral.")}
              </Text>
            </Text>
          </View>
        </View>
      </View>
    </SafeView>
  );
}
