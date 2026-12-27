import React, { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { toast } from "../../utils/toast";
import { digits, nonEmpty, pipe, safeParse, string, transform } from "valibot";
import { encodeFunctionData } from "viem";
import { useSendCalls } from "wagmi";

import { useReadPreviewerPreviewBorrowAtMaturity } from "@exactly/common/generated/hooks";
import ProposalType from "@exactly/common/ProposalType";
import { MATURITY_INTERVAL, WAD } from "@exactly/lib";

import IconButton from "../../components/shared/IconButton";
import SafeView from "../../components/shared/SafeView";
import Text from "../../components/shared/Text";
import { ArrowLeft } from "../../generated/icons/ArrowLeft";
import { ArrowRight } from "../../generated/icons/ArrowRight";
import { network } from "../../utils/networkOptions";
import reportError from "../../utils/reportError";
import useAccount from "../../utils/useAccount";
import useAsset from "../../utils/useAsset";
import useInsets from "../../utils/useInsets";
import useNetwork from "../../utils/useNetwork";
import usePendingOperations from "../../utils/usePendingOperations";
import useSimulateProposal from "../../utils/useSimulateProposal";
import useSingleMutation from "../../utils/useSingleMutation";
import exa from "../../utils/wagmi/exa";
import waitForCalls from "../../utils/waitForCalls";
import Skeleton from "../shared/Skeleton";
import ExaSpinner from "../shared/Spinner";
import Button from "../shared/StyledButton";
import Separator from "../shared/Separator";

export default function Pay() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { address } = useAccount();
  const insets = useInsets();
  const router = useRouter();
  const chainId = useNetwork();
  const { marketUSDC, previewer } = network(chainId);
  const { market: exaUSDC, timestamp, isFetching } = useAsset(marketUSDC, chainId);
  const { success, output: repayMaturity } = safeParse(
    pipe(string(), nonEmpty("no maturity"), digits("bad maturity"), transform(BigInt as (input: string) => bigint)),
    useLocalSearchParams().maturity,
  );

  const nextMaturity = timestamp - (timestamp % interval) + interval;
  const borrowMaturity = !success || repayMaturity < timestamp ? nextMaturity : repayMaturity + interval;
  const repayLabel = useMemo(
    () =>
      new Date(Number(repayMaturity) * 1000).toLocaleDateString(language, {
        year: "numeric",
        month: "short",
        day: "numeric",
      }),
    [repayMaturity, language],
  );
  const borrowLabel = useMemo(
    () =>
      new Date(Number(borrowMaturity) * 1000).toLocaleDateString(language, {
        year: "numeric",
        month: "short",
        day: "numeric",
      }),
    [borrowMaturity, language],
  );
  const borrow = exaUSDC?.fixedBorrowPositions.find((b) => b.maturity === repayMaturity);
  const rolloverMaturityBorrow = exaUSDC?.fixedBorrowPositions.find((b) => b.maturity === borrowMaturity);

  const { data: borrowPreview } = useReadPreviewerPreviewBorrowAtMaturity({
    address: previewer,
    chainId,
    args: [marketUSDC, borrowMaturity, borrow?.previewValue ?? 0n],
    query: { enabled: !!exaUSDC && !!borrow && !!address && !!borrowMaturity },
  });

  if (!success) return <Redirect href="/(main)/(home)" />;
  if (!address || !exaUSDC || (!borrow && isFetching)) {
    return (
      <SafeView className="size-full justify-center items-center">
        <ExaSpinner />
      </SafeView>
    );
  }
  if (!borrow) return <Redirect href="/(main)/(home)" />;

  const previewValue = (borrow.previewValue * exaUSDC.usdPrice) / 10n ** BigInt(exaUSDC.decimals);
  const existingDebtPreviewValue =
    ((rolloverMaturityBorrow?.previewValue ?? 0n) * exaUSDC.usdPrice) / 10n ** BigInt(exaUSDC.decimals);
  const rolloverPreviewValue = borrowPreview
    ? (borrowPreview.assets * exaUSDC.usdPrice) / 10n ** BigInt(exaUSDC.decimals)
    : 0n;
  return (
    <SafeView className="size-full bg-background pb-0">
      <View className="size-full gap-6 pt-5">
        <View className="flex-row gap-3 justify-around items-center">
          <View className="p-4 absolute left-0">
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
          </View>
        </View>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerClassName="flex-1 justify-between">
          <View className="p-4">
            <Text emphasized title3 className="text-left">
              {t("Review rollover")}
            </Text>
            <View className="gap-4 pt-6">
              <View className="flex-row justify-between gap-2 items-center">
                <View>
                  <Text headline className="text-left">
                    {t("Debt to rollover")}
                  </Text>
                  <Text className="text-muted text-left" footnote>
                    {t("due {{date}}", { date: repayLabel })}
                  </Text>
                </View>
                <Text className="text-right" title3>
                  {`$${(Number(previewValue) / 1e18).toLocaleString(language, {
                    style: "decimal",
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}`}
                </Text>
              </View>
              {borrowPreview ? (
                <View className="flex-row justify-between gap-2 items-center">
                  <View>
                    <Text headline className="text-left">
                      {t("Rollover interest")}
                    </Text>
                    <Text className="text-muted text-left" footnote>
                      {t("{{rate}} APR", {
                        rate: (
                          Number(
                            ((borrowPreview.assets - borrow.previewValue) * WAD * 31_536_000n) /
                              (borrow.previewValue * (borrowPreview.maturity - timestamp)),
                          ) /
                          1e18 /
                          100
                        ).toLocaleString(language, {
                          style: "percent",
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        }),
                      })}
                    </Text>
                  </View>
                  <Text className="text-right" title3>
                    {`$${(Number(rolloverPreviewValue - previewValue) / 1e18).toLocaleString(language, {
                      style: "decimal",
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}`}
                  </Text>
                </View>
              ) : (
                <Skeleton width="100%" height={40} />
              )}
              <View className="flex-row justify-between gap-2 items-center">
                <View>
                  <Text headline className="text-left">
                    {t("Current debt")}
                  </Text>
                  <Text className="text-muted text-left" footnote>
                    {t("due {{date}}", { date: borrowLabel })}
                  </Text>
                </View>
                <Text className="text-right" title3>
                  {`$${(Number(existingDebtPreviewValue) / 1e18).toLocaleString(language, {
                    style: "decimal",
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}`}
                </Text>
              </View>
              <Separator className="h-px border-border py-1" />
              <View className="flex-row justify-between gap-2 items-center">
                <View className="flex-1">
                  <Text headline className="text-link text-left">
                    {t("Total after rollover")}
                  </Text>
                  <Text className="text-muted text-left" footnote>
                    {borrowLabel}
                  </Text>
                </View>
                <Text title className="text-link text-right">
                  {`$${(Number(existingDebtPreviewValue + rolloverPreviewValue) / 1e18).toLocaleString(language, {
                    style: "decimal",
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}`}
                </Text>
              </View>
            </View>
          </View>
        </ScrollView>
        <View className="p-4 mb-4" style={{ paddingBottom: insets.bottom }}>
          <RolloverButton repayMaturity={repayMaturity} borrowMaturity={borrowMaturity} borrow={borrow} />
        </View>
      </View>
    </SafeView>
  );
}

function RolloverButton({
  repayMaturity,
  borrowMaturity,
  borrow,
}: {
  borrow: {
    maturity: bigint;
    position: { fee: bigint; principal: bigint };
    previewValue: bigint;
  };
  borrowMaturity: bigint;
  repayMaturity: bigint;
}) {
  const { t } = useTranslation();
  const { address } = useAccount();
  const router = useRouter();
  const chainId = useNetwork();
  const { marketUSDC } = network(chainId);

  const slippage = (WAD * 105n) / 100n;
  const maxRepayAssets = (borrow.previewValue * slippage) / WAD;
  const percentage = WAD;

  const { request: proposeSimulation, error: executeProposalError } = useSimulateProposal({
    account: address,
    chainId,
    amount: maxRepayAssets,
    market: marketUSDC,
    proposalType: ProposalType.RollDebt,
    borrowMaturity,
    maxRepayAssets,
    percentage,
    repayMaturity,
    enabled: !!address,
  });

  const {
    proposals: { data: pendingProposals, refetch: refetchPendingProposals, isPendingOn: isProposalsPendingOn },
  } = usePendingOperations();

  const { mutateAsync: mutateSendCalls } = useSendCalls();
  const {
    mutate: proposeRollDebt,
    isPending: isProposeRollDebtPending,
    isError,
    reset: resetProposeRollDebt,
  } = useSingleMutation({
    async mutationFn() {
      if (!address) throw new Error("no address");
      if (!proposeSimulation) throw new Error("no propose roll debt simulation");
      const { address: to, abi, functionName, args } = proposeSimulation;
      const { id } = await mutateSendCalls({
        chainId,
        calls: [{ to, data: encodeFunctionData({ abi, functionName, args }) }],
        capabilities: { spend: { amount: maxRepayAssets, token: marketUSDC } },
      });
      const { status } = await waitForCalls(exa, id);
      if (status === "failure") throw new Error("failed to propose rollover");
    },
    onSuccess() {
      toast.success(t("Processing rollover"), { duration: 1000 });
      if (address) refetchPendingProposals().catch(reportError);
      router.dismissTo("/activity");
    },
    onError(error) {
      if (reportError(error).authKnown) resetProposeRollDebt();
      else toast.error(t("Rollover failed"), { duration: 1000 });
    },
  });

  const hasProposed = pendingProposals.some(
    ({ chainId: proposalChainId, proposal }) =>
      proposalChainId === chainId &&
      proposal.market === marketUSDC &&
      proposal.proposalType === (ProposalType.RollDebt as number) &&
      proposal.amount === maxRepayAssets,
  );

  const disabled =
    isError ||
    !!executeProposalError ||
    isProposeRollDebtPending ||
    isProposalsPendingOn(chainId) ||
    !proposeSimulation ||
    hasProposed;
  return (
    <Button
      variant="secondary"
      disabled={disabled}
      loading={isProposeRollDebtPending}
      onPress={() => proposeRollDebt()}
    >
      <Button.Label>{t("Confirm rollover")}</Button.Label>
    </Button>
  );
}

const interval = BigInt(MATURITY_INTERVAL);
