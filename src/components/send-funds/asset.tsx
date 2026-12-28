import React, { useCallback, useDeferredValue, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { ChainType } from "@lifi/sdk";
import { useQuery } from "@tanstack/react-query";
import { ContractFunctionExecutionError, ContractFunctionRevertedError, zeroAddress } from "viem";
import { base } from "viem/chains";
import { useReadContract } from "wagmi";

import chain, { alchemyChains, auditorAbi, auditorAddress, firewallAbi } from "@exactly/common/generated/chain";
import { withdrawLimit } from "@exactly/lib";

import AdvancedSheet from "./advanced-sheet";
import NetworkSheet from "./network-sheet";
import Retry from "./retry";
import { ChartNoAxesCombined } from "../../generated/icons/chart-no-axes-combined";
import { Clock } from "../../generated/icons/clock";
import { Ellipsis } from "../../generated/icons/ellipsis";
import { SlidersHorizontal } from "../../generated/icons/sliders-horizontal";
import { isUnsupported, revalidateUnsupported } from "../../utils/deployed-options";
import { isSendable, isStock, lifiChainsOptions, lifiTokensOptions, reachOptions } from "../../utils/lifi";
import { marketWETH } from "../../utils/network-options";
import queryClient from "../../utils/query-client";
import reportError from "../../utils/report-error";
import usd from "../../utils/usd";
import useAccount from "../../utils/use-account";
import useAllowlists from "../../utils/use-allowlists";
import useBack from "../../utils/use-back";
import useDeployments from "../../utils/use-deployments";
import { useNetworkMarkets, useWithdrawableDeposits } from "../../utils/use-deposits";
import useDestinations from "../../utils/use-destinations";
import useDraft from "../../utils/use-draft";
import useInsets from "../../utils/use-insets";
import usePortfolio, { type PortfolioAsset } from "../../utils/use-portfolio";
import AssetLogo from "../shared/asset-logo";
import ChainLogo from "../shared/chain-logo";
import Chip from "../shared/chip";
import Header from "../shared/header";
import IconButton from "../shared/icon-button";
import NetworkFilter, { NetworkFilterSheet } from "../shared/network-filter";
import Row from "../shared/row";
import RowSkeleton from "../shared/row-skeleton";
import SafeView from "../shared/safe-view";
import SearchInput from "../shared/search-input";
import Section from "../shared/section";
import SetupSheet from "../shared/setup-sheet";
import Text from "../shared/text";
import UnsupportedSheet from "../shared/unsupported-sheet";

export default function AssetSelection() {
  const router = useRouter();
  const back = useBack();
  const insets = useInsets();
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { receiver, ens, chainType, network, filter: selected } = useLocalSearchParams();
  const restored = useDraft("send-funds/asset", (): string => query);
  const [query, setQuery] = useState(restored ?? "");
  const locked = typeof network === "string" ? Number(network) : undefined;
  const filter = locked ?? (selected === "stocks" ? selected : selected ? Number(selected) : undefined);
  function setFilter(value?: "stocks" | number) {
    router.setParams({ filter: value === undefined ? undefined : String(value) });
  }
  const [networks, setNetworks] = useState(false);
  const [options, setOptions] = useState(false);
  const [unsupported, setUnsupported] = useState<null | { asset: PortfolioAsset; chainName: string }>(null);
  const [reason, setReason] = useState<"network" | "token">("network");
  const [blocked, setBlocked] = useState<null | { compatible: boolean; id: number; name: string }>(null);
  const [setup, setSetup] = useState({ chainId: chain.id, open: false });
  const { address } = useAccount();
  const withdrawable = useWithdrawableDeposits();
  const { markets: networkMarkets } = useNetworkMarkets();
  const { allAssets, isPending, isBalancesPending } = usePortfolio({ deposits: withdrawable });
  const { data: advanced } = useQuery<boolean>({ queryKey: ["settings", "advanced-mode"] });
  const { data: chains } = useQuery(lifiChainsOptions);
  const { data: reach, isError: reachFailed, refetch: refetchReach } = useQuery(reachOptions);
  const allowlists = useAllowlists();
  const {
    data: tokens,
    isPending: isTokensPending,
    isError: isTokensError,
    refetch: refetchTokens,
  } = useQuery(lifiTokensOptions);

  const { hidden, pending } = useMemo(() => {
    const weth = marketWETH(chain.id);
    const deposited = new Map(
      networkMarkets
        .get(chain.id)
        ?.filter(({ isFrozen }) => !isFrozen)
        .flatMap((market) => [
          [market.asset.toLowerCase(), market] as const,
          ...(market.market === weth ? [[zeroAddress, market] as const] : []),
        ]),
    );
    const assets = allAssets.flatMap((asset) => {
      if (asset.type !== "external" || asset.chainId !== chain.id) return [];
      const market = deposited.get(asset.address.toLowerCase());
      if (!market) return [];
      const { totalFloatingDepositAssets: total, totalFloatingDepositShares: shares } = market;
      return (asset.amount ?? 0n) * (total > 0n ? shares : 1n) >= (total > 0n ? total : 1n)
        ? [{ asset, held: market.floatingDepositShares }]
        : [];
    });
    return {
      hidden: new Set<PortfolioAsset>(assets.map(({ asset }) => asset)),
      pending: assets.map(({ asset: { address: token, amount }, held }) => `${token}:${amount}:${held}`).join(","),
    };
  }, [allAssets, networkMarkets]);
  const { data: fresh = true } = useQuery({
    queryKey: ["deposits", address, pending],
    queryFn: ({ queryKey }) => queryClient.getQueryData(queryKey) === undefined,
    enabled: !advanced && !!pending,
    staleTime: Infinity,
    gcTime: Infinity,
    refetchInterval: ({ state }) => (state.data ? 30_000 : false),
    refetchIntervalInBackground: true,
  });
  const { data: firewall } = useReadContract({
    address: auditorAddress,
    abi: auditorAbi,
    functionName: "firewall",
    query: {
      enabled: !advanced && !!pending,
      retry: false,
      meta: {
        dropError: (error) =>
          error instanceof ContractFunctionExecutionError &&
          error.cause instanceof ContractFunctionRevertedError &&
          (error.cause.raw ?? "0x") === "0x" &&
          (!error.cause.reason || error.cause.reason === "execution reverted"),
      },
    },
  });
  const { data: allowed } = useReadContract({
    address: firewall,
    abi: firewallAbi,
    functionName: "isAllowed",
    args: address ? [address] : undefined,
    query: { enabled: !advanced && !!pending && !!address && !!firewall && firewall !== zeroAddress },
  });
  const waiting = !advanced && !!pending && fresh && !(firewall && firewall !== zeroAddress && allowed === false);

  const crossChainIds = useMemo(
    () => [
      ...new Set(
        allAssets.flatMap((asset) =>
          asset.chainId !== chain.id && alchemyChains.get(asset.chainId)?.smartAccount ? [asset.chainId] : [],
        ),
      ),
    ],
    [allAssets],
  );
  const { deployedChains, pendingChains, deployableChains } = useDeployments(address, crossChainIds);
  const held = useMemo(() => new Set(allAssets.map(({ chainId }) => chainId)), [allAssets]);
  const funded = useMemo(() => {
    const totals = new Map<number, number>();
    for (const asset of allAssets) {
      if (asset.type === "protocol" && asset.usdValue <= 0) continue;
      totals.set(asset.chainId, (totals.get(asset.chainId) ?? 0) + asset.usdValue);
    }
    return totals;
  }, [allAssets]);
  const reached = useMemo(
    () =>
      new Set(
        [chain.id, ...held].flatMap((id) => (id === chain.id || deployedChains.get(id) ? (reach?.[id] ?? []) : [])),
      ),
    [deployedChains, held, reach],
  );
  const remote = useMemo(
    () =>
      [...reached].filter(
        (id) => id !== chain.id && chains?.find((item) => item.id === id)?.chainType === ChainType.EVM,
      ),
    [chains, reached],
  );
  const { unsupported: gated, isLoading: checking } = useDestinations(receiver, remote);
  const targets = useMemo(() => new Set([...reached].filter((id) => !gated.includes(id))), [gated, reached]);

  const compatible = useCallback(
    (id: number) => {
      if (typeof chainType !== "string") return true;
      const known = chains?.find((item) => item.id === id);
      return known ? known.chainType === (chainType as ChainType) : chainType === (ChainType.EVM as string);
    },
    [chainType, chains],
  );

  const reachable = useMemo(
    () =>
      (chains ?? [])
        .filter((item) => (locked === undefined || item.id === locked) && (held.has(item.id) || targets.has(item.id)))
        .sort((a, b) => {
          if (a.id === chain.id) return -1;
          if (b.id === chain.id) return 1;
          return a.name.localeCompare(b.name);
        })
        .map((item) => ({
          ...item,
          disabled:
            !compatible(item.id) ||
            (held.has(item.id) && !deployableChains.has(item.id) && isUnsupported(item.id, deployedChains)),
        })),
    [chains, compatible, deployableChains, deployedChains, held, locked, targets],
  );

  const chips = useMemo(
    () =>
      advanced
        ? [...reachable].sort((a, b) => {
            if (a.id === chain.id) return -1;
            if (b.id === chain.id) return 1;
            if (a.id === base.id) return -1;
            if (b.id === base.id) return 1;
            return (
              Number(a.chainType === ChainType.EVM) - Number(b.chainType === ChainType.EVM) ||
              a.name.localeCompare(b.name)
            );
          })
        : reachable
            .filter((item) => funded.has(item.id))
            .sort((a, b) => (funded.get(b.id) ?? 0) - (funded.get(a.id) ?? 0)),
    [advanced, funded, reachable],
  );

  const pills = useMemo(
    () => [...chips.slice(0, 10), ...chips.slice(10).filter((item) => item.id === filter)],
    [chips, filter],
  );

  const search = useDeferredValue(query).trim().toLowerCase();

  const { owned, masked } = useMemo(() => {
    const matching =
      filter === "stocks"
        ? []
        : allAssets.filter((asset) => {
            const { chainId } = asset;
            if (filter !== undefined && chainId !== filter) return false;
            if (!compatible(chainId)) return false;
            return (
              (asset.type === "external" || asset.usdValue > 0) &&
              (!search || asset.symbol.toLowerCase().includes(search))
            );
          });
    if (!waiting) return { owned: matching, masked: false };
    return {
      owned: matching.filter((asset) => !hidden.has(asset)),
      masked: matching.some((asset) => hidden.has(asset)),
    };
  }, [allAssets, compatible, filter, hidden, search, waiting]);

  const trending = useMemo(() => {
    if (!advanced) return [];
    const ids = new Set(
      [...targets].filter((id) => compatible(id) && (filter === undefined || filter === "stocks" || id === filter)),
    );
    const keys = new Set(
      owned.flatMap((asset) => {
        if (asset.type === "external") return [`${asset.chainId}:${asset.address.toLowerCase()}`];
        const native = chains?.find((item) => item.id === asset.chainId)?.nativeToken;
        return [
          `${asset.chainId}:${asset.asset.toLowerCase()}`,
          ...(asset.symbol === native?.symbol ? [`${asset.chainId}:${native.address.toLowerCase()}`] : []),
        ];
      }),
    );
    const names = new Map<number, string>((chains ?? []).map((item) => [item.id, item.name]));
    const ranks = new Map<number, number>();
    return (tokens ?? [])
      .filter(
        (token) =>
          ids.has(token.chainId) &&
          (filter !== "stocks" || isStock(allowlists, token)) &&
          !keys.has(`${token.chainId}:${token.address.toLowerCase()}`) &&
          (!search ||
            token.symbol.toLowerCase().includes(search) ||
            token.name.toLowerCase().includes(search) ||
            token.address.toLowerCase() === search),
      )
      .map((token) => {
        const rank = ranks.get(token.chainId) ?? 0;
        ranks.set(token.chainId, rank + 1);
        return { token, rank };
      })
      .sort(
        (a, b) =>
          a.rank - b.rank ||
          Number(b.token.chainId === (chain.id as typeof b.token.chainId)) -
            Number(a.token.chainId === (chain.id as typeof a.token.chainId)) ||
          (names.get(a.token.chainId) ?? "").localeCompare(names.get(b.token.chainId) ?? ""),
      )
      .slice(0, 20)
      .map(({ token }) => token);
  }, [advanced, allowlists, chains, compatible, tokens, targets, filter, owned, search]);

  if (typeof receiver !== "string" || !receiver) return <Redirect href="/send-funds" />;

  return (
    <SafeView className="size-full bg-background pb-0" keyboard>
      <Header
        title={t("What they'll receive")}
        onBack={() => {
          back(() => {
            router.replace({ pathname: "/send-funds", params: { receiver, network } });
          });
        }}
        trailing={
          <IconButton
            icon={SlidersHorizontal}
            aria-label={t("Advanced mode")}
            onPress={() => {
              setOptions(true);
            }}
          />
        }
      />
      <View className="flex-1 gap-3 pt-1">
        <View className="flex-row items-center gap-2 px-5">
          <SearchInput
            className="flex-1"
            aria-label={t("Search assets")}
            placeholder={t("Search assets")}
            value={query}
            onChangeText={setQuery}
          />
          {locked === undefined && (
            <NetworkFilter
              chains={chips}
              value={typeof filter === "number" ? filter : undefined}
              icon={
                filter === "stocks" ? (
                  <ChartNoAxesCombined size={18} className="text-accent-soft-foreground" />
                ) : undefined
              }
              onOpenChange={setNetworks}
            />
          )}
        </View>
        {chips.length > 0 && (
          <View className="shrink-0">
            <ScrollView
              horizontal
              className="grow-0 shrink-0"
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <View className="flex-row gap-2 items-center px-5">
                {(advanced && locked === undefined
                  ? [...pills.slice(0, 2), "stocks" as const, ...pills.slice(2)]
                  : pills
                ).map((item) =>
                  item === "stocks" ? (
                    <Chip
                      key={item}
                      disabled={!compatible(base.id)}
                      icon={<ChartNoAxesCombined size={16} className="text-foreground" />}
                      label={t("Stocks")}
                      selected={filter === "stocks"}
                      onPress={() => {
                        if (!compatible(base.id)) {
                          setBlocked({
                            compatible: false,
                            id: base.id,
                            name: chains?.find((known) => known.id === base.id)?.name ?? base.name,
                          });
                          return;
                        }
                        setFilter(filter === "stocks" ? undefined : "stocks");
                      }}
                    />
                  ) : (
                    <Chip
                      key={item.id}
                      disabled={item.disabled}
                      icon={<ChainLogo chainId={item.id} size={16} />}
                      label={item.name}
                      selected={filter === item.id}
                      onPress={
                        locked === undefined || item.disabled
                          ? () => {
                              if (item.disabled) {
                                setBlocked({ compatible: compatible(item.id), id: item.id, name: item.name });
                                return;
                              }
                              setFilter(filter === item.id ? undefined : item.id);
                            }
                          : undefined
                      }
                    />
                  ),
                )}
                {chips.length > pills.length && (
                  <Chip
                    icon={<Ellipsis size={16} className="text-foreground" />}
                    label={t("More")}
                    selected={false}
                    onPress={() => {
                      setNetworks(true);
                    }}
                  />
                )}
              </View>
            </ScrollView>
          </View>
        )}
        {locked !== undefined &&
          !search &&
          owned.length === 0 &&
          trending.length === 0 &&
          !isPending &&
          !isBalancesPending &&
          !isTokensPending &&
          !masked &&
          !checking &&
          !isTokensError &&
          !reachFailed && (
            <Text footnote role="status" className="px-5 text-muted">
              {t("This QR code is for {{network}}. You have nothing to send there.", {
                network: chains?.find((item) => item.id === locked)?.name ?? alchemyChains.get(locked)?.name ?? network,
              })}
            </Text>
          )}
        {reachFailed && (
          <View className="px-5">
            <Retry
              message={t("Couldn't load networks. Please try again.")}
              onRetry={() => {
                refetchReach().catch(reportError);
              }}
            />
          </View>
        )}
        <ScrollView
          className="flex-1"
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
        >
          <View className="gap-8">
            {(owned.length > 0 || isPending || isBalancesPending || masked) && (
              <Section title={t("Your assets")}>
                {owned.map((asset) => {
                  const { chainId } = asset;
                  const payMarkets = networkMarkets.get(chainId);
                  const amount =
                    asset.type === "external"
                      ? (asset.amount ?? 0n)
                      : payMarkets
                        ? withdrawLimit(payMarkets, asset.market)
                        : 0n;
                  const usdPrice = asset.type === "external" ? Number(asset.priceUSD) : Number(asset.usdPrice) / 1e18;
                  const balance = (Number(amount) / 10 ** asset.decimals).toLocaleString(language, {
                    maximumFractionDigits: Math.min(
                      8,
                      Math.max(0, asset.decimals - Math.ceil(Math.log10(Math.max(1, usdPrice)))),
                    ),
                  });
                  const chainName =
                    chains?.find((item) => item.id === chainId)?.name ?? alchemyChains.get(chainId)?.name ?? chain.name;
                  const sendable =
                    !!advanced ||
                    asset.type !== "external" ||
                    chainId !== chain.id ||
                    isSendable(allowlists[chain.id], asset.address);
                  const deployable = deployableChains.has(chainId);
                  const available = sendable && (deployable || !isUnsupported(chainId, deployedChains));
                  const label = advanced
                    ? t("{{symbol}} on {{network}}", { symbol: asset.symbol, network: chainName })
                    : t("{{symbol}}, {{balance}} available", { symbol: asset.symbol, balance });
                  return (
                    <Row
                      key={`${asset.chainId}:${asset.type === "external" ? asset.address : asset.market}`}
                      leading={
                        <AssetLogo
                          uri={asset.type === "external" ? asset.logoURI : undefined}
                          symbol={asset.symbol}
                          width={40}
                          height={40}
                          chainId={chainId}
                          network
                        />
                      }
                      title={asset.symbol}
                      subtitle={
                        asset.type === "external"
                          ? asset.name
                          : asset.assetName === "Wrapped Ether"
                            ? "Ether"
                            : asset.assetName
                      }
                      value={advanced ? undefined : usd(asset.usdValue, language)}
                      detail={advanced ? undefined : balance}
                      aria-label={
                        deployable
                          ? t("{{label}}, account setup in progress", { label })
                          : available
                            ? label
                            : t("{{label}}, not available", { label })
                      }
                      className={available ? undefined : "opacity-50"}
                      loading={pendingChains.has(chainId)}
                      disabled={pendingChains.has(chainId)}
                      trailing={deployable ? <Clock size={18} className="text-subtle" /> : null}
                      onPress={() => {
                        if (deployable) {
                          revalidateUnsupported().catch(reportError);
                          setSetup({ chainId, open: true });
                          return;
                        }
                        if (isUnsupported(chainId, deployedChains)) {
                          setReason("network");
                          setUnsupported({ asset, chainName });
                          return;
                        }
                        if (asset.type === "external" && !sendable) {
                          setReason("token");
                          setUnsupported({ asset, chainName: chain.name });
                          return;
                        }
                        router.navigate({
                          pathname: "/send-funds/amount",
                          params: {
                            receiver,
                            ens,
                            chainType,
                            network,
                            toChain: String(chainId),
                            toToken:
                              asset.type === "external"
                                ? asset.address
                                : asset.market === marketWETH(chainId)
                                  ? zeroAddress
                                  : asset.asset,
                            ...(advanced
                              ? {}
                              : {
                                  asset: asset.type === "external" ? asset.address : asset.market,
                                  fromChain: String(chainId),
                                }),
                          },
                        });
                      }}
                    />
                  );
                })}
                {(isPending || isBalancesPending || masked) && <RowSkeleton />}
              </Section>
            )}
            {advanced && (
              <Section title={t("Trending last 24h")}>
                {isTokensPending && <RowSkeleton />}
                {isTokensError && !tokens && (
                  <View className="px-5">
                    <Retry
                      message={t("Couldn't load trending assets. Please try again.")}
                      onRetry={() => {
                        refetchTokens().catch(reportError);
                      }}
                    />
                  </View>
                )}
                {trending.map((token) => {
                  const chainName =
                    chains?.find((item) => item.id === (token.chainId as number))?.name ??
                    alchemyChains.get(token.chainId)?.name ??
                    chain.name;
                  return (
                    <Row
                      key={`${token.chainId}:${token.address}`}
                      leading={
                        <AssetLogo
                          uri={token.logoURI}
                          symbol={token.symbol}
                          width={40}
                          height={40}
                          chainId={token.chainId}
                          network
                        />
                      }
                      title={token.symbol}
                      subtitle={token.name}
                      aria-label={t("{{symbol}} on {{network}}", { symbol: token.symbol, network: chainName })}
                      onPress={() => {
                        router.navigate({
                          pathname: "/send-funds/amount",
                          params: {
                            receiver,
                            ens,
                            chainType,
                            network,
                            toChain: String(token.chainId),
                            toToken: token.address,
                          },
                        });
                      }}
                    />
                  );
                })}
                {checking && !isTokensPending && !isTokensError && <RowSkeleton />}
              </Section>
            )}
          </View>
        </ScrollView>
      </View>
      <AdvancedSheet
        advanced={!!advanced}
        open={options}
        onChange={(enabled) => {
          queryClient.setQueryData(["settings", "advanced-mode"], enabled);
        }}
        onClose={() => {
          setOptions(false);
        }}
      />
      <NetworkFilterSheet
        chains={chips}
        value={typeof filter === "number" ? filter : undefined}
        open={networks}
        onChange={setFilter}
        onOpenChange={setNetworks}
      />
      <NetworkSheet
        open={blocked !== null}
        compatible={blocked?.compatible}
        name={blocked?.name}
        onClose={() => {
          setBlocked(null);
        }}
      />
      <UnsupportedSheet
        open={unsupported !== null}
        asset={unsupported?.asset}
        chainName={unsupported?.chainName}
        reason={reason}
        onClose={() => {
          setUnsupported(null);
        }}
      />
      <SetupSheet
        open={setup.open}
        account={address}
        chainId={setup.chainId}
        onClose={() => {
          setSetup({ ...setup, open: false });
        }}
      />
    </SafeView>
  );
}
