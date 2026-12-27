import React from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { Redirect, useLocalSearchParams, usePathname, useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";
import { BaseError, CallExecutionError, ContractFunctionRevertedError, isAddress } from "viem";
import { base, mainnet } from "viem/chains";
import { useConnection, useEnsName } from "wagmi";

import chain from "@exactly/common/generated/chain";
import shortenHex from "@exactly/common/shortenHex";

import AddCrypto from "./AddCrypto";
import { ShieldCheck } from "../../generated/icons/ShieldCheck";
import { Wallet } from "../../generated/icons/Wallet";
import { byCurrency, currencies } from "../../utils/currencies";
import fundingExit from "../../utils/fundingExit";
import { newMessage } from "../../utils/intercom";
import reportError from "../../utils/reportError";
import useBusiness from "../../utils/useBusiness";
import useDesktop from "../../utils/useDesktop";
import useInsets from "../../utils/useInsets";
import useIsBusiness from "../../utils/useIsBusiness";
import useRampProviders from "../../utils/useRampProviders";
import ownerConfig from "../../utils/wagmi/owner";
import Transfers from "../business/Transfers";
import PaneContext from "../context/PaneContext";
import Page from "../desktop/Page";
import RampButton from "../ramp/RampButton";
import CryptoRow from "../shared/CryptoRow";
import Header from "../shared/Header";
import InfoAlert from "../shared/InfoAlert";
import Row from "../shared/Row";
import RowSkeleton from "../shared/RowSkeleton";
import SafeView from "../shared/SafeView";
import Section from "../shared/Section";

import type { AuthMethod } from "../../utils/queryClient";
import type { Credential } from "@exactly/common/validation";

export default function AddFunds({ children }: { children?: React.ReactNode }) {
  const desktop = useDesktop();
  const pathname = usePathname();
  const crypto = !pathname.startsWith("/add-funds/") || pathname === "/add-funds/add-crypto";
  const business = useIsBusiness();
  const parameters = useLocalSearchParams();
  const { type } = parameters;
  const router = useRouter();
  const insets = useInsets();
  const { t } = useTranslation();
  const { data: credential } = useQuery<Credential>({ queryKey: ["credential"] });
  const ownerAccount = credential && isAddress(credential.credentialId) ? credential.credentialId : undefined;
  const { connector } = useConnection({ config: ownerConfig });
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
  const { isKYCApproved, hasFiat, isPending, providers } = useRampProviders("onramp");
  const { transfers: step, locked, profile } = useBusiness();
  const transfers = locked ? profile : step;
  if (type === "crypto" && !children) return <Redirect href="/add-funds/add-crypto" />;
  const banks = (["manteca", "bridge"] as const)
    .flatMap((key) => {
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
    })
    .filter(
      ({ currency, key }, _, all) =>
        key === "bridge" || !all.some((other) => other.key === "bridge" && other.currency === currency),
    )
    .sort((a, b) => byCurrency(a.currency, b.currency));

  const sources = (
    <>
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
          <Section title={t("From a bank")} className="web:desktop:gap-2">
            {!business && !isKYCApproved ? (
              <Row
                icon={ShieldCheck}
                title={t("Verify your identity")}
                subtitle={t("To have accounts in your name in {{total}} currencies", {
                  total: Object.keys(currencies).length,
                })}
                onPress={() => {
                  router.push("/identity");
                }}
              />
            ) : isPending ? (
              Array.from({ length: 4 }, (_, index) => <RowSkeleton key={index} trailing={false} />)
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
                    selected={desktop ? parameters.currency === currency && !crypto : undefined}
                  />
                ))}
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
      <Section title={t("From a wallet or exchange")} className="web:desktop:gap-2">
        {method === "siwe" && (
          <Row
            icon={Wallet}
            title={connector?.name ?? t("With connected wallet")}
            subtitle={
              ownerAccount && t("Connected, {{address}}", { address: ensName ?? shortenHex(ownerAccount, 4, 4) })
            }
            onPress={() => {
              router.push("/add-funds/bridge");
            }}
          />
        )}
        <CryptoRow
          selected={desktop ? crypto : undefined}
          onPress={() => {
            (desktop ? router.replace : router.push)("/add-funds/add-crypto");
          }}
        />
      </Section>
    </>
  );
  if (desktop)
    return (
      <Page
        title={t("Deposit")}
        topic="deposits"
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.dismissTo(fundingExit("/transfer"));
        }}
      >
        <View className="gap-6 web:split:flex-row web:split:items-start">
          <View className="gap-8 web:split:w-90 web:split:shrink-0">{sources}</View>
          <View className="min-w-0 max-w-150 flex-1 px-5">
            <View className="rounded-[22px] bg-surface">
              <View className="pane-scope px-1 pt-4 pb-1">
                <PaneContext value="section">{children ?? <AddCrypto />}</PaneContext>
              </View>
            </View>
          </View>
        </View>
      </Page>
    );
  return (
    <SafeView className="size-full bg-background pb-0">
      <Header
        title={t("Deposit")}
        topic="deposits"
        onBack={() => {
          if (type === "fiat" && router.canGoBack()) router.back();
          else router.dismissTo(fundingExit("/(main)/(tabs)"));
        }}
      />
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-8 pt-4"
        contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
      >
        {sources}
      </ScrollView>
    </SafeView>
  );
}
