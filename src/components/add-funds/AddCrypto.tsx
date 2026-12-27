import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { PixelRatio, Pressable, ScrollView, View } from "react-native";

import { setStringAsync } from "expo-clipboard";
import { selectionAsync } from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";

import { toast } from "../../utils/toast";
import { useQuery } from "@tanstack/react-query";

import chain, { alchemyChains, chains } from "@exactly/common/generated/chain";

import BridgeDisclaimer from "./BridgeDisclaimer";
import EducationSheet from "./EducationSheet";
import QR from "./QR";
import { Copy } from "../../generated/icons/Copy";
import { Info } from "../../generated/icons/Info";
import { RefreshCw } from "../../generated/icons/RefreshCw";
import { X } from "../../generated/icons/X";
import fundingExit from "../../utils/fundingExit";
import { lifiChainsOptions } from "../../utils/lifi";
import networkLogos from "../../utils/networkLogos";
import openShare from "../../utils/openShare";
import reportError from "../../utils/reportError";
import { getRampQuote } from "../../utils/server";
import useAccount from "../../utils/useAccount";
import useIsBusiness from "../../utils/useIsBusiness";
import useMarkets from "../../utils/useMarkets";
import { cardNetworks } from "../../utils/useReceiveNetworks";
import AssetLogo from "../shared/AssetLogo";
import Callout from "../shared/Callout";
import ChainLogo from "../shared/ChainLogo";
import CopyAddressSheet from "../shared/CopyAddressSheet";
import IconButton from "../shared/IconButton";
import Image from "../shared/Image";
import SafeView from "../shared/SafeView";
import ShareButton from "../shared/ShareButton";
import Skeleton from "../shared/Skeleton";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";
import cn from "../../utils/cn";

export default function AddCrypto() {
  const business = useIsBusiness();
  const router = useRouter();
  const fontScale = PixelRatio.getFontScale();
  const { address: accountAddress } = useAccount();
  const { supportedAssets, isPending } = useMarkets();
  const { t } = useTranslation();
  const {
    provider,
    currency: currencyParameter,
    network: networkParameter,
    asset: assetParameter,
    chainId: chainIdParameter,
    symbol: symbolParameter,
    target: targetParameter,
  } = useLocalSearchParams();
  const currency = typeof currencyParameter === "string" ? currencyParameter : "";
  const network = typeof networkParameter === "string" ? networkParameter : "";
  const asset = typeof assetParameter === "string" ? assetParameter : "";
  const symbol = typeof symbolParameter === "string" && symbolParameter ? symbolParameter : asset;
  const target = typeof targetParameter === "string" ? targetParameter : "";
  const parsed = Number(chainIdParameter);
  const receiveChainId =
    typeof chainIdParameter === "string" && Number.isInteger(parsed) && parsed > 0 && parsed !== chain.id
      ? parsed
      : undefined;
  const card = !!receiveChainId && chains.has(receiveChainId) && cardNetworks.has(receiveChainId);
  const { supportedAssets: cardAssets, isPending: cardPending } = useMarkets({ enabled: card }, receiveChainId);
  const isBridge = provider === "bridge" && !!currency && !!network;

  const { data, isError, isFetching, refetch } = useQuery({
    queryKey: ["ramp", "quote", "bridge", currency, network],
    queryFn: () =>
      getRampQuote({ provider: "bridge", currency, network, direction: "on" } as Parameters<typeof getRampQuote>[0]),
    enabled: isBridge,
    retry: false,
    staleTime: 10_000,
  });
  const deposit = data?.depositInfo.at(0);
  const depositAddress = deposit && "address" in deposit ? deposit.address : undefined;
  const memo = deposit && "memo" in deposit ? deposit.memo : undefined;

  const { data: receiveChain } = useQuery({
    ...lifiChainsOptions,
    enabled: !!receiveChainId,
    select: (list) => list.find((c) => c.id === receiveChainId),
  });

  const address = isBridge ? depositAddress : accountAddress;
  const networkName = isBridge
    ? network
    : receiveChainId
      ? (receiveChain?.name ?? alchemyChains.get(receiveChainId)?.name ?? `#${receiveChainId}`)
      : chain.name;
  const assets = isBridge ? [currency] : asset ? [symbol] : supportedAssets;
  const other = !!asset && !isPending && !supportedAssets.includes(asset);
  const bridgeLogoURI = isBridge && network in networkLogos ? networkLogos[network] : undefined;

  const [copyAddressShown, setCopyAddressShown] = useState(false);
  const [supportedAssetsShown, setSupportedAssetsShown] = useState(false);

  function copy() {
    if (!address) return;
    selectionAsync().catch(reportError);
    setStringAsync(address)
      .then(() => {
        setCopyAddressShown(true);
      })
      .catch(async (error: unknown) => {
        reportError(error);
        await share();
      })
      .catch(reportError);
  }

  async function share() {
    if (!address) return;
    await openShare({
      message: [
        assets.length === 1
          ? t("Here are my {{currency}} account details 👇", { currency: assets[0] })
          : t("Here are my crypto account details 👇"),
        "",
        `${t("Address")}: ${address}`,
        `${t("Network")}: ${networkName}`,
        ...(assets.length > 0
          ? [`${assets.length === 1 ? t("Asset") : t("Supported assets")}: ${assets.join(", ")}`]
          : []),
        ...(memo ? [`${t("Memo")}: ${memo}`] : []),
        "",
        isBridge || asset
          ? t(
              "Only send {{crypto}} on {{network}}. Sending other assets or using other networks may cause permanent loss.",
              { crypto: isBridge ? currency : symbol, network: networkName },
            )
          : t("Only send assets on {{chain}}. Sending funds from other networks may cause permanent loss.", {
              chain: networkName,
            }),
        "",
        t("Powered by Exa (https://www.exactly.app)"),
      ].join("\n"),
      title: t("Share {{chain}} address", { chain: networkName }),
    });
  }

  return (
    <SafeView className="size-full">
      <View className="gap-3 size-full p-4">
        <View className="gap-6 pb-2">
          <View className="flex-row gap-2 justify-around items-center">
            <View className="absolute left-0">
              <IconButton
                icon={X}
                aria-label={t("Close")}
                onPress={() => {
                  router.dismissTo(fundingExit("/(main)/(home)"));
                }}
              />
            </View>
            <View className="flex-row items-center self-center">
              <Text emphasized subHeadline>
                {t("Deposit")}
              </Text>
            </View>
          </View>
        </View>
        <ScrollView showsVerticalScrollIndicator={false} className="flex-1" contentContainerClassName="grow">
          <View className="gap-6 grow">
            <View className="gap-1">
              <View className="flex-row gap-1">
                <AssetChip
                  assets={assets}
                  isPending={!isBridge && !asset && isPending}
                  onPress={isBridge || asset ? undefined : () => setSupportedAssetsShown(true)}
                />
                <NetworkChip
                  name={networkName}
                  logo={
                    bridgeLogoURI ? (
                      <Image source={{ uri: bridgeLogoURI }} className="w-6 h-6 rounded-full overflow-hidden" />
                    ) : (
                      <ChainLogo chainId={receiveChainId} size={24} />
                    )
                  }
                />
              </View>
              <View className="bg-background rounded-tl-sm rounded-tr-sm rounded-bl-2xl rounded-br-2xl p-5 gap-4">
                <Text footnote className="text-muted text-center">
                  {t("Wallet address")}
                </Text>
                {address && !memo ? (
                  <QR data={address} size={228}>
                    {(size) =>
                      bridgeLogoURI ? (
                        <Image
                          source={{ uri: bridgeLogoURI }}
                          className="rounded-full overflow-hidden"
                          style={{ width: size, height: size }}
                        />
                      ) : (
                        <ChainLogo chainId={receiveChainId} size={size} />
                      )
                    }
                  </QR>
                ) : null}
                <Pressable hitSlop={15} onPress={copy} disabled={!address}>
                  {address ? (
                    <Text className="font-mono text-center" title3>
                      {address}
                    </Text>
                  ) : isBridge && isError && !isFetching ? (
                    <Text className="text-danger text-center">{t("Failed to load deposit address.")}</Text>
                  ) : (
                    <Skeleton width="100%" height={54} />
                  )}
                </Pressable>
              </View>
            </View>
            {!!memo && (
              <View className="gap-4 bg-surface p-5 rounded-xl">
                <Text emphasized className="text-muted text-subtle" caption>
                  {t("Memo")}
                </Text>
                <View className="flex-row gap-2 items-center justify-between">
                  <Text emphasized className="text-muted font-mono" footnote>
                    {memo}
                  </Text>
                  <IconButton
                    icon={Copy}
                    className="text-link"
                    aria-label={t("Copy memo")}
                    onPress={() => {
                      if (!memo) return;
                      setStringAsync(memo)
                        .then(() => {
                          toast.success(t("Memo copied!"), { duration: 1000 });
                        })
                        .catch(async (error: unknown) => {
                          reportError(error);
                          await share();
                        })
                        .catch(reportError);
                    }}
                  />
                </View>
                <Text caption2 className="text-subtle">
                  {t("The memo is required. Deposits sent without it may be permanently lost.")}
                </Text>
              </View>
            )}
            <View className="grow" />
            <View className="gap-3">
              {isBridge && <BridgeDisclaimer />}
              {!!asset && (receiveChainId ? !(card && (cardPending || cardAssets.includes(symbol))) : other) && (
                <Callout className="bg-info-soft" icon={<Info size={16} className="text-info" />}>
                  <Text caption2 className="text-info">
                    {target
                      ? t("Once received, you'll need to bridge to {{asset}} on {{chain}}.", { asset, chain: target })
                      : other
                        ? receiveChainId
                          ? t(
                              "Once received, you'll need to bridge and swap {{asset}} to a supported asset on {{chain}}.",
                              { asset, chain: chain.name },
                            )
                          : t("Once received, you'll need to swap {{asset}} to a supported asset.", { asset })
                        : t("Once received, you'll need to bridge to {{asset}} on {{chain}}.", {
                            asset,
                            chain: chain.name,
                          })}
                  </Text>
                </Callout>
              )}
            </View>
            <CopyAddressSheet
              open={copyAddressShown}
              onClose={() => {
                setCopyAddressShown(false);
              }}
              address={isBridge ? depositAddress : undefined}
              network={isBridge ? network : receiveChainId ? networkName : undefined}
              asset={isBridge ? currency : symbol || undefined}
            />
            {!isBridge && !asset && (
              <EducationSheet
                open={supportedAssetsShown}
                onClose={() => {
                  setSupportedAssetsShown(false);
                }}
                title={t("Supported assets")}
                article={business ? "18925786" : "8950805"}
              >
                <View className="flex-row bg-surface rounded-xl p-5 justify-center flex-wrap gap-3">
                  {isPending
                    ? Array.from({ length: 5 }, (_, index) => (
                        <Skeleton key={index} height={40} width={40} radius="round" />
                      ))
                    : supportedAssets.map((collateral) => (
                        <AssetLogo key={collateral} symbol={collateral} width={40} height={40} />
                      ))}
                </View>
                <Text subHeadline className="text-muted">
                  {t(
                    "Only {{assets}} on {{chain}} serve as collateral, earn yield while held, and increase your Exa Card credit limit.",
                    { assets: supportedAssets.join(", "), chain: chain.name },
                  )}
                </Text>
              </EducationSheet>
            )}
          </View>
        </ScrollView>
        <View className="gap-3">
          {isBridge && isError && !isFetching ? (
            <Button
              variant="secondary"
              onPress={() => {
                refetch().catch(reportError);
              }}
            >
              <Button.Label>{t("Retry")}</Button.Label>
            </Button>
          ) : (
            <View className="flex-row items-center gap-2">
              <ShareButton disabled={!address} onPress={share} />
              <Button className="flex-1" onPress={copy} disabled={!address}>
                <Button.Label>{t("Copy")}</Button.Label>
              </Button>
            </View>
          )}
        </View>
      </View>
    </SafeView>
  );
}

function AssetChip({ assets, isPending, onPress }: { assets: string[]; isPending: boolean; onPress?: () => void }) {
  const { t } = useTranslation();
  return (
    <Pressable
      className="flex-1 bg-background rounded-tl-2xl rounded-tr-sm rounded-bl-sm rounded-br-sm p-5 gap-4"
      role={onPress ? "button" : undefined}
      onPress={onPress}
    >
      <Text footnote className="text-muted text-center">
        {t("Asset")}
      </Text>
      <View className="flex-row items-center justify-center gap-1">
        {isPending ? (
          <Skeleton width={24} height={24} radius="round" />
        ) : assets.length === 1 ? (
          <>
            <AssetLogo symbol={assets[0]} width={24} height={24} />
            <Text emphasized title3 numberOfLines={1}>
              {assets[0]}
            </Text>
          </>
        ) : (
          assets.map((symbol, index) => (
            <View
              key={symbol}
              className={cn("flex-row", index < assets.length - 1 ? "-mr-3" : "mr-0")}
              style={{ zIndex: index }}
            >
              <AssetLogo symbol={symbol} width={24} height={24} />
            </View>
          ))
        )}
      </View>
    </Pressable>
  );
}

function NetworkChip({ logo, name }: { logo: React.ReactElement; name: string }) {
  const { t } = useTranslation();
  return (
    <View className="flex-1 bg-background rounded-tl-sm rounded-tr-2xl rounded-bl-sm rounded-br-sm p-5 gap-4">
      <Text footnote className="text-muted text-center">
        {t("Network")}
      </Text>
      <View className="flex-row items-center justify-center gap-1">
        {logo}
        <Text emphasized title3 numberOfLines={1}>
          {name}
        </Text>
      </View>
    </View>
  );
}
