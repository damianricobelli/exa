import React, { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, View } from "react-native";

import { setStringAsync } from "expo-clipboard";
import { useIsFocused, useLocalSearchParams, useRouter } from "expo-router";

import { ChainType } from "@lifi/sdk";
import { keepPreviousData, skipToken, useQueries, useQuery } from "@tanstack/react-query";
import { getTransactionReceipt, readContract } from "@wagmi/core/actions";
import { parse, safeParse } from "valibot";
import {
  encodeFunctionData,
  erc20Abi,
  erc4626Abi,
  formatUnits,
  getAddress,
  isAddressEqual,
  maxUint256,
  parseAbi,
  parseEventLogs,
  zeroAddress as viemZeroAddress,
  zeroHash,
} from "viem";
import { useReadContract } from "wagmi";

import chain, { alchemyChains, proposalManagerAddress } from "@exactly/common/generated/chain";
import { proposalManagerAbi } from "@exactly/common/generated/hooks";
import ProposalType from "@exactly/common/proposal-type";
import shortenHex from "@exactly/common/shorten-hex";
import { Address } from "@exactly/common/validation";
import { WAD, withdrawLimit } from "@exactly/lib";

import Retry from "./retry";
import WhenTerm from "./when-term";
import { CircleAlert } from "../../generated/icons/circle-alert";
import { estimateCalls } from "../../utils/account-client";
import decodeProposal from "../../utils/decode-proposal";
import ensOptions, { ensName } from "../../utils/ens-options";
import estimate from "../../utils/estimate";
import executionOptions from "../../utils/execution-options";
import floorCents from "../../utils/floor-cents";
import {
  balancesOptions,
  classify,
  getRouteFrom,
  lifiChainsOptions,
  lifiTokensOptions,
  quoteValidity,
  reachOptions,
  routeCalls,
  statsOptions,
  statusOptions,
  trackable,
} from "../../utils/lifi";
import networkOptions, { marketWETH, refreshNetworks } from "../../utils/network-options";
import { fiatPrefix } from "../../utils/offramp";
import parseAmount from "../../utils/parse-amount";
import plainAmount from "../../utils/plain-amount";
import { format } from "../../utils/precision";
import queryClient, { migrateContacts } from "../../utils/query-client";
import reportError, { classifyError } from "../../utils/report-error";
import { toast } from "../../utils/toast";
import usd from "../../utils/usd";
import useAccount from "../../utils/use-account";
import useBack from "../../utils/use-back";
import { bundleId, fail, track } from "../../utils/use-bridges";
import useConfirmTitle from "../../utils/use-confirm-title";
import useCover from "../../utils/use-cover";
import useDestinations from "../../utils/use-destinations";
import useNow from "../../utils/use-now";
import useSchedule from "../../utils/use-schedule";
import useSend from "../../utils/use-send";
import useSimulateProposal from "../../utils/use-simulate-proposal";
import useSingleMutation from "../../utils/use-single-mutation";
import exa from "../../utils/wagmi/exa";
import useEstimateContractGas from "../../utils/wagmi/use-estimate-contract-gas";
import SendPage from "../desktop/send-page";
import AmountDisplay from "../shared/amount-display";
import AssetLogo from "../shared/asset-logo";
import ChainLogo from "../shared/chain-logo";
import Footer from "../shared/footer";
import Header from "../shared/header";
import InfoSheet from "../shared/info-sheet";
import PendingNotice from "../shared/pending-notice";
import Prompt from "../shared/prompt";
import ReviewHero from "../shared/review-hero";
import SafeView from "../shared/safe-view";
import SelectSheet from "../shared/select-sheet";
import Skeleton from "../shared/skeleton";
import StatusActions from "../shared/status-actions";
import StatusView from "../shared/status-view";
import Steps from "../shared/steps";
import Button from "../shared/styled-button";
import Term from "../shared/term";
import Text from "../shared/text";
import TransactionDetails from "../shared/transaction-details";
import TransferSteps from "../shared/transfer-steps";
import Warning from "../shared/warning";

import type { ExtendedTransactionInfo } from "@lifi/sdk";
import type { Hex, Log } from "viem";

export default function Confirm({
  blocked: refused = false,
  form,
  params,
  settling = false,
}: {
  blocked?: boolean;
  form?: React.ReactNode;
  params?: Record<string, string | undefined>;
  settling?: boolean;
}) {
  const router = useRouter();
  const back = useBack();
  const { address } = useAccount();
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const confirmTitle = useConfirmTitle();

  const {
    asset: assetParameter,
    fromChain,
    toChain,
    toToken,
    amount,
    entry,
    fromAmount: fromAmountParameter,
    max: maxParameter,
    receiver: receiverParameter,
    ens: ensParameter,
    chainType,
    network,
    display,
  } = { ...useLocalSearchParams(), ...params };
  const payParse = safeParse(Address, assetParameter);
  const pay = payParse.success ? payParse.output : undefined;
  const zeroAddress = parse(Address, viemZeroAddress);
  const receiver = typeof receiverParameter === "string" ? receiverParameter : "";
  const name = typeof ensParameter === "string" ? ensName(ensParameter) : undefined;
  const receiverParse = safeParse(Address, receiverParameter);
  const receiverHex = receiverParse.success ? receiverParse.output : undefined;
  const payChain = typeof fromChain === "string" ? Number(fromChain) : chain.id;
  const destinationChain = typeof toChain === "string" ? Number(toChain) : chain.id;
  const requestedAmount = typeof amount === "string" && /^\d+$/.test(amount) ? BigInt(amount) : 0n;
  const {
    data: resolved,
    isLoading: isResolving,
    isError: isResolveError,
    isFetching: isResolveFetching,
    refetch: refetchResolved,
  } = useQuery(ensOptions(name, destinationChain));
  const remote = useMemo(() => (destinationChain === chain.id ? [] : [destinationChain]), [destinationChain]);
  const { unsupported, isLoading: isGateLoading } = useDestinations(receiverParameter, remote);
  const blocked = unsupported.length > 0;
  const unverified =
    !!name &&
    (isResolveError || (resolved !== undefined && !(resolved && receiverHex && isAddressEqual(resolved, receiverHex))));
  const ens = name && resolved === receiverHex ? name : "";

  const { data: balances } = useQuery(balancesOptions(address));
  const payNetworkOptions = networkOptions(address, payChain);
  const { data: payMarkets } = useQuery({ ...payNetworkOptions, select: ({ markets }) => markets });
  const { data: manager } = useQuery({ ...payNetworkOptions, select: ({ proposalManager }) => proposalManager });
  const market = payMarkets?.find((candidate) => candidate.market === pay);
  const [paid, setPaid] = useState<NonNullable<typeof balances>[number][number]>();
  const external =
    paid ?? balances?.[payChain]?.find((token) => token.address.toLowerCase() === pay?.toLowerCase()) ?? null;
  const paySymbol = market ? (market.symbol.slice(3) === "WETH" ? "ETH" : market.symbol.slice(3)) : external?.symbol;
  const payDecimals = market?.decimals ?? external?.decimals ?? 18;
  const payUnderlying = market?.asset ?? external?.address;
  const payDelivered = market && market.market === marketWETH(payChain) ? zeroAddress : payUnderlying;

  const externalAddress = useMemo(() => {
    const { success, output } = safeParse(Address, external?.address);
    return success ? output : zeroAddress;
  }, [external?.address, zeroAddress]);

  const isNativeTransfer = !!external && externalAddress === zeroAddress;

  const { data: chains } = useQuery(lifiChainsOptions);
  const { data: reach } = useQuery(reachOptions);
  const { data: tokens, isFetching: isTokensFetching, refetch: refetchTokens } = useQuery(lifiTokensOptions);
  const routed =
    destinationChain !== payChain ||
    (typeof toToken === "string" && toToken.toLowerCase() !== payDelivered?.toLowerCase());
  const { data: destinationStats } = useQuery({
    ...statsOptions(destinationChain, typeof toToken === "string" ? toToken : zeroAddress),
    enabled: typeof toToken === "string" && routed && !!payDelivered,
  });
  const { data: payStats } = useQuery({
    ...statsOptions(payChain, external?.address ?? zeroAddress),
    enabled: !market && !!external,
  });
  const payPrice = market ? market.usdPrice : parseAmount(payStats?.priceUSD ?? external?.priceUSD, 18);
  const networkName =
    chains?.find((item) => item.id === destinationChain)?.name ??
    alchemyChains.get(destinationChain)?.name ??
    chain.name;
  const destination = useMemo(() => {
    if (typeof toToken !== "string") return;
    if (
      destinationChain === payChain &&
      payDelivered &&
      paySymbol &&
      toToken.toLowerCase() === payDelivered.toLowerCase()
    ) {
      return {
        address: payDelivered,
        decimals: payDecimals,
        logoURI: external?.logoURI,
        price: payPrice,
        symbol: paySymbol,
      };
    }
    const token = tokens?.find(
      (item) =>
        item.chainId === (destinationChain as typeof item.chainId) &&
        item.address.toLowerCase() === toToken.toLowerCase(),
    );
    if (token) {
      return {
        address: token.address,
        decimals: token.decimals,
        logoURI: token.logoURI,
        price: parseAmount(destinationStats?.priceUSD ?? token.priceUSD, 18),
        symbol: token.symbol,
      };
    }
  }, [
    toToken,
    tokens,
    destinationStats?.priceUSD,
    destinationChain,
    payChain,
    payDelivered,
    paySymbol,
    payDecimals,
    payPrice,
    external?.logoURI,
  ]);

  const destinationAddress = destination?.address;
  const sponsored = payChain === chain.id;
  const [gasReserve, setGasReserve] = useState(0n);
  const [fit, setFit] = useState(false);
  const balance = external && !sponsored ? external.amount : undefined;
  const redeem =
    !routed &&
    maxParameter === "true" &&
    !!market &&
    market.floatingDepositShares > 0n &&
    !!payMarkets &&
    withdrawLimit(payMarkets, market.market) >= market.floatingDepositAssets;
  const requestedFrom = routed
    ? typeof fromAmountParameter === "string" && /^\d+$/.test(fromAmountParameter)
      ? BigInt(fromAmountParameter)
      : 0n
    : redeem
      ? market.floatingDepositAssets
      : requestedAmount;
  const whole = balance !== undefined && (fit || requestedFrom === balance);
  const fromAmount = whole ? balance - gasReserve : requestedFrom;
  const destinationAmount = routed ? requestedAmount : fromAmount;

  const [sheet, setSheet] = useState<"address" | "cost" | "network">();
  const [confirmed, setConfirmed] = useState<Awaited<ReturnType<typeof getRouteFrom>>>();
  const [denied, setDenied] = useState<string[]>([]);
  const [enableSimulations, setEnableSimulations] = useState(true);
  const { complete: completeSchedule, editing, save, saving, setWhen, when } = useSchedule();

  const {
    request: proposeSimulation,
    error: proposeError,
    delay: proposeDelay,
    isPending: isProposePending,
    queued,
    refetch: refetchPropose,
  } = useSimulateProposal({
    account: address,
    chainId: payChain,
    amount: redeem ? market.floatingDepositShares : fromAmount,
    market: market?.market,
    ...(redeem ? { proposalType: ProposalType.Redeem, assets: fromAmount } : { proposalType: ProposalType.Withdraw }),
    receiver: receiverHex,
    enabled:
      enableSimulations &&
      !routed &&
      !!market &&
      !!address &&
      fromAmount > 0n &&
      !!receiverHex &&
      receiverHex !== zeroAddress,
  });

  const {
    data: quote,
    dataUpdatedAt: routeUpdatedAt,
    error: routeError,
    errorUpdatedAt: routeErroredAt,
    errorUpdateCount: routeErrors,
    isFetching: isRouteFetching,
    refetch: refetchRoute,
  } = useQuery({
    queryKey: [
      "lifi",
      "route",
      "send",
      address,
      payChain,
      payUnderlying,
      destinationChain,
      destinationAddress,
      receiver,
      denied,
      String(fromAmount),
      !!market,
    ],
    queryFn: () => {
      if (!address || !payUnderlying || !destinationAddress) throw new Error("missing route parameters");
      return getRouteFrom({
        fromChainId: payChain,
        toChainId: destinationChain,
        fromTokenAddress: payUnderlying,
        toTokenAddress: destinationAddress,
        fromAmount,
        fromAddress: address,
        toAddress: receiver,
        denyBridges: destinationChain === payChain ? undefined : denied,
        denyExchanges:
          destinationChain === payChain ? Object.fromEntries(denied.map((tool) => [tool, true])) : undefined,
        nativeless: !!market, // cspell:ignore nativeless
      }).catch((error: unknown) => {
        reportError(error, {
          level: "warning",
          extra: { lifi: (error as { cause?: { responseBody?: unknown } }).cause?.responseBody },
        });
        throw error;
      });
    },
    enabled:
      routed &&
      confirmed === undefined &&
      !!address &&
      !!payUnderlying &&
      !!destinationAddress &&
      fromAmount > 0n &&
      !!receiver &&
      !blocked &&
      !unverified,
    refetchInterval: ({ state }) => (state.error && classify(state.error) !== "quote" ? false : quoteValidity / 3),
    retry: false,
    meta: { dropError: () => true },
  });
  const route = confirmed ?? quote;
  const now = useNow(!!routeUpdatedAt || !!confirmed);
  const quoteSeconds = route
    ? Math.max(0, Math.ceil((routeUpdatedAt + quoteValidity / 3 - Math.max(now, routeUpdatedAt)) / 1000))
    : undefined;
  const quoteExpired = !!route && now >= routeUpdatedAt + quoteValidity;

  const neutralAsset = useMemo(() => {
    const { success, output } = safeParse(Address, payMarkets?.find(({ asset }) => asset !== payUnderlying)?.asset);
    return success ? output : undefined;
  }, [payMarkets, payUnderlying]);

  const {
    request: bridgePropose,
    error: bridgeProposeError,
    delay: bridgeDelay,
    refetch: refetchBridgePropose,
  } = useSimulateProposal({
    account: address,
    chainId: payChain,
    amount: fromAmount,
    market: market?.market,
    proposalType: ProposalType.Swap,
    assetOut: neutralAsset,
    minAmountOut: 0n,
    route: route?.data,
    fresh: () => !!confirmed || Date.now() < routeUpdatedAt + quoteValidity,
    enabled: enableSimulations && routed && !!market && !!address && !!route && !!neutralAsset && fromAmount > 0n,
  });

  const payNetwork = chains?.find((item) => item.id === payChain);
  const {
    data: wrap,
    error: lookupError,
    isEnabled: isWrapEnabled,
    isFetching: isWrapFetching,
    refetch: refetchWrap,
  } = useQuery({
    queryKey: ["lifi", "wrapper", payChain],
    queryFn: async () => {
      const networks = await queryClient.query({ ...lifiChainsOptions, staleTime: "static" });
      const { diamondAddress } = networks.find((item) => item.id === payChain) ?? {};
      if (!diamondAddress) throw new Error(`unsupported chain ${payChain}`);
      const diamond = getAddress(diamondAddress);
      const wrapper = await readContract(exa, {
        address: diamond,
        chainId: payChain,
        abi: parseAbi(["function getPeripheryContract(string name) view returns (address)"]),
        functionName: "getPeripheryContract",
        args: ["TokenWrapper"],
      });
      return {
        diamond,
        wrapper,
        token: await readContract(exa, {
          address: wrapper,
          chainId: payChain,
          abi: parseAbi(["function wrappedToken() view returns (address)"]),
          functionName: "wrappedToken",
        }).catch(async () => {
          const abi = parseAbi([
            "function WRAPPED_TOKEN() view returns (address)",
            "function CONVERTER() view returns (address)",
          ]);
          const [token, converter] = await Promise.all([
            readContract(exa, { address: wrapper, chainId: payChain, abi, functionName: "WRAPPED_TOKEN" }),
            readContract(exa, { address: wrapper, chainId: payChain, abi, functionName: "CONVERTER" }),
          ]);
          if (converter !== token) throw new Error("unsupported wrapper");
          return token;
        }),
      };
    },
    enabled: isNativeTransfer && !routed,
    staleTime: Infinity,
  });
  const wrapError = isWrapEnabled && !wrap ? lookupError : null;

  const {
    data: erc20TransferSimulation,
    error: erc20TransferError,
    isFetching: isErc20TransferSimulating,
    refetch: refetchErc20Transfer,
  } = useEstimateContractGas({
    address: externalAddress,
    chainId: payChain,
    abi: parseAbi(["function transfer(address to, uint256 amount)"]),
    functionName: "transfer",
    args: receiverHex ? [receiverHex, fromAmount] : undefined,
    query: {
      enabled:
        enableSimulations &&
        !routed &&
        !!external &&
        !isNativeTransfer &&
        !!address &&
        fromAmount > 0n &&
        !!receiverHex &&
        receiverHex !== zeroAddress,
    },
  });

  const { data: approved, refetch: refetchAllowance } = useReadContract({
    address: payUnderlying ? getAddress(payUnderlying) : undefined,
    chainId: payChain,
    abi: erc20Abi,
    functionName: "allowance",
    args: address && route ? [address, getAddress(route.estimate.approvalAddress)] : undefined,
    query: { enabled: routed && !isNativeTransfer && !!address && !!payUnderlying && !!route, staleTime: 0 },
  });
  const calls = useMemo(() => {
    if (market) {
      const proposal = routed ? bridgePropose : proposeSimulation;
      if (sponsored || !proposal) return;
      const { address: to, abi, functionName, args } = proposal;
      return [{ to, data: encodeFunctionData({ abi, functionName, args }) }];
    }
    if (!external || !address || fromAmount <= 0n) return;
    if (routed) {
      if (!route || !payUnderlying || (!isNativeTransfer && approved === undefined)) return;
      return routeCalls(route, isNativeTransfer ? maxUint256 : (approved ?? 0n));
    }
    if (!receiverHex || receiverHex === zeroAddress) return;
    if (isNativeTransfer) {
      if (!wrap) return;
      return [
        {
          to: wrap.token,
          value: fromAmount,
          data: encodeFunctionData({ abi: parseAbi(["function deposit() payable"]), functionName: "deposit" }),
        },
        {
          to: wrap.token,
          data: encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [wrap.diamond, fromAmount] }),
        },
        {
          to: wrap.diamond,
          data: encodeFunctionData({
            abi: parseAbi([
              "struct SwapData { address callTo; address approveTo; address sendingAssetId; address receivingAssetId; uint256 fromAmount; bytes callData; bool requiresDeposit; }",
              "function swapTokensSingleV3ERC20ToNative(bytes32 transactionId, string integrator, string referrer, address receiver, uint256 minAmountOut, SwapData swapData)",
            ]),
            functionName: "swapTokensSingleV3ERC20ToNative",
            args: [
              zeroHash,
              "exa_app",
              "",
              receiverHex,
              fromAmount,
              {
                callTo: wrap.wrapper,
                approveTo: wrap.wrapper,
                sendingAssetId: wrap.token,
                receivingAssetId: zeroAddress,
                fromAmount,
                callData: encodeFunctionData({ abi: parseAbi(["function withdraw()"]), functionName: "withdraw" }),
                requiresDeposit: true,
              },
            ],
          }),
        },
      ];
    }
    return [
      {
        to: externalAddress,
        data: encodeFunctionData({
          abi: parseAbi(["function transfer(address to, uint256 amount)"]),
          functionName: "transfer",
          args: [receiverHex, fromAmount],
        }),
      },
    ];
  }, [
    address,
    approved,
    bridgePropose,
    external,
    externalAddress,
    fromAmount,
    isNativeTransfer,
    market,
    payUnderlying,
    proposeSimulation,
    receiverHex,
    route,
    routed,
    sponsored,
    wrap,
    zeroAddress,
  ]);
  const spend = external
    ? fromAmount > 0n
      ? routed
        ? route?.spend
        : { amount: fromAmount, token: externalAddress }
      : undefined
    : market
      ? { amount: 0n, token: getAddress(market.market) }
      : undefined;
  const {
    data: transferEstimate,
    error: transferEstimateError,
    isFetching: isTransferEstimating,
    isPlaceholderData: isTransferEstimateStale,
    refetch: refetchTransferEstimate,
  } = useQuery({
    queryKey: [
      "estimateCalls",
      payChain,
      calls,
      spend,
      balances?.[payChain]?.map((token) => [token.address, token.amount]),
    ],
    queryFn: () => {
      if (!calls) throw new Error("no calls ready");
      return estimateCalls(exa, payChain, calls, spend);
    },
    enabled: () => enableSimulations && !!calls && (!route || Date.now() < routeUpdatedAt + quoteValidity),
    placeholderData: keepPreviousData,
  });

  const nativeToken = payNetwork?.nativeToken;
  const networkCost = sponsored ? 0n : nativeToken ? transferEstimate?.cost : undefined;
  const networkFeeUSD = sponsored
    ? 0
    : networkCost !== undefined && nativeToken
      ? Number(formatUnits(networkCost, nativeToken.decimals)) * Number(nativeToken.priceUSD)
      : undefined;
  const deficit = isTransferEstimateStale ? undefined : transferEstimate?.shortfall;
  const ownerPays = !isTransferEstimateStale && !!transferEstimate?.owner;
  const reducible =
    balance !== undefined &&
    !!deficit &&
    (deficit.native ? isNativeTransfer : deficit.token.address.toLowerCase() === externalAddress.toLowerCase()) &&
    deficit.amount < balance;
  if (whole && reducible && deficit.amount > gasReserve) setGasReserve(deficit.amount);
  const insufficientGas = !!deficit;
  useQuery({
    ...balancesOptions(address),
    refetchInterval: deficit ? quoteValidity / 3 : false,
    notifyOnChangeProps: [],
  });
  const {
    sendCalls,
    submitted,
    ownerSent,
    status,
    queryKey: sendKey,
  } = useSend(payChain, {
    key: ["transfer", address, pay, destinationChain, toToken, receiverHex ?? receiver, String(entry ?? amount)],
    spend,
  });
  const { data: submission } = useQuery<{ amount: bigint; at: number; paid?: typeof paid; route?: typeof route }>({
    queryKey: [...sendKey, "sent"],
    queryFn: skipToken,
  });
  const [resumed, setResumed] = useState(!!submitted);
  if (resumed && submission?.route && !confirmed) setConfirmed(submission.route);
  if (resumed && submission?.paid && !paid) setPaid(submission.paid);
  if (resumed && enableSimulations) setEnableSimulations(false);
  const sentRef = useRef<typeof submission>(undefined);
  const onSent = () => queryClient.setQueryData([...sendKey, "sent"], sentRef.current);
  const {
    mutate: send,
    data: sentReceipt,
    isPending: sending,
    isSuccess: delivered,
    isError: sendFailed,
    submittedAt: mutatedAt,
    reset,
  } = useSingleMutation({
    onMutate(resume: boolean) {
      setResumed(false);
      setEnableSimulations(false);
      if (external) setPaid(external);
      if (!resume) {
        sentRef.current = {
          amount: destinationAmount,
          at: Date.now(),
          paid: external ?? undefined,
          route: routed ? route : undefined,
        };
      }
    },
    onSuccess() {
      completeSchedule();
      if (!external) return;
      queryClient.invalidateQueries({ queryKey: ["lifi", "balances"] }).catch(reportError);
      refreshNetworks().catch(reportError);
    },
    async mutationFn(resume: boolean) {
      if (resume) return sendCalls([], { onFailure: (bundle) => fail(address, bundleId(bundle)) });
      if ((!sendReady && !submitted) || !receiver) throw new Error("not ready");
      if (routed) {
        if (!route || !payUnderlying) throw new Error("no route ready");
        setConfirmed(route);
        const callbacks = {
          onFailure: (bundle: string) => fail(address, bundleId(bundle)),
          onSent: (bundle: string) => {
            onSent();
            if (!address || !destination) return;
            track(address, {
              amount: route.toAmount,
              bundle,
              duration: arrival,
              fromChain: payChain,
              id: bundleId(bundle),
              manager,
              receiver: receiverHex && isAddressEqual(receiverHex, address) ? undefined : (receiverHex ?? receiver),
              toChain: destinationChain,
              tool: route.tool,
              toToken: destination,
            });
          },
        };
        if (bridgePropose) {
          const { address: to, abi, functionName, args } = bridgePropose;
          return sendCalls([{ to, data: encodeFunctionData({ abi, functionName, args }) }], callbacks);
        }
        const { data: allowed = 0n } = isNativeTransfer ? { data: maxUint256 } : await refetchAllowance();
        return sendCalls(routeCalls(route, allowed), callbacks);
      }
      if (proposeSimulation) {
        const { address: to, abi, functionName, args } = proposeSimulation;
        return sendCalls([{ to, data: encodeFunctionData({ abi, functionName, args }) }], { onSent });
      }
      if (isNativeTransfer && calls) return sendCalls(calls, { onSent });
      if (erc20TransferSimulation) {
        const { address: to, abi, functionName, args } = erc20TransferSimulation.request;
        return sendCalls([{ to, data: encodeFunctionData({ abi, functionName, args }) }], { onSent });
      }
      throw new Error("no simulation ready");
    },
    onError(error) {
      setEnableSimulations(true);
      if (!queryClient.getQueryData(sendKey)) setPaid(undefined);
      if (reportError(error).authKnown) retry();
    },
  });
  const restored = resumed ? status : undefined;
  const pending = sending || !!restored?.isFetching;
  const success = delivered || restored?.data?.status === "success";
  const sendError = sendFailed || !!restored?.isError || (!!restored?.data && restored.data.status !== "success");
  const receipt = sentReceipt ?? (restored?.data?.status === "success" ? restored.data.receipts?.[0] : undefined);
  const submittedAt = submission?.at ?? mutatedAt;

  function retry() {
    if (submitted) {
      send(true);
      return;
    }
    setResumed(false);
    setConfirmed(undefined);
    setPaid(undefined);
    setEnableSimulations(true);
    reset();
  }

  const sendReady = useMemo(() => {
    if (
      fromAmount <= 0n ||
      !destination ||
      insufficientGas ||
      quoteExpired ||
      isGateLoading ||
      isResolving ||
      blocked ||
      unverified
    ) {
      return false;
    }
    const estimated = !!transferEstimate && !isTransferEstimateStale && networkCost !== undefined;
    const gasReady = sponsored || estimated;
    if (routed) return !!route && (market ? !!bridgePropose && gasReady : !!payUnderlying && estimated);
    return market
      ? !!proposeSimulation && gasReady
      : !!external && estimated && (isNativeTransfer || !!erc20TransferSimulation);
  }, [
    blocked,
    bridgePropose,
    destination,
    external,
    fromAmount,
    insufficientGas,
    isGateLoading,
    isNativeTransfer,
    isResolving,
    isTransferEstimateStale,
    market,
    networkCost,
    payUnderlying,
    proposeSimulation,
    quoteExpired,
    route,
    routed,
    sponsored,
    erc20TransferSimulation,
    transferEstimate,
    unverified,
  ]);

  const hash = receipt?.transactionHash;
  const proposal = useMemo(
    () => receipt && address && decodeProposal(receipt, address, manager),
    [receipt, address, manager],
  );
  const { data: execution } = useQuery(
    executionOptions(payChain, address, proposal?.proposalManager, proposal?.nonce, proposal?.since),
  );
  const executionHash = execution?.executed ? execution.hash : undefined;
  const { data: withdrawn } = useQuery({
    queryKey: ["proposal", "withdrawn", payChain, executionHash, address, market?.market],
    queryFn:
      executionHash && address && !routed && market
        ? async () => {
            const { logs } = await getTransactionReceipt(exa, { hash: executionHash, chainId: payChain });
            const [log] = parseEventLogs({
              abi: erc4626Abi,
              eventName: "Withdraw",
              args: { owner: address },
              logs: emitted(logs, market.market),
            });
            return log?.args.assets ?? null;
          }
        : skipToken,
    staleTime: Infinity,
  });
  const moved = useMemo(() => {
    if (!receipt || !address || routed) return;
    const { logs } = receipt;
    if (market) {
      if (typeof withdrawn === "bigint") return withdrawn;
      const [log] = parseEventLogs({
        abi: proposalManagerAbi,
        eventName: "Proposed",
        args: { account: address },
        logs: emitted(logs, proposal?.proposalManager ?? proposalManagerAddress),
      });
      if (!log) return;
      const { proposalType, amount: proposed } = log.args;
      return proposalType === (ProposalType.Redeem as number) && market.totalFloatingDepositShares > 0n
        ? (proposed * market.totalFloatingDepositAssets) / market.totalFloatingDepositShares
        : proposed;
    }
    if (isNativeTransfer) {
      const [log] = parseEventLogs({ abi: wrapAbi, args: { dst: address }, logs: emitted(logs, wrap?.token) });
      return log?.args.wad;
    }
    const [log] = parseEventLogs({
      abi: erc20Abi,
      eventName: "Transfer",
      args: { from: address, to: receiverHex },
      logs: emitted(logs, externalAddress),
    });
    return log?.args.value;
  }, [
    receipt,
    address,
    routed,
    market,
    withdrawn,
    proposal?.proposalManager,
    isNativeTransfer,
    wrap?.token,
    externalAddress,
    receiverHex,
  ]);
  const { data: routeStatus } = useQuery(
    statusOptions(
      routed ? (proposal ? executionHash : hash) : undefined,
      destinationChain,
      route?.tool,
      payChain,
      route?.estimate.executionDuration,
    ),
  );
  const failed =
    (sendError && !submitted) ||
    execution?.executed === false ||
    routeStatus?.status === "FAILED" ||
    routeStatus?.substatus === "REFUNDED"; // cspell:ignore substatus
  const processing =
    !failed &&
    (routed && destinationChain !== payChain
      ? trackable && routeStatus?.status !== "DONE"
      : !!proposal && !executionHash);
  useEffect(() => {
    if (routeStatus?.status !== "DONE" && routeStatus?.status !== "FAILED") return;
    queryClient.invalidateQueries({ queryKey: ["lifi", "balances"] }).catch(reportError);
    refreshNetworks().catch(reportError);
  }, [routeStatus?.status]);
  useEffect(() => {
    if (!executionHash) return;
    queryClient.invalidateQueries({ queryKey: payNetworkOptions.queryKey }).catch(reportError);
  }, [executionHash]); // eslint-disable-line @eslint-react/exhaustive-deps -- query key changes every render

  useEffect(() => {
    if (!resumed || !success) return;
    queryClient.invalidateQueries({ queryKey: ["lifi", "balances"] }).catch(reportError);
    refreshNetworks().catch(reportError);
  }, [resumed, success]);

  useEffect(() => {
    if (!success || !receiver) return;
    migrateContacts(address);
    queryClient.setQueryData<undefined | { address: string; chainType?: ChainType; date?: number; ens: string }[]>(
      ["contacts", "recent", address],
      (old) =>
        [
          {
            address: receiver,
            chainType: typeof chainType === "string" ? (chainType as ChainType) : ChainType.EVM,
            ens,
            date: Date.now(),
          },
          ...(old ?? []).filter((contact) => contact.address !== receiver),
        ].slice(0, 20),
    );
  }, [success, receiver, chainType, ens, address]);

  const { data: sends } = useQuery<Record<string, number> | undefined>({ queryKey: ["sends"] });
  const sendPrefix = `${address}:${destinationChain}:${destinationAddress}:${receiver.toLowerCase()}`;
  const amountKey = `${sendPrefix}:${String(amount)}`;
  const entryKey = `${sendPrefix}:${String(entry ?? amount)}`;
  const repeated = Math.max(sends?.[amountKey] ?? 0, sends?.[entryKey] ?? 0) > now - 3_600_000;
  const recordRef = useRef<{ before: Record<string, number>; keys: string[] }>(undefined);
  useEffect(() => {
    if (!submitted) return;
    queryClient.setQueryData<Record<string, number>>(["sends"], (old = {}) => {
      recordRef.current ??= { before: old, keys: [amountKey, entryKey] };
      const date = Date.now();
      return { ...old, [amountKey]: date, [entryKey]: date };
    });
  }, [submitted, amountKey, entryKey]);
  useEffect(() => {
    if (!failed || !recordRef.current) return;
    const { before, keys } = recordRef.current;
    recordRef.current = undefined;
    queryClient.setQueryData<Record<string, number>>(["sends"], (old = {}) =>
      Object.fromEntries([
        ...Object.entries(old).filter(([key]) => !keys.includes(key)),
        ...Object.entries(before).filter(([key]) => keys.includes(key)),
      ]),
    );
  }, [failed]);

  const sentAmount = (pending || success || sendError ? submission?.amount : undefined) ?? destinationAmount;
  const received = useMemo(() => {
    const settled =
      routeStatus && "receiving" in routeStatus ? (routeStatus.receiving as ExtendedTransactionInfo) : undefined;
    if (settled?.amount) {
      return {
        amount: BigInt(settled.amount),
        decimals: settled.token?.decimals ?? destination?.decimals ?? 18,
        logoURI: settled.token?.logoURI ?? destination?.logoURI,
        price: settled.token?.priceUSD ? parseAmount(settled.token.priceUSD, 18) : (destination?.price ?? 0n),
        symbol: settled.token?.symbol ?? destination?.symbol,
      };
    }
    const quoted = routed ? route?.toAmount : (moved ?? sentAmount);
    return destination && quoted !== undefined ? { ...destination, amount: quoted } : undefined;
  }, [routeStatus, routed, route?.toAmount, destination, moved, sentAmount]);
  const receivedTokens = received ? Number(formatUnits(received.amount, received.decimals)) : 0;
  const receivedUSD = received
    ? Number(formatUnits(floorCents((received.amount * received.price) / 10n ** BigInt(received.decimals)), 18))
    : 0;
  const receivedAmount = receivedTokens.toLocaleString(language, { maximumFractionDigits: 8 });
  const receivedSymbol = received?.symbol ?? "";

  const totalAmount = route ? BigInt(route.estimate.fromAmount) : fromAmount;
  const feePercent = useMemo(() => {
    if (!route || !destination) return;
    const sent =
      Number(formatUnits((BigInt(route.estimate.fromAmount) * payPrice) / WAD, payDecimals)) ||
      Number(route.estimate.fromAmountUSD);
    const settled =
      Number(formatUnits((route.toAmount * destination.price) / WAD, destination.decimals)) ||
      Number(route.estimate.toAmountUSD);
    if (sent <= 0 || settled <= 0) return;
    return Math.max(0, ((sent - settled) / sent) * 100);
  }, [route, destination, payDecimals, payPrice]);
  const proposalDelay = routed ? bridgeDelay : proposeDelay;
  const arrival =
    (routed && !route) || (market && proposalDelay === undefined)
      ? undefined
      : (routed && route ? route.estimate.executionDuration : 0) + (market ? Number(proposalDelay) : 0);
  const arrivalEstimate = arrival === undefined ? undefined : estimate(arrival);
  const destinationFailure = routed && !destination && !isTokensFetching;
  const transient =
    !!routeError &&
    classify(routeError) === "quote" &&
    (route ? routeErroredAt < routeUpdatedAt + quoteValidity : routeErrors < 3);
  const prepareError = routed
    ? market
      ? (bridgeProposeError ?? transferEstimateError)
      : transferEstimateError
    : market
      ? (proposeError ?? transferEstimateError)
      : (erc20TransferError ?? wrapError ?? transferEstimateError);
  const tool = route?.tool;
  const { data: dust } = useReadContract({
    address: route?.wrapped && route.spend.token !== zeroAddress ? route.spend.token : undefined,
    chainId: payChain,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: route ? [route.to] : undefined,
    query: { enabled: !!route?.wrapped, refetchInterval: quoteValidity / 3 },
  });
  const stalled = !!prepareError && !!route?.wrapped && !!dust && dust > 0n;
  const outage = !!prepareError && classifyError(prepareError).network !== undefined;
  const expired = useEffectEvent(() => !!route && Date.now() >= routeUpdatedAt + quoteValidity);
  const estimateFailed = !!market && prepareError === transferEstimateError;
  const reverted = routed
    ? undefined
    : /Untransferable|0x072b78c7\b|sUSD retired/.test(prepareError?.message ?? "")
      ? "asset"
      : !market && prepareError?.message.includes("transfer amount exceeds balance")
        ? "balance"
        : undefined;
  useEffect(() => {
    if (!prepareError) return;
    if (expired()) return;
    reportError(prepareError, { level: "warning" });
    if (!routed || !tool || stalled || outage || estimateFailed) return;
    setDenied((current) => (current.includes(tool) ? current : [...current, tool].slice(0, 3))); // eslint-disable-line @eslint-react/set-state-in-effect
  }, [outage, prepareError, routed, stalled, tool, estimateFailed]);
  const failure =
    blocked && !isGateLoading
      ? "route"
      : unverified
        ? "ens"
        : routeError && !transient
          ? classify(routeError)
          : prepareError
            ? stalled
              ? undefined
              : (reverted ??
                (routed && tool && !outage && !estimateFailed
                  ? denied.length < 3 && !denied.includes(tool)
                    ? undefined
                    : "route"
                  : queued
                    ? "queued"
                    : "prepare"))
            : destinationFailure
              ? "quote"
              : undefined;
  const highFee = feePercent !== undefined && feePercent > 3;
  const retrying = stalled
    ? t("This route is temporarily unavailable. Retrying automatically...")
    : denied.length > 0 && !route && isRouteFetching
      ? t("Trying another route...")
      : transient
        ? t("Retrying quote...")
        : undefined;
  const shortfall = deficit
    ? t(
        deficit.native
          ? "You need ~{{amount}} {{symbol}} on {{network}} for network fees."
          : "Keep ~{{amount}} {{symbol}} for network fees.",
        {
          amount: format(deficit.amount, deficit.token, language),
          symbol: deficit.token.symbol,
          network: payNetwork?.name ?? String(payChain),
        },
      )
    : undefined;
  const sendable = sendReady && !failure && !shortfall;
  const focused = useIsFocused();
  useCover(focused && (pending || success || sendError));

  const invalidReceiver = !receiver || receiverHex === zeroAddress || (!routed && !receiverHex);
  const networks =
    typeof network === "string" || !receiverHex || !destination
      ? []
      : [...new Set([payChain, destinationChain, ...(reach?.[payChain] ?? [])])]
          .flatMap((id) => {
            const token = tokens?.find(
              (item) => item.chainId === (id as typeof item.chainId) && item.symbol === destination.symbol,
            );
            const item = chains?.find((candidate) => candidate.id === id);
            return token && item?.chainType === ChainType.EVM ? [{ id, name: item.name, token }] : [];
          })
          .sort((a, b) => Number(b.id === payChain) - Number(a.id === payChain) || a.name.localeCompare(b.name));
  const priced = networks.filter(({ id }) => id !== destinationChain && !isDirect(id) && alchemyChains.has(id));
  const quotes = useQueries({
    queries: priced.map(({ id, token }) => ({
      queryKey: [
        "lifi",
        "cost",
        address,
        payChain,
        payUnderlying,
        id,
        token.address,
        receiver,
        String(fromAmount),
        !!market,
      ],
      queryFn: () => {
        if (!address || !payUnderlying) throw new Error("missing route parameters");
        return getRouteFrom({
          fromChainId: payChain,
          toChainId: id,
          fromTokenAddress: payUnderlying,
          toTokenAddress: token.address,
          fromAmount,
          fromAddress: address,
          toAddress: receiver,
          nativeless: !!market, // cspell:ignore nativeless
        });
      },
      enabled: sheet === "network" && !!address && !!payUnderlying && fromAmount > 0n && !!receiver && !blocked,
      staleTime: 2 * quoteValidity,
      retry: false,
      meta: { warnError: () => true },
    })),
  });
  function isDirect(id: number) {
    return id === payChain && paySymbol === destination?.symbol;
  }
  if (invalidReceiver || (!pay && !form)) {
    return (
      <SafeView className="size-full">
        <View className="gap-6 size-full px-5 py-4 justify-center items-center">
          <Text body>{invalidReceiver ? t("Invalid receiver address") : t("Invalid asset address")}</Text>
          <Button
            variant="danger-soft"
            className="self-center"
            onPress={() => {
              back(() => {
                router.replace("/send-funds/asset");
              });
            }}
          >
            <Button.Label>{t("Go back")}</Button.Label>
          </Button>
        </View>
      </SafeView>
    );
  }

  const short = shortenHex(receiver, 4, 4);
  const recipient = ens || short;
  const dollars = received?.symbol === "USDC";
  const receivedText = received
    ? dollars
      ? usd(receivedUSD, language)
      : `${receivedAmount} ${receivedSymbol}`
    : undefined;
  const paidText = `${Number(formatUnits(totalAmount, payDecimals)).toLocaleString(language, { minimumFractionDigits: paySymbol === "USDC" ? 2 : 0, maximumFractionDigits: 8 })} ${paySymbol ?? ""}`;
  const paidUSD = Number(formatUnits((totalAmount * payPrice) / 10n ** BigInt(payDecimals), 18));
  const cost =
    networkFeeUSD === undefined || (routed && feePercent === undefined)
      ? undefined
      : networkFeeUSD + (paidUSD * (feePercent ?? 0)) / 100;
  function costOf(id: number) {
    if (id === destinationChain) return cost;
    if (isDirect(id)) return sponsored ? 0 : undefined;
    const quoted = quotes[priced.findIndex((item) => item.id === id)]?.data?.estimate;
    if (!quoted?.fromAmountUSD || !quoted.toAmountUSD || (!sponsored && !quoted.gasCosts)) return;
    const gas = sponsored ? 0 : (quoted.gasCosts ?? []).reduce((sum, { amountUSD }) => sum + Number(amountUSD), 0);
    return Math.max(0, Number(quoted.fromAmountUSD) - Number(quoted.toAmountUSD)) + gas;
  }
  function costText(id: number) {
    if (id === destinationChain && ownerPays) return t("Paid by your wallet");
    const value = fromAmount > 0n ? costOf(id) : undefined;
    if (value === undefined) return;
    return value > 0 ? t("Cost {{amount}}", { amount: usd(Math.max(0.01, value), language) }) : t("Free");
  }
  const closeSheet = () => {
    setSheet(undefined);
  };

  function changeAsset() {
    router.dismissTo({
      pathname: "/send-funds/asset",
      params: { receiver: receiverParameter, ens: ensParameter, chainType, network },
    });
  }

  function changeAmount() {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    const [kind, units, places = String(destination?.decimals ?? 18)] =
      typeof entry === "string" ? entry.split(":") : [];
    if (kind === "max") queryClient.setQueryData(["draft", "send-funds/amount"], { mode: "max", text: "" });
    else if ((kind === "usd" || kind === "token") && units && /^\d+$/.test(units) && /^\d+$/.test(places)) {
      queryClient.setQueryData(["draft", "send-funds/amount"], {
        mode: kind,
        text: formatUnits(BigInt(units), kind === "usd" ? 18 : Number(places)),
      });
    }
    router.replace({
      pathname: "/send-funds/amount",
      params: {
        receiver: receiverParameter,
        ens: ensParameter,
        chainType,
        network,
        asset: assetParameter,
        fromChain,
        toChain,
        toToken,
        mode: display ?? kind,
      },
    });
  }

  function recover() {
    switch (failure) {
      case "asset":
      case "route":
        changeAsset();
        break;
      case "balance":
        queryClient.invalidateQueries({ queryKey: ["lifi", "balances"] }).catch(reportError);
        queryClient.invalidateQueries({ queryKey: payNetworkOptions.queryKey }).catch(reportError);
        changeAsset();
        break;
      case "ens":
        if (isResolveError) refetchResolved().catch(reportError);
        else router.dismissTo("/send-funds");
        break;
      case "liquidity":
        changeAmount();
        break;
      case "prepare":
        if (market) {
          ((routed ? bridgeProposeError : proposeError)
            ? routed
              ? refetchBridgePropose()
              : refetchPropose()
            : refetchTransferEstimate()
          ).catch(reportError);
        } else {
          (wrapError
            ? refetchWrap()
            : routed
              ? refetchTransferEstimate()
              : isNativeTransfer
                ? refetchTransferEstimate().then(({ error }) => error && refetchWrap())
                : Promise.all([refetchErc20Transfer(), refetchTransferEstimate()])
          ).catch(reportError);
        }
        break;
      default:
        (destinationFailure ? refetchTokens() : refetchRoute()).catch(reportError);
    }
  }

  if (!pending && !sendError && !success) {
    const broken =
      failure && failure !== "queued" && (!when || failure === "asset" || failure === "ens" || failure === "route")
        ? failure
        : undefined;
    const [title = "", description = "", action = ""] = broken
      ? {
          asset: [t("This asset can’t be sent"), t("Try sending a different asset"), t("Change asset")],
          balance: [t("Insufficient balance"), t("Your balance is now lower than this amount"), t("Change asset")],
          ens: [
            t("We couldn’t confirm {{name}} on {{network}}", { name, network: networkName }),
            isResolveError ? t("Try again in a moment") : t("Check the recipient and try again"),
            isResolveError ? t("Try again") : t("Change recipient"),
          ],
          liquidity: [
            t("Not enough liquidity for this amount currently"),
            t("Try sending a smaller amount"),
            t("Change amount"),
          ],
          prepare: [t("We couldn’t prepare this transfer"), t("Try again in a moment"), t("Try again")],
          quote: [t("We can’t get a quote right now"), t("Try again in a moment"), t("Try again")],
          route: [
            t("No route available for this transfer."),
            t("Try sending a different asset or network"),
            t("Change asset"),
          ],
        }[broken]
      : [];
    const recovery = (
      <Button
        loading={
          broken === "ens"
            ? isResolveFetching
            : (broken === "prepare" || broken === "quote") &&
              (isRouteFetching ||
                isTokensFetching ||
                isErc20TransferSimulating ||
                isWrapFetching ||
                isTransferEstimating)
        }
        onPress={recover}
      >
        <Button.Label>{action}</Button.Label>
      </Button>
    );
    if (broken && !form) {
      return (
        <SafeView className="size-full bg-background">
          <Header title={t("Review your transfer")} onBack={changeAmount} />
          <Prompt icon={CircleAlert} title={title} description={description}>
            {recovery}
          </Prompt>
        </SafeView>
      );
    }
    const footer = (
      <>
        {failure === "queued" && !when && (
          <View className="gap-2">
            <Text footnote role="status" className="text-muted">
              {t("You can send this as soon as your previous operation finishes.")}
            </Text>
            <PendingNotice />
          </View>
        )}
        {when ? (
          <Button
            disabled={!destination || blocked || unverified || isGateLoading || isResolving}
            loading={saving}
            onPress={() => {
              if (!destination) return;
              save({
                amount: formatUnits(received?.amount ?? destinationAmount, destination.decimals),
                currency: destination.symbol,
                kind: "crypto",
                params: {
                  amount,
                  asset: assetParameter,
                  chainType,
                  display,
                  ens: ensParameter,
                  entry,
                  fromAmount: fromAmountParameter,
                  fromChain,
                  network,
                  receiver,
                  toChain,
                  toToken,
                },
                recipient,
              });
            }}
          >
            <Button.Label>{editing ? t("Save changes") : t("Schedule transfer")}</Button.Label>
          </Button>
        ) : (
          <Button
            disabled={!sendable}
            loading={
              isGateLoading ||
              isResolving ||
              (routed
                ? route
                  ? !market && !transferEstimate && isTransferEstimating
                  : isRouteFetching || (!destination && isTokensFetching)
                : market
                  ? !proposeSimulation && !proposeError && isProposePending
                  : isErc20TransferSimulating || isWrapFetching || isTransferEstimating)
            }
            onPress={() => {
              send(false);
            }}
          >
            <Button.Label>{t("Send {{amount}}", { amount: receivedText ?? "" })}</Button.Label>
          </Button>
        )}
      </>
    );
    const sheets = (
      <>
        <InfoSheet open={sheet === "address"} title={t("Address")} onClose={closeSheet}>
          <Text className="font-mono">
            {(receiverHex ? receiver.slice(2) : receiver)
              .match(/.{1,4}/g)
              ?.reduce((text, group) => `${text} ${group}`, receiverHex ? "0x" : "")}
          </Text>
          <Button
            variant="secondary"
            onPress={() => {
              setStringAsync(receiver)
                .then(() => {
                  toast.success(t("Copied"));
                })
                .catch(reportError);
            }}
          >
            <Button.Label>{t("Copy address")}</Button.Label>
          </Button>
        </InfoSheet>
        <InfoSheet open={sheet === "cost"} title={t("Cost")} onClose={closeSheet}>
          <View>
            <Term
              label={t("Network fee")}
              loading={networkFeeUSD === undefined}
              value={ownerPays ? t("Paid by your wallet") : networkFeeUSD ? usd(networkFeeUSD, language) : t("Free")}
            />
            <Term
              label={t("Conversion")}
              loading={feePercent === undefined}
              value={`${(feePercent ?? 0).toLocaleString(language, { maximumFractionDigits: 2 })}%`}
            />
            <Term
              label={t("Minimum received")}
              loading={!route || !received}
              value={
                route && received
                  ? `${Number(formatUnits(BigInt(route.estimate.toAmountMin), received.decimals)).toLocaleString(language, { maximumFractionDigits: 8 })} ${received.symbol}`
                  : ""
              }
            />
            <Term label={t("Provider")} loading={!route} value={route?.tool ?? ""} />
          </View>
          <Text footnote role="timer" className="text-muted tabular-nums">
            {quoteSeconds === undefined ? " " : t("The quote refreshes in {{seconds}} s.", { seconds: quoteSeconds })}
          </Text>
        </InfoSheet>
        <SelectSheet
          open={sheet === "network"}
          title={t("Destination network")}
          placeholder={t("Search network")}
          heightPercent={networks.length > 7 ? 90 : undefined}
          note={t(
            "If it's an exchange account, pick the network it shows. If it asks for a memo, you can't send to it from here.",
          )}
          options={networks.map(({ id, name: label }) => ({
            detail: costText(id) ?? (isDirect(id) ? t("No conversion") : undefined),
            icon: <ChainLogo chainId={id} size={40} />,
            label,
            value: String(id),
          }))}
          value={String(destinationChain)}
          onChange={(id) => {
            const token = networks.find((item) => String(item.id) === id)?.token;
            if (!token || !destination) return;
            router.setParams({
              toChain: id,
              toToken: token.address,
              fromAmount: String(fromAmount),
              amount: String((destinationAmount * 10n ** BigInt(token.decimals)) / 10n ** BigInt(destination.decimals)),
            });
          }}
          onClose={closeSheet}
        />
      </>
    );
    const options = (
      <>
        <Term
          label={t("Network")}
          leading={<ChainLogo chainId={destinationChain} size={24} />}
          value={networkName}
          onPress={
            networks.length > 1
              ? () => {
                  setSheet("network");
                }
              : undefined
          }
        />
        <WhenTerm when={when} onChange={setWhen} />
      </>
    );
    const note = (
      <Text footnote className="text-muted">
        {t(
          "Check that the destination accepts {{symbol}} on {{network}}. A transfer to another network can't be recovered.",
          {
            symbol: destination?.symbol ?? "",
            network: networkName,
          },
        )}
      </Text>
    );
    const warnings = (
      <>
        {repeated && !when && (
          <Warning>
            {t("You recently sent this amount to this address. Check your activity before sending it again.")}
          </Warning>
        )}
        {when ? null : shortfall ? (
          reducible && !whole ? (
            <Retry
              message={shortfall}
              action={t("Use all")}
              onRetry={() => {
                setFit(true);
              }}
            />
          ) : (
            <Warning danger>{shortfall}</Warning>
          )
        ) : highFee && !transient ? (
          <Warning>
            {t("High swap fee of {{percent}}%. Proceed with caution.", {
              percent: feePercent.toLocaleString(language, { maximumFractionDigits: 2 }),
            })}
          </Warning>
        ) : (
          !!retrying && (
            <Text footnote role="status" className="text-muted">
              {retrying}
            </Text>
          )
        )}
      </>
    );
    if (form) {
      const empty = destinationAmount <= 0n || refused;
      const busy = settling || (routed && !route && !broken);
      return (
        <>
          <SendPage
            form={form}
            options={options}
            footer={
              empty || settling ? (
                <Button disabled>
                  <Button.Label>{empty ? t("Send", { context: "home" }) : t("Getting your quote")}</Button.Label>
                </Button>
              ) : broken ? (
                recovery
              ) : (
                footer
              )
            }
          >
            <View>
              <Term
                label={t("You pay")}
                dimmed={empty}
                loading={!empty && (busy || !paySymbol)}
                value={empty ? usd(0, language) : paidText}
              />
              <Term
                label={t("Conversion")}
                value={
                  empty || !routed || !destination
                    ? t("Not needed")
                    : paySymbol === destination.symbol
                      ? t("{{symbol}} from {{network}}", {
                          symbol: destination.symbol,
                          network: payNetwork?.name ?? String(payChain),
                        })
                      : t("{{from}} to {{to}}", { from: paySymbol ?? "", to: destination.symbol })
                }
              />
              <Term
                label={t("Cost")}
                loading={!empty && !broken && !ownerPays && (busy || cost === undefined)}
                value={ownerPays ? t("Paid by your wallet") : !empty && cost ? usd(cost, language) : t("Free")}
                onPress={
                  routed && !empty
                    ? () => {
                        setSheet("cost");
                      }
                    : undefined
                }
              />
              <Term
                label={t("Arrives")}
                loading={!empty && !broken && !arrivalEstimate && !when && failure !== "queued"}
                value={
                  when ? t("The same day") : t("In about {{count}} minutes", { count: arrivalEstimate?.minutes ?? 1 })
                }
              />
              <Term
                emphasized
                dimmed={empty}
                loading={!empty && busy}
                label={ens ? t("{{name}} receives", { name: ens }) : t("They receive")}
                value={empty ? usd(0, language) : (receivedText ?? "")}
              />
            </View>
            {!empty && !settling && broken ? (
              <Warning danger>{`${title}. ${description}.`}</Warning>
            ) : (
              <>
                {!empty && !settling && warnings}
                {note}
              </>
            )}
          </SendPage>
          {sheets}
        </>
      );
    }

    return (
      <SafeView className="size-full bg-background">
        <Header title={t("Review your transfer")} onBack={changeAmount} />
        <ScrollView className="flex-1" contentContainerClassName="gap-4 px-5 pt-7 pb-8">
          <ReviewHero
            icon={
              <AssetLogo
                uri={received?.logoURI}
                symbol={destination?.symbol}
                width={56}
                height={56}
                chainId={destinationChain}
                network
              />
            }
          >
            <Text subHeadline className="text-center">
              {ens ? t("{{name}} receives", { name: ens }) : t("They receive")}
            </Text>
            {received ? (
              <AmountDisplay
                size={40}
                prefix={dollars ? fiatPrefix("USD", language) : ""}
                suffix={dollars ? "" : ` ${received.symbol}`}
                value={dollars ? receivedUSD.toFixed(2) : plainAmount(received.amount, received.decimals, 8)}
              />
            ) : (
              <Skeleton width={180} height={44} />
            )}
            {!dollars && (
              <Text footnote className="text-muted tabular-nums">
                {received ? usd(receivedUSD, language) : " "}
              </Text>
            )}
            <Pressable
              role="button"
              aria-label={`${t("Address")} ${receiver}`}
              className="active:opacity-70"
              hitSlop={12}
              onPress={() => {
                setSheet("address");
              }}
            >
              <Text footnote className="text-muted">
                {short}
              </Text>
            </Pressable>
          </ReviewHero>
          <View>
            <Term label={t("You pay")} loading={!paySymbol || (routed && !route)} value={paidText} />
            {routed && destination && (
              <Term
                label={t("Conversion included")}
                value={
                  paySymbol === destination.symbol
                    ? t("{{symbol}} from {{network}}", {
                        symbol: destination.symbol,
                        network: payNetwork?.name ?? String(payChain),
                      })
                    : t("{{from}} to {{to}}", { from: paySymbol ?? "", to: destination.symbol })
                }
              />
            )}
            <Term
              label={t("Cost")}
              loading={!ownerPays && cost === undefined}
              value={ownerPays ? t("Paid by your wallet") : cost ? usd(cost, language) : t("Free")}
              onPress={
                routed
                  ? () => {
                      setSheet("cost");
                    }
                  : undefined
              }
            />
            <Term
              label={t("Arrives")}
              loading={!arrivalEstimate && !when && failure !== "queued"}
              value={
                when ? t("The same day") : t("In about {{count}} minutes", { count: arrivalEstimate?.minutes ?? 1 })
              }
            />
            {options}
          </View>
          {note}
          {warnings}
        </ScrollView>
        <Footer fade>{footer}</Footer>
        {sheets}
      </SafeView>
    );
  }

  const substatus = routeStatus?.substatus;
  const unconfirmed = sendError && !failed;
  const complete = success && !processing && !failed;
  const late = processing && arrivalEstimate !== undefined && now - submittedAt > arrivalEstimate.minutes * 120_000;
  const receives = t("{{name}} receives {{amount}}", { name: recipient, amount: receivedText ?? "" });
  const leave = () => {
    router.dismissTo("/(main)/(tabs)");
  };
  return (
    <StatusView
      state={failed ? "failed" : complete ? "done" : "active"}
      title={failed ? t("The transfer didn't go through") : complete ? t("Sent") : t("Sending")}
      note={
        substatus === "REFUNDED"
          ? t("Funds refunded to your account")
          : substatus === "REFUND_IN_PROGRESS"
            ? t("Refunding your funds")
            : failed
              ? proposal || success
                ? undefined
                : t("Your money is still in your account.")
              : substatus === "PARTIAL"
                ? t("Delivered on {{network}} with different tokens", { network: networkName })
                : receives
      }
      onClose={leave}
      footer={
        pending ? undefined : sendError ? (
          <Button onPress={retry}>
            <Button.Label>{submitted ? t("Check status") : t("Try again")}</Button.Label>
          </Button>
        ) : (
          <StatusActions
            onClose={leave}
            receipt={
              complete ? t("{{name}} received {{amount}}", { name: recipient, amount: receivedText ?? "" }) : undefined
            }
          />
        )
      }
    >
      {pending ? (
        <Steps
          steps={[
            { title: confirmTitle, state: submitted ? "done" : "active" },
            {
              title: t("Send the request"),
              detail: submitted ? t("You can close this screen. The transfer continues.") : undefined,
              state: submitted ? "active" : "todo",
            },
          ]}
        />
      ) : unconfirmed ? (
        <Text footnote className="text-center text-muted">
          {t("Couldn't confirm this transfer yet.")}
        </Text>
      ) : success && proposal ? (
        <TransferSteps
          hold={executionHash ? "done" : execution?.executed === false ? "failed" : "active"}
          unlock={proposal.unlock}
          delivery={{
            title: routed ? t("Delivered on {{network}}", { network: networkName }) : t("Sent"),
            detail: late ? t("It's taking longer than usual. You don't need to do anything.") : undefined,
            state: executionHash ? (failed ? "failed" : processing ? "active" : "done") : "todo",
          }}
        />
      ) : (
        success &&
        routed && (
          <Steps
            steps={[
              { title: t("Confirmed"), state: "done" },
              {
                title: t("Delivered on {{network}}", { network: networkName }),
                detail: late
                  ? t("It's taking longer than usual. You don't need to do anything.")
                  : processing && arrivalEstimate
                    ? t("Arrives in about {{count}} minutes", { count: arrivalEstimate.minutes })
                    : undefined,
                state: failed ? "failed" : processing ? "active" : "done",
              },
            ]}
          />
        )
      )}
      {(complete || (failed && !!hash)) && (
        <TransactionDetails
          hash={execution?.hash ?? hash}
          chainId={payChain}
          destination={destinationChain === payChain ? undefined : networkName}
          fee={
            ownerSent
              ? t("Paid by your wallet")
              : sponsored
                ? undefined
                : networkFeeUSD === undefined || ownerPays
                  ? "—"
                  : usd(networkFeeUSD, language)
          }
        />
      )}
    </StatusView>
  );
}

const wrapAbi = parseAbi(["event Deposit(address indexed dst, uint256 wad)"]);

function emitted(logs: readonly { address: Hex; data: Hex; topics: readonly Hex[] }[], emitter: string | undefined) {
  return logs.flatMap(({ address, data, topics: [signature, ...rest] }): Log[] =>
    signature && address.toLowerCase() === emitter?.toLowerCase()
      ? [
          {
            address,
            data,
            topics: [signature, ...rest],
            blockHash: null,
            blockNumber: null,
            logIndex: null,
            removed: false,
            transactionHash: null,
            transactionIndex: null,
          },
        ]
      : [],
  );
}
