import TextButton from "../shared/TextButton";
import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { Redirect, useIsFocused, useLocalSearchParams, useRouter } from "expo-router";

import { parse } from "valibot";
import { encodeAbiParameters, encodeFunctionData, type Address, type Hex } from "viem";
import { useBytecode, useSendCalls } from "wagmi";

import chain, { previewerAddress } from "@exactly/common/generated/chain";
import {
  exaPluginAbi,
  upgradeableModularAccountAbi,
  useReadPreviewerPreviewBorrowAtMaturity,
} from "@exactly/common/generated/hooks";
import ProposalType from "@exactly/common/ProposalType";
import shortenHex from "@exactly/common/shortenHex";
import { MATURITY_INTERVAL, WAD } from "@exactly/lib";

import { ArrowLeft } from "../../generated/icons/ArrowLeft";
import { ArrowRight } from "../../generated/icons/ArrowRight";
import { Check } from "../../generated/icons/Check";
import { ChevronRight } from "../../generated/icons/ChevronRight";
import { CircleHelp } from "../../generated/icons/CircleHelp";
import { X } from "../../generated/icons/X";
import { presentArticle } from "../../utils/intercom";
import Loan from "../../utils/Loan";
import reportError from "../../utils/reportError";
import useAccount from "../../utils/useAccount";
import useAsset from "../../utils/useAsset";
import useCover from "../../utils/useCover";
import useInsets from "../../utils/useInsets";
import useInstallments from "../../utils/useInstallments";
import useMarkets from "../../utils/useMarkets";
import useProposalManager from "../../utils/useProposalManager";
import useSingleMutation from "../../utils/useSingleMutation";
import exa from "../../utils/wagmi/exa";
import waitForCalls from "../../utils/waitForCalls";
import AssetLogo from "../shared/AssetLogo";
import ResultView from "../shared/ResultView";
import IconButton from "../shared/IconButton";
import PaymentScheduleSheet from "../shared/PaymentScheduleSheet";
import SafeView from "../shared/SafeView";
import ExaSpinner from "../shared/Spinner";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";
import cn from "../../utils/cn";
import Separator from "../shared/Separator";

export default function Review() {
  const router = useRouter();
  const insets = useInsets();
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { address } = useAccount();
  const [paymentScheduleShown, setPaymentScheduleShown] = useState(false);
  const { amount, installments: count, maturity, market, receiver } = parse(Loan, useLocalSearchParams());
  const { market: assetMarket, markets, timestamp, firstMaturity, borrowAvailable, maxInstallments } = useAsset(market);
  const {
    isFetching: isMarketsFetching,
    isFetchedAfterMount: isMarketsFetchedAfterMount,
    isError: isMarketsError,
  } = useMarkets({ refetchInterval: 20_000 });

  const symbol = assetMarket?.symbol.slice(3) === "WETH" ? "ETH" : assetMarket?.symbol.slice(3);
  const singleInstallment = count === 1;

  const { data: bytecode, isFetching: isBytecodeFetching } = useBytecode({
    address,
    chainId: chain.id,
    query: { enabled: !!address },
  });

  const {
    data: borrow,
    isFetching: isBorrowFetching,
    isFetchedAfterMount: isBorrowFetchedAfterMount,
    isError: isBorrowError,
  } = useReadPreviewerPreviewBorrowAtMaturity({
    address: previewerAddress,
    chainId: chain.id,
    args: market && maturity && amount ? [market, maturity, amount] : undefined,
    query: {
      enabled: !!address && !!bytecode && !!maturity && !!amount && singleInstallment,
      refetchInterval: 20_000,
    },
  });

  const { data: split, isFetching: isInstallmentsPending } = useInstallments({
    totalAmount: amount ?? 0n,
    installments: count ?? 0,
    marketAddress: market,
    maturity,
  });

  const totalAmount = singleInstallment
    ? (borrow?.assets ?? 0n)
    : (split?.installments.reduce((accumulator, current) => accumulator + current, 0n) ?? 0n);

  const installmentsAmount = singleInstallment
    ? totalAmount
    : split
      ? totalAmount / BigInt(split.installments.length)
      : 0n;

  const feeAmount = totalAmount === 0n ? 0n : totalAmount - (amount ?? 0n);

  const { mutateAsync: mutateSendCalls } = useSendCalls();
  const {
    mutateAsync: propose,
    isPending: isProposingBorrowInstallments,
    isSuccess: isProposingBorrowInstallmentsSuccess,
    error: proposeBorrowInstallmentsError,
    reset: resetProposal,
  } = useSingleMutation({
    async mutationFn() {
      if (!address) throw new Error("no account");
      if (!market) throw new Error("no market");
      if (!receiver) throw new Error("no receiver");
      if (!singleInstallment && !split) throw new Error("no installment data");
      const calls: { data: Hex; to: Address }[] = [];
      for (let index = 0; index < (count ?? 0); index++) {
        const borrowAmount = singleInstallment ? amount : split?.amounts[index];
        const borrowMaturity = BigInt(Number(maturity) + index * MATURITY_INTERVAL);
        const repayAmount = singleInstallment ? borrow?.assets : split?.installments[index];
        if (!borrowAmount || !repayAmount) throw new Error("no installment amount");
        const data = encodeFunctionData({
          functionName: "propose",
          abi: [...upgradeableModularAccountAbi, ...exaPluginAbi],
          args: [
            market,
            borrowAmount,
            ProposalType.BorrowAtMaturity,
            encodeAbiParameters(
              [
                { name: "maturity", internalType: "uint256", type: "uint256" },
                { name: "maxAssets", internalType: "uint256", type: "uint256" },
                { name: "receiver", internalType: "address", type: "address" },
              ],
              [borrowMaturity, repayAmount + (repayAmount - borrowAmount + 1n) / 2n, receiver],
            ),
          ],
        });
        calls.push({ to: address, data });
      }
      const { id } = await mutateSendCalls({
        chainId: chain.id,
        calls,
      });
      const { status } = await waitForCalls(exa, id);
      if (status === "failure") throw new Error("failed to submit borrow proposal");
    },
    onError(error) {
      if (reportError(error).authKnown) resetProposal();
    },
  });

  const maturityLabel = useMemo(
    () =>
      new Date(Number(maturity) * 1000).toLocaleDateString(language, {
        year: "numeric",
        month: "short",
        day: "numeric",
      }),
    [maturity, language],
  );
  const rate = singleInstallment
    ? borrow && amount
      ? Number((feeAmount * WAD * 31_536_000n) / (amount * (borrow.maturity - timestamp))) / 1e18
      : 0
    : split
      ? Number(split.effectiveRate) / 1e18
      : 0;

  const pending =
    (isMarketsFetching && !isMarketsFetchedAfterMount) ||
    isBytecodeFetching ||
    (singleInstallment ? isBorrowFetching && !isBorrowFetchedAfterMount : isInstallmentsPending) ||
    (singleInstallment ? isBorrowError : isMarketsError);
  const processing = isProposingBorrowInstallments;
  const success = isProposingBorrowInstallmentsSuccess;
  const error = !!proposeBorrowInstallmentsError;
  const disabled =
    pending ||
    !address ||
    !receiver ||
    !assetMarket ||
    !bytecode ||
    (!singleInstallment && !split) ||
    (singleInstallment && !borrow);
  const statusMessage = error
    ? t("Funding failed")
    : success
      ? t("Funding request sent")
      : t("Funding request processing");

  const proposalManager = useProposalManager(chain.id);

  const focused = useIsFocused();
  useCover(focused && (processing || success || error));

  if (!market || !amount || !count || !maturity || !receiver || (markets && !assetMarket))
    return <Redirect href="/loan" />;
  if (!processing && !error && !success) {
    const maturityIndex = (Number(maturity) - firstMaturity) / MATURITY_INTERVAL;
    if (markets && (maturityIndex < 0 || maturityIndex + count > maxInstallments))
      return (
        <Redirect
          href={{ pathname: "/loan/maturity", params: { market, amount: String(amount), installments: String(count) } }}
        />
      );
    if (markets && amount > borrowAvailable)
      return <Redirect href={{ pathname: "/loan/amount", params: { market, amount: String(amount) } }} />;
    return (
      <SafeView className="size-full pb-0">
        <View className="p-4 flex-row gap-3 pb-4 justify-between items-center">
          <IconButton
            icon={ArrowLeft}
            aria-label={t("Back")}
            onBack={() => {
              if (router.canGoBack()) {
                router.back();
                return;
              }
              router.replace({
                pathname: "/loan/receiver",
                params: {
                  market,
                  amount: String(amount),
                  installments: String(count),
                  maturity: String(maturity),
                  receiver,
                },
              });
            }}
          />
          <IconButton
            icon={CircleHelp}
            aria-label={t("Help")}
            onPress={() => {
              presentArticle("11541409").catch(reportError);
            }}
          />
        </View>
        <ScrollView
          className="bg-background"
          showsVerticalScrollIndicator={false}
          contentContainerClassName="grow"
          contentContainerStyle={{ paddingBottom: insets.bottom }}
        >
          <View className="p-4 gap-4 flex-1 justify-between">
            <View className="gap-4">
              <Text emphasized body>
                {t("Review terms")}
              </Text>
              <View className="flex-row gap-4 items-center justify-between">
                <Text footnote className="text-muted">
                  {receiver === address ? t("You receive") : t("You send")}
                </Text>
                <View className="flex-row items-center gap-1">
                  <AssetLogo height={16} symbol={symbol} width={16} />
                  <Text title3>
                    {(Number(amount) / 10 ** (assetMarket?.decimals ?? 6)).toLocaleString(language, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </Text>
                </View>
              </View>
              <View className="flex-row gap-4 items-center justify-between">
                <Text footnote className="text-muted">
                  {t("Fixed {{rate}} APR", {
                    rate: rate.toLocaleString(language, {
                      style: "percent",
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }),
                  })}
                </Text>
                <View className="flex-row items-center gap-1">
                  <AssetLogo height={16} symbol={symbol} width={16} />
                  <Text title3>
                    {(Number(feeAmount) / 10 ** (assetMarket?.decimals ?? 6)).toLocaleString(language, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </Text>
                </View>
              </View>
              <Separator className="h-px border-border" />
              <View>
                <View className="flex-row gap-4 items-center justify-between">
                  <Text footnote className="text-muted">
                    {t("You repay {{count}} installments of", { count })}
                  </Text>
                  <View className="flex-row items-center gap-1">
                    <View className="flex-row items-center gap-1">
                      <AssetLogo height={16} symbol={symbol} width={16} />
                      <Text title3>
                        {(Number(installmentsAmount) / 10 ** (assetMarket?.decimals ?? 6)).toLocaleString(language, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </Text>
                    </View>
                  </View>
                </View>
                {singleInstallment ? null : (
                  <View className="flex-row gap-4 items-center justify-end">
                    <Text footnote className="text-muted">
                      {t("each")}
                    </Text>
                  </View>
                )}
              </View>
              {singleInstallment ? null : (
                <View className="flex-row gap-4 items-center justify-between">
                  <Text footnote className="text-muted">
                    {t("Total")}
                  </Text>
                  <View className="flex-row items-center gap-1">
                    <AssetLogo height={16} symbol={symbol} width={16} />
                    <Text title3>
                      {(Number(totalAmount) / 10 ** (assetMarket?.decimals ?? 6)).toLocaleString(language, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </Text>
                  </View>
                </View>
              )}
              <Separator className="h-px border-border" />
              <View className="flex-row gap-4 items-center justify-between">
                <Text footnote className="text-muted">
                  {singleInstallment ? t("Installment due") : t("First installment due")}
                </Text>
                <Text headline>{maturityLabel}</Text>
              </View>
              {!singleInstallment && (
                <View>
                  <View className="flex-row gap-4 justify-between">
                    <Text footnote className="text-muted">
                      {t("Following installments due")}
                    </Text>
                    <View className="items-end">
                      <Text headline>{t("Every 28 days")}</Text>
                    </View>
                  </View>
                  <View className="flex-row items-center justify-end">
                    <Text
                      className="text-link"
                      subHeadline
                      onPress={() => {
                        setPaymentScheduleShown(true);
                      }}
                    >
                      {t("payment schedule")}
                    </Text>
                    <ChevronRight size={12} className="text-link" strokeWidth={2} />
                  </View>
                </View>
              )}
              <Separator className="h-px border-border" />
              <View className="flex-row gap-4 items-center justify-between">
                <Text footnote className="text-muted">
                  {t("Receiving address")}
                </Text>
                <Text headline>{receiver === address ? t("Your Exa account") : shortenHex(receiver, 6, 8)}</Text>
              </View>
            </View>
            <View>
              <Button
                onPress={() => {
                  propose(undefined, {}).catch(reportError);
                }}
                loading={pending}
                disabled={disabled}
              >
                <Button.Label>
                  {receiver === address
                    ? t("Confirm and receive {{symbol}}", { symbol })
                    : t("Confirm and borrow {{symbol}}", { symbol })}
                </Button.Label>
              </Button>
            </View>
          </View>
        </ScrollView>
        {singleInstallment ? null : (
          <PaymentScheduleSheet
            installmentsAmount={installmentsAmount}
            open={paymentScheduleShown}
            onClose={() => {
              setPaymentScheduleShown(false);
            }}
          />
        )}
      </SafeView>
    );
  }
  return (
    <ResultView>
      <View className="flex-1">
        <View className="gap-10 pb-16">
          <IconButton
            className="self-start"
            icon={X}
            aria-label={t("Close")}
            onPress={() => {
              if (error && router.canGoBack()) {
                router.back();
                return;
              }
              router.dismissTo("/activity");
            }}
          />
          <View className="flex-row justify-center items-center">
            <View
              className={cn(
                "items-center justify-center size-20 rounded-xl",
                error
                  ? "bg-danger-soft"
                  : success
                    ? proposalManager
                      ? "bg-info-soft"
                      : "bg-success-soft"
                    : "bg-surface-secondary",
              )}
            >
              {processing && <ExaSpinner size="lg" className="text-foreground" />}
              {success && !!proposalManager && <Check size={48} className="text-info" strokeWidth={2} />}
              {success && !proposalManager && <Check size={48} className="text-success" strokeWidth={2} />}
              {error && <X size={48} className="text-danger" strokeWidth={2} />}
            </View>
          </View>
          <View className="gap-5 justify-center items-center">
            <Text emphasized body>
              {statusMessage}
            </Text>
            <View className="flex-row gap-1 items-center justify-center">
              <AssetLogo height={32} symbol={symbol} width={32} />
              <Text className="text-[34px]">
                {(Number(totalAmount) / 10 ** (assetMarket?.decimals ?? 6)).toLocaleString(language, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </Text>
            </View>
          </View>
        </View>
      </View>
      {!processing && (
        <View className="flex-2 justify-end gap-6">
          {success && (
            <Button
              onPress={() => {
                router.navigate("/pending-proposals");
              }}
            >
              <Button.Label>{t("Go to Requests")}</Button.Label>
            </Button>
          )}
          <TextButton
            footnote
            onPress={() => {
              if (error && router.canGoBack()) {
                router.back();
                return;
              }
              router.dismissTo("/activity");
            }}
          >
            {error ? t("Go back") : t("Close")}
          </TextButton>
        </View>
      )}
    </ResultView>
  );
}
