import React, { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, type RefObject } from "react";
import { Trans, useTranslation } from "react-i18next";
import { Pressable, ScrollView, View } from "react-native";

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
import ProposalType from "@exactly/common/proposal-type";
import revertReason from "@exactly/common/revert-reason";
import { Address } from "@exactly/common/validation";
import { healthFactor, max, WAD } from "@exactly/lib";

import Pair from "./pair";
import TokenSelectModal from "./selector-modal";
import SwapDetails from "./swap-details";
import SwapPage, { SwapGate } from "./swap-page";
import SwapStatus from "./swap-status";
import { ChevronRight } from "../../generated/icons/chevron-right";
import { IdCard } from "../../generated/icons/id-card";
import { ReceiptText } from "../../generated/icons/receipt-text";
import { Repeat } from "../../generated/icons/repeat";
import { TriangleAlert } from "../../generated/icons/triangle-alert";
import { estimateCalls } from "../../utils/account-client";
import decodeProposal from "../../utils/decode-proposal";
import deployedOptions, { deploymentMessage, stakedOptions } from "../../utils/deployed-options";
import errorToast from "../../utils/error-toast";
import estimateArrival from "../../utils/estimate";
import executionOptions from "../../utils/execution-options";
import { newMessage, present } from "../../utils/intercom";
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
  marketTokens,
  quoteValidity,
  restrictedCountries,
  routeCalls,
  statusOptions,
} from "../../utils/lifi";
import networkOptions from "../../utils/network-options";
import openBrowser from "../../utils/open-browser";
import parseAmount from "../../utils/parse-amount";
import plainAmount from "../../utils/plain-amount";
import { display, format, trim } from "../../utils/precision";
import queryClient, { APIError } from "../../utils/query-client";
import reportError from "../../utils/report-error";
import usd from "../../utils/usd";
import useAccount from "../../utils/use-account";
import useAllowlists, { chains as allowedChains } from "../../utils/use-allowlists";
import useBack from "../../utils/use-back";
import useBeginKYC from "../../utils/use-begin-kyc";
import { bundleId, fail, track } from "../../utils/use-bridges";
import useCover from "../../utils/use-cover";
import useDeposits from "../../utils/use-deposits";
import useDesktop from "../../utils/use-desktop";
import useDraft from "../../utils/use-draft";
import useKYC from "../../utils/use-kyc";
import useMarketOpen from "../../utils/use-market-open";
import useMarkets from "../../utils/use-markets";
import usePortfolio, { type ProtocolAsset } from "../../utils/use-portfolio";
import useReserve from "../../utils/use-reserve";
import useSend from "../../utils/use-send";
import useSimulateProposal from "../../utils/use-simulate-proposal";
import useSingleMutation from "../../utils/use-single-mutation";
import exaConfig from "../../utils/wagmi/exa";
import useEstimateContractGas from "../../utils/wagmi/use-estimate-contract-gas";
import Lead, { Points } from "../desktop/lead";
import Checkbox from "../shared/checkbox";
import Chip from "../shared/chip";
import EmptyState from "../shared/empty-state";
import Footer from "../shared/footer";
import Header from "../shared/header";
import InfoSheet from "../shared/info-sheet";
import Keypad from "../shared/keypad";
import MarketClosedBanner from "../shared/market-closed-banner";
import SafeView from "../shared/safe-view";
import Spinner from "../shared/spinner";
import Button from "../shared/styled-button";
import Term from "../shared/term";
import Text from "../shared/text";
import TextButton from "../shared/text-button";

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
  const back = useBack();
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { address: account } = useAccount();
  const { data: deposits } = useDeposits();
  const { allAssets, externalAssets, crossChainAssets, isExternal, isBalancesPending } = usePortfolio({
    deposits,
  });
  const {
    error: balancesError,
    isFetching: isBalancesFetching,
    refetch: refetchBalances,
  } = useQuery(balancesOptions(account));
  const [detailsOpen, setDetailsOpen] = useState(false);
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
  const open = useMarketOpen();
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
    if (!receiving) clearInput();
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
  const [input, setInput] = useState(() =>
    fromToken && inputFromAmount > 0n ? formatUnits(inputFromAmount, fromToken.token.decimals) : "",
  );
  const settling = !whole && parseAmount(input, fromToken?.token.decimals ?? 18) !== inputFromAmount;
  function clearInput() {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    typedRef.current = undefined;
    setAcknowledged(false);
    setInput("");
  }
  function handleAmountChange(text: string) {
    const value = parseAmount(text, fromToken?.token.decimals ?? 18);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setInput(text);
    typedRef.current = value;
    if (whole) updateSwap((old) => ({ ...old, fromAmount: value, whole: false, denied: [] }));
    debounceRef.current = setTimeout(() => {
      typedRef.current = undefined;
      if (!fromToken) return;
      updateSwap((old) => ({ ...old, fromAmount: value, whole: false, denied: [] }));
    }, 300);
  }
  function maximize() {
    if (available === 0n) return;
    clearInput();
    reset();
    updateSwap((old) => ({ ...old, fromAmount: available, whole: true, denied: [] }));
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
    queryClient.invalidateQueries({ queryKey: ["conversions"] }).catch(reportError);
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
  const buttonLabel =
    failure === "account"
      ? t("Setting up your account")
      : fromToken && fromAmount > 0n && !isInsufficientBalance
        ? t("Swap {{amount}}", {
            amount: `${display(fromAmount, fromToken.token.decimals, language)} ${fromToken.token.symbol}`,
          })
        : t("Swap");
  const cost =
    (quotedUSD(route?.estimate, "from") ?? 0) *
      (route?.estimate.feeCosts?.reduce((sum, { percentage }) => sum + Number(percentage), 0) ?? 0) +
    (networkFeeUSD ?? 0);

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

  const desktop = useDesktop();
  const focused = useIsFocused();
  useCover(focused && (isSwapping || isSwapSuccess || !!writeContractError));
  if (!isSwapping && !isSwapSuccess && !writeContractError) {
    const gate =
      chain.id === base.id && !isKYCFetched ? (
        <View className="flex-1 justify-center items-center px-5 py-4">
          <Spinner size="lg" className="text-link" />
        </View>
      ) : processing ? (
        <View className="flex-1 justify-center items-center gap-2 px-5 py-4">
          <IdCard size={48} className="text-link" />
          <Text emphasized className="text-center" headline>
            {t("Verification in review")}
          </Text>
          <Text className="text-muted text-center" footnote>
            {t("Your identity verification is under review. We'll let you know once it's been processed.")}
          </Text>
        </View>
      ) : failed ? (
        <View className="flex-1 justify-center items-center gap-2 px-5 py-4">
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
        <View className="flex-1 justify-center items-center gap-2 px-5 py-4">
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
        <View className="flex-1 justify-center items-center gap-2 px-5 py-4">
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
                  if (result.status === "complete") router.dismissTo("/(main)/(tabs)");
                  else if (result.status === "blocked") router.navigate("/identity");
                },
                onError(error) {
                  if (error instanceof APIError && error.text === "failed") {
                    refetchKYC().catch(reportError);
                    return;
                  }
                  errorToast(error, t("Error verifying identity"));
                  reportError(error);
                },
              });
            }}
          >
            <Button.Label>{t("Begin verifying")}</Button.Label>
          </Button>
        </View>
      ) : balancesUnavailable || chainsUnavailable ? (
        <View className="flex-1 justify-center items-center gap-2 px-5 py-4">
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
        desktop ? (
          <Lead
            title={t("Nothing to swap yet")}
            description={t("Deposit assets to start swapping.")}
            aside={
              <Points
                items={[
                  {
                    icon: Repeat,
                    title: t("Between crypto and stocks"),
                    description: t("From your dollars to Bitcoin, Ethereum, NVIDIA or Tesla, in one step."),
                  },
                  {
                    icon: ReceiptText,
                    title: t("You see the cost first"),
                    description: t("The rate, the fee and what you receive, before you confirm."),
                  },
                ]}
              />
            }
          >
            <Button
              onPress={() => {
                router.navigate("/add-funds");
              }}
            >
              <Button.Label>{t("Deposit")}</Button.Label>
            </Button>
          </Lead>
        ) : (
          <EmptyState
            icon={Repeat}
            title={t("Nothing to swap yet")}
            description={t("Deposit assets to start swapping.")}
          >
            <Button
              onPress={() => {
                router.navigate("/add-funds");
              }}
            >
              <Button.Label>{t("Deposit")}</Button.Label>
            </Button>
          </EmptyState>
        )
      ) : null;
    const value =
      whole && fromToken ? formatUnits(trim(fromAmount, fromToken.token.decimals), fromToken.token.decimals) : input;
    const onFlip = locked
      ? undefined
      : () => {
          selectionAsync().catch(reportError);
          clearInput();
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
        };
    function select(side: "from" | "to") {
      updateSwap((old) => ({ ...old, tokenSelectionType: side, tokenModalOpen: true }));
      setAcknowledged(false);
    }
    function change(next: string) {
      setAcknowledged(false);
      handleAmountChange(next);
    }
    function portion(percent: number) {
      if (!fromToken) return;
      if (percent === 100) {
        maximize();
        return;
      }
      change(
        formatUnits(trim((available * BigInt(percent)) / 100n, fromToken.token.decimals), fromToken.token.decimals),
      );
    }
    const header = (
      <>
        {tabs && (
          <View role="tablist" className="flex-row gap-2">
            {(["crypto", "stocks"] as const).map((key) => (
              <Chip
                key={key}
                role="tab"
                label={t(key === "crypto" ? "Crypto" : "Stocks")}
                selected={stocks === (key === "stocks")}
                onPress={() => {
                  if (stocks === (key === "stocks")) return;
                  selectionAsync().catch(reportError);
                  changeMode(key);
                }}
              />
            ))}
          </View>
        )}
        <MarketClosedBanner
          open={[fromToken, toToken].some((side) => !!side && isStock(allowlists, side.token)) && !open}
        />
      </>
    );
    const message = (!!failure || insufficientGas || isInsufficientBalance || rerouting || transient || !!kept) && (
      <View className="gap-1">
        <Text
          role={severe ? "alert" : "status"}
          footnote
          className={severe || isInsufficientBalance ? "text-danger" : "text-muted"}
        >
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
                    ? t("Another operation is still in progress. You can swap as soon as it finishes.")
                    : failure === "balance"
                      ? t("Your balance changed. Check the amount and try again.")
                      : failure
                        ? t("We can’t get a quote right now. Try again in a moment.")
                        : (shortfall ??
                          (isInsufficientBalance
                            ? t("You have {{amount}}", {
                                amount: `${display(available, fromToken.token.decimals, language)} ${fromToken.token.symbol}`,
                              })
                            : rerouting
                              ? t("Trying another route...")
                              : transient
                                ? t("Retrying quote...")
                                : kept))}
        </Text>
        {!failure && reducible && !gasReserve && (
          <TextButton footnote onPress={maximize}>
            {t("Use max")}
          </TextButton>
        )}
      </View>
    );
    const slip = impact >= 0.02 && (
      <Text footnote role="alert" className="text-warning">
        {t("High price impact: you receive {{percent}}% less value than you pay.", {
          percent: (impact * 100).toFixed(1),
        })}
      </Text>
    );
    const acknowledgement = showWarning && (
      <View className="gap-3">
        {danger && (
          <Text footnote role="alert" className="text-danger">
            {t("Swapping this much of your collateral could instantly trigger liquidation.")}
          </Text>
        )}
        <Pressable
          role="checkbox"
          aria-checked={acknowledged}
          className="min-h-11 flex-row items-center gap-3"
          onPress={() => {
            setAcknowledged(!acknowledged);
          }}
        >
          <Checkbox danger={danger} checked={acknowledged} />
          <Text footnote className="flex-1">
            {t("I acknowledge the risks of swapping this much of my collateral assets.")}
          </Text>
        </Pressable>
      </View>
    );
    const actions = (
      <>
        <Button
          variant={caution && acknowledged ? "danger-soft" : "primary"}
          disabled={settling || disabled || (caution && !acknowledged)}
          loading={
            !failure &&
            !isInsufficientBalance &&
            !insufficientGas &&
            fromAmount > 0n &&
            (settling || quoteExpired || (route ? isSimulating : isRouteFetching || transient))
          }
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
      </>
    );
    const sheets = (
      <>
        <InfoSheet
          open={detailsOpen}
          title={t("Swap details")}
          onClose={() => {
            setDetailsOpen(false);
          }}
        >
          {fromToken && toToken && route && (
            <SwapDetails
              pay={`${display(fromAmount, fromToken.token.decimals, language)} ${fromToken.token.symbol}`}
              receive={`${display(toAmount, toToken.token.decimals, language)} ${toToken.token.symbol}`}
              minimum={`${display(BigInt(route.estimate.toAmountMin), toToken.token.decimals, language)} ${toToken.token.symbol}`}
              exchange={tool}
              fee={route.estimate.feeCosts?.reduce((sum, { percentage }) => sum + Number(percentage), 0)}
              slippage={crossChain || routed ? BigInt(bridgeSlippage * 1000) : SLIPPAGE_PERCENT}
              networkFeeUSD={networkFeeUSD}
              ownerPays={estimate?.owner}
              duration={
                crossChain || !fromToken.external ? (duration ?? (isInsufficientBalance ? undefined : null)) : undefined
              }
            />
          )}
          <Text footnote className="text-muted">
            {t("The price moves. If you'd get less than the minimum when you confirm, the swap is canceled.")}
          </Text>
          <Text caption className="text-muted">
            <Trans
              i18nKey="Swaps are provided via <provider>LI.FI</provider> on decentralized networks. Some assets may not be available in every country, so please check your local regulations before swapping."
              components={{
                provider: (
                  <Text
                    role="link"
                    className="text-muted underline"
                    caption
                    onPress={() => {
                      openBrowser(`https://li.fi/`).catch(reportError);
                    }}
                  />
                ),
              }}
            />
          </Text>
          <Button
            variant="secondary"
            onPress={() => {
              setDetailsOpen(false);
            }}
          >
            <Button.Label>{t("Got it")}</Button.Label>
          </Button>
        </InfoSheet>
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
              ? t("Choose what you pay")
              : stocks
                ? t("Choose what you receive")
                : t("Choose what you receive")
          }
        />
      </>
    );
    if (desktop) {
      if (gate) return <SwapGate>{gate}</SwapGate>;
      const paid = fromToken?.token;
      const received = toToken?.token;
      const quoting = settling || isRouteLoading;
      const rate =
        paid && received
          ? route && !settling
            ? getExchangeRate(paid, received, fromAmount, toAmount)
            : Number(paid.priceUSD) / Number(received.priceUSD)
          : undefined;
      const fee = route?.estimate.feeCosts?.reduce((sum, { percentage }) => sum + Number(percentage), 0);
      const zero = `0 ${received?.symbol ?? ""}`;
      const quoted = !!route && !settling && fromAmount > 0n;
      return (
        <>
          <SwapPage
            header={header}
            invalid={isInsufficientBalance || showWarning === true}
            message={
              message || (
                <Text footnote sensitive className="text-muted tabular-nums" numberOfLines={1}>
                  {paid
                    ? t("Available {{amount}}", {
                        amount: `${display(available, paid.decimals, language)} ${paid.symbol}`,
                      })
                    : " "}
                </Text>
              )
            }
            pay={{ input: value, token: paid, whole }}
            portions={!!fromToken && available > 0n}
            receive={{
              loading: isRouteLoading || (settling && !!input),
              token: received,
              value: quoted && received ? plainAmount(toAmount, received.decimals, 6) : "",
            }}
            onChange={change}
            onFlip={onFlip}
            onPortion={portion}
            onSelect={select}
            footer={actions}
          >
            <View>
              <Term
                label={t("Price")}
                loading={rate === undefined || (quoting && !!input)}
                value={
                  rate === undefined
                    ? ""
                    : `1 ${paid?.symbol} = ${rate.toLocaleString(language, { maximumSignificantDigits: 4 })} ${received?.symbol}`
                }
              />
              <Term
                label={
                  fee === undefined
                    ? t("Fee")
                    : t("Fee, {{percent}}", {
                        percent: fee.toLocaleString(language, { style: "percent", maximumFractionDigits: 3 }),
                      })
                }
                loading={quoting && !!input}
                value={usd(quoted ? (quotedUSD(route.estimate, "from") ?? 0) * (fee ?? 0) : 0, language)}
              />
              <Term
                label={t("Network fee")}
                loading={!estimate?.owner && !!input && !failure && networkFeeUSD === undefined}
                value={
                  estimate?.owner ? t("Paid by your wallet") : networkFeeUSD ? usd(networkFeeUSD, language) : t("Free")
                }
              />
              <Term
                label={t("Minimum you receive")}
                loading={quoting && !!input}
                dimmed={!quoted}
                value={
                  quoted && received
                    ? `${display(BigInt(route.estimate.toAmountMin), received.decimals, language)} ${received.symbol}`
                    : zero
                }
              />
              <Term
                label={t("Arrives")}
                loading={quoting && !!input}
                dimmed={!quoted}
                value={
                  quoted && duration !== undefined
                    ? t("In about {{count}} minutes", { count: estimateArrival(duration).minutes })
                    : "—"
                }
              />
              <Term
                emphasized
                label={t("You receive")}
                loading={quoting && !!input}
                dimmed={!quoted}
                value={
                  quoted && received ? `${display(toAmount, received.decimals, language)} ${received.symbol}` : zero
                }
              />
            </View>
            {!slip && !acknowledgement && (
              <Text footnote className="text-muted">
                {t("The price moves. If you'd get less than the minimum when you confirm, the swap is canceled.")}{" "}
                <Text
                  role="button"
                  footnote
                  className="text-link"
                  onPress={() => {
                    setDetailsOpen(true);
                  }}
                >
                  {t("See details")}
                </Text>
              </Text>
            )}
            {slip}
            {acknowledgement}
          </SwapPage>
          {sheets}
        </>
      );
    }
    return (
      <SafeView className="size-full bg-background">
        <Header
          title={t("Swap")}
          onBack={() => {
            back(() => {
              router.dismissTo("/");
            });
          }}
        />
        {gate ?? (
          <>
            <ScrollView
              ref={swapsScrollReference}
              showsVerticalScrollIndicator={false}
              className="flex-1"
              contentContainerClassName="gap-3 px-5 pb-2"
            >
              {header}
              <Pair
                invalid={isInsufficientBalance || showWarning === true}
                pay={{
                  input: value,
                  token: fromToken?.token,
                }}
                receive={{
                  amount: settling ? 0n : toAmount,
                  loading: isRouteLoading || (settling && !!input),
                  token: toToken?.token,
                }}
                onFlip={onFlip}
                onSelect={select}
              />
              {fromToken && toToken && route && !settling && (
                <Pressable
                  role="button"
                  aria-label={t("Swap details")}
                  className="-mx-3 min-h-11 flex-row items-center justify-between gap-3 rounded-2xl px-3 active:bg-surface"
                  onPress={() => {
                    setDetailsOpen(true);
                  }}
                >
                  <Text footnote className="shrink text-muted tabular-nums" numberOfLines={1}>
                    {`1 ${fromToken.token.symbol} = ${getExchangeRate(fromToken.token, toToken.token, fromAmount, toAmount).toLocaleString(language, { maximumSignificantDigits: 6 })} ${toToken.token.symbol}`}
                  </Text>
                  <View className="flex-row items-center gap-1">
                    <Text footnote className="text-muted tabular-nums">
                      {t("Cost {{amount}}", { amount: usd(cost, language) })}
                    </Text>
                    <ChevronRight size={16} className="text-subtle" />
                  </View>
                </Pressable>
              )}
              {slip}
              {acknowledgement}
            </ScrollView>
            <View>
              {message && <View className="px-5 pb-3">{message}</View>}
              <View className="mb-2 flex-row gap-2 px-5">
                {[25, 50, 75, 100].map((percent) => (
                  <Chip
                    fill
                    key={percent}
                    label={percent === 100 ? t("Max") : `${percent}%`}
                    selected={percent === 100 && whole}
                    disabled={!fromToken || available === 0n}
                    onPress={() => {
                      portion(percent);
                    }}
                  />
                ))}
              </View>
              <Keypad decimals={fromToken?.token.decimals ?? 18} value={value} onChange={change} />
              <Footer>{actions}</Footer>
            </View>
            {sheets}
          </>
        )}
      </SafeView>
    );
  }
  {
    const { fromAmount: resultFromAmount, fromToken: paid } = resultRef.current;
    const settled =
      routeStatus && "receiving" in routeStatus ? (routeStatus.receiving as ExtendedTransactionInfo) : undefined;
    const received = settled?.token && settled.amount ? settled.token : resultRef.current.toToken;
    if (!paid || !received) return null;
    const resultToAmount = settled?.token && settled.amount ? BigInt(settled.amount) : resultRef.current.toAmount;
    return (
      <SwapStatus
        chainId={fromChain}
        duration={resultRef.current.duration}
        fee={
          ownerSent
            ? t("Paid by your wallet")
            : resultRef.current.ownerPays
              ? "—"
              : resultRef.current.networkFeeUSD
                ? usd(resultRef.current.networkFeeUSD, language)
                : undefined
        }
        fromAmount={resultFromAmount}
        fromToken={paid}
        hash={executionHash ?? receipt?.transactionHash}
        network={crossChain ? networkName : undefined}
        onClose={() => {
          back(() => {
            router.dismissTo("/(main)/(tabs)");
          });
        }}
        state={
          isSwapping
            ? "signing"
            : isSwapSuccess && !undelivered && execution?.executed !== false
              ? delivered
                ? fromToken?.external || crossChain || execution?.executed
                  ? "done"
                  : "queued"
                : "crossing"
              : "failed"
        }
        toAmount={resultToAmount}
        toToken={received}
        unlock={proposal?.unlock}
      />
    );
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
