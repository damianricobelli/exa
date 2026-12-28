import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { useIsFocused, useLocalSearchParams, useRouter } from "expo-router";

import { spanToTraceHeader, startNewTrace } from "@sentry/browser";
import { startInactiveSpan, startSpan, type Span } from "@sentry/react-native";
import { keepPreviousData, useQueries, useQuery } from "@tanstack/react-query";
import { switchChain } from "@wagmi/core";
import { is, literal, object } from "valibot";
import {
  encodeFunctionData,
  erc20Abi,
  formatUnits,
  getAddress,
  isAddress,
  isHex,
  maxUint256,
  MethodNotFoundRpcError,
  parseAbi,
  stringToHex,
  UnsupportedProviderMethodError,
  zeroAddress,
} from "viem";
import { useCapabilities, useConnection, useReadContract, useSendCalls } from "wagmi";

import chain, { chains as protocols } from "@exactly/common/generated/chain";

import AssetSelectSheet from "./asset-select-sheet";
import { ChevronDown } from "../../generated/icons/chevron-down";
import { ChevronRight } from "../../generated/icons/chevron-right";
import { Wallet } from "../../generated/icons/wallet";
import { callsResult, callsStatus, estimateCalls, sendOwnerCalls } from "../../utils/account-client";
import fundingExit from "../../utils/funding-exit";
import {
  balancesOptions,
  gasReserveBuffer,
  getBridgeSources,
  getRouteFrom,
  isRestricted,
  lifiChainsOptions,
  lifiTokensOptions,
  quoteValidity,
  routeCalls,
  tokenAmountsToBalances,
  tokenCorrelation,
  type RouteFrom,
  type TokenBalance,
} from "../../utils/lifi";
import networkOptions from "../../utils/network-options";
import parseAmount from "../../utils/parse-amount";
import plainAmount from "../../utils/plain-amount";
import { format } from "../../utils/precision";
import queryClient from "../../utils/query-client";
import reportError from "../../utils/report-error";
import { toast } from "../../utils/toast";
import usd from "../../utils/usd";
import useAccount from "../../utils/use-account";
import useAllowlists from "../../utils/use-allowlists";
import useBack from "../../utils/use-back";
import { fail, track } from "../../utils/use-bridges";
import useCover from "../../utils/use-cover";
import useDeployments from "../../utils/use-deployments";
import useDesktop from "../../utils/use-desktop";
import useDraft from "../../utils/use-draft";
import useKYC from "../../utils/use-kyc";
import usePortfolio from "../../utils/use-portfolio";
import useReserve from "../../utils/use-reserve";
import useSingleMutation from "../../utils/use-single-mutation";
import exaConfig from "../../utils/wagmi/exa";
import ownerConfig from "../../utils/wagmi/owner";
import useEstimateContractGas from "../../utils/wagmi/use-estimate-contract-gas";
import MoneyField from "../desktop/money-field";
import Page from "../desktop/page";
import TokenPill from "../desktop/token-pill";
import AmountDisplay from "../shared/amount-display";
import AssetLogo from "../shared/asset-logo";
import Chip from "../shared/chip";
import Footer from "../shared/footer";
import Header from "../shared/header";
import InfoSheet from "../shared/info-sheet";
import Keypad from "../shared/keypad";
import Prompt from "../shared/prompt";
import SafeView from "../shared/safe-view";
import Skeleton from "../shared/skeleton";
import StatusView from "../shared/status-view";
import Steps from "../shared/steps";
import Button from "../shared/styled-button";
import Term from "../shared/term";
import Text from "../shared/text";

import type { Chain, Token } from "@lifi/sdk";

export default function Bridge() {
  const desktop = useDesktop();
  const router = useRouter();
  const back = useBack();
  const rawParameters = useLocalSearchParams();
  const params = {
    sender: Array.isArray(rawParameters.sender) ? rawParameters.sender[0] : rawParameters.sender,
    sourceChain: Array.isArray(rawParameters.sourceChain) ? rawParameters.sourceChain[0] : rawParameters.sourceChain,
    sourceToken: Array.isArray(rawParameters.sourceToken) ? rawParameters.sourceToken[0] : rawParameters.sourceToken,
    destinationChain: Array.isArray(rawParameters.destinationChain)
      ? rawParameters.destinationChain[0]
      : rawParameters.destinationChain,
    destinationToken: Array.isArray(rawParameters.destinationToken)
      ? rawParameters.destinationToken[0]
      : rawParameters.destinationToken,
    destinationSource: Array.isArray(rawParameters.destinationSource)
      ? rawParameters.destinationSource[0]
      : rawParameters.destinationSource,
  };
  const {
    t,
    i18n: { language },
  } = useTranslation();

  const [sheet, setSheet] = useState<"destination" | "details" | "source">();
  const [text, setText] = useState("");

  const { address: account } = useAccount();

  const selectedSource = useMemo(() => {
    if (!params.sourceChain || !params.sourceToken) return;
    const chainId = Number(params.sourceChain);
    if (!Number.isInteger(chainId) || chainId <= 0) return;
    if (!isAddress(params.sourceToken)) return;
    return { chain: chainId, address: params.sourceToken.toLowerCase() };
  }, [params.sourceChain, params.sourceToken]);
  function setSelectedSource({ chain: chainId, address }: { address: string; chain: number }) {
    if (chainId === selectedSource?.chain && address === selectedSource.address) return;
    router.setParams({ sourceChain: String(chainId), sourceToken: address });
  }
  const selectedDestination = useMemo(() => {
    const chainId = Number(params.destinationChain);
    if (!params.destinationToken || !params.destinationSource || !Number.isInteger(chainId) || chainId <= 0) return;
    return { address: params.destinationToken, chain: chainId, source: params.destinationSource };
  }, [params.destinationChain, params.destinationToken, params.destinationSource]);
  function setSelectedDestination({
    address,
    chain: chainId,
    source,
  }: {
    address: string;
    chain: number;
    source: string;
  }) {
    router.setParams({ destinationChain: String(chainId), destinationToken: address, destinationSource: source });
  }
  const restored = useDraft(
    "add-funds/bridge",
    (): { amount: bigint; source?: { address: string; chain: number }; whole: boolean } => requested,
  );
  const [requested, setRequested] = useState(restored ?? { amount: 0n, whole: false });

  const [bridgeStatus, setBridgeStatus] = useState<string | undefined>();
  const [refreshed, setRefreshed] = useState<string>();
  const sourceKeptRef = useRef(false);
  const mountedRef = useRef(true);
  const traceRef = useRef<Span>(undefined);
  const sendingRef = useRef(false);
  const failedRef = useRef(false);
  const [bridgePreview, setBridgePreview] = useState<
    undefined | { operation: "bridge" | "swap" | "transfer"; sourceAmount: bigint; sourceToken: Token }
  >();

  const isExaSender = params.sender === "exa";
  const senderConfig = isExaSender ? exaConfig : ownerConfig;
  const { address: senderAddress } = useAccount({ config: senderConfig });
  const { connector } = useConnection({ config: ownerConfig });
  const { data: capabilities, isLoading: isCapabilitiesLoading } = useCapabilities({
    config: ownerConfig,
    account: senderAddress,
    query: {
      enabled: !isExaSender && !!senderAddress,
      staleTime: 5 * 60_000,
      retry: false,
      meta: {
        dropError: (error) =>
          error instanceof UnsupportedProviderMethodError || error instanceof MethodNotFoundRpcError,
      },
    },
  });
  const { mutateAsync: sendCallsTx } = useSendCalls({ config: senderConfig });
  const { protocolSymbols, markets } = usePortfolio();
  const { data: country } = useQuery<string>({ queryKey: ["user", "country"] });
  const allowlists = useAllowlists();
  const { approved, legacy, isFetched: isKYCFetched } = useKYC();
  const isKYCApproved = approved && !legacy;
  const { data: remoteMarkets, isLoading: isRemoteMarketsLoading } = useQueries({
    queries: remotes.map((chainId) => networkOptions(account, chainId)),
    combine: byNetwork,
  });
  const marketsOn = useCallback(
    (id: number) => (id === chain.id ? markets : remoteMarkets[id]),
    [markets, remoteMarkets],
  );

  const {
    data: balances,
    isError: isBalancesError,
    isFetching: isBalancesFetching,
  } = useQuery({
    ...balancesOptions(senderAddress),
    refetchInterval: 60_000,
    refetchIntervalInBackground: true,
  });
  const { data: lifiChains, isError: isChainsError } = useQuery(lifiChainsOptions);
  const { data: lifiTokens, isPending: isTokensPending } = useQuery(lifiTokensOptions);
  const bridge = useMemo(
    () =>
      balances && lifiChains && !isTokensPending && protocolSymbols.length > 0
        ? getBridgeSources(balances, lifiChains, lifiTokens ?? [])
        : undefined,
    [balances, lifiChains, lifiTokens, isTokensPending, protocolSymbols.length],
  );
  const [streamed, setStreamed] = useState(false);
  if (!streamed && !!balances && !isBalancesFetching) setStreamed(true);
  const sameChainBalances = balances?.[chain.id];

  const chains = bridge?.chains;
  const balancesByChain = bridge?.balancesByChain;
  const usdByToken = bridge?.usdByToken;

  const sameChainAssets = useMemo(
    () => (sameChainBalances ? tokenAmountsToBalances(sameChainBalances) : []),
    [sameChainBalances],
  );

  const assetGroups = useMemo(() => {
    const next: { assets: TokenBalance[]; chain: Pick<Chain, "id" | "logoURI" | "name"> }[] = [];
    const sameChainSource = sameChainAssets.length > 0 ? sameChainAssets : (balancesByChain?.[chain.id] ?? []);
    if (sameChainSource.length > 0) {
      const chainInfo = chains?.find((c) => c.id === chain.id) ?? { id: chain.id, name: chain.name };
      next.push({ chain: chainInfo, assets: sameChainSource });
    }
    if (chains) {
      for (const chainItem of chains) {
        if (chainItem.id === chain.id) continue;
        const assets = balancesByChain?.[chainItem.id] ?? [];
        if (assets.length > 0) next.push({ chain: chainItem, assets });
      }
    }
    return next;
  }, [chains, balancesByChain, sameChainAssets]);

  const source = useMemo(() => {
    if (assetGroups.length === 0) return;
    if (selectedSource) {
      const matched = assetGroups
        .find((group) => group.chain.id === selectedSource.chain)
        ?.assets.find((asset) => asset.token.address.toLowerCase() === selectedSource.address);
      if (matched) return { chain: selectedSource.chain, address: matched.token.address };
      if ((!bridge && !isChainsError) || (!streamed && !isBalancesError)) return;
    }
    const defaultGroup = bridge?.defaultChainId
      ? assetGroups.find((group) => group.chain.id === bridge.defaultChainId)
      : undefined;
    const defaultAsset = defaultGroup?.assets.find((asset) => asset.token.address === bridge?.defaultTokenAddress);
    const group = defaultAsset ? defaultGroup : assetGroups[0];
    const asset = defaultAsset ?? assetGroups[0]?.assets[0];
    if (group && asset) return { chain: group.chain.id, address: asset.token.address };
  }, [assetGroups, selectedSource, streamed, isBalancesError, bridge, isChainsError]);
  const isSourcesPending =
    (!bridge || (!!selectedSource && !source && !streamed)) && !isBalancesError && !isChainsError;
  const entry =
    requested.source?.chain === source?.chain && requested.source?.address === source?.address.toLowerCase()
      ? requested
      : { amount: 0n, whole: false };

  function changeAmount(amount: bigint, all = false) {
    const picked = source && { chain: source.chain, address: source.address.toLowerCase() };
    if (picked) setSelectedSource(picked);
    setRequested({ amount, source: picked, whole: all && amount > 0n });
  }

  const selectedGroup = assetGroups.find((group) => group.chain.id === source?.chain);
  const selectedAsset = selectedGroup?.assets.find((asset) => asset.token.address === source?.address);

  const sourceToken = selectedAsset?.token;
  const sourceBalance = selectedAsset?.balance ?? 0n;
  const { deployedChains, pendingChains, deployableChains } = useDeployments(account, remotes);
  const collateralAssets = useMemo(
    () =>
      new Map(
        networks.map((id) => [
          id,
          new Set(
            (id === chain.id || deployedChains.get(id) || deployableChains.has(id) ? (marketsOn(id) ?? []) : [])
              .filter(
                ({ asset, isFrozen, nonCollateral, symbol }) =>
                  !isFrozen &&
                  !nonCollateral &&
                  symbol !== "exaDAI" &&
                  !isRestricted(country, allowlists, { address: asset, chainId: id }),
              )
              .map(({ asset, symbol }) =>
                symbol === "exaWETH" && (protocols.get(id) ?? chain).nativeCurrency.symbol === "ETH"
                  ? zeroAddress
                  : asset.toLowerCase(),
              ),
          ),
        ]),
      ),
    [marketsOn, country, allowlists, deployedChains, deployableChains],
  );
  const tokensByChain = bridge?.tokensByChain;
  const collateralTokens = useMemo(
    () =>
      new Map(
        networks.map((id) => [
          id,
          (tokensByChain?.[id] ?? []).filter((token) => collateralAssets.get(id)?.has(token.address.toLowerCase())),
        ]),
      ),
    [tokensByChain, collateralAssets],
  );
  const destinationFor = useCallback(
    (chainId: number, { address, symbol }: Token) => {
      if (!isExaSender && chainId === chain.id) return { address, chain: chainId, symbol };
      if (!markets) return;
      const correlated =
        symbol in tokenCorrelation ? tokenCorrelation[symbol as keyof typeof tokenCorrelation] : undefined;
      const wanted = [...new Set([symbol, correlated ?? symbol])];
      for (const target of wanted) {
        const found = pick(chain.id, collateralTokens.get(chain.id), target);
        if (found) return found;
      }
      if (isRemoteMarketsLoading || pendingChains.size > 0 || !isKYCFetched) return;
      for (const id of isKYCApproved ? remotes : []) {
        if (!isExaSender && id === chainId) {
          if (collateralAssets.get(id)?.has(address.toLowerCase())) return { address, chain: id, symbol };
          continue;
        }
        for (const target of wanted) {
          const found = pick(id, collateralTokens.get(id), target);
          if (found) return found;
        }
      }
      const local = tokensByChain?.[chain.id];
      return (correlated ? pick(chain.id, local, correlated) : undefined) ?? pick(chain.id, local, "USDC");
    },
    [
      tokensByChain,
      collateralAssets,
      collateralTokens,
      markets,
      isRemoteMarketsLoading,
      pendingChains,
      isKYCFetched,
      isKYCApproved,
      isExaSender,
    ],
  );

  const sourceKey = source && keyOf(source.chain, source.address);
  const effectiveDestination =
    selectedDestination &&
    selectedDestination.source === sourceKey &&
    ((!isExaSender &&
      selectedDestination.chain === chain.id &&
      keyOf(selectedDestination.chain, selectedDestination.address) === sourceKey) ||
      collateralAssets.get(selectedDestination.chain)?.has(selectedDestination.address.toLowerCase()))
      ? selectedDestination
      : source && sourceToken
        ? destinationFor(source.chain, sourceToken)
        : undefined;

  const destinationChainId = effectiveDestination?.chain ?? chain.id;
  const destinationNetwork =
    chains?.find(({ id }) => id === destinationChainId)?.name ?? (protocols.get(destinationChainId) ?? chain).name;
  const isRemoteDestination = destinationChainId !== chain.id;
  const destinationTokens = tokensByChain?.[destinationChainId] ?? [];
  const isSameChain = !!effectiveDestination && source?.chain === effectiveDestination.chain;
  const isSwap = isSameChain && isExaSender;
  const isTransfer = isSameChain && !isExaSender;
  const sourceChain = chains?.find((chainItem) => chainItem.id === source?.chain);
  const nativeAddress = sourceChain?.nativeToken.address.toLowerCase();
  const isNativeSource = nativeAddress
    ? source?.address.toLowerCase() === nativeAddress
    : source?.address === zeroAddress;
  const sourceCapabilities: unknown =
    !isExaSender && source ? { ...capabilities?.[0], ...capabilities?.[source.chain] } : undefined;

  const destinationToken = destinationTokens.find((token) => token.address === effectiveDestination?.address);
  const receiveToken = isTransfer ? sourceToken : destinationToken;
  const pair = `${source?.chain}:${sourceToken?.address}:${destinationChainId}:${destinationToken?.address}`;
  const {
    amount: sourceAmount,
    reserve,
    reset,
  } = useReserve(sourceToken, sourceBalance, entry.amount, entry.whole, pair);
  function maximize(amount: bigint) {
    reset();
    changeAmount(amount, true);
  }
  const quoteInputs = `${pair}:${sourceAmount}`;
  const destinationAssetGroups = useMemo(
    () =>
      networks.flatMap((id) => {
        const collateral = collateralAssets.get(id);
        const assets = (
          !isExaSender && id === source?.chain
            ? sourceToken && (id === chain.id || collateral?.has(sourceToken.address.toLowerCase()))
              ? [sourceToken]
              : []
            : (collateralTokens.get(id) ?? []).filter((token) => token.logoURI)
        ).map((token) => {
          const tokenAddress = token.address.toLowerCase();
          return {
            token: token.symbol === "wstETH" ? { ...token, name: "Wrapped Staked ETH" } : token,
            balance: balances?.[id]?.find((item) => item.address.toLowerCase() === tokenAddress)?.amount ?? 0n,
            usdValue: usdByToken?.[`${id}:${tokenAddress}`] ?? 0,
          };
        });
        if (assets.length === 0) return [];
        const chainData: Pick<Chain, "id" | "logoURI" | "name"> = chains?.find((item) => item.id === id) ?? {
          id,
          name: (protocols.get(id) ?? chain).name,
          logoURI: undefined,
        };
        return [
          {
            chain: chainData,
            assets,
          },
        ];
      }),
    [chains, balances, collateralTokens, collateralAssets, usdByToken, isExaSender, sourceToken, source?.chain],
  );

  const bridgeQuoteEnabled =
    !!senderAddress &&
    !!account &&
    !!source &&
    !!sourceToken &&
    !!destinationToken &&
    sourceAmount > 0n &&
    sourceAmount <= sourceBalance &&
    !isTransfer;

  const {
    data: bridgeQuote,
    dataUpdatedAt: quoteUpdatedAt,
    error: bridgeQuoteError,
    isFetching: isBridgeQuoteFetching,
    refetch: refetchQuote,
    // eslint-disable-next-line @tanstack/query/exhaustive-deps -- the trace only observes the quote
  } = useQuery<RouteFrom>({
    queryKey: [
      "bridge",
      "quote",
      senderAddress,
      account,
      source,
      sourceToken,
      destinationChainId,
      destinationToken,
      sourceAmount,
      isTransfer,
    ],
    queryFn: ({ queryKey }) => {
      if (
        !senderAddress ||
        !account ||
        !source ||
        !sourceToken ||
        !destinationToken ||
        sourceAmount === 0n ||
        isTransfer
      )
        throw new Error("invalid bridge parameters");
      return startSpan(
        {
          name: "bridge.quote",
          op: "bridge.quote",
          parentSpan: queryClient.getQueryData(queryKey) === undefined ? traceRef.current : null,
          onlyIfParent: true,
        },
        () =>
          getRouteFrom({
            fromChainId: source.chain,
            toChainId: destinationChainId,
            fromTokenAddress: sourceToken.address,
            toTokenAddress: destinationToken.address,
            fromAmount: sourceAmount,
            fromAddress: senderAddress,
            toAddress: account,
          }),
      );
    },
    enabled: bridgeQuoteEnabled,
    refetchInterval: 15_000,
    meta: { warnError: () => true },
  });

  const quote = bridgeQuote && !bridgeQuoteError ? bridgeQuote : undefined;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!quoteUpdatedAt) return;
    const timer = setTimeout(
      () => setNow(Math.max(Date.now(), quoteUpdatedAt + quoteValidity)),
      quoteUpdatedAt + quoteValidity - Date.now(),
    );
    return () => clearTimeout(timer);
  }, [quoteUpdatedAt]);
  const quoteExpired = !!quote && now >= quoteUpdatedAt + quoteValidity;
  useEffect(() => {
    mountedRef.current = true;
    const root = startNewTrace(() => startInactiveSpan({ name: "bridge", op: "bridge" }));
    traceRef.current = root;
    return () => {
      mountedRef.current = false;
      if (!sendingRef.current && root.isRecording()) {
        root.setStatus({ code: 2, message: failedRef.current ? "internal_error" : "cancelled" }).end();
      }
      if (sourceKeptRef.current) switchChain(ownerConfig, { chainId: chain.id }).catch(reportError);
    };
  }, []);
  function report(error: unknown) {
    sendingRef.current = false;
    const { authKnown } = reportError(error);
    if (!authKnown) failedRef.current = true;
    if (!mountedRef.current) {
      traceRef.current?.setStatus({ code: 2, message: failedRef.current ? "internal_error" : "cancelled" }).end();
    }
    return authKnown;
  }
  const toAmount = isTransfer
    ? sourceAmount
    : quote
      ? BigInt(quote.estimate.toAmount)
      : sourceAmount === 0n
        ? 0n
        : undefined;
  const approvalTokenAddress = source?.address && isAddress(source.address) ? source.address : undefined;
  const approvalSpenderAddress = quote?.estimate.approvalAddress;
  const approvalChainId = quote?.chainId;

  const canReadAllowance =
    !!senderAddress &&
    !!approvalTokenAddress &&
    approvalTokenAddress !== zeroAddress &&
    !isNativeSource &&
    !!approvalChainId &&
    !!approvalSpenderAddress &&
    approvalSpenderAddress !== zeroAddress &&
    isAddress(approvalSpenderAddress);

  const { data: allowanceData, refetch: refetchAllowance } = useReadContract({
    config: senderConfig,
    abi: erc20Abi,
    address: canReadAllowance ? approvalTokenAddress : undefined,
    chainId: canReadAllowance ? approvalChainId : undefined,
    functionName: "allowance",
    args: canReadAllowance ? ([senderAddress, approvalSpenderAddress] as const) : undefined,
    query: { enabled: canReadAllowance, staleTime: 0 },
  });

  const approvalRequired = canReadAllowance && (allowanceData ?? 0n) < sourceAmount;
  const lifiFeeUSD = (quote?.estimate.feeCosts ?? []).reduce((sum, { amountUSD }) => sum + Number(amountUSD), 0);
  const transactionFeeUSD = (quote?.estimate.gasCosts ?? [])
    .filter(({ type }) => type !== "APPROVE" || approvalRequired)
    .reduce((sum, { amountUSD }) => sum + Number(amountUSD), 0);

  const nativeGasReserve = useMemo(() => {
    if (!quote?.estimate.gasCosts || !nativeAddress) return 0n;
    const estimatedNativeGas = quote.estimate.gasCosts
      .filter(
        ({ type, token }) => (type !== "APPROVE" || approvalRequired) && token.address.toLowerCase() === nativeAddress,
      )
      .reduce((sum, { amount }) => sum + BigInt(amount), 0n);
    return (estimatedNativeGas * gasReserveBuffer) / 100n;
  }, [approvalRequired, quote, nativeAddress]);
  const nativeBalance =
    source && nativeAddress
      ? (bridge?.balancesByChain[source.chain]?.find((item) => item.token.address.toLowerCase() === nativeAddress)
          ?.balance ?? 0n)
      : 0n;
  const upfront = nativeGasReserve + (quote?.value ?? 0n);
  const relayed =
    !isNativeSource &&
    upfront > nativeBalance &&
    is(object({ alternateGasFees: object({ supported: literal(true) }) }), sourceCapabilities);

  const erc20GasReserve = useMemo(() => {
    if (!relayed || nativeGasReserve === 0n || !sourceChain || !sourceToken) return 0n;
    const nativeUsd = parseAmount(sourceChain.nativeToken.priceUSD, 18);
    const tokenUsd = parseAmount(sourceToken.priceUSD, 18);
    if (nativeUsd <= 0n || tokenUsd <= 0n) return 0n;
    return (
      (nativeGasReserve * nativeUsd * 10n ** BigInt(sourceToken.decimals)) /
      (tokenUsd * 10n ** BigInt(sourceChain.nativeToken.decimals))
    );
  }, [relayed, nativeGasReserve, sourceChain, sourceToken]);

  const reserveInSource = !!sourceToken && erc20GasReserve > 0n;
  const spend = isExaSender ? quote?.spend : undefined;
  const batch =
    isExaSender && quote && source
      ? routeCalls(quote, canReadAllowance ? (allowanceData ?? 0n) : maxUint256)
      : undefined;
  const {
    data: exaEstimate,
    isPlaceholderData: stale,
    isError: isEstimateError,
  } = useQuery({
    queryKey: ["bridge", "estimate", source, batch, spend],
    queryFn: () => {
      if (!source || !batch) throw new Error("missing bridge context");
      return estimateCalls(exaConfig, source.chain, batch, spend);
    },
    enabled: () => !!batch && Date.now() < quoteUpdatedAt + quoteValidity,
    placeholderData: keepPreviousData,
    retry: false,
    meta: { warnError: () => true },
  });
  const deficit = isExaSender && !stale ? exaEstimate?.shortfall : undefined;
  const shortfall = relayed ? (quote?.value ?? 0n) - nativeBalance : 0n;
  let insufficientBalance: boolean;
  if (isExaSender) {
    insufficientBalance = sourceAmount > sourceBalance || !!deficit;
  } else if (isNativeSource) {
    insufficientBalance = sourceAmount + nativeGasReserve > sourceBalance || upfront > nativeBalance;
  } else if (reserveInSource) {
    insufficientBalance = sourceAmount + erc20GasReserve > sourceBalance || shortfall > 0n;
  } else {
    insufficientBalance = sourceAmount > sourceBalance || upfront > nativeBalance;
  }

  const withinBalance = sourceAmount <= sourceBalance;
  const fee =
    deficit && withinBalance
      ? {
          reserve: deficit.amount,
          token: deficit.token,
          chain: deficit.native && !isNativeSource ? sourceChain?.name : undefined,
        }
      : shortfall > 0n && sourceChain
        ? { reserve: shortfall, token: sourceChain.nativeToken, chain: sourceChain.name }
        : reserveInSource && withinBalance
          ? { reserve: erc20GasReserve, token: sourceToken, chain: undefined }
          : !isExaSender && sourceChain && withinBalance
            ? {
                reserve: upfront - (isNativeSource && quote ? sourceAmount : 0n),
                token: sourceChain.nativeToken,
                chain: isNativeSource ? undefined : sourceChain.name,
              }
            : undefined;

  const reducible =
    insufficientBalance &&
    !!fee &&
    fee.token.address.toLowerCase() === source?.address.toLowerCase() &&
    fee.reserve < sourceBalance;
  if (reducible) reserve(fee.reserve);
  const feeMessage = fee
    ? t(
        fee.chain
          ? "Add ~{{amount}} {{symbol}} on {{chain}} for network fees."
          : "Keep ~{{amount}} {{symbol}} for network fees.",
        {
          amount: format(fee.reserve, fee.token, language),
          symbol: fee.token.symbol,
          chain: fee.chain,
        },
      )
    : t("Amount exceeds available balance.");

  const transferSimulationEnabled =
    isTransfer &&
    !isNativeSource &&
    !!senderAddress &&
    !!account &&
    !!sourceToken &&
    sourceAmount > 0n &&
    !insufficientBalance;

  const {
    data: transferSimulation,
    error: transferSimulationError,
    isPending: isSimulatingTransfer,
  } = useEstimateContractGas({
    config: senderConfig,
    account: senderAddress,
    chainId: transferSimulationEnabled ? source.chain : undefined,
    address: transferSimulationEnabled ? getAddress(source.address) : undefined,
    abi: parseAbi(["function transfer(address to, uint256 amount)"]),
    functionName: "transfer",
    args: transferSimulationEnabled ? ([getAddress(account), sourceAmount] as const) : undefined,
    query: { enabled: transferSimulationEnabled, meta: { warnError: () => true } },
  });

  const {
    mutateAsync: executeBridge,
    isPending: isBridging,
    isSuccess: isBridgeSuccess,
    isError: isBridgeError,
    reset: resetBridgeMutation,
  } = useSingleMutation<unknown, unknown, { at: number; route: RouteFrom }>({
    retry: false,
    mutationKey: ["bridge", "execute"],
    onMutate: ({ route }) => {
      if (!sourceToken || !destinationToken) return;
      setBridgePreview({
        operation: isSwap ? "swap" : "bridge",
        sourceToken,
        sourceAmount: BigInt(route.estimate.fromAmount),
      });
    },
    mutationFn: async (variables, { client }) => {
      const { at, route: from } = variables;
      const submission = client
        .getMutationCache()
        .find({ predicate: ({ state }) => state.variables === variables })?.mutationId;
      if (!senderAddress || !source || !account) throw new Error("missing bridge context");
      if (isTransfer) throw new Error("invalid bridge context");
      const root = traceRef.current;
      sendingRef.current = true;
      root?.setAttributes({
        "bridge.operation": isSwap ? "swap" : "bridge",
        "bridge.sender": isExaSender ? "exa" : "wallet",
        "bridge.provider": from.tool,
        "bridge.from": source.chain,
        "bridge.to": destinationChainId,
        "bridge.asset": sourceToken?.symbol,
        "bridge.quote.age": Date.now() - at,
      });
      const spender = from.estimate.approvalAddress;
      const requiresApproval =
        !!spender &&
        spender !== zeroAddress &&
        source.address !== zeroAddress &&
        isAddress(spender) &&
        isAddress(source.address);

      let currentAllowance = allowanceData;
      if (requiresApproval) {
        setBridgeStatus(t("Checking allowance..."));
        try {
          const result = await startSpan({ name: "bridge.allowance", op: "bridge.allowance", parentSpan: root }, () =>
            refetchAllowance(),
          );
          if (result.data !== undefined) {
            currentAllowance = result.data;
          }
        } catch (error) {
          reportError(error);
          currentAllowance = 0n;
        }
      }
      if (!isExaSender) {
        setBridgeStatus(
          t("Switching to {{chain}}...", { chain: selectedGroup?.chain.name ?? `Chain ${from.chainId}` }),
        );
        await startSpan({ name: "wallet.switch", op: "wallet.switch", parentSpan: root }, () =>
          switchChain(senderConfig, { chainId: source.chain }),
        );
      }
      sourceKeptRef.current = false;
      let expired = false;
      try {
        if (Date.now() >= at + quoteValidity) {
          expired = true;
          setRefreshed(quoteInputs);
          refetchQuote().catch(reportError);
          return false;
        }
        setBridgeStatus(t("Submitting bridge transaction..."));
        const calls = routeCalls(from, requiresApproval ? (currentAllowance ?? 0n) : maxUint256);
        const forceAtomic = is(object({ atomic: object({ status: literal("supported") }) }), sourceCapabilities);
        const sent = await startSpan({ name: "wallet.send", op: "wallet.send", parentSpan: root }, () =>
          isExaSender
            ? sendCallsTx({
                chainId: source.chain,
                forceAtomic,
                calls,
                capabilities: {
                  spend: from.spend,
                  retry: () => setBridgeStatus(t("Retrying bridge transaction...")),
                },
              })
            : sendOwnerCalls({
                account: senderAddress,
                chainId: source.chain,
                forceAtomic,
                experimental_fallback: true,
                calls,
              }),
        );
        const tracked = destinationToken && {
          amount: from.toAmount,
          duration: from.estimate.executionDuration,
          fromChain: source.chain,
          toChain: destinationChainId,
          tool: from.tool,
          toToken: destinationToken,
          wallet: !isExaSender,
        };
        const bundle = isHex(sent.id) ? sent.id : stringToHex(sent.id);
        if (tracked) {
          track(
            account,
            { ...tracked, bundle: sent.id, id: bundle },
            { submission, trace: root && { parent: spanToTraceHeader(root), start: Date.now() } },
          );
        }
        const { status, hash } = await startSpan(
          { name: "wallet.receipt", op: "wallet.receipt", parentSpan: root },
          () => callsResult(senderConfig, sent.id),
        );
        if (status === "failure") {
          fail(account, bundle);
          throw new Error("failed to submit bridge transaction");
        }
        if (hash && tracked) track(account, { ...tracked, id: hash }, { replaces: bundle, submission });
        setBridgeStatus(t("Bridge transaction submitted"));
      } finally {
        const keep = !isExaSender && expired && mountedRef.current;
        sourceKeptRef.current = keep;
        if (!isExaSender && !keep) await switchChain(senderConfig, { chainId: chain.id }).catch(reportError);
      }
    },
    onSuccess: (sent) => {
      sendingRef.current = false;
      if (sent === false) {
        if (!mountedRef.current) {
          traceRef.current
            ?.setAttribute("bridge.reason", "quote expired")
            .setStatus({ code: 2, message: "cancelled" })
            .end();
        }
        toast.warning(
          mountedRef.current
            ? t("The quote expired. Review the new amount and confirm again.")
            : t("The quote expired. Nothing was sent. Please try again."),
        );
        setBridgePreview(undefined);
        resetBridgeMutation();
        return;
      }
      traceRef.current?.setStatus({ code: 1 }).end();
      toast.success(
        bridgePreview?.operation === "swap" ? t("Swap transaction submitted") : t("Bridge transaction submitted"),
      );
      const accounts = senderAddress ? [senderAddress] : [];
      if (account && account.toLowerCase() !== senderAddress?.toLowerCase()) accounts.push(account);
      Promise.all(
        accounts.map((item) =>
          queryClient
            .cancelQueries({ queryKey: balancesOptions(item).queryKey })
            .then(() => queryClient.query({ ...balancesOptions(item), staleTime: 0 }))
            .catch(reportError),
        ),
      ).catch(reportError);
    },
    onError(error) {
      if (report(error)) {
        setBridgePreview(undefined);
        resetBridgeMutation();
        return;
      }
      toast.error(
        bridgePreview?.operation === "swap"
          ? t("Swap failed. Please try again.")
          : t("Bridge failed. Please try again."),
      );
    },
    onSettled: () => {
      setBridgeStatus(undefined);
    },
  });

  const {
    mutateAsync: executeTransfer,
    isPending: isTransferring,
    isSuccess: isTransferSuccess,
    isError: isTransferError,
    reset: resetTransferMutation,
  } = useSingleMutation<unknown, unknown>({
    retry: false,
    mutationKey: ["bridge", "transfer"],
    onMutate: () => {
      if (!sourceToken) return;
      setBridgePreview({ operation: "transfer", sourceToken, sourceAmount });
    },
    mutationFn: async () => {
      if (!senderAddress || !source || !account) throw new Error("missing transfer context");
      if (!isTransfer) throw new Error("transfer mutation invoked for different chains");
      const root = traceRef.current;
      sendingRef.current = true;
      root?.setAttributes({
        "bridge.operation": "transfer",
        "bridge.sender": "wallet",
        "bridge.from": source.chain,
        "bridge.to": source.chain,
        "bridge.asset": sourceToken?.symbol,
      });
      await startSpan({ name: "wallet.switch", op: "wallet.switch", parentSpan: root }, () =>
        switchChain(senderConfig, { chainId: source.chain }),
      );
      try {
        setBridgeStatus(t("Submitting transfer transaction..."));
        if (!isNativeSource && !transferSimulation) throw new Error("missing transfer simulation");
        const call =
          transferSimulation && !isNativeSource
            ? {
                to: transferSimulation.request.address,
                data: encodeFunctionData(transferSimulation.request),
                dataSuffix: transferSimulation.request.dataSuffix,
              }
            : { to: getAddress(account), value: sourceAmount };
        const { id } = await startSpan({ name: "wallet.send", op: "wallet.send", parentSpan: root }, () =>
          sendOwnerCalls({ account: senderAddress, chainId: source.chain, experimental_fallback: true, calls: [call] }),
        );
        if (
          (await startSpan({ name: "wallet.receipt", op: "wallet.receipt", parentSpan: root }, () =>
            callsStatus(senderConfig, id),
          )) === "failure"
        ) {
          throw new Error("failed to submit transfer transaction");
        }
        setBridgeStatus(t("Transfer transaction submitted"));
      } finally {
        if (source.chain !== chain.id) await switchChain(senderConfig, { chainId: chain.id }).catch(reportError);
      }
    },
    onSuccess: async () => {
      toast.success(t("Transfer transaction submitted"));
      await startSpan({ name: "balance", op: "balance", parentSpan: traceRef.current }, () =>
        Promise.all([
          queryClient.invalidateQueries({ queryKey: balancesOptions(senderAddress).queryKey }),
          queryClient.invalidateQueries({
            queryKey: balancesOptions(account).queryKey,
            refetchType:
              isNativeSource ||
              marketsOn(destinationChainId)?.some(({ asset }) => asset.toLowerCase() === source?.address.toLowerCase())
                ? "none"
                : "active",
          }),
        ]),
      );
      sendingRef.current = false;
      traceRef.current?.setStatus({ code: 1 }).end();
    },
    onError(error) {
      if (report(error)) {
        setBridgePreview(undefined);
        resetTransferMutation();
        return;
      }
      toast.error(t("Transfer failed. Please try again."));
    },
    onSettled: () => {
      setBridgeStatus(undefined);
    },
  });

  const isLoadingAssets = isSourcesPending && !bridge;
  const isTransferSimulationPending = transferSimulationEnabled && isSimulatingTransfer;
  const isBridgeQuoteLoading = bridgeQuoteEnabled && isBridgeQuoteFetching;

  const bridgeQuoteReady = !!quote;
  const processing =
    !!bridgePreview &&
    (isBridging || isBridgeSuccess || isBridgeError || isTransferring || isTransferSuccess || isTransferError);

  const isActionDisabled =
    isSourcesPending ||
    isLoadingAssets ||
    isBridgeQuoteLoading ||
    isBridging ||
    isTransferring ||
    (isTransfer && !isNativeSource && (!transferSimulation || !!transferSimulationError)) ||
    !senderAddress ||
    !account ||
    !sourceToken ||
    sourceAmount === 0n ||
    insufficientBalance ||
    (!!batch && (!exaEstimate || stale)) ||
    (isRemoteDestination && !isKYCFetched) ||
    (!isTransfer && (!bridgeQuoteReady || quoteExpired));

  const focused = useIsFocused();
  useCover(focused && processing);
  const closeSheet = () => {
    setSheet(undefined);
  };

  if (processing) {
    const status =
      isBridgeError || isTransferError ? "error" : isBridgeSuccess || isTransferSuccess ? "success" : "pending";
    const amount = Number(formatUnits(bridgePreview.sourceAmount, bridgePreview.sourceToken.decimals));
    const leave = () => {
      if (status !== "pending") {
        setRequested({ amount: 0n, whole: false });
        setBridgePreview(undefined);
        resetBridgeMutation();
        resetTransferMutation();
      }
      router.dismissTo(fundingExit("/activity"));
    };
    return (
      <StatusView
        state={status === "error" ? "failed" : status === "success" && isTransferSuccess ? "done" : "active"}
        title={
          status === "error"
            ? t("The deposit didn't go through")
            : status === "success" && isTransferSuccess
              ? t("Deposit received")
              : t("Depositing")
        }
        note={
          status === "error"
            ? isExaSender
              ? t("Your money is still in your account.")
              : t("Your money is still in your wallet.")
            : `${amount.toLocaleString(language, {
                maximumFractionDigits: Math.min(6, bridgePreview.sourceToken.decimals),
              })} ${bridgePreview.sourceToken.symbol}`
        }
        onClose={leave}
        footer={
          status !== "pending" && (
            <Button variant="secondary" onPress={leave}>
              <Button.Label>{status === "error" ? t("Back") : t("View activity")}</Button.Label>
            </Button>
          )
        }
      >
        {status !== "error" && (
          <Steps
            steps={[
              {
                title: isExaSender ? t("Confirm with your passkey") : t("Confirm in your wallet"),
                detail: status === "pending" ? bridgeStatus : undefined,
                state: status === "pending" ? "active" : "done",
              },
              {
                title: t("Delivered on {{network}}", { network: destinationNetwork }),
                detail:
                  status === "success" && !isTransferSuccess
                    ? t("It can take up to 10 minutes. You can close the app.")
                    : undefined,
                state: status === "pending" ? "todo" : isTransferSuccess ? "done" : "active",
              },
            ]}
          />
        )}
      </StatusView>
    );
  }

  const decimals = Math.min(8, sourceToken?.decimals ?? 8);
  const value =
    parseAmount(text, sourceToken?.decimals) === sourceAmount
      ? text
      : plainAmount(sourceAmount, sourceToken?.decimals ?? 18, decimals);
  const empty = !isLoadingAssets && assetGroups.length === 0;
  const ready = !!senderAddress && !!account && sourceAmount > 0n && !insufficientBalance;
  const problem =
    insufficientBalance && !isCapabilitiesLoading
      ? feeMessage
      : !isTransfer && !isSourcesPending && assetGroups.length > 0 && destinationTokens.length === 0
        ? t("Something went wrong. Please try again.")
        : ready
          ? bridgeQuoteError
            ? t("We can't get a quote for this amount right now.")
            : isEstimateError
              ? t("We couldn’t estimate the network fee. Please adjust the amount or try again later.")
              : transferSimulationError && isTransfer && !isNativeSource
                ? t("We couldn't prepare this transfer. Try another amount.")
                : undefined
          : undefined;
  const receives =
    receiveToken && toAmount !== undefined
      ? `${Number(formatUnits(toAmount, receiveToken.decimals)).toLocaleString(language, { maximumFractionDigits: 6 })} ${receiveToken.symbol}`
      : undefined;
  const cost = isTransfer ? undefined : lifiFeeUSD + transactionFeeUSD;

  function changeText(next: string) {
    setText(next);
    changeAmount(parseAmount(next, sourceToken?.decimals));
  }

  const available = sourceToken
    ? t("{{amount}} available", {
        amount: `${Number(formatUnits(sourceBalance, sourceToken.decimals)).toLocaleString(language, { maximumFractionDigits: 6 })} ${sourceToken.symbol}`,
      })
    : " ";
  function goBack() {
    back(() => {
      router.dismissTo("/(main)/(tabs)");
    });
  }
  const title = isExaSender
    ? t("Deposit")
    : connector
      ? t("From {{wallet}}", { wallet: connector.name })
      : t("From your wallet");
  const nothing = (
    <Prompt
      icon={Wallet}
      title={t("There's nothing to deposit in this wallet")}
      description={t("Add crypto to it, or send it straight to your Exa address.")}
    >
      <Button
        onPress={() => {
          router.replace("/add-funds/add-crypto");
        }}
      >
        <Button.Label>{t("Receive crypto")}</Button.Label>
      </Button>
    </Prompt>
  );
  const message = problem ? (
    <Text role="alert" footnote className="text-center text-danger">
      {problem}
    </Text>
  ) : refreshed === quoteInputs && !isBridging ? (
    <Text role="alert" footnote className="text-center text-warning">
      {t("The quote expired. Review the new amount and confirm again.")}
    </Text>
  ) : isRemoteDestination && isKYCFetched && !isKYCApproved ? (
    <Text footnote className="text-center text-warning">
      {t("They stay on {{network}} and don't earn yield until you verify your identity.", {
        network: destinationNetwork,
      })}
    </Text>
  ) : (
    receiveToken &&
    sourceAmount > 0n && (
      <Pressable
        role="button"
        aria-label={t("Deposit details")}
        className="min-h-11 flex-row items-center gap-1 active:opacity-70"
        onPress={() => {
          setSheet("details");
        }}
      >
        <Text footnote className="text-muted tabular-nums">
          {receives
            ? t("You receive {{amount}} on {{network}}", { amount: receives, network: destinationNetwork })
            : t("Finding the best price")}
        </Text>
        <ChevronRight size={16} className="text-subtle" />
      </Pressable>
    )
  );
  const chips = (
    <>
      {[25, 50, 75].map((percent) => (
        <Chip
          fill={!desktop}
          key={percent}
          label={`${percent}%`}
          disabled={sourceBalance === 0n}
          selected={sourceAmount > 0n && sourceAmount === (sourceBalance * BigInt(percent)) / 100n}
          onPress={() => {
            changeAmount((sourceBalance * BigInt(percent)) / 100n);
          }}
        />
      ))}
      <Chip
        fill={!desktop}
        label={t("All")}
        disabled={sourceBalance === 0n}
        selected={entry.whole}
        onPress={() => {
          maximize(sourceBalance);
        }}
      />
    </>
  );
  const submit = (
    <Button
      disabled={isActionDisabled}
      loading={ready && !problem && (isBridgeQuoteLoading || isTransferSimulationPending)}
      onPress={() => {
        if (isTransfer) {
          executeTransfer().catch(reportError);
          return;
        }
        if (!quote) return;
        setRefreshed(undefined);
        executeBridge({ at: quoteUpdatedAt, route: quote }).catch(reportError);
      }}
    >
      <Button.Label>{t("Deposit", { context: "home" })}</Button.Label>
    </Button>
  );
  const sheets = (
    <>
      <InfoSheet open={sheet === "details"} title={t("Deposit details")} onClose={closeSheet}>
        <View>
          <Term
            label={t("You receive")}
            leading={
              receiveToken && (
                <AssetLogo symbol={receiveToken.symbol} uri={receiveToken.logoURI} width={24} height={24} />
              )
            }
            loading={!receives}
            value={receives ?? ""}
            onPress={
              destinationTokens.length > 1
                ? () => {
                    setSheet("destination");
                  }
                : undefined
            }
          />
          <Term label={t("Network")} value={destinationNetwork} />
          {quote && destinationToken && (
            <Term
              label={t("Minimum received")}
              value={`${Number(formatUnits(BigInt(quote.estimate.toAmountMin), destinationToken.decimals)).toLocaleString(language, { maximumSignificantDigits: 6 })} ${destinationToken.symbol}`}
            />
          )}
          {cost !== undefined && <Term label={t("Cost")} loading={!quote} value={usd(cost, language)} />}
          {quote && <Term label={t("Provider")} value={quote.tool ?? quote.estimate.tool} />}
        </View>
        <Text footnote className="text-muted">
          {isRemoteDestination && isKYCApproved
            ? t("Deposits on {{network}} earn yield. They are not used for your Exa Card.", {
                network: destinationNetwork,
              })
            : isExaSender
              ? t("It can take up to 10 minutes. You can close the app.")
              : t("You confirm it in your wallet. It can take up to 10 minutes.")}
        </Text>
      </InfoSheet>
      <AssetSelectSheet
        title={t("What you're depositing")}
        open={sheet === "source"}
        onClose={closeSheet}
        groups={assetGroups}
        selected={source}
        onSelect={(chainId, token) => {
          const correlatedSymbol =
            token.symbol in tokenCorrelation
              ? tokenCorrelation[token.symbol as keyof typeof tokenCorrelation]
              : undefined;
          const destination = destinationFor(chainId, token);
          if (keyOf(chainId, token.address) !== sourceKey) {
            setText("");
            setRequested({ amount: 0n, whole: false });
          }
          setSelectedSource({ chain: chainId, address: token.address.toLowerCase() });
          if (
            destination &&
            destination.symbol === correlatedSymbol &&
            destination.symbol !== token.symbol &&
            (isExaSender || chainId !== destination.chain)
          ) {
            setSelectedDestination({
              address: destination.address,
              chain: destination.chain,
              source: keyOf(chainId, token.address),
            });
          }
        }}
      />
      <AssetSelectSheet
        hideBalances
        title={t("What you'll receive")}
        open={sheet === "destination"}
        onClose={closeSheet}
        groups={destinationAssetGroups}
        selected={receiveToken ? { chain: destinationChainId, address: receiveToken.address } : undefined}
        onSelect={(chainId, token) => {
          if (sourceKey) setSelectedDestination({ chain: chainId, address: token.address, source: sourceKey });
        }}
      />
    </>
  );
  if (desktop) {
    return (
      <Page width="narrow" title={title} onBack={goBack}>
        {empty ? (
          nothing
        ) : (
          <View className="gap-6 px-5">
            <View className="gap-3">
              <MoneyField
                focused
                label={t("You deposit")}
                decimals={decimals}
                danger={insufficientBalance}
                value={value === "0" ? "" : value}
                trailing={
                  <TokenPill
                    chainId={source?.chain}
                    label={t("Select asset to send")}
                    symbol={sourceToken?.symbol}
                    uri={sourceToken?.logoURI}
                    onPress={() => {
                      setSheet("source");
                    }}
                  />
                }
                onChange={changeText}
              />
              <View className="min-h-9.5 flex-row items-center justify-between gap-4">
                <Text footnote sensitive className="shrink text-muted tabular-nums">
                  {available}
                </Text>
                <View className="flex-row gap-1.5">{chips}</View>
              </View>
              <View className="min-h-11 items-start justify-center">{message}</View>
            </View>
            {submit}
          </View>
        )}
        {sheets}
      </Page>
    );
  }
  return (
    <SafeView className="size-full bg-background">
      <Header title={title} onBack={goBack} />
      {empty ? (
        nothing
      ) : (
        <>
          <View className="flex-1 items-center justify-center gap-2 px-5">
            <AmountDisplay editable value={value} className={insufficientBalance ? "text-danger" : undefined} />
            <Text footnote className="text-muted">
              {sourceToken?.symbol ?? " "}
            </Text>
            <View className="min-h-11 justify-center">{message}</View>
          </View>
          <View className="gap-2 px-5 pb-2">
            <Pressable
              role="button"
              aria-label={t("Select asset to send")}
              disabled={assetGroups.length === 0}
              className="min-h-15 flex-row items-center gap-3 rounded-2xl bg-surface px-3.5 py-2 active:bg-surface-secondary"
              onPress={() => {
                setSheet("source");
              }}
            >
              {isLoadingAssets ? (
                <Skeleton width={40} height={40} radius="round" />
              ) : (
                <AssetLogo
                  symbol={sourceToken?.symbol}
                  uri={sourceToken?.logoURI}
                  width={40}
                  height={40}
                  chainId={source?.chain}
                  network
                />
              )}
              <View className="flex-1">
                <Text subHeadline numberOfLines={1}>
                  {sourceToken ? (sourceToken.symbol === "USDC" ? t("Dollars (USDC)") : sourceToken.name) : " "}
                </Text>
                <Text footnote sensitive className="text-muted tabular-nums">
                  {available}
                </Text>
              </View>
              <ChevronDown size={18} className="text-subtle" />
            </Pressable>
            <View className="flex-row gap-2">{chips}</View>
          </View>
          <Keypad decimals={decimals} value={value === "0" ? "" : value} onChange={changeText} />
          <Footer>{submit}</Footer>
        </>
      )}
      {sheets}
    </SafeView>
  );
}

const networks = [chain.id, ...[...protocols.keys()].filter((id) => id !== chain.id)];
const remotes = networks.slice(1);

function byNetwork<T>(results: { data?: { markets?: T }; isLoading: boolean }[]): {
  data: Partial<Record<number, T>>;
  isLoading: boolean;
} {
  return {
    data: Object.fromEntries(remotes.map((chainId, index) => [chainId, results[index]?.data?.markets])),
    isLoading: results.some(({ isLoading }) => isLoading),
  };
}

function pick(id: number, tokens: Token[] | undefined, symbol: string) {
  const token = tokens?.find((candidate) => candidate.symbol === symbol);
  return token && { address: token.address, chain: id, symbol: token.symbol };
}

function keyOf(chainId: number, address: string) {
  return `${chainId}:${address.toLowerCase()}`;
}
