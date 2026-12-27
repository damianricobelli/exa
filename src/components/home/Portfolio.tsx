import React from "react";
import { Trans, useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { useLocalSearchParams, useRouter } from "expo-router";

import { useQuery } from "@tanstack/react-query";

import AssetList from "./AssetList";
import DepositsAlert from "./DepositsAlert";
import ExternalAssets from "./ExternalAssets";
import Stocks from "./Stocks";
import { ArrowLeft } from "../../generated/icons/ArrowLeft";
import { BriefcaseBusiness } from "../../generated/icons/BriefcaseBusiness";
import { ChartNoAxesCombined } from "../../generated/icons/ChartNoAxesCombined";
import { CircleHelp } from "../../generated/icons/CircleHelp";
import { ShieldCheck } from "../../generated/icons/ShieldCheck";
import { revalidateUnsupported } from "../../utils/deployedOptions";
import { presentArticle } from "../../utils/intercom";
import { balancesOptions, isStock } from "../../utils/lifi";
import { refreshNetworks } from "../../utils/networkOptions";
import openBrowser from "../../utils/openBrowser";
import reportError from "../../utils/reportError";
import useAccount from "../../utils/useAccount";
import useAllowlists from "../../utils/useAllowlists";
import useDeposits from "../../utils/useDeposits";
import useInsets from "../../utils/useInsets";
import usePortfolio from "../../utils/usePortfolio";
import Amount from "../shared/Amount";
import IconButton from "../shared/IconButton";
import Rate from "../shared/Rate";
import RefreshControl from "../shared/RefreshControl";
import SafeView from "../shared/SafeView";
import Skeleton from "../shared/Skeleton";
import Tabs from "../shared/Tabs";
import Text from "../shared/Text";

import type { PortfolioAsset } from "../../utils/usePortfolio";

export default function Portfolio() {
  const { address } = useAccount();
  const deposits = useDeposits();
  const { averageRate, collateralUSD, totalBalanceUSD, allAssets, isPending } = usePortfolio({
    deposits: deposits.data,
  });
  const allowlists = useAllowlists();
  const router = useRouter();
  const insets = useInsets();
  const { t } = useTranslation();
  const { tab: selected } = useLocalSearchParams();
  const tab = selected === "collateral" || selected === "stocks" ? selected : "all";

  const { refetch: refetchBalances, isFetching: isBalancesFetching } = useQuery(balancesOptions(address));

  const stocks = allAssets.flatMap<PortfolioAsset>((asset) => {
    if (asset.type === "external") return isStock(allowlists, asset) ? [asset] : [];
    if (tab !== "stocks" || !isStock(allowlists, { address: asset.asset, chainId: asset.chainId })) return [];
    return [
      {
        ...asset,
        usdValue: Number((asset.floatingDepositAssets * asset.usdPrice) / BigInt(10 ** asset.decimals)) / 1e18,
      },
    ];
  });

  return (
    <SafeView className="size-full bg-background pb-0">
      <View className="p-4 flex-row gap-3 pb-4 items-center">
        <IconButton
          icon={ArrowLeft}
          aria-label={t("Back")}
          onBack={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.dismissTo("/(main)/(home)");
            }
          }}
        />
        <Text className="flex-1 text-center" emphasized subHeadline>
          {t("Portfolio")}
        </Text>
        <IconButton
          icon={CircleHelp}
          aria-label={t("Help")}
          onPress={() => {
            presentArticle("10985188").catch(reportError);
          }}
        />
      </View>
      <ScrollView
        className="bg-background"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom }}
        refreshControl={
          <RefreshControl
            onRefresh={() =>
              address ? Promise.all([refetchBalances(), revalidateUnsupported(), refreshNetworks()]) : Promise.resolve()
            }
          />
        }
      >
        {deposits.failed.length > 0 && (
          <View className="px-4 pt-6">
            <DepositsAlert failed={deposits.failed} />
          </View>
        )}
        <View className="pt-6 gap-8 items-center">
          {isPending || deposits.isPending ? (
            <View key="portfolio-skeleton" className="gap-5 items-center">
              <Skeleton height={40} width={180} />
              <Skeleton height={20} width={100} />
            </View>
          ) : (
            <View key={tab} className="gap-5 items-center">
              <Amount
                amount={
                  {
                    all: Number(totalBalanceUSD) / 1e18,
                    collateral: Number(collateralUSD) / 1e18,
                    stocks: stocks.reduce((sum, asset) => sum + asset.usdValue, 0),
                  }[tab]
                }
              />
              {tab !== "stocks" && averageRate !== undefined ? (
                <Rate
                  rate={averageRate}
                  onPress={() => {
                    presentArticle("12633694").catch(reportError);
                  }}
                />
              ) : null}
            </View>
          )}
          <Tabs
            items={[
              { key: "all", label: t("All"), Icon: BriefcaseBusiness },
              { key: "collateral", label: t("Collateral"), Icon: ShieldCheck },
              { key: "stocks", label: t("Stocks"), Icon: ChartNoAxesCombined },
            ]}
            value={tab}
            onChange={(value) => {
              router.setParams({ tab: value === "all" ? undefined : value });
            }}
          />
        </View>
        {isPending ? (
          <View key="list-skeleton" className="pr-4 pb-4 pl-4 pt-6 gap-8">
            {Array.from({ length: 4 }, (_, index) => (
              <View key={index} className="flex-row items-center gap-3">
                <Skeleton height={40} width={40} radius="round" />
                <View className="gap-1 flex-1">
                  <Skeleton height={15} width={110} />
                  <Skeleton height={12} width={70} />
                </View>
                <View className="gap-1 items-end">
                  <Skeleton height={15} width={70} />
                  <Skeleton height={12} width={40} />
                </View>
              </View>
            ))}
          </View>
        ) : (
          <>
            {tab === "stocks" ? null : <AssetList titled={tab === "all"} />}
            {tab === "collateral" ? null : (
              <Stocks titled={tab === "all"} assets={stocks} pending={isBalancesFetching || deposits.isPending} />
            )}
            {tab === "all" ? (
              <ExternalAssets
                assets={allAssets.filter((asset) =>
                  asset.type === "external" ? !isStock(allowlists, asset) : asset.nonCollateral,
                )}
              />
            ) : null}
          </>
        )}
        {tab === "stocks" ? null : (
          <View className="p-4">
            <Text caption2 className="text-subtle">
              <Trans
                i18nKey="Performance is variable, not guaranteed, and powered by <protocol>Exactly Protocol</protocol>. Yields depend on protocol performance and network activity. Past performance does not guarantee future results."
                components={{
                  protocol: (
                    <Text
                      className="text-subtle underline"
                      caption2
                      aria-label={t("Exactly protocol website")}
                      role="link"
                      onPress={() => {
                        openBrowser(`https://exact.ly/`).catch(reportError);
                      }}
                    />
                  ),
                }}
              />
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeView>
  );
}
