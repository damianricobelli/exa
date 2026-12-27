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

import { Landmark } from "../../generated/icons/Landmark";
import { Wallet } from "../../generated/icons/Wallet";
import fundingExit from "../../utils/fundingExit";
import { newMessage, presentArticle } from "../../utils/intercom";
import reportError from "../../utils/reportError";
import useBusiness from "../../utils/useBusiness";
import useInsets from "../../utils/useInsets";
import useIsBusiness from "../../utils/useIsBusiness";
import useRampProviders from "../../utils/useRampProviders";
import ownerConfig from "../../utils/wagmi/owner";
import Transfers from "../business/Transfers";
import RampButton from "../ramp/RampButton";
import CryptoRow from "../shared/CryptoRow";
import Header from "../shared/Header";
import InfoAlert from "../shared/InfoAlert";
import Row from "../shared/Row";
import SafeView from "../shared/SafeView";
import Section from "../shared/Section";
import Skeleton from "../shared/Skeleton";
import Text from "../shared/Text";

import type { AuthMethod } from "../../utils/queryClient";
import type { Credential } from "@exactly/common/validation";

export default function AddFunds() {
  const business = useIsBusiness();
  const { type } = useLocalSearchParams();
  const router = useRouter();
  const insets = useInsets();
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
  const banks = (["manteca", "bridge"] as const).flatMap((key) => {
    const provider = providers?.[key];
    if (!provider || provider.status === "NOT_AVAILABLE" || provider.status === "CONTACT_SUPPORT") return [];
    return [
      ...provider.on.currencies
        .filter((currency) => typeof currency === "string")
        .map((currency) => ({ currency, key, status: provider.status, verification: undefined })),
      ...("kycCurrencies" in provider ? (provider.kycCurrencies?.on ?? []) : []).map((currency) => ({
        currency,
        key,
        status: "ONBOARDING" as const,
        verification: "needed" as const,
      })),
      ...("reviewCurrencies" in provider ? (provider.reviewCurrencies?.on ?? []) : []).map((currency) => ({
        currency,
        key,
        status: "ONBOARDING" as const,
        verification: "review" as const,
      })),
    ];
  });

  return (
    <SafeView className="size-full bg-background pb-0">
      <Header
        title={t("Deposit")}
        topic="deposits"
        onBack={() => {
          if (type === "fiat" && router.canGoBack()) router.back();
          else router.dismissTo(fundingExit("/(main)/(home)"));
        }}
      />
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-7 pt-2"
        contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
      >
        {business && transfers !== "completed" ? (
          <View className="px-5">
            <Transfers
              step={transfers}
              onPress={() => {
                router.push("/business");
              }}
            />
          </View>
        ) : (
          hasFiat !== false &&
          (business || chain.id !== base.id) && (
            <Section title={t("From a bank")}>
              {!business && !isKYCApproved ? (
                <Row
                  icon={Landmark}
                  title={t("Verify your identity to deposit from a bank")}
                  onPress={() => {
                    router.push("/add-funds/welcome");
                  }}
                />
              ) : isPending ? (
                <View className="gap-3 px-5 py-2">
                  <Skeleton width="100%" height={44} radius={16} />
                  <Skeleton width="100%" height={44} radius={16} />
                </View>
              ) : (
                <>
                  {banks.map(({ currency, key, status, verification }) => (
                    <RampButton
                      key={`${key}-${currency}`}
                      currency={currency}
                      direction="onramp"
                      provider={key}
                      status={status}
                      verification={verification}
                    />
                  ))}
                  {banks.some(({ key }) => key === "manteca") && (
                    <Text footnote className="px-5 pt-2 text-muted">
                      {countryCode === "AR"
                        ? t("Pesos have to come from an Argentine account in your name.")
                        : t("The money has to come from an account in your name.")}
                    </Text>
                  )}
                  {providers?.bridge.status === "CONTACT_SUPPORT" && (
                    <View className="px-5 pt-3">
                      <InfoAlert
                        title={t("Bank deposits aren’t available for your account.")}
                        actionText={t("Contact support")}
                        onPress={() => {
                          newMessage(t("Bank deposits aren’t available for my account.")).catch(reportError);
                        }}
                      />
                    </View>
                  )}
                </>
              )}
            </Section>
          )
        )}
        <Section title={t("From a wallet or exchange")}>
          {method === "siwe" && (
            <Row
              icon={Wallet}
              title={t("With connected wallet")}
              subtitle={ownerAccount && (ensName ?? shortenHex(ownerAccount, 4, 6))}
              onPress={() => {
                router.push("/add-funds/bridge");
              }}
            />
          )}
          <CryptoRow
            onPress={() => {
              router.push("/add-funds/assets");
            }}
          />
          <Text footnote className="px-5 pt-2 text-muted">
            {t("Only collateral assets on {{chain}} earn yield and increase your credit limit.", {
              chain: chain.name,
            })}
            <Text
              role="link"
              className="text-link"
              emphasized
              footnote
              onPress={() => {
                presentArticle(business ? "18925786" : "8950805").catch(reportError);
              }}
            >
              &nbsp;{t("Learn more about collateral.")}
            </Text>
          </Text>
        </Section>
      </ScrollView>
    </SafeView>
  );
}
