import React, { useEffect, useEffectEvent, useMemo, useReducer, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { Redirect, useIsFocused, useLocalSearchParams, useRouter } from "expo-router";

import { startNewTrace } from "@sentry/browser";
import { startInactiveSpan, startSpan, withActiveSpan, type Span } from "@sentry/react-native";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { digits, nonEmpty, parse, pipe, safeParse, string, transform } from "valibot";
import {
  ContractFunctionExecutionError,
  ContractFunctionRevertedError,
  encodeFunctionData,
  erc20Abi,
  formatUnits,
} from "viem";
import { useBytecode, useReadContract, useSendCalls } from "wagmi";

import { alchemyChains } from "@exactly/common/generated/chain";
import { integrationPreviewerAbi, marketAbi } from "@exactly/common/generated/hooks";
import ProposalType from "@exactly/common/proposal-type";
import { Address } from "@exactly/common/validation";
import { divWad, fixedRepayAssets, fixedRepayPosition, min, WAD } from "@exactly/lib";

import RepaymentStatus from "./repayment-status";
import { estimateCalls } from "../../utils/account-client";
import cn from "../../utils/cn";
import decodeProposal from "../../utils/decode-proposal";
import executionOptions from "../../utils/execution-options";
import formatDate from "../../utils/format-date";
import { balancesOptions, getRoute, getRouteFrom, quoteValidity } from "../../utils/lifi";
import { network } from "../../utils/network-options";
import paidFee from "../../utils/paid-fee";
import parseAmount from "../../utils/parse-amount";
import { format } from "../../utils/precision";
import queryClient from "../../utils/query-client";
import reportError from "../../utils/report-error";
import { toast } from "../../utils/toast";
import usd, { dollar } from "../../utils/usd";
import useAccount from "../../utils/use-account";
import useAsset from "../../utils/use-asset";
import useBack from "../../utils/use-back";
import useCover from "../../utils/use-cover";
import useDraft from "../../utils/use-draft";
import useNetwork from "../../utils/use-network";
import usePortfolio from "../../utils/use-portfolio";
import useProposalManager from "../../utils/use-proposal-manager";
import { REPAY_SLIPPAGE } from "../../utils/use-proposal-operation";
import useSimulateProposal, { useProposalPreview } from "../../utils/use-simulate-proposal";
import useSingleMutation from "../../utils/use-single-mutation";
import exa from "../../utils/wagmi/exa";
import waitForCalls from "../../utils/wait-for-calls";
import MoneyField from "../desktop/money-field";
import AmountDisplay from "../shared/amount-display";
import AssetSelector from "../shared/asset-selector";
import Chip from "../shared/chip";
import Footer from "../shared/footer";
import Header from "../shared/header";
import InfoSheet from "../shared/info-sheet";
import Keypad from "../shared/keypad";
import SafeView from "../shared/safe-view";
import Segments from "../shared/segments";
import Skeleton from "../shared/skeleton";
import Button from "../shared/styled-button";
import Term from "../shared/term";
import Text from "../shared/text";

export default function Repay({
  installment,
  page,
}: {
  installment?: {
    chainId: number;
    items: React.ReactNode;
    maturity: bigint;
    note: string;
    onPay: () => void;
    onSettle: () => void;
    processing: boolean;
    roll: React.ReactNode;
  };
  page?: (content: React.ReactNode) => React.ReactNode;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { address: account } = useAccount();
  const router = useRouter();
  const back = useBack();
  const routeChainId = useNetwork();
  const chainId = installment?.chainId ?? routeChainId;
  const { balancerVault, integrationPreviewer, marketUSDC, swapper } = network(chainId);
  const { assets } = usePortfolio({ chainId, sortBy: "usdcFirst" });
  const { market: exaUSDC, timestamp } = useAsset(marketUSDC, chainId);
  const usdc = exaUSDC?.asset;
  const [enableSimulations, setEnableSimulations] = useState(true);
  const [fee, setFee] = useState<Awaited<ReturnType<typeof paidFee>>>();
  const [assetSelectionOpen, setAssetSelectionOpen] = useState(false);
  const [denyExchanges, addDeniedExchange] = useReducer(
    (state: Record<string, boolean>, tool: string) => (state[tool] ? state : { ...state, [tool]: true }),
    {},
  );
  const {
    maturity: maturityParameter,
    asset: assetQuery,
    external: externalQuery,
    partial: partialQuery,
  } = useLocalSearchParams();
  const maturityQuery = installment ? String(installment.maturity) : maturityParameter;
  const manuallySelectedAsset = useMemo<{ address?: Address; external: boolean }>(() => {
    const parsed = safeParse(Address, assetQuery);
    return parsed.success ? { address: parsed.output, external: externalQuery === "true" } : { external: true };
  }, [assetQuery, externalQuery]);
  const selectedAsset = useMemo(() => {
    if (manuallySelectedAsset.address) return manuallySelectedAsset;
    if (!assets[0]) return manuallySelectedAsset;
    const { type } = assets[0];
    return {
      address: type === "external" ? parse(Address, assets[0].address) : parse(Address, assets[0].market),
      external: type === "external",
    };
  }, [manuallySelectedAsset, assets]);
  const restored = useDraft(`pay/${String(maturityQuery)}`, (): bigint | undefined => selectedRepayAssets);
  const [selectedRepayAssets, setSelectedRepayAssets] = useState(
    restored ?? (partialQuery === "true" ? 0n : undefined),
  );
  const [partial, setPartial] = useState(partialQuery === "true");
  const [input, setInput] = useState(() => (restored === undefined ? "" : formatUnits(restored, 6)));
  const key = `${chainId}:${String(maturityQuery)}`;
  const [shown, setShown] = useState(key);
  if (key !== shown) {
    setShown(key);
    setPartial(partialQuery === "true");
    setSelectedRepayAssets(partialQuery === "true" ? 0n : undefined);
    setInput("");
  }
  const {
    markets,
    externalAsset,
    available: externalAssetAvailable,
    isFetching: isFetchingAsset,
    queryKey: assetQueryKey,
  } = useAsset(selectedAsset.address, chainId);
  const [displayValues, setDisplayValues] = useState<{
    amount: number;
    asset?: Address;
    currency?: string;
    repayAssets: bigint;
    usdAmount: number;
  }>({ amount: 0, repayAssets: 0n, usdAmount: 0 });
  const { mutateAsync: mutateSendCalls } = useSendCalls();
  const traceRef = useRef<Span>(undefined);
  const prepareRef = useRef<Span>(undefined);
  const executionRef = useRef<Span>(undefined);
  const failedRef = useRef(false);
  const mountedRef = useRef(false);
  useEffect(() => {
    mountedRef.current = true;
    traceRef.current = startNewTrace(() => startInactiveSpan({ name: "repay", op: "repay" }));
    return () => {
      mountedRef.current = false;
      leave();
    };
  }, []);
  useEffect(() => {
    const root = traceRef.current;
    if (!root?.isRecording() || prepareRef.current?.isRecording()) return;
    prepareRef.current = startInactiveSpan({ name: "repay.prepare", op: "repay.prepare", parentSpan: root });
  }, [selectedAsset.address]);
  const { data: bytecode } = useBytecode({ address: account, chainId, query: { enabled: !!account } });
  const withUSDC = selectedAsset.address === marketUSDC;
  const mode = selectedAsset.address
    ? selectedAsset.external
      ? "external"
      : withUSDC
        ? "repay"
        : "crossRepay"
    : "none";

  const maturity = useMemo(() => {
    const { success, output } = safeParse(
      pipe(string(), nonEmpty("no maturity"), digits("bad maturity"), transform(BigInt as (input: string) => bigint)),
      maturityQuery,
    );
    if (success) return output;
  }, [maturityQuery]);

  const { data: fixedRepaySnapshot } = useReadContract({
    address: integrationPreviewer,
    chainId,
    abi: integrationPreviewerAbi,
    functionName: "fixedRepaySnapshot",
    args: account ? [account, marketUSDC, maturity ?? 0n] : undefined,
    query: { enabled: !!account && !!bytecode && !!maturity },
  });

  const proposalManager = useProposalManager(chainId);
  const proposalPreview = useProposalPreview({ account, chainId, poll: true });
  const proposalPreviewFailed = !!proposalPreview.error && proposalPreview.delay === undefined;
  const proposalPreviewToastedRef = useRef(false);
  const [retryingProposalPreview, setRetryingProposalPreview] = useState(false);
  useEffect(() => {
    if (!proposalPreviewFailed) {
      proposalPreviewToastedRef.current = false;
      return;
    }
    if (retryingProposalPreview || proposalPreviewToastedRef.current) return;
    proposalPreviewToastedRef.current = true;
    toast.error(t("An error occurred. Please try again later."));
  }, [proposalPreviewFailed, retryingProposalPreview, t]);
  const simulationTimestamp =
    proposalPreview.delay === undefined ? undefined : Number(timestamp) + Number(proposalPreview.delay);

  const borrow = exaUSDC?.fixedBorrowPositions.find((b) => b.maturity === maturity);
  const previewValueUSD =
    borrow && exaUSDC ? (borrow.previewValue * exaUSDC.usdPrice) / 10n ** BigInt(exaUSDC.decimals) : 0n;

  const positionValue = borrow ? borrow.position.principal + borrow.position.fee : 0n;

  const positions = markets
    ?.map((market) => ({
      ...market,
      usdValue: (market.floatingDepositAssets * market.usdPrice) / BigInt(10 ** market.decimals),
    }))
    .filter(({ floatingDepositAssets }) => floatingDepositAssets > 0n);

  const repayMarket = positions?.find((p) => p.market === selectedAsset.address);
  const symbol =
    repayMarket?.symbol.slice(3) === "WETH" ? "ETH" : (repayMarket?.symbol.slice(3) ?? externalAsset?.symbol);
  const repayMarketAvailable =
    repayMarket && selectedAsset.address && !selectedAsset.external ? repayMarket.floatingDepositAssets : 0n;

  const { data: balancerUSDCBalance } = useReadContract({
    address: usdc,
    chainId,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: balancerVault ? [balancerVault] : undefined,
    query: {
      enabled: !!account && !!bytecode && !!balancerVault,
      select: (data) => (data * (WAD * 990n)) / 1000n / WAD,
      refetchInterval: 20_000,
    },
  });

  // eslint-disable-next-line @tanstack/query/exhaustive-deps -- the trace only observes the query
  const { data: routeFrom, isFetching: isRouteFromFetching } = useQuery({
    queryKey: [
      "lifi",
      "routeFrom",
      chainId,
      usdc,
      mode,
      account,
      selectedAsset.address,
      repayMarket,
      denyExchanges,
      externalAsset ? !!externalAssetAvailable : !!repayMarketAvailable,
    ],
    queryFn: () =>
      startSpan(
        {
          name: "repay.available",
          op: "repay.available",
          parentSpan: prepareRef.current?.isRecording() ? prepareRef.current : null,
          onlyIfParent: true,
        },
        () => {
          switch (mode) {
            case "crossRepay":
              if (!account || !usdc || !repayMarket || !repayMarketAvailable) {
                throw new Error("implementation error");
              }
              return getRouteFrom({
                fromChainId: chainId,
                toChainId: chainId,
                fromTokenAddress: repayMarket.asset,
                toTokenAddress: usdc,
                fromAmount: repayMarketAvailable,
                fromAddress: account,
                toAddress: account,
                denyExchanges,
              });
            case "external":
              if (!externalAssetAvailable) throw new Error("no external asset available");
              if (!account || !usdc || !selectedAsset.address) throw new Error("implementation error");
              if (!externalAsset) throw new Error("not external asset");
              return getRouteFrom({
                fromChainId: chainId,
                toChainId: chainId,
                fromTokenAddress: selectedAsset.address,
                toTokenAddress: usdc,
                fromAmount: externalAssetAvailable,
                fromAddress: account,
                toAddress: account,
                denyExchanges,
              });
            default:
              throw new Error("implementation error");
          }
        },
      ),
    enabled:
      enableSimulations &&
      (externalAsset ? !!externalAssetAvailable : !!repayMarketAvailable) &&
      (mode === "crossRepay" || mode === "external"),
    refetchInterval: 20_000,
    placeholderData: keepPreviousData,
  });

  const availableForRepayment = useMemo(() => ((routeFrom?.toAmount ?? 0n) * 97n) / 100n, [routeFrom?.toAmount]);

  const availableUSDC = repayMarket?.market === exaUSDC?.market ? repayMarketAvailable : availableForRepayment;
  const effectiveAvailable = balancerUSDCBalance ? min(balancerUSDCBalance, availableUSDC) : availableUSDC;

  const repayAssetsForFullDebt =
    fixedRepaySnapshot && simulationTimestamp && positionValue > 0n
      ? fixedRepayAssets(fixedRepaySnapshot, Number(maturity ?? 0n), positionValue, simulationTimestamp)
      : undefined;

  const maxRepayInput = repayAssetsForFullDebt ? min(effectiveAvailable, repayAssetsForFullDebt) : 0n;

  const repayAssets = selectedRepayAssets === undefined ? maxRepayInput : min(selectedRepayAssets, maxRepayInput);

  const positionAssets =
    fixedRepaySnapshot && repayAssets && simulationTimestamp && positionValue > 0n
      ? pad(fixedRepayPosition(fixedRepaySnapshot, Number(maturity ?? 0n), repayAssets, simulationTimestamp))
      : 0n;

  const discountOrPenalty = repayAssets && positionAssets ? divWad(repayAssets, positionAssets) : 0n;
  const discountOrPenaltyPercentage = Number(((WAD - discountOrPenalty) * 10n ** 8n) / WAD) / Number(10n ** 8n);

  const maxRepay = borrow ? (repayAssets ? pad(repayAssets, REPAY_SLIPPAGE) : undefined) : 0n;
  const {
    data: route,
    dataUpdatedAt: routeUpdatedAt,
    error: routeError,
    isPending: isRoutePending,
    isFetching: isRouteFetching,
    // eslint-disable-next-line @tanstack/query/exhaustive-deps -- the trace only observes the query
  } = useQuery({
    queryKey: [
      "lifi",
      "route",
      chainId,
      usdc,
      mode,
      account,
      selectedAsset.address,
      repayMarket,
      denyExchanges,
      maxRepay,
    ],
    queryFn: () => {
      if (!maxRepay) throw new Error("no max repay");
      return startSpan(
        {
          name: "repay.quote",
          op: "repay.quote",
          parentSpan: prepareRef.current?.isRecording() ? prepareRef.current : null,
          onlyIfParent: true,
        },
        () => {
          switch (mode) {
            case "crossRepay":
              if (!account || !usdc || !repayMarket) throw new Error("implementation error");
              return getRoute(chainId, repayMarket.asset, usdc, maxRepay, account, account, denyExchanges);
            case "external":
              if (!account || !usdc || !selectedAsset.address) throw new Error("implementation error");
              return getRoute(chainId, selectedAsset.address, usdc, maxRepay, account, account, denyExchanges);
            default:
              throw new Error("implementation error");
          }
        },
      );
    },
    enabled: enableSimulations && !!maxRepay && (mode === "crossRepay" || mode === "external") && positionAssets > 0n,
    refetchInterval: 20_000,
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

  const maxAmountIn = route?.fromAmount ? pad(route.fromAmount, REPAY_SLIPPAGE) + 69n : undefined; // HACK try to avoid ZERO_SHARES on dust deposit

  const externalCalls =
    mode === "external" && account && maturity && selectedAsset.address && usdc && route?.fromAmount && maxRepay
      ? [
          {
            to: selectedAsset.address,
            data: encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [swapper, route.fromAmount] }),
          },
          { to: swapper, data: route.data },
          {
            to: usdc,
            data: encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [marketUSDC, maxRepay] }),
          },
          {
            to: marketUSDC,
            data: encodeFunctionData({
              abi: marketAbi,
              functionName: "repayAtMaturity",
              args: [maturity, positionAssets, maxRepay, account],
            }),
          },
        ]
      : undefined;
  const { data: balances } = useQuery(balancesOptions(account));
  const {
    data: estimate,
    error: estimateError,
    isPlaceholderData: isEstimateStale,
    // eslint-disable-next-line @tanstack/query/exhaustive-deps -- the trace only observes the query
  } = useQuery({
    queryKey: [
      "estimateCalls",
      chainId,
      externalCalls,
      route?.fromAmount,
      selectedAsset.address,
      balances?.[chainId]?.map((token) => [token.address, token.amount]),
    ],
    queryFn: () => {
      if (!externalCalls || !route?.fromAmount || !selectedAsset.address) throw new Error("no calls ready");
      const spend = { amount: route.fromAmount, token: selectedAsset.address };
      return startSpan(
        {
          name: "repay.estimate",
          op: "repay.estimate",
          parentSpan: prepareRef.current?.isRecording() ? prepareRef.current : null,
          onlyIfParent: true,
        },
        () => estimateCalls(exa, chainId, externalCalls, spend),
      );
    },
    enabled: enableSimulations && !!externalCalls && positionAssets > 0n,
    placeholderData: keepPreviousData,
  });
  const deficit = isEstimateStale ? undefined : estimate?.shortfall;
  useQuery({
    ...balancesOptions(account),
    refetchInterval: deficit ? quoteValidity / 3 : false,
    notifyOnChangeProps: [],
  });
  const shortfall = deficit
    ? t(
        deficit.native
          ? "You need ~{{amount}} {{symbol}} on {{network}} for network fees."
          : "Keep ~{{amount}} {{symbol}} for network fees.",
        {
          amount: format(deficit.amount, deficit.token, language),
          symbol: deficit.token.symbol,
          network: alchemyChains.get(chainId)?.name ?? String(chainId),
        },
      )
    : undefined;

  const {
    request: repayPropose,
    error: repayExecuteProposalError,
    isPending: isSimulatingRepay,
  } = useSimulateProposal({
    account,
    chainId,
    amount: maxRepay,
    market: selectedAsset.address,
    proposalType: ProposalType.RepayAtMaturity,
    maturity,
    positionAssets,
    enabled: enableSimulations && mode === "repay" && positionAssets > 0n,
  });

  const {
    request: crossRepayPropose,
    error: crossRepayExecuteProposalError,
    isPending: isSimulatingCrossRepay,
  } = useSimulateProposal({
    account,
    chainId,
    amount: maxAmountIn,
    market: selectedAsset.address,
    proposalType: ProposalType.CrossRepayAtMaturity,
    marketOut: marketUSDC,
    maturity,
    positionAssets,
    maxRepay,
    route: route?.data,
    enabled: enableSimulations && mode === "crossRepay" && positionAssets > 0n && !!route,
    fresh: () => Date.now() < routeUpdatedAt + quoteValidity,
  });

  const pressed = {
    amount: withUSDC ? repayAssets : route?.fromAmount,
    proposal: mode === "repay" ? repayPropose : mode === "crossRepay" ? crossRepayPropose : undefined,
  };
  const {
    mutate: repay,
    isPending: isRepaying,
    isSuccess: isRepaySuccess,
    data: repayReceipt,
    error: writeContractError,
    reset: resetRepay,
  } = useSingleMutation({
    async mutationFn({ amount, proposal }: typeof pressed) {
      const root = traceRef.current;
      if (route) root?.setAttribute("repay.quote.age", Date.now() - routeUpdatedAt);
      if (!repayMarket) throw new Error("no repay market");
      if (!amount) throw new Error("no route");
      if (!proposal) throw new Error(mode === "crossRepay" ? "no cross repay simulation" : "no repay simulation");
      const { address, abi, functionName, args } = proposal;
      const { id } = await startSpan({ name: "wallet.send", op: "wallet.send", parentSpan: root }, () =>
        mutateSendCalls({
          chainId,
          calls: [{ to: address, data: encodeFunctionData({ abi, functionName, args }) }],
          capabilities: { spend: { amount, token: repayMarket.market } },
        }),
      );
      const { receipts, status } = await startSpan(
        { name: "wallet.receipt", op: "wallet.receipt", parentSpan: root },
        () => waitForCalls(exa, id),
      );
      if (status === "failure") throw new Error("failed to repay");
      paidFee(chainId, account, receipts?.flatMap(({ logs }) => logs) ?? [])
        .then(setFee)
        .catch(reportError);
      return receipts?.at(-1);
    },
    onMutate({ amount }) {
      installment?.onPay();
      setEnableSimulations(false);
      setFee(undefined);
      if (!repayMarket) return;
      if (!amount) return;
      setDisplayValues({
        amount: Number(amount) / 10 ** repayMarket.decimals,
        asset: selectedAsset.address,
        currency: symbol,
        repayAssets,
        usdAmount: Number(previewValueUSD) / 1e18,
      });
    },
    onSuccess() {
      queryClient.invalidateQueries({ queryKey: assetQueryKey }).catch(reportError);
      queryClient.invalidateQueries({ queryKey: ["activity", "statement"] }).catch(reportError);
      traceRef.current?.setAttribute("repay.failure", undefined);
      if (!mountedRef.current) traceRef.current?.setAttribute("repay.state", "processing").setStatus({ code: 1 }).end();
    },
    onSettled() {
      setEnableSimulations(true);
    },
    onError(error) {
      if (report(error)) resetRepay();
    },
  });

  const {
    mutateAsync: repayWithExternalAsset,
    isPending: isExternalRepaying,
    isSuccess: isExternalRepaySuccess,
    error: externalRepayError,
    reset: resetExternalRepay,
  } = useSingleMutation({
    async mutationFn() {
      if (!account) throw new Error("no account");
      if (!externalAsset) throw new Error("no external asset");
      if (!selectedAsset.address) throw new Error("no selected asset");
      if (!selectedAsset.external) throw new Error("not external asset");
      if (!route?.fromAmount) throw new Error("no route from amount");
      if (!positionAssets) throw new Error("no position assets");
      if (!externalCalls) throw new Error("no calls");
      const root = traceRef.current;
      root?.setAttribute("repay.quote.age", Date.now() - routeUpdatedAt);
      const { id } = await startSpan({ name: "wallet.send", op: "wallet.send", parentSpan: root }, () =>
        mutateSendCalls({
          chainId,
          calls: externalCalls,
          capabilities: { spend: { amount: route.fromAmount, token: selectedAsset.address } },
        }),
      );
      const { receipts, status } = await startSpan(
        { name: "wallet.receipt", op: "wallet.receipt", parentSpan: root },
        () => waitForCalls(exa, id),
      );
      if (status === "failure") throw new Error("failed to repay with external asset");
      paidFee(chainId, account, receipts?.flatMap(({ logs }) => logs) ?? [])
        .then(setFee)
        .catch(reportError);
    },
    onMutate() {
      installment?.onPay();
      setEnableSimulations(false);
      setFee(undefined);
      if (!externalAsset) return;
      if (!route?.fromAmount) return;
      setDisplayValues({
        amount: Number(route.fromAmount) / 10 ** externalAsset.decimals,
        asset: selectedAsset.address,
        currency: symbol,
        repayAssets,
        usdAmount: (Number(externalAsset.priceUSD) * Number(route.fromAmount)) / 10 ** externalAsset.decimals,
      });
    },
    onSuccess() {
      queryClient.invalidateQueries({ queryKey: assetQueryKey }).catch(reportError);
      queryClient.invalidateQueries({ queryKey: ["lifi", "balances"] }).catch(reportError);
      queryClient.invalidateQueries({ queryKey: ["activity", "statement"] }).catch(reportError);
      traceRef.current?.setAttribute("repay.failure", undefined).setStatus({ code: 1 }).end();
    },
    onSettled() {
      setEnableSimulations(true);
    },
    onError(error) {
      if (report(error)) resetExternalRepay();
    },
  });

  function report(error: unknown) {
    const { authKnown } = withActiveSpan(traceRef.current ?? null, () => reportError(error));
    failedRef.current = !authKnown;
    traceRef.current?.setAttribute("repay.failure", authKnown ? "signature" : "send");
    if (!mountedRef.current) {
      traceRef.current?.setStatus({ code: 2, message: authKnown ? "cancelled" : "internal_error" }).end();
    }
    return authKnown;
  }

  const simulationError = {
    repay: repayExecuteProposalError,
    crossRepay: crossRepayExecuteProposalError ?? routeError,
    external:
      routeError ??
      (route?.fromAmount && route.fromAmount > externalAssetAvailable ? new Error("insufficient funds") : undefined) ?? // TODO simulate with [eth_simulateV1](https://viem.sh/docs/actions/public/simulateCalls)
      estimateError,
    none: null,
  }[mode];
  const { preview } = proposalPreview;
  const queued = (mode === "repay" || mode === "crossRepay") && !!preview && preview.queueNonce > preview.nonce;
  const isSimulating = {
    repay: isSimulatingRepay,
    crossRepay: isSimulatingCrossRepay,
    external: !estimateError && (!estimate || isEstimateStale),
    none: false,
  }[mode];

  const expired = useEffectEvent(() => !!route && Date.now() >= routeUpdatedAt + quoteValidity);
  useEffect(() => {
    if (
      !simulationError ||
      queued ||
      !route?.tool ||
      !(simulationError instanceof ContractFunctionExecutionError) ||
      !(simulationError.cause instanceof ContractFunctionRevertedError) ||
      simulationError.cause.data?.errorName === "MarketFrozen"
    ) {
      return;
    }
    if (expired()) return;
    addDeniedExchange(route.tool);
  }, [addDeniedExchange, queued, route?.tool, simulationError]);

  const isPending = mode === "external" ? isExternalRepaying : isRepaying;
  const isSuccess = mode === "external" ? isExternalRepaySuccess : isRepaySuccess;
  const writeError = mode === "external" ? externalRepayError : writeContractError;

  const focused = useIsFocused();
  useCover(focused && (isPending || isSuccess || !!writeError));

  const needsRoute = mode === "crossRepay" || mode === "external";
  const disabled =
    mode === "none" ||
    queued ||
    repayAssets === 0n ||
    isSimulating ||
    !!simulationError ||
    (mode !== "external" && !pressed.proposal) ||
    (needsRoute && (!route || quoteExpired)) ||
    !!shortfall;
  const loading =
    queued || isSimulating || isPending || (selectedAsset.external && isRoutePending) || (needsRoute && quoteExpired);

  const proposal = useMemo(
    () =>
      mode !== "external" && repayReceipt && account
        ? decodeProposal(repayReceipt, account, proposalManager ?? undefined)
        : undefined,
    [mode, repayReceipt, account, proposalManager],
  );
  const { data: execution } = useQuery(
    executionOptions(chainId, account, proposal?.proposalManager, proposal?.nonce, proposal?.since),
  );
  useEffect(() => {
    if (isPending || isSuccess || !traceRef.current?.isRecording()) return;
    traceRef.current.setAttributes({
      "repay.mode": mode,
      "repay.source": mode === "external" ? "wallet" : "deposit",
      "repay.provider": route?.tool,
      "repay.chain": chainId,
      "repay.asset": symbol,
      "repay.timing": repayAssets ? (discountOrPenaltyPercentage >= 0 ? "early" : "late") : undefined,
      "repay.full": repayAssets && repayAssetsForFullDebt ? repayAssets >= repayAssetsForFullDebt : undefined,
    });
  }, [
    isPending,
    isSuccess,
    mode,
    route?.tool,
    chainId,
    symbol,
    repayAssets,
    discountOrPenaltyPercentage,
    repayAssetsForFullDebt,
  ]);
  useEffect(() => {
    if (!disabled && prepareRef.current?.isRecording()) prepareRef.current.setStatus({ code: 1 }).end();
  }, [disabled, selectedAsset.address]);
  useEffect(() => {
    if (!proposal || !traceRef.current?.isRecording()) return;
    executionRef.current = startInactiveSpan({
      name: "proposal.execution",
      op: "proposal.execution",
      parentSpan: traceRef.current,
      attributes: { "proposal.type": ProposalType[proposal.proposalType]?.toLowerCase() },
    });
  }, [proposal]);
  useEffect(() => {
    const root = traceRef.current;
    if (!execution || !root?.isRecording()) return;
    const result = execution.executed ? ({ code: 1 } as const) : ({ code: 2, message: "internal_error" } as const);
    executionRef.current?.setStatus(result).end();
    root
      .setAttribute("repay.failure", execution.executed ? undefined : "execution")
      .setStatus(result)
      .end();
  }, [execution]);
  useEffect(() => {
    const root = traceRef.current;
    if (!isRepaySuccess || !root?.isRecording() || proposal) return;
    root.setAttribute("repay.state", "processing").setStatus({ code: 1 }).end();
  }, [isRepaySuccess, proposal]);
  const leave = useEffectEvent(() => {
    const [reason, message] = proposalPreviewFailed
      ? (["preview", "internal_error"] as const)
      : queued
        ? (["queued", "failed_precondition"] as const)
        : shortfall
          ? (["gas", "failed_precondition"] as const)
          : routeError
            ? (["route", "internal_error"] as const)
            : simulationError
              ? (["simulation", "internal_error"] as const)
              : ([undefined, "cancelled"] as const);
    const status = { code: 2, message } as const;
    if (prepareRef.current?.isRecording()) {
      prepareRef.current.setAttribute("repay.failure", reason).setStatus(status).end();
    }
    const root = traceRef.current;
    if (!root?.isRecording() || isPending) return;
    if (isSuccess) {
      executionRef.current?.setStatus({ code: 2, message: "cancelled" }).end();
      root.setAttribute("repay.state", "processing").setStatus({ code: 1 }).end();
      return;
    }
    if (writeError) {
      root.setStatus({ code: 2, message: failedRef.current ? "internal_error" : "cancelled" }).end();
      return;
    }
    if (reason) root.setAttribute("repay.failure", reason);
    root.setStatus(status).end();
  });
  const dueDateFormatted = maturity
    ? formatDate(Number(maturity) * 1000, language, { month: "long", day: "numeric" })
    : "";

  if (!maturity) return <Redirect href="/(main)/(tabs)" />;
  const leaveScreen = () => {
    back(() => {
      router.dismissTo("/(main)/(tabs)");
    });
  };
  if (!isPending && !isSuccess && !writeError) {
    const debt = Number(positionValue) / 1e6;
    const difference = Number(positionAssets - repayAssets) / 1e6;
    const full = !!repayAssetsForFullDebt && repayAssets >= repayAssetsForFullDebt;
    const payable = Number(repayAssetsForFullDebt ?? 0n) / 1e6;
    const exceeds = !!maxRepayInput && !!selectedRepayAssets && selectedRepayAssets > maxRepayInput;
    const message = exceeds
      ? repayAssetsForFullDebt && maxRepayInput >= repayAssetsForFullDebt
        ? t("The full installment is {{amount}}", { amount: usd(payable, language) })
        : t("You can pay up to {{amount}} with this asset", {
            amount: usd(Number(maxRepayInput) / 1e6, language),
          })
      : partial
        ? repayAssets === 0n
          ? t("Of an installment of {{amount}}", { amount: usd(payable, language) })
          : t("{{amount}} left to pay", {
              amount: usd(Math.max(0, payable - Number(repayAssets) / 1e6), language),
            })
        : t("You owe {{amount}}", { amount: usd(debt, language) });
    const actions = (
      <>
        {(!!shortfall || queued || (!!simulationError && repayAssets > 0n)) && (
          <Text
            role="alert"
            footnote
            className={cn(!installment && "text-center", queued ? "text-muted" : "text-danger")}
          >
            {queued
              ? t("You have another operation in progress. You can pay when it finishes.")
              : (shortfall ?? t("You can't pay with this asset right now. Try another one."))}
          </Text>
        )}
        <Button
          loading={loading && positionAssets > 0n && !queued}
          disabled={disabled || exceeds}
          onPress={selectedAsset.external ? () => repayWithExternalAsset() : () => repay(pressed)}
        >
          <Button.Label>
            {repayAssets === 0n
              ? t("Enter an amount")
              : t("Pay {{amount}}", { amount: usd(Number(repayAssets) / 1e6, language) })}
          </Button.Label>
        </Button>
      </>
    );
    const retry = (
      <Button
        variant="secondary"
        loading={retryingProposalPreview}
        onPress={() => {
          proposalPreviewToastedRef.current = false;
          setRetryingProposalPreview(true);
          proposalPreview
            .refetch()
            .catch(reportError)
            .finally(() => setRetryingProposalPreview(false));
        }}
      >
        <Button.Label>{t("Try again")}</Button.Label>
      </Button>
    );
    const selector = (
      <InfoSheet
        popover
        open={assetSelectionOpen}
        title={t("Pay with")}
        onClose={() => {
          setAssetSelectionOpen(false);
        }}
      >
        <AssetSelector
          chainId={chainId}
          sortBy="usdcFirst"
          onSubmit={(address, external) => {
            setAssetSelectionOpen(false);
            router.setParams({ asset: address, external: String(external) });
          }}
        />
      </InfoSheet>
    );
    function choose(value: string) {
      setInput(value);
      setSelectedRepayAssets(parseAmount(value, 6));
    }
    if (installment && page) {
      return (
        <>
          {page(
            proposalPreviewFailed ? (
              <>
                <Text subHeadline className="text-muted">
                  {t("An error occurred. Please try again later.")}
                </Text>
                {retry}
              </>
            ) : (
              <>
                <View>
                  {installment.items}
                  {!partial && !!repayAssets && Math.abs(difference) >= 0.005 && (
                    <Term
                      label={difference >= 0 ? t("Discount for paying early") : t("Late payment fee")}
                      sensitive
                      value={`${difference >= 0 ? "−" : "+"} ${usd(Math.abs(difference), language)}`}
                    />
                  )}
                  <Term
                    emphasized
                    label={t("You pay today")}
                    loading={proposalPreview.delay === undefined}
                    sensitive
                    value={usd(Number(repayAssets) / 1e6, language)}
                  />
                  {!partial && !!repayAssets && !full && (
                    <Term
                      label={t("Left to pay")}
                      sensitive
                      value={usd(Math.max(0, debt - Number(positionAssets) / 1e6), language)}
                    />
                  )}
                  <Term
                    label={t("Pay with")}
                    loading={isFetchingAsset && !symbol}
                    value={symbol === "USDC" ? t("Dollars (USDC)") : (symbol ?? "")}
                    onPress={() => {
                      setAssetSelectionOpen(true);
                    }}
                  />
                  {route && symbol && !withUSDC && (
                    <Term
                      label={t("You will pay")}
                      loading={isRouteFetching}
                      sensitive
                      value={`${(
                        Number(route.fromAmount) /
                        10 ** (externalAsset ? externalAsset.decimals : (repayMarket?.decimals ?? 18))
                      ).toLocaleString(language, { maximumFractionDigits: 6 })} ${symbol}`}
                    />
                  )}
                </View>
                {installment.processing ? (
                  <Text footnote className="text-muted">
                    {t("Your payment is on its way. You don't need to do anything.")}
                  </Text>
                ) : (
                  <>
                    <Segments
                      items={[
                        { key: "full", label: t("Full") },
                        { key: "part", label: t("A part") },
                      ]}
                      value={partial ? "part" : "full"}
                      onChange={(value) => {
                        setPartial(value === "part");
                        setInput("");
                        setSelectedRepayAssets(value === "part" ? 0n : undefined);
                      }}
                    />
                    {partial && (
                      <View className="gap-2">
                        <MoneyField
                          compact
                          focused
                          label={t("You pay")}
                          prefix={dollar(language)}
                          decimals={2}
                          danger={exceeds}
                          value={input}
                          onChange={choose}
                        />
                        <Text
                          footnote
                          sensitive
                          role="status"
                          className={cn("tabular-nums", exceeds ? "text-danger" : "text-muted")}
                        >
                          {message}
                        </Text>
                      </View>
                    )}
                    <Text footnote className="text-muted">
                      {installment.note}
                    </Text>
                    <View className="gap-2">
                      {actions}
                      {!partial && installment.roll}
                    </View>
                  </>
                )}
              </>
            ),
          )}
          {selector}
        </>
      );
    }
    return (
      <SafeView className="size-full bg-background">
        <Header
          title={partial ? t("Pay a part") : t("Pay installment due {{date}}", { date: dueDateFormatted })}
          onBack={leaveScreen}
        />
        {proposalPreviewFailed ? (
          <View className="flex-1 items-center justify-center gap-4 px-5">
            <Text subHeadline className="text-center text-muted">
              {t("An error occurred. Please try again later.")}
            </Text>
            {retry}
          </View>
        ) : (
          <>
            <Pressable
              className="flex-1 items-center justify-center gap-1 px-5"
              role="button"
              aria-label={t("Repay amount")}
              disabled={partial}
              onPress={() => {
                setPartial(true);
              }}
            >
              {proposalPreview.delay === undefined ? (
                <Skeleton width={200} height={56} radius={12} />
              ) : (
                <AmountDisplay
                  editable={partial}
                  prefix={dollar(language)}
                  className={exceeds ? "text-danger" : undefined}
                  value={partial && selectedRepayAssets !== undefined ? input : (Number(repayAssets) / 1e6).toFixed(2)}
                />
              )}
              <Text
                footnote
                sensitive
                role={exceeds ? "alert" : undefined}
                className={cn("text-center tabular-nums", exceeds ? "text-danger" : "text-muted")}
              >
                {message}
              </Text>
              {balancerUSDCBalance !== undefined && positionValue > balancerUSDCBalance && (
                <Text footnote className="text-center text-muted">
                  {t("Limit {{amount}} per repay. Please split larger amounts into smaller payments.", {
                    amount: usd(Number(balancerUSDCBalance) / 1e6, language),
                  })}
                </Text>
              )}
            </Pressable>
            {partial && (
              <View className="flex-row gap-2 px-5">
                {[25, 50, 75, 100].map((percent) => {
                  const share = (maxRepayInput * BigInt(percent)) / 100n;
                  const portion = percent === 100 ? share : share - (share % 10_000n);
                  return (
                    <Chip
                      fill
                      key={percent}
                      label={percent === 100 ? t("Max") : `${percent}%`}
                      disabled={maxRepayInput === 0n}
                      selected={repayAssets > 0n && repayAssets === portion}
                      onPress={() => {
                        setInput(percent === 100 ? formatUnits(portion, 6) : (Number(portion) / 1e6).toFixed(2));
                        setSelectedRepayAssets(percent === 100 ? undefined : portion);
                      }}
                    />
                  );
                })}
              </View>
            )}
            <View className="px-5 py-2">
              <Term
                label={t("Pay with")}
                loading={isFetchingAsset && !symbol}
                value={symbol === "USDC" ? t("Dollars (USDC)") : (symbol ?? "")}
                onPress={() => {
                  setAssetSelectionOpen(true);
                }}
              />
              {!partial && !!repayAssets && Math.abs(difference) >= 0.005 && (
                <Term
                  label={difference >= 0 ? t("Discount for paying early") : t("Late payment fee")}
                  sensitive
                  value={`${difference >= 0 ? "−" : "+"} ${usd(Math.abs(difference), language)}`}
                />
              )}
              {route && symbol && (
                <Term
                  label={t("You will pay")}
                  loading={isRouteFetching}
                  sensitive
                  value={`${(
                    Number(route.fromAmount) /
                    10 ** (externalAsset ? externalAsset.decimals : (repayMarket?.decimals ?? 18))
                  ).toLocaleString(language, { maximumFractionDigits: 6 })} ${symbol}`}
                />
              )}
              {!partial && !!repayAssets && !full && (
                <Term
                  label={t("Left to pay")}
                  sensitive
                  value={usd(Math.max(0, debt - Number(positionAssets) / 1e6), language)}
                />
              )}
              {!partial && (
                <Term
                  label={t("Available")}
                  loading={isRouteFromFetching}
                  sensitive
                  value={usd(Number(effectiveAvailable) / 1e6, language)}
                />
              )}
            </View>
            {partial && <Keypad decimals={6} value={input} onChange={choose} />}
            <Footer>{actions}</Footer>
          </>
        )}
        {selector}
      </SafeView>
    );
  }
  if (!displayValues.repayAssets) return null;
  return (
    <RepaymentStatus
      amount={displayValues.amount}
      chainId={chainId}
      currency={displayValues.currency}
      fee={
        fee === null
          ? undefined
          : fee === undefined
            ? "—"
            : fee.price
              ? usd(fee.amount * Number(fee.price), language)
              : `${fee.amount.toLocaleString(language, { maximumSignificantDigits: 4 })} ${fee.symbol}`
      }
      maturity={maturity}
      repayAssets={displayValues.repayAssets}
      state={
        isPending
          ? "signing"
          : !isSuccess || execution?.executed === false
            ? "failed"
            : mode === "external" || !proposalManager || execution?.executed
              ? "done"
              : "queued"
      }
      unlock={proposal?.unlock}
      onClose={() => {
        if (installment) {
          resetRepay();
          resetExternalRepay();
          installment.onSettle();
        } else if (isSuccess) router.dismissTo("/activity");
        else leaveScreen();
      }}
    />
  );
}

const pad = (value: bigint, divisor = 1_000_000n) => value + (value / divisor || 1n);
