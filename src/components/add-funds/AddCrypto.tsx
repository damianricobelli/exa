import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { useLocalSearchParams, useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import chain from "@exactly/common/generated/chain";

import QR from "./QR";
import networkLogos from "../../utils/networkLogos";
import reportError from "../../utils/reportError";
import { getRampQuote } from "../../utils/server";
import useAccount from "../../utils/useAccount";
import useInsets from "../../utils/useInsets";
import useOpenRamp from "../../utils/useOpenRamp";
import useReceiveAssets from "../../utils/useReceiveAssets";
import useReceiveOptions, { type ReceiveOption } from "../../utils/useReceiveOptions";
import Retry from "../send-funds/Retry";
import AssetLogo from "../shared/AssetLogo";
import ChainLogo from "../shared/ChainLogo";
import CopyRow from "../shared/CopyRow";
import CurrencyLogo from "../shared/CurrencyLogo";
import Header from "../shared/Header";
import Image from "../shared/Image";
import SafeView from "../shared/SafeView";
import SelectSheet from "../shared/SelectSheet";
import ShareButton from "../shared/ShareButton";
import Skeleton from "../shared/Skeleton";
import Term from "../shared/Term";
import Text from "../shared/Text";
import Warning from "../shared/Warning";

export default function AddCrypto() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useInsets();
  const { address: account } = useAccount();
  const parameters = useLocalSearchParams();
  const [asset = "USDC"] = [parameters.asset ?? parameters.currency].flat();
  const [requested] = [parameters.network ?? parameters.chainId].flat();
  const [sheet, setSheet] = useState<"asset" | "network">();
  const { collateral, others } = useReceiveAssets();
  const { convertible, discovering, options, target } = useReceiveOptions(asset);
  const openRamp = useOpenRamp("onramp");
  const selected =
    options.find(({ key }) => key === requested) ??
    (requested && (discovering || requested in networkLogos) ? undefined : options[0]);
  const partner = selected?.network;

  const { data, isError, isFetching, refetch } = useQuery({
    queryKey: ["ramp", "quote", "bridge", asset, partner],
    queryFn: () =>
      getRampQuote({ provider: "bridge", currency: asset, network: partner, direction: "on" } as Parameters<
        typeof getRampQuote
      >[0]),
    enabled: !!partner && selected.status === "ACTIVE",
    retry: false,
    staleTime: 10_000,
  });
  const deposit = data?.depositInfo[0];
  const address = partner ? (deposit && "address" in deposit ? deposit.address : undefined) : selected && account;
  const memo = deposit && "memo" in deposit ? deposit.memo : undefined;
  const memoRequired = partner === "STELLAR";
  const network = selected?.name ?? chain.name;
  const symbol = selected?.symbol ?? asset;
  const close = () => {
    setSheet(undefined);
  };

  return (
    <SafeView className="size-full bg-background pb-0">
      <Header
        title={t("Receive crypto")}
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.replace("/add-funds");
        }}
      />
      <ScrollView
        className="flex-1"
        contentContainerClassName="pt-4"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="px-5">
          <Term
            label={t("Asset")}
            leading={<Logo symbol={asset} size={24} />}
            value={asset}
            onPress={() => {
              setSheet("asset");
            }}
          />
          <Term
            label={t("Network")}
            leading={selected && <NetworkLogo option={selected} size={24} />}
            loading={!selected}
            value={network}
            onPress={() => {
              setSheet("network");
            }}
          />
        </View>
        {partner && isError && !isFetching ? (
          <View className="px-5 pt-6">
            <Retry
              message={t("We couldn't load the address.")}
              onRetry={() => {
                refetch().catch(reportError);
              }}
            />
          </View>
        ) : (
          <>
            {!memoRequired && (
              <View className="items-center py-2.5">
                {address ? <QR data={address} size={250} /> : <Skeleton width={250} height={250} radius={16} />}
              </View>
            )}
            <CopyRow label={t("Address")} value={address} />
            {memoRequired && <CopyRow label={t("Memo")} value={memo} />}
            <View className="gap-2 px-5 pt-3">
              {memoRequired ? (
                <Warning>{t("Copy the address and the memo. Without the memo, the money doesn't arrive.")}</Warning>
              ) : (
                <Text footnote className="text-muted">
                  {t("Only send {{asset}} on {{network}}. Another asset or network can be lost.", {
                    asset: symbol,
                    network,
                  })}
                </Text>
              )}
              <Text footnote className="text-muted">
                {partner
                  ? t("It arrives as USDC on {{network}}.", { network: chain.name })
                  : selected?.card
                    ? t("It earns yield and backs your card as soon as it arrives.")
                    : convertible
                      ? t("To spend it with your card, convert it later from Your money.")
                      : t("To spend it with your card, move it to {{network}} later from Your money.", {
                          network: target,
                        })}
              </Text>
              <View className="pt-3">
                <ShareButton
                  disabled={!address || (memoRequired && !memo)}
                  label={t("Share address")}
                  message={[
                    `${t("Address")}: ${address ?? ""}`,
                    ...(memo ? [`${t("Memo")}: ${memo}`] : []),
                    `${t("Asset")}: ${symbol}`,
                    `${t("Network")}: ${network}`,
                    t("Only send {{asset}} on {{network}}. Another asset or network can be lost.", {
                      asset: symbol,
                      network,
                    }),
                  ].join("\n")}
                />
              </View>
            </View>
          </>
        )}
      </ScrollView>
      <SelectSheet
        open={sheet === "asset"}
        title={t("What you'll receive")}
        placeholder={t("Search asset")}
        heightPercent={90}
        options={[...collateral, ...others].map((item) => ({
          detail: item.symbol,
          icon: <Logo symbol={item.symbol} uri={item.logo} size={40} />,
          label: item.symbol === "USDC" ? t("Dollars (USDC)") : item.name.charAt(0).toUpperCase() + item.name.slice(1),
          value: item.symbol,
        }))}
        value={asset}
        onChange={(next) => {
          router.setParams({ asset: next, currency: undefined });
        }}
        onClose={close}
      />
      <SelectSheet
        open={sheet === "network"}
        title={t("Network they send from")}
        placeholder={t("Search network")}
        heightPercent={options.length > 7 ? 90 : undefined}
        note={t("It has to be the same network you pick in the app you send from.")}
        options={options.map((option) => ({
          detail: option.card
            ? t("The one your card uses")
            : option.network === "STELLAR"
              ? t("Asks for a memo")
              : undefined,
          icon: <NetworkLogo option={option} size={40} />,
          label: option.name,
          value: option.key,
        }))}
        value={selected?.key ?? ""}
        onChange={(next) => {
          const option = options.find(({ key }) => key === next);
          if (option?.network && option.status && option.status !== "ACTIVE") {
            openRamp({ currency: asset, network: option.network, provider: "bridge", status: option.status });
            return;
          }
          router.setParams({
            chainId: option?.chainId ? String(option.chainId) : undefined,
            network: option?.network,
          });
        }}
        onClose={close}
      />
    </SafeView>
  );
}

function Logo({ size, symbol, uri }: { size: number; symbol: string; uri?: string }) {
  return symbol === "USDC" ? (
    <CurrencyLogo currency="USDC" size={size} />
  ) : (
    <AssetLogo symbol={symbol} uri={uri} width={size} height={size} />
  );
}

function NetworkLogo({ option, size }: { option: ReceiveOption; size: number }) {
  return option.network && option.network in networkLogos ? (
    <Image
      source={{ uri: networkLogos[option.network] }}
      className="overflow-hidden rounded-full bg-surface-secondary"
      style={{ width: size, height: size }}
    />
  ) : (
    <ChainLogo chainId={option.chainId} size={size} />
  );
}
