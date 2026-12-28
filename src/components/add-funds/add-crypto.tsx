import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { useLocalSearchParams, useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import chain from "@exactly/common/generated/chain";

import QR from "./qr";
import networkLogos from "../../utils/network-logos";
import reportError from "../../utils/report-error";
import { getRampQuote } from "../../utils/server";
import useAccount from "../../utils/use-account";
import useBack from "../../utils/use-back";
import useInsets from "../../utils/use-insets";
import useOpenRamp from "../../utils/use-open-ramp";
import useReceiveAssets from "../../utils/use-receive-assets";
import useReceiveOptions, { type ReceiveOption } from "../../utils/use-receive-options";
import Retry from "../send-funds/retry";
import AssetLogo from "../shared/asset-logo";
import ChainLogo from "../shared/chain-logo";
import CopyRow from "../shared/copy-row";
import Header from "../shared/header";
import Image from "../shared/image";
import SafeView from "../shared/safe-view";
import SelectSheet from "../shared/select-sheet";
import ShareButton from "../shared/share-button";
import Skeleton from "../shared/skeleton";
import Term from "../shared/term";
import Text from "../shared/text";
import Warning from "../shared/warning";

export default function AddCrypto() {
  const { t } = useTranslation();
  const router = useRouter();
  const back = useBack();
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
          back(() => {
            router.replace("/add-funds");
          });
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
            leading={<AssetLogo symbol={asset} width={24} height={24} />}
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
                {address ? <QR data={address} size={228} /> : <Skeleton width={228} height={228} radius={16} />}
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
          icon: <AssetLogo symbol={item.symbol} uri={item.logo} width={40} height={40} />,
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
