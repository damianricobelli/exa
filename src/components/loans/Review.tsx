import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { Redirect, useIsFocused, useLocalSearchParams, useRouter } from "expo-router";

import { parse } from "valibot";
import { encodeAbiParameters, encodeFunctionData, formatUnits, type Address, type Hex } from "viem";
import { useBytecode, useSendCalls } from "wagmi";

import chain from "@exactly/common/generated/chain";
import { exaPluginAbi, upgradeableModularAccountAbi } from "@exactly/common/generated/hooks";
import ProposalType from "@exactly/common/ProposalType";
import shortenHex from "@exactly/common/shortenHex";
import { MATURITY_INTERVAL } from "@exactly/lib";

import { X } from "../../generated/icons/X";
import formatDate from "../../utils/formatDate";
import Loan from "../../utils/Loan";
import reportError from "../../utils/reportError";
import useAccount from "../../utils/useAccount";
import useAsset from "../../utils/useAsset";
import useCover from "../../utils/useCover";
import useLoan from "../../utils/useLoan";
import useMarkets from "../../utils/useMarkets";
import useProposalManager from "../../utils/useProposalManager";
import useSingleMutation from "../../utils/useSingleMutation";
import exa from "../../utils/wagmi/exa";
import waitForCalls from "../../utils/waitForCalls";
import AmountDisplay from "../shared/AmountDisplay";
import Header from "../shared/Header";
import IconButton from "../shared/IconButton";
import PaymentScheduleSheet from "../shared/PaymentScheduleSheet";
import Row from "../shared/Row";
import SafeView from "../shared/SafeView";
import Skeleton from "../shared/Skeleton";
import Steps from "../shared/Steps";
import Button from "../shared/StyledButton";
import Text from "../shared/Text";

export default function Review() {
  const router = useRouter();
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { address } = useAccount();
  const [paymentScheduleShown, setPaymentScheduleShown] = useState(false);
  const { amount, installments: count, maturity, market, receiver = address } = parse(Loan, useLocalSearchParams());
  const { market: assetMarket, markets, firstMaturity, borrowAvailable, maxInstallments } = useAsset(market);
  const { isFetching: isMarketsFetching, isFetchedAfterMount: isMarketsFetchedAfterMount } = useMarkets({
    refetchInterval: 20_000,
  });

  const symbol = assetMarket?.symbol.slice(3) === "WETH" ? "ETH" : (assetMarket?.symbol.slice(3) ?? "USDC");
  const singleInstallment = count === 1;

  const { data: bytecode, isLoading: isBytecodeLoading } = useBytecode({
    address,
    chainId: chain.id,
    query: { enabled: !!address },
  });

  const {
    borrow,
    fee,
    installment,
    pending: isTermsPending,
    rate,
    split,
    total,
    unavailable,
  } = useLoan({
    amount: amount ?? 0n,
    installments: count ?? 1,
    market,
    maturity: maturity ?? 0n,
    refetchInterval: 20_000,
  });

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

  const pending = (isMarketsFetching && !isMarketsFetchedAfterMount) || isBytecodeLoading || isTermsPending;
  const processing = isProposingBorrowInstallments;
  const success = isProposingBorrowInstallmentsSuccess;
  const error = !!proposeBorrowInstallmentsError;
  const disabled = pending || unavailable || !address || !receiver || !assetMarket || !bytecode;

  function money(value: bigint | undefined) {
    return value === undefined
      ? "—"
      : `${Number(formatUnits(value, assetMarket?.decimals ?? 6)).toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${symbol}`;
  }

  const proposalManager = useProposalManager(chain.id);

  const focused = useIsFocused();
  useCover(focused && (processing || success || error));

  if (!market || !amount || !count || !maturity || (markets && !assetMarket)) return <Redirect href="/loan" />;
  if (!processing && !error && !success) {
    const maturityIndex = (Number(maturity) - firstMaturity) / MATURITY_INTERVAL;
    if (markets && (maturityIndex < 0 || maturityIndex + count > maxInstallments))
      return (
        <Redirect
          href={{ pathname: "/loan/amount", params: { market, amount: String(amount), installments: String(count) } }}
        />
      );
    if (markets && amount > borrowAvailable)
      return <Redirect href={{ pathname: "/loan/amount", params: { market, amount: String(amount) } }} />;
    return (
      <SafeView className="size-full bg-background">
        <Header
          title={t("Review loan")}
          article="11541409"
          onBack={() => {
            if (router.canGoBack()) router.back();
            else
              router.replace({
                pathname: "/loan/amount",
                params: { market, amount: String(amount), installments: String(count), maturity: String(maturity) },
              });
          }}
        />
        <ScrollView
          className="flex-1"
          contentContainerClassName="grow gap-6 px-4 pb-4"
          showsVerticalScrollIndicator={false}
        >
          <View className="items-center gap-1 py-6">
            <AmountDisplay value={formatUnits(amount, assetMarket?.decimals ?? 6)} suffix={` ${symbol}`} />
            <Text subHeadline className="text-muted">
              {receiver === address
                ? t("to your Exa account")
                : t("to {{address}}", { address: shortenHex(receiver ?? "", 6, 8) })}
            </Text>
          </View>
          <View className="gap-4 rounded-3xl bg-surface p-5">
            <Term
              label={t("Interest")}
              value={money(fee)}
              detail={
                rate === undefined
                  ? undefined
                  : t("Fixed {{rate}} APR", {
                      rate: rate.toLocaleString(language, {
                        style: "percent",
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      }),
                    })
              }
              loading={pending}
            />
            <Term label={t("You repay in total")} value={money(total)} loading={pending} />
            {!singleInstallment && (
              <Term
                label={t("{{count}} installments of", { count })}
                value={money(installment)}
                detail={t("Every 28 days")}
                loading={pending}
              />
            )}
            <Term
              label={singleInstallment ? t("Installment due") : t("First installment due")}
              value={formatDate(Number(maturity) * 1000, language, {
                year: "numeric",
                month: "short",
                day: "numeric",
              })}
            />
          </View>
          <View className="-mx-4">
            <Row
              title={t("Receive in")}
              value={receiver === address ? t("Your Exa account") : shortenHex(receiver ?? "", 4, 4)}
              onPress={() => {
                router.push({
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
            {!singleInstallment && (
              <Row
                title={t("Payment schedule")}
                onPress={() => {
                  setPaymentScheduleShown(true);
                }}
              />
            )}
          </View>
          {unavailable && !pending && (
            <Text role="alert" footnote className="text-center text-danger">
              {t("These terms aren't available right now. Try again in a moment.")}
            </Text>
          )}
        </ScrollView>
        <View className="px-4 pb-4">
          <Button
            loading={pending}
            disabled={disabled}
            onPress={() => {
              propose(undefined, {}).catch(reportError);
            }}
          >
            <Button.Label>{t("Borrow {{amount}}", { amount: money(amount) })}</Button.Label>
          </Button>
        </View>
        {singleInstallment ? null : (
          <PaymentScheduleSheet
            installmentsAmount={installment ?? 0n}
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
    <SafeView className="size-full bg-background">
      <View className="flex-row px-4 py-2">
        <IconButton
          icon={X}
          aria-label={t("Close")}
          onPress={() => {
            if (error && router.canGoBack()) router.back();
            else router.dismissTo("/activity");
          }}
        />
      </View>
      <View className="flex-1 gap-8 px-4">
        <View className="items-center gap-1 py-6">
          <AmountDisplay value={formatUnits(amount, assetMarket?.decimals ?? 6)} suffix={` ${symbol}`} />
          <Text subHeadline role="status" className="text-center text-muted">
            {error ? t("Funding failed") : success ? t("Funding request sent") : t("Funding request processing")}
          </Text>
        </View>
        <Steps
          steps={[
            {
              state: error ? "failed" : success ? "done" : "active",
              title: t("Confirm with your passkey"),
              detail: error ? t("Nothing was borrowed.") : undefined,
            },
            {
              state: success ? "active" : "todo",
              title: t("Exa's required wait"),
              detail: success && proposalManager ? t("You can close the app.") : undefined,
            },
            { state: "todo", title: t("{{symbol}} in the account you chose", { symbol }) },
          ]}
        />
      </View>
      {!processing && (
        <View className="px-4 pb-4">
          <Button
            onPress={() => {
              if (success) router.navigate("/pending-proposals");
              else if (router.canGoBack()) router.back();
              else router.dismissTo("/activity");
            }}
          >
            <Button.Label>{success ? t("Go to Requests") : t("Go back")}</Button.Label>
          </Button>
        </View>
      )}
    </SafeView>
  );
}

function Term({
  detail,
  label,
  loading = false,
  value,
}: {
  detail?: string;
  label: string;
  loading?: boolean;
  value: string;
}) {
  return (
    <View className="flex-row items-start justify-between gap-4">
      <Text subHeadline className="text-muted">
        {label}
      </Text>
      {loading ? (
        <Skeleton width={96} height={20} />
      ) : (
        <View className="shrink items-end gap-0.5">
          <Text subHeadline className="tabular-nums">
            {value}
          </Text>
          {!!detail && (
            <Text footnote className="text-muted tabular-nums">
              {detail}
            </Text>
          )}
        </View>
      )}
    </View>
  );
}
