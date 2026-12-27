import React, { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, type RefObject } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Keyboard, Pressable, ScrollView, View } from "react-native";
import { LinearTransition } from "react-native-reanimated";

import { selectionAsync } from "expo-haptics";
import { router, useIsFocused, useLocalSearchParams } from "expo-router";

import { spanToTraceHeader, startNewTrace } from "@sentry/browser";
import { timestampInSeconds } from "@sentry/core";
import { startInactiveSpan, withActiveSpan, type Span } from "@sentry/react-native";
import { useQueries, useQuery, type UseQueryResult } from "@tanstack/react-query";
import { readContract } from "@wagmi/core/actions";
import { parse, safeParse } from "valibot";
import { BaseError, encodeFunctionData, erc20Abi, formatUnits, getAddress, maxUint256, zeroAddress } from "viem";
import { AccountNotDeployedError } from "viem/account-abstraction";
import { base } from "viem/chains";
import { useReadContract } from "wagmi";
import { hashFn } from "wagmi/query";

import chain, { alchemyChains, factoryChains } from "@exactly/common/generated/chain";
import { auditorAbi, marketAbi, upgradeableModularAccountAbi } from "@exactly/common/generated/hooks";
import ProposalType from "@exactly/common/ProposalType";
import revertReason from "@exactly/common/revertReason";
import { Address } from "@exactly/common/validation";
import { healthFactor, max, WAD } from "@exactly/lib";

import Failure from "./Failure";
import Pending from "./Pending";
import TokenSelectModal from "./SelectorModal";
import Success from "./Success";
import SwapDetails from "./SwapDetails";
import TokenInput from "./TokenInput";
import { ArrowDownUp } from "../../generated/icons/ArrowDownUp";
import { ArrowLeft } from "../../generated/icons/ArrowLeft";
import { ChartNoAxesCombined } from "../../generated/icons/ChartNoAxesCombined";
import { Check } from "../../generated/icons/Check";
import { CircleHelp } from "../../generated/icons/CircleHelp";
import { Clock } from "../../generated/icons/Clock";
import { Coins } from "../../generated/icons/Coins";
import { Headset } from "../../generated/icons/Headset";
import { IdCard } from "../../generated/icons/IdCard";
import { Info } from "../../generated/icons/Info";
import { OctagonX } from "../../generated/icons/OctagonX";
import { RefreshCw } from "../../generated/icons/RefreshCw";
import { Repeat } from "../../generated/icons/Repeat";
import { TriangleAlert } from "../../generated/icons/TriangleAlert";
import { estimateCalls } from "../../utils/accountClient";
import decodeProposal from "../../utils/decodeProposal";
import deployedOptions, { deploymentMessage, stakedOptions } from "../../utils/deployedOptions";
import errorToast from "../../utils/errorToast";
import executionOptions from "../../utils/executionOptions";
import { newMessage, present, presentArticle } from "../../utils/intercom";
import {
  allowTokens,
  balancesOptions,
  bridgeSlippage,
  classify,
  getRouteFrom,
  isRestricted,
  isSendable,
  isStock,
  lifiChainsOptions,
  lifiTokensOptions,
  marketOpen,
  marketTokens,
  quoteValidity,
  restrictedCountries,
  routeCalls,
  statusOptions,
} from "../../utils/lifi";
import networkOptions from "../../utils/networkOptions";
import openBrowser from "../../utils/openBrowser";
import parseAmount from "../../utils/parseAmount";
import { display, format } from "../../utils/precision";
import { useFeed } from "../../utils/prices";
import queryClient, { APIError } from "../../utils/queryClient";
import reportError from "../../utils/reportError";
import useAccount from "../../utils/useAccount";
import useAllowlists, { chains as allowedChains } from "../../utils/useAllowlists";
import useBeginKYC from "../../utils/useBeginKYC";
import { bundleId, fail, track } from "../../utils/useBridges";
import useCover from "../../utils/useCover";
import useDeposits, { useNetworkMarkets } from "../../utils/useDeposits";
import useDraft from "../../utils/useDraft";
import useKYC from "../../utils/useKYC";
import useMarkets from "../../utils/useMarkets";
import usePortfolio, { type ProtocolAsset } from "../../utils/usePortfolio";
import useReserve from "../../utils/useReserve";
import useSend from "../../utils/useSend";
import useSimulateProposal from "../../utils/useSimulateProposal";
import useSingleMutation from "../../utils/useSingleMutation";
import exaConfig from "../../utils/wagmi/exa";
import useEstimateContractGas from "../../utils/wagmi/useEstimateContractGas";
import AnimatedView from "../shared/AnimatedView";
import Checkbox from "../shared/Checkbox";
import IconButton from "../shared/IconButton";
import MarketClosedBanner from "../shared/MarketClosedBanner";
import { PriceSummary } from "../shared/PriceChart";
import SafeView from "../shared/SafeView";
import Button from "../shared/StyledButton";
import Tabs from "../shared/Tabs";
import Text from "../shared/Text";
import cn from "../../utils/cn";
import Separator from "../shared/Separator";
import Spinner from "../shared/Spinner";

import type { Credential } from "@exactly/common/validation";
import type { Estimate, ExtendedTransactionInfo, Token } from "@lifi/sdk";

export type Swap = {
  denied: string[];
  enableSimulations: boolean;
  fromAmount: bigint;
  fromToken?: { external: boolean; token: Token };
  mode?: "crypto" | "stocks";
  toAmount: bigint;
  tokenModalOpen: boolean;
  tokenSelectionType: "from" | "to";
  tool: string;
  toToken?: { external: boolean; token: Token };
  whole: boolean;
};

export const defaultSwap: Swap = {
  fromToken: undefined,
  toToken: undefined,
  fromAmount: 0n,
  toAmount: 0n,
  whole: false,
  denied: [],
  tokenSelectionType: "to",
  enableSimulations: true,
  tokenModalOpen: false,
  tool: "",
};

const SLIPPAGE_PERCENT = 5n;
const insufficientAccountLiquidity = /InsufficientAccountLiquidity|0x15d58176/;
const liquidationRisk = (WAD * 105n) / 100n;
const liquidationCaution = (WAD * 115n) / 100n;

export default function Swaps() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { address: account } = useAccount();
  const { data: deposits } = useDeposits();
  const { markets: networkMarkets } = useNetworkMarkets();
  const { allAssets, externalAssets, crossChainAssets, isExternal, isBalancesPending } = usePortfolio({
    deposits,
  });
  const {
    error: balancesError,
    isFetching: isBalancesFetching,
    refetch: refetchBalances,
  } = useQuery(balancesOptions(account));
  const [flips, setFlips] = useState(0);
  const typedRef = useRef<bigint>(undefined);
  const restored = useDraft("swaps", (): undefined | { acknowledged: boolean; swap: Swap } => {
    const current = queryClient.getQueryData<Swap>(["swap"]);
    if (!current) return;
    const swap = typedRef.current === undefined ? current : { ...current, fromAmount: typedRef.current, whole: false };
    queryClient.setQueryData(["swap"], swap);
    return { acknowledged, swap };
  });
  const [acknowledged, setAcknowledged] = useState(restored?.acknowledged ?? false);
  const { markets } = useMarkets();
  const beginKYC = useBeginKYC();
  const {
    approved: isKYCApproved,
    review: isKYCInReview,
    failed: isKYCFailed,
    unverified: isKYCUnverified,
    error: kycError,
    isFetched: isKYCFetched,
    isFetching: isKYCFetching,
    refetch: refetchKYC,
  } = useKYC(chain.id === base.id);
  const { data: country } = useQuery<string>({ queryKey: ["user", "country"] });
  const restricted = restrictedCountries.has(country ?? "");
  const allowlists = useAllowlists();
  const {
    data: lifiTokens,
    error: tokensError,
    errorUpdateCount: tokensErrors,
    isLoading: isTokensLoading,
  } = useQuery(lifiTokensOptions);
  const isLifiLoading = isTokensLoading && tokensErrors === 0;
  const allowlist = allowlists[chain.id];
  const homeTokens = useMemo(() => {
    const tokens =
      lifiTokens ??
      (tokensErrors > 0 && markets
        ? marketTokens(markets.map(({ assetSymbol, ...market }) => ({ ...market, symbol: assetSymbol })))
        : undefined);
    return tokens && allowTokens(tokens, allowlist, markets);
  }, [allowlist, lifiTokens, markets, tokensErrors]);
  const {
    data: lifiChains,
    error: chainsError,
    isLoading: isChainsLoading,
    isFetching: isChainsFetching,
    refetch: refetchChains,
  } = useQuery(lifiChainsOptions);
  const {
    data: {
      fromToken,
      toToken,
      fromAmount: inputFromAmount,
      toAmount: inputToAmount,
      whole,
      denied,
      tokenSelectionType,
      enableSimulations,
      tokenModalOpen,
      mode,
    },
  } = useQuery<Swap>({
    queryKey: ["swap"],
    queryFn: () => defaultSwap,
    initialData: restored?.swap ?? defaultSwap,
    staleTime: Infinity,
  });
  const { filter } = useLocalSearchParams();
  const fromChain = (fromToken?.token.chainId as number | undefined) ?? chain.id;
  const toChain = (toToken?.token.chainId as number | undefined) ?? chain.id;
  const crossChain = fromChain !== toChain;
  const { markets: fromMarkets, timestamp, queryKey: fromMarketsKey } = useMarkets(undefined, fromChain);
  const { data: manager } = useQuery({
    ...networkOptions(account, fromChain),
    select: ({ proposalManager }) => proposalManager,
  });

  const { data: credential } = useQuery<Credential>({ queryKey: ["credential"] });
  const { data: stocksTabSeen } = useQuery<boolean>({ queryKey: ["settings", "stocks-tab-seen"] });
  const { deployedFactories, isBaseLoading } = useQueries({
    queries: allowedChains.map((chainId) => deployedOptions(credential?.factory, chainId)),
    combine: useCallback(
      (results: UseQueryResult<boolean>[]) => ({
        deployedFactories: new Set(
          allowedChains.filter((chainId, index) => chainId === chain.id || results[index]?.data === true),
        ),
        isBaseLoading: !!results[allowedChains.indexOf(base.id)]?.isLoading,
      }),
      [],
    ),
  });
  const { data: accountDeployed } = useQuery({
    ...deployedOptions(fromChain !== chain.id && deployedFactories.has(fromChain) ? account : undefined, fromChain),
    refetchInterval: ({ state }) => (state.data === false ? quoteValidity / 3 : false),
  });
  const {
    data: staked,
    isFetchedAfterMount: stakeChecked,
    isSuccess: stakeRead,
  } = useQuery({ ...stakedOptions(credential?.factory, fromChain), enabled: accountDeployed === false });
  const settingUp = accountDeployed === false && stakeChecked && stakeRead && !staked;
  const networks = useMemo(
    () =>
      allowedChains
        .filter((id) => deployedFactories.has(id))
        .flatMap((id) => {
          const name = lifiChains?.find((item) => item.id === id)?.name ?? (id === chain.id ? chain.name : undefined);
          return name ? [{ id, name }] : [];
        })
        .sort((a, b) => {
          if (a.id === base.id) return -1;
          if (b.id === base.id) return 1;
          if (a.id === chain.id) return -1;
          if (b.id === chain.id) return 1;
          return a.name.localeCompare(b.name);
        }),
    [deployedFactories, lifiChains],
  );

  const findDeposit = useCallback(
    ({ chainId, address }: Token) =>
      allAssets.find(
        (asset): asset is ProtocolAsset =>
          asset.type === "protocol" && asset.chainId === (chainId as number) && asset.asset === address,
      ),
    [allAssets],
  );
  const getSwapAddress = useCallback(
    (token: undefined | { external: boolean; token: Token }) => {
      if (!token) return;
      if (token.external) return parse(Address, token.token.address);
      return findDeposit(token.token)?.market;
    },
    [findDeposit],
  );

  const getBalance = useCallback(
    (token: undefined | { external: boolean; token: Token }) => {
      if (!token) return 0n;
      const address = parse(Address, token.token.address);
      const tokenChain = token.token.chainId as number;
      if (!token.external) return findDeposit(token.token)?.floatingDepositAssets ?? 0n;
      if (tokenChain !== chain.id) {
        return crossChainAssets.find((a) => a.chainId === tokenChain && a.address === address)?.amount ?? 0n;
      }
      return externalAssets.find((a) => a.address === address)?.amount ?? 0n;
    },
    [crossChainAssets, externalAssets, findDeposit],
  );

  const candidates = useMemo(() => {
    const reachable = new Set(networks.map(({ id }) => id));
    return [
      ...(homeTokens ?? []),
      ...(lifiTokens ?? []).filter(
        (token) =>
          (token.chainId as number) !== chain.id &&
          reachable.has(token.chainId as number) &&
          isSendable(allowlists[token.chainId], token.address),
      ),
    ];
  }, [allowlists, homeTokens, lifiTokens, networks]);

  const held = useMemo(
    () =>
      new Set(
        allAssets
          .filter((asset) =>
            asset.type === "protocol"
              ? asset.floatingDepositAssets > 0n && !isExternal(asset.chainId, asset.asset)
              : (asset.amount ?? 0n) > 0n && isExternal(asset.chainId, asset.address),
          )
          .map((asset) => `${asset.chainId}:${asset.type === "protocol" ? asset.asset : asset.address}`),
      ),
    [allAssets, isExternal],
  );
  const payableTokens = useMemo(
    () => candidates.filter((token) => held.has(`${token.chainId}:${token.address}`)),
    [candidates, held],
  );
  const tabs =
    !restricted &&
    [...factoryChains.keys()].some((chainId) =>
      [...(allowlists[chainId] ?? [])].some((address) => isStock(allowlists, { address, chainId })),
    );
  const stocks =
    tabs && (mode ? mode === "stocks" : toToken ? isStock(allowlists, toToken.token) : filter === "stocks");
  useEffect(() => {
    if (stocks) queryClient.setQueryData(["settings", "stocks-tab-seen"], true);
  }, [stocks]);
  const selectableTokens = useMemo(
    () =>
      candidates.filter(
        (token) =>
          tokenSelectionType === "from" || (isStock(allowlists, token) === stocks && !nativeOutput(fromToken, token)),
      ),
    [allowlists, candidates, fromToken, stocks, tokenSelectionType],
  );

  useEffect(() => {
    if (!markets || !homeTokens || (fromToken && toToken)) return;
    updateSwap((old) => {
      const inputs = payableTokens.filter((token) => !sameToken(token, old.toToken?.token));
      const home = inputs.filter((token) => (token.chainId as number) === chain.id);
      const preferred = home.length > 0 ? home : inputs;
      const input = old.fromToken?.token ?? preferred.find(({ symbol }) => symbol === "USDC") ?? preferred[0];
      const from =
        old.fromToken ?? (input ? { token: input, external: isExternal(input.chainId, input.address) } : undefined);
      function pick(symbols: string[], pool: Token[]) {
        return symbols
          .map((symbol) => pool.find((token) => token.symbol === symbol))
          .find((token) => token !== undefined && !sameToken(token, input));
      }
      const remote =
        input && from && !from.external && (input.chainId as number) !== chain.id ? input.chainId : undefined;
      const target =
        old.toToken?.token ??
        (stocks ? candidates.find((token) => isStock(allowlists, token) && !sameToken(token, input)) : undefined) ??
        ((stocks || remote !== undefined) && (isLifiLoading || isBaseLoading || isChainsLoading)
          ? undefined
          : ((remote === undefined
              ? undefined
              : pick(
                  ["USDC", "WETH"],
                  candidates.filter((token) => token.chainId === remote),
                )) ??
            pick(input && isStock(allowlists, input) ? ["USDC", "EXA", "WETH"] : ["EXA", "WETH", "USDC"], homeTokens) ??
            homeTokens.find((token) => !sameToken(token, input) && !isStock(allowlists, token))));
      return {
        ...old,
        fromToken: from,
        toToken:
          old.toToken ?? (target ? { token: target, external: isExternal(target.chainId, target.address) } : undefined),
      };
    });
  }, [
    allowlists,
    candidates,
    fromToken,
    homeTokens,
    isBaseLoading,
    isChainsLoading,
    isExternal,
    isLifiLoading,
    markets,
    payableTokens,
    stocks,
    toToken,
  ]);

  const locked = !fromToken || !toToken || isRestricted(country, allowlists, fromToken.token);
  const processing = chain.id === base.id && isKYCInReview;
  const failed = chain.id === base.id && isKYCFailed;

  const unverified = chain.id === base.id && isKYCFetched && isKYCUnverified;

  const unavailable =
    chain.id === base.id && isKYCFetched && (!!kycError || !isKYCApproved) && !processing && !failed && !unverified;

  const balancesUnavailable =
    !!balancesError && !isLifiLoading && fromChain === chain.id && !fromToken && payableTokens.length === 0;
  const chainsUnavailable = !!chainsError && !lifiChains && fromChain !== chain.id;

  const empty =
    !isLifiLoading &&
    !tokensError &&
    !isBalancesPending &&
    !balancesError &&
    !!markets &&
    fromChain === chain.id &&
    !fromToken &&
    payableTokens.length === 0;

  const handleTokenSelect = (selected: Token, external = isExternal(selected.chainId, selected.address)) => {
    const current = tokenSelectionType === "from" ? fromToken : toToken;
    if (current?.external === external && sameToken(selected, current.token)) {
      updateSwap((old) => ({ ...old, tokenModalOpen: false }));
      return;
    }
    const receiving = tokenSelectionType === "to" && !sameToken(selected, fromToken?.token);
    updateSwap((old) => ({
      ...old,
      fromAmount: receiving ? old.fromAmount : 0n,
      toAmount: 0n,
      whole: receiving && old.whole,
      denied: [],
      fromToken:
        tokenSelectionType === "from"
          ? { token: selected, external }
          : sameToken(selected, fromToken?.token)
            ? toToken
            : fromToken,
      toToken:
        tokenSelectionType === "to"
          ? { token: selected, external }
          : sameToken(selected, toToken?.token)
            ? fromToken && isRestricted(country, allowlists, fromToken.token)
              ? undefined
              : fromToken
            : toToken,
      mode: tokenSelectionType === "from" && !old.toToken ? old.mode : undefined,
      tokenModalOpen: false,
    }));
  };

  function changeMode(next: "crypto" | "stocks") {
    setAcknowledged(false);
    updateSwap((old) => ({
      ...old,
      mode: next,
      toToken: undefined,
      toAmount: 0n,
      denied: [],
      tokenSelectionType: next === "stocks" ? "to" : old.tokenSelectionType,
      tokenModalOpen: next === "stocks" || old.tokenModalOpen,
    }));
  }

  const available = getBalance(fromToken);
  const {
    amount: fromAmount,
    reserve,
    reserved: gasReserve,
    reset,
  } = useReserve(
    fromToken?.token,
    available,
    inputFromAmount,
    whole,
    `${fromChain}:${fromToken?.token.address}:${fromToken?.external}:${toChain}:${toToken?.token.address}`,
  );

  const debounceRef = useRef<ReturnType<typeof setTimeout>>(null);
  const handleAmountChange = (value: bigint) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    typedRef.current = value;
    updateSwap((old) => (old.whole ? { ...old, fromAmount: value, whole: false, denied: [] } : old));
    debounceRef.current = setTimeout(() => {
      typedRef.current = undefined;
      if (!fromToken) return;
      updateSwap((old) => ({ ...old, fromAmount: value, whole: false, denied: [] }));
    }, 400);
  };
  function maximize() {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    typedRef.current = undefined;
    setAcknowledged(false);
    reset();
    updateSwap((old) => ({ ...old, fromAmount: available, whole: available > 0n, denied: [] }));
  }

  const traceRef = useRef<Span>(undefined);
  const executionRef = useRef<Span>(undefined);
  const mountedRef = useRef(false);
  const quotedRef = useRef(new Set<string>());
  const stageRef = useRef<"cancelled" | "sending" | "sent" | "unauthenticated">(undefined);
  function step(op: "swap.estimate" | "swap.quote", queryKey: readonly unknown[], startTime: number, error?: unknown) {
    const key = hashFn(queryKey);
    if (!traceRef.current?.isRecording() || (error === undefined && quotedRef.current.has(key))) return;
    if (error === undefined) quotedRef.current.add(key);
    startInactiveSpan({ name: op, op, parentSpan: traceRef.current, startTime })
      .setStatus(error === undefined ? { code: 1 } : { code: 2, message: "internal_error" })
      .end();
  }
  useEffect(() => {
    mountedRef.current = true;
    traceRef.current = startNewTrace(() => startInactiveSpan({ name: "swap", op: "swap" }));
    return () => {
      mountedRef.current = false;
      leave();
      queryClient.removeQueries({ queryKey: ["swap"] });
    };
  }, []);

  const {
    data: route,
    dataUpdatedAt: routeUpdatedAt,
    error: routeError,
    errorUpdatedAt: routeErroredAt,
    errorUpdateCount: routeErrors,
    isFetching: isRouteFetching,
    isLoading: isRouteLoading,
    // eslint-disable-next-line @tanstack/query/exhaustive-deps -- the trace only observes the query
  } = useQuery({
    queryKey: ["lifi", "route", account, fromChain, fromToken, toChain, toToken, crossChain, fromAmount, denied],
    queryFn: async ({ queryKey }) => {
      if (!account || !fromToken || !toToken) throw new Error("implementation error");
      const fromTokenAddress = parse(Address, fromToken.token.address);
      const toTokenAddress = parse(Address, toToken.token.address);
      const denyExchanges = denied.length > 0 ? Object.fromEntries(denied.map((item) => [item, true])) : undefined;
      const started = timestampInSeconds();
      try {
        const quote = await getRouteFrom({
          fromChainId: fromChain,
          toChainId: toChain,
          fromTokenAddress,
          toTokenAddress,
          fromAmount,
          fromAddress: account,
          toAddress: account,
          nativeless: !fromToken.external, // cspell:ignore nativeless
          denyBridges: crossChain ? denied : undefined,
          denyExchanges: crossChain ? undefined : denyExchanges,
        });
        step("swap.quote", queryKey, started);
        return quote;
      } catch (error: unknown) {
        step("swap.quote", queryKey, started, error);
        withActiveSpan(traceRef.current ?? null, () =>
          reportError(error, {
            level: "warning",
            extra: { lifi: (error as { cause?: { responseBody?: unknown } }).cause?.responseBody },
          }),
        );
        throw error;
      }
    },
    enabled: enableSimulations && !tokenModalOpen && !!account && !!fromToken && !!toToken && !!fromAmount,
    refetchInterval: ({ state }) => (state.error && classify(state.error) !== "quote" ? false : 20_000),
    retry: false,
    staleTime: 10_000,
    meta: { dropError: () => true },
  });

  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!routeUpdatedAt) return;
    const timer = setTimeout(
      () => setNow(Math.max(Date.now(), routeUpdatedAt + quoteValidity)),
      routeUpdatedAt + quoteValidity - Date.now(),
    );
    return () => clearTimeout(timer);
  }, [routeUpdatedAt]);
  const quoteExpired = !!route && now >= routeUpdatedAt + quoteValidity;

  const toAmount = route?.toAmount ?? inputToAmount;
  const tool = route?.tool ?? "";

  const fromUSD = Number(route?.estimate.fromAmountUSD);
  const toUSD = Number(route?.estimate.toAmountUSD);
  const impact = fromUSD > 0 && toUSD > 0 ? 1 - toUSD / fromUSD : 0;
  const feeds = [useFeed(toToken?.token), useFeed(fromToken?.token)];
  const priced = [toToken, fromToken].find(
    (side, index) => !!side && !feeds.includes(undefined) && !feeds[index]?.stablecoin,
  );

  const isInsufficientBalance = !!fromToken && fromAmount > available;

  const neutralAsset = useMemo(() => {
    const { success, output } = safeParse(
      Address,
      fromMarkets?.find(({ asset }) => asset !== fromToken?.token.address)?.asset,
    );
    return success ? output : undefined;
  }, [fromMarkets, fromToken]);

  const {
    request: swapPropose,
    error: swapExecuteProposalError,
    delay: proposalDelay,
    isPending: isSimulatingSwap,
    queued,
  } = useSimulateProposal({
    account,
    chainId: fromChain,
    amount: fromAmount,
    market: getSwapAddress(fromToken),
    proposalType: ProposalType.Swap,
    assetOut: crossChain ? neutralAsset : parse(Address, toToken?.token.address ?? zeroAddress),
    minAmountOut: crossChain ? 0n : (toAmount * (WAD * (1000n - SLIPPAGE_PERCENT))) / 1000n / WAD,
    route: route?.data,
    fresh: () => Date.now() < routeUpdatedAt + quoteValidity,
    poll: true,
    enabled:
      enableSimulations &&
      !!account &&
      !!fromToken &&
      !!toToken &&
      !!fromAmount &&
      fromAmount > 0n &&
      !!toAmount &&
      toAmount > 0n &&
      !!route &&
      !isInsufficientBalance &&
      !fromToken.external &&
      (!crossChain || !!neutralAsset),
  });

  const {
    data: externalSwap,
    error: externalSwapError,
    isPending: isSimulatingExternalSwap,
  } = useEstimateContractGas({
    address: account,
    chainId: chain.id,
    functionName: "swap",
    args: [
      parse(Address, fromToken?.token.address ?? zeroAddress),
      parse(Address, toToken?.token.address ?? zeroAddress),
      fromAmount,
      (toAmount * (WAD * (1000n - SLIPPAGE_PERCENT))) / 1000n / WAD,
      route?.data ?? "0x",
    ],
    abi: [
      ...auditorAbi,
      ...marketAbi,
      ...upgradeableModularAccountAbi,
      {
        type: "function",
        inputs: [
          { name: "assetIn", internalType: "contract IERC20", type: "address" },
          { name: "assetOut", internalType: "contract IERC20", type: "address" },
          { name: "maxAmountIn", internalType: "uint256", type: "uint256" },
          { name: "minAmountOut", internalType: "uint256", type: "uint256" },
          { name: "route", internalType: "bytes", type: "bytes" },
        ],
        name: "swap",
        outputs: [
          { name: "amountIn", internalType: "uint256", type: "uint256" },
          { name: "amountOut", internalType: "uint256", type: "uint256" },
        ],
        stateMutability: "nonpayable",
      },
    ],
    query: {
      enabled:
        enableSimulations &&
        !!account &&
        !!fromToken &&
        !!toToken &&
        !!fromAmount &&
        fromAmount > 0n &&
        !!toAmount &&
        toAmount > 0n &&
        !!route &&
        !quoteExpired &&
        fromToken.external &&
        !crossChain &&
        fromChain === chain.id &&
        !isInsufficientBalance,
    },
  });

  const routed = !!fromToken?.external && (crossChain || fromChain !== chain.id);

  const {
    data: routedSwap,
    error: routedError,
    isPending: isSimulatingRouted,
    // eslint-disable-next-line @tanstack/query/exhaustive-deps -- the trace only observes the query
  } = useQuery({
    queryKey: ["lifi", "route", "calls", account, fromChain, fromToken, route, settingUp],
    queryFn: async () => {
      if (!account || !fromToken || !route?.to) throw new Error("implementation error");
      const span = traceRef.current?.isRecording()
        ? startInactiveSpan({ name: "swap.estimate", op: "swap.estimate", parentSpan: traceRef.current })
        : undefined;
      try {
        const calls = routeCalls(
          route,
          route.spend.token === zeroAddress
            ? maxUint256
            : await readContract(exaConfig, {
                address: route.spend.token,
                chainId: fromChain,
                abi: erc20Abi,
                functionName: "allowance",
                args: [account, getAddress(route.estimate.approvalAddress)],
              }),
        );
        const estimated = {
          calls,
          spend: route.spend,
          ...(await estimateCalls(exaConfig, fromChain, calls, route.spend)),
        };
        span?.setStatus({ code: 1 });
        return estimated;
      } catch (error: unknown) {
        span?.setStatus({ code: 2, message: "internal_error" });
        throw error;
      } finally {
        span?.end();
      }
    },
    enabled: () =>
      enableSimulations &&
      routed &&
      !!account &&
      !!route &&
      !settingUp &&
      !isInsufficientBalance &&
      Date.now() < routeUpdatedAt + quoteValidity,
    retry: false,
    meta: { dropError: () => true },
  });

  const proposalCalls = useMemo(() => {
    if (fromToken?.external !== false || !swapPropose) return;
    const { address, abi, functionName, args } = swapPropose;
    return [{ to: address, data: encodeFunctionData({ abi, functionName, args }) }];
  }, [fromToken?.external, swapPropose]);
  const proposalSpend = useMemo(() => {
    if (fromToken?.external !== false) return;
    const deposit = findDeposit(fromToken.token);
    return deposit && { amount: 0n, token: deposit.market };
  }, [findDeposit, fromToken]);
  const {
    data: proposalEstimate,
    error: proposalEstimateError,
    isLoading: isEstimatingProposal,
    // eslint-disable-next-line @tanstack/query/exhaustive-deps -- the trace only observes the query
  } = useQuery({
    queryKey: ["estimateCalls", fromChain, proposalCalls, proposalSpend],
    queryFn: async ({ queryKey }) => {
      if (!proposalCalls) throw new Error("no proposal calls");
      const started = timestampInSeconds();
      try {
        const estimated = await estimateCalls(exaConfig, fromChain, proposalCalls, proposalSpend);
        step("swap.estimate", queryKey, started);
        return estimated;
      } catch (error: unknown) {
        step("swap.estimate", queryKey, started, error);
        throw error;
      }
    },
    enabled: enableSimulations && fromChain !== chain.id && !!proposalCalls,
    refetchInterval: ({ state }) => (state.error || state.data?.shortfall ? quoteValidity / 3 : false),
    retry: false,
    meta: { dropError: () => true },
  });
  const estimate = routed ? routedSwap : fromChain === chain.id ? undefined : proposalEstimate;

  const prepareError = fromToken?.external
    ? routed
      ? routedError
      : externalSwapError
    : (swapExecuteProposalError ?? proposalEstimateError);
  const undeployed =
    settingUp ||
    (prepareError instanceof BaseError && !!prepareError.walk((cause) => cause instanceof AccountNotDeployedError));
  const wrapped = !!route && "wrapped" in route && route.wrapped === true;
  const { data: dust } = useReadContract({
    address: wrapped && route.spend.token !== zeroAddress ? route.spend.token : undefined,
    chainId: fromChain,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: route?.to ? [route.to] : undefined,
    query: { enabled: wrapped, refetchInterval: quoteValidity / 3 },
  });
  const stalled = !!prepareError && wrapped && !!dust && dust > 0n;
  const insufficientCollateral =
    !!prepareError && insufficientAccountLiquidity.test(revertReason(prepareError, { fallback: "message" }));
  const overdrawn =
    !!prepareError && !fromToken?.external && revertReason(prepareError, { withArguments: true }) === "Panic(17)";

  const [verified, setVerified] = useState<typeof prepareError>(null);
  const isSimulating = fromToken?.external
    ? routed
      ? isSimulatingRouted
      : isSimulatingExternalSwap
    : (isSimulatingSwap && !queued) || isEstimatingProposal || (overdrawn && verified !== prepareError);

  useEffect(() => {
    if (!overdrawn && !insufficientCollateral) return;
    let current = true;
    queryClient
      .invalidateQueries({ queryKey: fromMarketsKey })
      .then(() => {
        if (current) setVerified(prepareError);
      })
      .catch(reportError);
    return () => {
      current = false;
    };
  }, [insufficientCollateral, overdrawn, prepareError]); // eslint-disable-line @eslint-react/exhaustive-deps -- query key changes every render
  const expired = useEffectEvent(() => !!route && Date.now() >= routeUpdatedAt + quoteValidity);
  useEffect(() => {
    if (!prepareError || queued || insufficientCollateral || undeployed) return;
    if (expired()) return;
    if (overdrawn && (verified !== prepareError || isInsufficientBalance)) return;
    withActiveSpan(traceRef.current ?? null, () => reportError(prepareError, { level: "warning" }));
    if (!tool || stalled || prepareError === proposalEstimateError) return;
    updateSwap((old) => ({
      ...old,
      denied: old.denied.includes(tool) ? old.denied : [...old.denied, tool].slice(0, 3),
    }));
  }, [
    insufficientCollateral,
    isInsufficientBalance,
    overdrawn,
    prepareError,
    proposalEstimateError,
    queued,
    stalled,
    tool,
    undeployed,
    verified,
  ]);
  const rerouting = denied.length > 0 && !route && isRouteFetching;
  const transient =
    !!routeError &&
    classify(routeError) === "quote" &&
    (route ? routeErroredAt < routeUpdatedAt + quoteValidity : routeErrors < 3);
  const failure = queued
    ? "queued"
    : undeployed
      ? "account"
      : routeError && !transient
        ? classify(routeError)
        : prepareError
          ? (overdrawn || insufficientCollateral) && isInsufficientBalance
            ? "balance"
            : insufficientCollateral
              ? "collateral"
              : prepareError === proposalEstimateError
                ? "estimate"
                : stalled || (tool && denied.length < 3 && !denied.includes(tool))
                  ? undefined
                  : "route"
          : undefined;

  const nativeToken = lifiChains?.find((item) => item.id === fromChain)?.nativeToken;
  const fromNetworkName = lifiChains?.find((item) => item.id === fromChain)?.name;
  const networkName = lifiChains?.find((item) => item.id === toChain)?.name;
  const sponsored = fromChain === chain.id;
  const networkCost = sponsored ? 0n : nativeToken ? estimate?.cost : undefined;
  const networkFeeUSD = sponsored
    ? 0
    : networkCost !== undefined && nativeToken
      ? Number(formatUnits(networkCost, nativeToken.decimals)) * Number(nativeToken.priceUSD)
      : undefined;
  const deficit = estimate?.shortfall;
  const reducible =
    !!deficit &&
    !!fromToken?.external &&
    (deficit.native
      ? fromToken.token.address === zeroAddress
      : deficit.token.address.toLowerCase() === fromToken.token.address.toLowerCase()) &&
    deficit.amount < available;
  if (reducible) reserve(deficit.amount);
  const insufficientGas = !!deficit;
  const severe = (!!failure && failure !== "account") || insufficientGas;
  const { sendCalls, ownerSent } = useSend(fromChain, { spend: routed ? routedSwap?.spend : proposalSpend });

  const duration =
    route &&
    (fromToken?.external
      ? route.estimate.executionDuration
      : proposalDelay === undefined
        ? undefined
        : route.estimate.executionDuration + Number(proposalDelay));

  const resultRef = useRef<{
    duration?: number;
    fromAmount: bigint;
    fromToken?: Token;
    networkFeeUSD?: number;
    ownerPays?: boolean;
    toAmount: bigint;
    tool: string;
    toToken?: Token;
  }>({ fromAmount: 0n, toAmount: 0n, tool: "" });
  const {
    mutate: swap,
    data: receipt,
    isPending: isSwapping,
    isSuccess: isSwapSuccess,
    error: writeContractError,
    reset: resetSwap,
  } = useSingleMutation({
    mutationFn() {
      if (!route) throw new Error("no route");
      const root = traceRef.current;
      stageRef.current = "sending";
      root?.setAttribute("swap.quote.age", Date.now() - routeUpdatedAt);
      const calls = (() => {
        if (!fromToken?.external) {
          if (!proposalCalls) throw new Error("no swap proposal simulation");
          return proposalCalls;
        }
        if (!routed) {
          if (!externalSwap) throw new Error("no external swap simulation");
          const { address, abi, functionName, args } = externalSwap.request;
          return [{ to: address, data: encodeFunctionData({ abi, functionName, args }) }];
        }
        if (!routedSwap) throw new Error("no routed swap simulation");
        return routedSwap.calls;
      })();
      return sendCalls(calls, {
        parent: root,
        onSent: (bundle) => {
          const { toAmount: amount, toToken: received, tool: used, duration: arrival } = resultRef.current;
          if (!account || !crossChain || !received) return;
          track(
            account,
            {
              amount,
              bundle,
              duration: arrival,
              fromChain,
              id: bundleId(bundle),
              manager,
              toChain,
              tool: used || undefined,
              toToken: received,
            },
            { trace: root && { parent: spanToTraceHeader(root), start: Date.now() } },
          );
        },
        onFailure: (bundle) => fail(account, bundleId(bundle)),
      });
    },
    onMutate() {
      resultRef.current = {
        duration,
        fromAmount,
        fromToken: fromToken?.token,
        networkFeeUSD,
        ownerPays: estimate?.owner,
        toAmount,
        toToken: toToken?.token,
        tool,
      };
      updateSwap((old) => ({ ...old, enableSimulations: false }));
    },
    onSuccess() {
      queryClient.invalidateQueries({ queryKey: ["lifi", "balances"] }).catch(reportError);
      for (const id of new Set([fromChain, toChain])) {
        queryClient.invalidateQueries({ queryKey: networkOptions(account, id).queryKey }).catch(reportError);
      }
      updateSwap((old) => ({ ...old, fromAmount: 0n, toAmount: 0n, whole: false }));
      stageRef.current = "sent";
      traceRef.current?.setAttribute("swap.failure", undefined);
      if (!mountedRef.current) traceRef.current?.setAttribute("swap.state", "processing").setStatus({ code: 1 }).end();
    },
    onSettled() {
      queryClient.removeQueries({ queryKey: ["lifi", "route"] });
      updateSwap((old) => ({ ...old, enableSimulations: true }));
    },
    onError(error) {
      const { authKnown, passkeyCancelled, walletRejected, bundleCancelled } = withActiveSpan(
        traceRef.current ?? null,
        () => reportError(error),
      );
      stageRef.current = authKnown
        ? passkeyCancelled || walletRejected || bundleCancelled
          ? "cancelled"
          : "unauthenticated"
        : undefined;
      traceRef.current
        ?.setAttribute("swap.failure", authKnown ? "signature" : "send")
        .setStatus({ code: 2, message: stageRef.current ?? "internal_error" });
      if (!authKnown || !mountedRef.current) traceRef.current?.end();
      if (authKnown) resetSwap();
    },
  });

  const proposal = useMemo(
    () => receipt && account && decodeProposal(receipt, account, manager),
    [receipt, account, manager],
  );
  const { data: execution } = useQuery(
    executionOptions(fromChain, account, proposal?.proposalManager, proposal?.nonce, proposal?.since),
  );
  const executionHash = execution?.executed ? execution.hash : undefined;
  const { data: routeStatus } = useQuery(
    statusOptions(
      routed || crossChain ? (proposal ? executionHash : receipt?.transactionHash) : undefined,
      toChain,
      tool || resultRef.current.tool || undefined,
      fromChain,
      resultRef.current.duration,
    ),
  );
  const delivered = !crossChain || routeStatus?.status === "DONE";
  const undelivered =
    crossChain &&
    (execution?.executed === false || routeStatus?.status === "FAILED" || routeStatus?.substatus === "REFUNDED"); // cspell:ignore substatus
  useEffect(() => {
    if (!executionHash && routeStatus?.status !== "DONE") return;
    queryClient.invalidateQueries({ queryKey: ["lifi", "balances"] }).catch(reportError);
    for (const id of new Set([fromChain, toChain])) {
      queryClient.invalidateQueries({ queryKey: networkOptions(account, id).queryKey }).catch(reportError);
    }
  }, [executionHash, routeStatus?.status]); // eslint-disable-line @eslint-react/exhaustive-deps -- query key changes every render
  useEffect(() => {
    if (isSwapping || isSwapSuccess || !traceRef.current?.isRecording()) return;
    traceRef.current.setAttributes({
      "swap.mode": stocks ? "stocks" : "crypto",
      "swap.operation": crossChain ? "bridge" : "swap",
      "swap.source": fromToken?.external ? "wallet" : "deposit",
      "swap.provider": tool || undefined,
      "swap.from": fromChain,
      "swap.to": toChain,
      "swap.asset": fromToken?.token.symbol,
      "swap.receive": toToken?.token.symbol,
    });
  }, [isSwapping, isSwapSuccess, stocks, crossChain, fromToken, tool, fromChain, toChain, toToken]);
  useEffect(() => {
    if (!proposal || executionRef.current?.isRecording() || !traceRef.current?.isRecording()) return;
    executionRef.current = startInactiveSpan({
      name: "proposal.execution",
      op: "proposal.execution",
      parentSpan: traceRef.current,
      attributes: { "proposal.type": ProposalType[proposal.proposalType]?.toLowerCase() },
    });
  }, [proposal]);
  useEffect(() => {
    const root = traceRef.current;
    if (!isSwapSuccess || !root?.isRecording()) return;
    if (execution && executionRef.current?.isRecording()) {
      executionRef.current.setStatus(execution.executed ? { code: 1 } : { code: 2, message: "internal_error" }).end();
    }
    if (execution?.executed === false || undelivered) {
      root
        .setAttributes({
          "swap.failure": execution?.executed === false ? "execution" : "delivery",
          "swap.state": routeStatus?.substatus,
        })
        .setStatus({ code: 2, message: "internal_error" })
        .end();
      return;
    }
    if ((proposal && !execution) || !delivered) return;
    root.setAttribute("swap.state", routeStatus?.substatus).setStatus({ code: 1 }).end();
  }, [isSwapSuccess, execution, proposal, delivered, undelivered, routeStatus?.substatus]);

  const projectedHealth = useMemo(() => {
    if (!fromMarkets || !fromToken || fromToken.external || fromAmount === 0n) return;
    const fromMarket = getSwapAddress(fromToken);
    if (!fromMarket) return;
    return healthFactor(
      fromMarkets.map((item) =>
        item.market === fromMarket
          ? { ...item, floatingDepositAssets: max(0n, item.floatingDepositAssets - fromAmount) }
          : item,
      ),
      Number(timestamp),
    );
  }, [fromAmount, fromMarkets, fromToken, getSwapAddress, timestamp]);
  const caution = projectedHealth !== undefined && projectedHealth < liquidationCaution;
  const danger = projectedHealth !== undefined && projectedHealth < liquidationRisk;

  const shortfall = deficit
    ? t(
        deficit.native
          ? "You need ~{{amount}} {{symbol}} on {{network}} for network fees."
          : "Keep ~{{amount}} {{symbol}} for network fees.",
        {
          amount: format(deficit.amount, deficit.token, language),
          symbol: deficit.token.symbol,
          network: fromNetworkName ?? String(fromChain),
        },
      )
    : undefined;
  const kept =
    gasReserve > 0n && fromToken
      ? t("MAX keeps ~{{amount}} {{symbol}} for network fees.", {
          amount: display(gasReserve, fromToken.token.decimals, language),
          symbol: fromToken.token.symbol,
        })
      : undefined;

  const showWarning = !failure && fromToken && !fromToken.external && fromAmount > 0n && (caution || danger);
  const disabled =
    !route ||
    networkCost === undefined ||
    quoteExpired ||
    isSimulating ||
    rerouting ||
    stalled ||
    !!failure ||
    isInsufficientBalance ||
    insufficientGas;
  const buttonLabel = useMemo(() => {
    if (failure === "account") return t("Setting up your account");
    if (isInsufficientBalance) return t("Insufficient balance");
    if (insufficientGas) return t("Not enough for network fees");
    if (quoteExpired || (route ? isSimulating : !failure && (isRouteFetching || transient))) return t("Please wait...");
    if (failure) return t("Cannot proceed");
    if (fromToken && toToken) {
      return t("Swap {{from}} for {{to}}", { from: fromToken.token.symbol, to: toToken.token.symbol });
    }
    return t("Swap");
  }, [
    isRouteFetching,
    transient,
    isSimulating,
    quoteExpired,
    route,
    isInsufficientBalance,
    insufficientGas,
    failure,
    fromToken,
    toToken,
    t,
  ]);

  const leave = useEffectEvent(() => {
    const root = traceRef.current;
    if (!root?.isRecording() || stageRef.current === "sending") return;
    if (stageRef.current === "sent") {
      if (executionRef.current?.isRecording()) executionRef.current.setStatus({ code: 2, message: "cancelled" }).end();
      root.setAttribute("swap.state", "processing").setStatus({ code: 1 }).end();
      return;
    }
    const reason =
      unavailable && kycError
        ? "unavailable"
        : processing || failed || unverified || unavailable
          ? "kyc"
          : empty
            ? "empty"
            : balancesUnavailable || chainsUnavailable
              ? "unavailable"
              : (failure ?? (isInsufficientBalance ? "balance" : insufficientGas ? "gas" : undefined));
    if (reason) root.setAttribute("swap.failure", reason);
    root
      .setStatus({
        code: 2,
        message:
          reason === undefined
            ? stageRef.current === "unauthenticated"
              ? "unauthenticated"
              : "cancelled"
            : reason === "quote" || reason === "estimate" || reason === "unavailable"
              ? "internal_error"
              : "failed_precondition",
      })
      .end();
  });

  const focused = useIsFocused();
  useCover(focused && (isSwapping || isSwapSuccess || !!writeContractError));
  if (!isSwapping && !isSwapSuccess && !writeContractError)
    return (
      <SafeView className="size-full bg-background" keyboard>
        <View className="p-4 flex-row gap-3 pb-4 justify-between items-center">
          <IconButton
            icon={ArrowLeft}
            aria-label={t("Back")}
            onBack={() => {
              if (router.canGoBack()) {
                router.back();
              } else {
                router.dismissTo("/(main)/(home)/defi");
              }
            }}
          />
          <Text emphasized subHeadline>
            {t("Swaps")}
          </Text>
          <IconButton
            icon={CircleHelp}
            aria-label={t("Help")}
            onPress={() => {
              presentArticle("11757863").catch(reportError);
            }}
          />
        </View>
        {chain.id === base.id && !isKYCFetched ? (
          <View className="flex-1 justify-center items-center p-4">
            <Spinner size="lg" className="text-link" />
          </View>
        ) : processing ? (
          <View className="flex-1 justify-center items-center gap-2 p-4">
            <IdCard size={48} className="text-link" />
            <Text emphasized className="text-center" headline>
              {t("Verification in review")}
            </Text>
            <Text className="text-muted text-center" footnote>
              {t("Your identity verification is under review. We'll let you know once it's been processed.")}
            </Text>
          </View>
        ) : failed ? (
          <View className="flex-1 justify-center items-center gap-2 p-4">
            <IdCard size={48} className="text-link" />
            <Text emphasized className="text-center" headline>
              {t("We couldn’t verify your identity")}
            </Text>
            <Text className="text-muted text-center" footnote>
              {t("This may be due to missing or incorrect information. Please contact support to resolve it.")}
            </Text>
            <Button
              className="mt-4"
              onPress={() => {
                present().catch(reportError);
              }}
            >
              <Button.Label>{t("Contact support")}</Button.Label>
            </Button>
          </View>
        ) : unavailable ? (
          <View className="flex-1 justify-center items-center gap-2 p-4">
            <TriangleAlert size={48} className="text-muted" />
            <Text emphasized className="text-center" headline>
              {t("An error occurred. Please try again later.")}
            </Text>
            <Button
              className="mt-4"
              loading={isKYCFetching}
              disabled={isKYCFetching}
              onPress={() => {
                refetchKYC().catch(reportError);
              }}
            >
              <Button.Label>{t("Retry")}</Button.Label>
            </Button>
          </View>
        ) : unverified ? (
          <View className="flex-1 justify-center items-center gap-2 p-4">
            <IdCard size={48} className="text-link" />
            <Text emphasized className="text-center" headline>
              {t("Verify your identity")}
            </Text>
            <Text className="text-muted text-center" footnote>
              {t("Complete identity verification to start swapping.")}
            </Text>
            <Button
              className="mt-4"
              loading={beginKYC.isPending}
              disabled={beginKYC.isPending}
              onPress={() => {
                beginKYC.mutate(undefined, {
                  onSuccess(result) {
                    if (result.status === "complete") router.dismissTo("/(main)/(home)");
                    else if (result.status === "blocked") router.push("/(main)/getting-started");
                  },
                  onError(error) {
                    if (error instanceof APIError && error.text === "failed") {
                      refetchKYC().catch(reportError);
                      return;
                    }
                    errorToast(error, t("Error verifying identity"), { duration: 1000 });
                    reportError(error);
                  },
                });
              }}
            >
              <Button.Label>{t("Begin verifying")}</Button.Label>
            </Button>
          </View>
        ) : balancesUnavailable || chainsUnavailable ? (
          <View className="flex-1 justify-center items-center gap-2 p-4">
            <TriangleAlert size={48} className="text-muted" />
            <Text emphasized className="text-center" headline>
              {t("An error occurred. Please try again later.")}
            </Text>
            <Button
              className="mt-4"
              loading={isBalancesFetching || isChainsFetching}
              disabled={isBalancesFetching || isChainsFetching}
              onPress={() => {
                (balancesUnavailable ? refetchBalances() : refetchChains()).catch(reportError);
              }}
            >
              <Button.Label>{t("Retry")}</Button.Label>
            </Button>
          </View>
        ) : empty ? (
          <View className="flex-1 justify-center items-center gap-2 p-4">
            <TriangleAlert size={48} className="text-muted" />
            <Text emphasized className="text-center" headline>
              {t("Nothing to swap yet")}
            </Text>
            <Text className="text-muted text-center" footnote>
              {t("Deposit assets to start swapping.")}
            </Text>
          </View>
        ) : (
          <>
            {tabs && (
              <Tabs
                items={[
                  { key: "crypto", label: t("Crypto"), Icon: Coins },
                  {
                    key: "stocks",
                    label: t("Stocks"),
                    Icon: ChartNoAxesCombined,
                    badge: !stocksTabSeen && (
                      <Text className="rounded-sm px-1 py-0.5 font-semibold text-accent-foreground bg-accent" caption2>
                        {t("NEW")}
                      </Text>
                    ),
                  },
                ]}
                value={stocks ? "stocks" : "crypto"}
                onChange={changeMode}
              />
            )}
            <ScrollView
              ref={swapsScrollReference}
              showsVerticalScrollIndicator={false}
              keyboardDismissMode="on-drag"
              keyboardShouldPersistTaps="handled"
              className="flex-1"
            >
              <View className="p-4">
                <View className="pb-2 gap-5">
                  <MarketClosedBanner
                    open={
                      [fromToken, toToken].some((side) => !!side && isStock(allowlists, side.token)) && !marketOpen()
                    }
                  />
                  <AnimatedView layout={LinearTransition} className="gap-5">
                    <View>
                      {(["from", "to"] as const).map((type) => {
                        const paying = type === "from";
                        const tokenData = paying ? fromToken : toToken;
                        return (
                          <React.Fragment key={type}>
                            {!paying && (
                              <View className="flex-row pt-3 justify-center items-center z-1">
                                <Pressable
                                  className={cn(
                                    "flex-row absolute w-12 h-12 rounded-full border-4 border-background justify-center items-center active:opacity-85",
                                    locked ? "bg-surface-secondary" : "bg-accent-soft",
                                  )}
                                  role="button"
                                  aria-label={t("Switch tokens")}
                                  aria-disabled={locked}
                                  disabled={locked}
                                  onPress={() => {
                                    selectionAsync().catch(reportError);
                                    if (debounceRef.current) clearTimeout(debounceRef.current);
                                    typedRef.current = undefined;
                                    setAcknowledged(false);
                                    setFlips((count) => count + 1);
                                    updateSwap((old) => ({
                                      ...old,
                                      fromAmount: 0n,
                                      toAmount: 0n,
                                      whole: false,
                                      denied: [],
                                      fromToken: old.toToken,
                                      toToken: old.fromToken,
                                      mode: undefined,
                                    }));
                                  }}
                                >
                                  <ArrowDownUp
                                    size={20}
                                    className={locked ? "text-subtle" : "text-accent-soft-foreground"}
                                  />
                                </Pressable>
                              </View>
                            )}
                            <TokenInput
                              key={String(tokenData?.external)}
                              label={t(paying ? "You pay" : "You receive")}
                              token={tokenData?.token}
                              amount={paying ? fromAmount : toAmount}
                              balance={
                                getBalance(tokenData) +
                                (!paying && tokenData?.external && toChain !== chain.id
                                  ? (findDeposit(tokenData.token)?.floatingDepositAssets ?? 0n)
                                  : 0n)
                              }
                              disabled={!paying || !tokenData}
                              isLoading={isLifiLoading || !tokenData || isRouteLoading}
                              isActive={paying}
                              isDanger={paying && showWarning}
                              max={paying && whole}
                              onTokenSelect={() => {
                                updateSwap((old) => ({ ...old, tokenSelectionType: type, tokenModalOpen: true }));
                                setAcknowledged(false);
                              }}
                              onFocus={() => {
                                setAcknowledged(false);
                              }}
                              onChange={
                                paying
                                  ? (value: bigint) => {
                                      handleAmountChange(value);
                                      setAcknowledged(false);
                                    }
                                  : undefined
                              }
                              onUseMax={paying ? maximize : undefined}
                              usdValue={quotedUSD(route?.estimate, type)}
                            />
                          </React.Fragment>
                        );
                      })}
                    </View>
                    {priced && (
                      <PriceSummary
                        key={`${priced.token.chainId}:${priced.token.address}`}
                        token={priced.token}
                        onPress={() => {
                          Keyboard.dismiss();
                          router.push({
                            pathname: "/asset",
                            params: {
                              chainId: String(priced.token.chainId),
                              address: priced.token.address,
                              market: priced.external
                                ? undefined
                                : networkMarkets
                                    .get(priced.token.chainId as number)
                                    ?.find(({ asset }) => asset === priced.token.address)?.market,
                            },
                          });
                        }}
                      />
                    )}
                    {fromToken && toToken && route && (
                      <SwapDetails
                        exchange={tool}
                        fee={route.estimate.feeCosts?.reduce((sum, { percentage }) => sum + Number(percentage), 0)}
                        slippage={crossChain || routed ? BigInt(bridgeSlippage * 1000) : SLIPPAGE_PERCENT}
                        exchangeRate={getExchangeRate(fromToken.token, toToken.token, fromAmount, toAmount)}
                        fromToken={fromToken.token}
                        toToken={toToken.token}
                        networkFeeUSD={networkFeeUSD}
                        ownerPays={estimate?.owner}
                        duration={
                          crossChain || !fromToken.external
                            ? (duration ?? (isInsufficientBalance ? undefined : null))
                            : undefined
                        }
                      />
                    )}
                    <Text caption2 className="text-subtle">
                      <Trans
                        i18nKey="Swaps are provided via <provider>LI.FI</provider> on decentralized networks. Some assets may not be available in every country, so please check your local regulations before swapping."
                        components={{
                          provider: (
                            <Text
                              role="link"
                              className="text-subtle underline"
                              caption2
                              onPress={() => {
                                Keyboard.dismiss();
                                openBrowser(`https://li.fi/`).catch(reportError);
                              }}
                            />
                          ),
                        }}
                      />
                    </Text>
                  </AnimatedView>
                </View>
              </View>
            </ScrollView>
            <View className="p-4 gap-2">
              {(!!failure || insufficientGas || rerouting || transient || !!kept) && (
                <View
                  className={cn(
                    "flex-row gap-4 items-center rounded-xl px-4 py-2",
                    severe ? "bg-danger-soft" : "bg-info-soft",
                  )}
                >
                  {severe ? <OctagonX size={16} className="text-danger" /> : <Info size={16} className="text-info" />}
                  <Text caption2 className={cn("flex-1", severe ? "text-danger" : "text-info")}>
                    {failure === "collateral"
                      ? t("This swap would leave your collateral below what your debt requires. Try a smaller amount.")
                      : failure === "route"
                        ? t("No route available for this swap. Try a different asset or network.")
                        : failure === "liquidity"
                          ? t("Not enough liquidity for this amount currently. Try a different amount.")
                          : failure === "account"
                            ? t(
                                "Your account on {{network}} is being set up automatically. Your funds are safe, and you can swap them as soon as setup ends.",
                                { network: alchemyChains.get(fromChain)?.name ?? fromNetworkName ?? String(fromChain) },
                              )
                            : failure === "queued"
                              ? t("You have a pending request. Wait for it to be processed before swapping again.")
                              : failure === "balance"
                                ? t("Your balance changed. Check the amount and try again.")
                                : failure
                                  ? t("We can’t get a quote right now. Try again in a moment.")
                                  : (shortfall ??
                                    (rerouting
                                      ? t("Trying another route...")
                                      : transient
                                        ? t("Retrying quote...")
                                        : kept))}
                  </Text>
                  {!failure && reducible && !gasReserve && (
                    <Pressable role="button" hitSlop={16} onPress={maximize}>
                      <Text caption2 emphasized className="text-danger">
                        {t("Use max")}
                      </Text>
                    </Pressable>
                  )}
                </View>
              )}
              {impact >= 0.02 && (
                <View className="flex-row gap-2 items-center">
                  <TriangleAlert size={16} className="text-warning" />
                  <Text caption className="text-warning flex-1">
                    {t("High price impact: you receive {{percent}}% less value than you pay.", {
                      percent: (impact * 100).toFixed(1),
                    })}
                  </Text>
                </View>
              )}
              {showWarning && (
                <View className="gap-5">
                  <Separator className={danger ? "border-danger" : "border-border"} />
                  <View className="gap-3">
                    {danger ? (
                      <View className="flex-row gap-2 items-start">
                        <TriangleAlert size={16} className="text-danger" />
                        <Text caption className="text-danger flex-1">
                          {t("Swapping this much of your collateral could instantly trigger liquidation.")}
                        </Text>
                      </View>
                    ) : null}
                    <Pressable
                      className="flex-row gap-2 items-center"
                      onPress={() => {
                        setAcknowledged(!acknowledged);
                      }}
                    >
                      <Checkbox danger={danger} checked={acknowledged} />
                      <Text caption className={cn("flex-1", danger ? "text-danger" : "text-muted")}>
                        {t("I acknowledge the risks of swapping this much of my collateral assets.")}
                      </Text>
                    </Pressable>
                  </View>
                  <Separator className="border-border" />
                </View>
              )}
              <Button
                variant={caution && acknowledged ? "danger-soft" : "primary"}
                disabled={disabled || (caution && !acknowledged)}
                loading={isSimulating && !!route && !isInsufficientBalance && !undeployed}
                onPress={() => {
                  swap();
                }}
              >
                <Button.Label>{buttonLabel}</Button.Label>
              </Button>
              {failure === "account" && account && (
                <Button
                  variant="ghost"
                  onPress={() => {
                    newMessage(deploymentMessage(t, account, fromChain)).catch(reportError);
                  }}
                >
                  <Button.Label>{t("Contact support")}</Button.Label>
                </Button>
              )}
            </View>
            <TokenSelectModal
              key={tokenSelectionType}
              withBalanceOnly={tokenSelectionType === "from"}
              open={tokenModalOpen}
              tokens={selectableTokens}
              networks={tokenSelectionType === "to" && stocks ? undefined : networks}
              onStocks={
                tokenSelectionType === "to" && tabs && !stocks
                  ? () => {
                      changeMode("stocks");
                    }
                  : undefined
              }
              selected={tokenSelectionType === "from" ? fromToken : toToken}
              onSelect={handleTokenSelect}
              onClose={() => updateSwap((old) => ({ ...old, tokenModalOpen: false }))}
              isLoading={isLifiLoading || (tokenSelectionType === "to" && !toToken)}
              title={
                tokenSelectionType === "from"
                  ? t("Select token to pay")
                  : stocks
                    ? t("Select stock to receive")
                    : t("Select token to receive")
              }
            />
          </>
        )}
      </SafeView>
    );
  {
    const { fromAmount: resultFromAmount, fromToken: paid } = resultRef.current;
    const settled =
      routeStatus && "receiving" in routeStatus ? (routeStatus.receiving as ExtendedTransactionInfo) : undefined;
    const received = settled?.token && settled.amount ? settled.token : resultRef.current.toToken;
    if (!paid || !received) return null;
    const resultToAmount = settled?.token && settled.amount ? BigInt(settled.amount) : resultRef.current.toAmount;
    const properties = {
      fromUsdAmount: Number(formatUnits((resultFromAmount * parseAmount(paid.priceUSD, 18)) / WAD, paid.decimals)),
      fromAmount: resultFromAmount,
      fromToken: paid,
      toUsdAmount: Number(formatUnits((resultToAmount * parseAmount(received.priceUSD, 18)) / WAD, received.decimals)),
      toAmount: resultToAmount,
      toToken: received,
    };
    if (isSwapping || (isSwapSuccess && !delivered && !undelivered))
      return (
        <Pending
          {...properties}
          network={crossChain ? networkName : undefined}
          duration={resultRef.current.duration}
          onClose={() => {
            onClose();
          }}
        />
      );
    if (isSwapSuccess && !undelivered)
      return (
        <Success
          {...properties}
          chainId={fromChain}
          completed={!!fromToken?.external || crossChain}
          fee={
            ownerSent
              ? t("Paid by your wallet")
              : resultRef.current.ownerPays
                ? "—"
                : resultRef.current.networkFeeUSD
                  ? `$${resultRef.current.networkFeeUSD.toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                  : undefined
          }
          hash={executionHash ?? receipt?.transactionHash}
          onClose={() => {
            onClose();
          }}
        />
      );
    return (
      <Failure
        {...properties}
        onClose={() => {
          onClose();
        }}
      />
    );
  }
}

function onClose() {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.dismissTo("/(main)/(home)");
  }
}

export function sameToken(token: Token, other?: Token) {
  return !!other && token.chainId === other.chainId && token.address === other.address;
}

function getExchangeRate(fromToken: Token, toToken: Token, fromAmount: bigint, toAmount: bigint) {
  return Number(formatUnits(toAmount, toToken.decimals)) / Number(formatUnits(fromAmount, fromToken.decimals));
}

function updateSwap(updater: (old: Swap) => Swap) {
  queryClient.setQueryData<Swap>(["swap"], (old) => {
    const next = updater(old ?? defaultSwap);
    return next.toToken && nativeOutput(next.fromToken, next.toToken.token) ? { ...next, toToken: undefined } : next;
  });
}

function nativeOutput(from: Swap["fromToken"], to: Token) {
  return from?.external === false && to.chainId === from.token.chainId && to.address === zeroAddress;
}

export const swapsScrollReference: RefObject<null | React.ComponentRef<typeof ScrollView>> = { current: null };

function quotedUSD(estimate: Estimate | undefined, type: "from" | "to") {
  const quoted = type === "from" ? estimate?.fromAmountUSD : estimate?.toAmountUSD;
  return quoted === undefined ? undefined : Number(quoted) || undefined;
}
