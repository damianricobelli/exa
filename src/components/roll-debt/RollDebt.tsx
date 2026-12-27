import React from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, View } from "react-native";

import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { digits, nonEmpty, pipe, safeParse, string, transform } from "valibot";
import { encodeFunctionData } from "viem";
import { useSendCalls } from "wagmi";

import { useReadPreviewerPreviewBorrowAtMaturity } from "@exactly/common/generated/hooks";
import ProposalType from "@exactly/common/ProposalType";
import { MATURITY_INTERVAL, WAD } from "@exactly/lib";

import formatDate from "../../utils/formatDate";
import { network } from "../../utils/networkOptions";
import reportError from "../../utils/reportError";
import { toast } from "../../utils/toast";
import usd from "../../utils/usd";
import useAccount from "../../utils/useAccount";
import useAsset from "../../utils/useAsset";
import useNetwork from "../../utils/useNetwork";
import usePendingOperations from "../../utils/usePendingOperations";
import useSimulateProposal from "../../utils/useSimulateProposal";
import useSingleMutation from "../../utils/useSingleMutation";
import exa from "../../utils/wagmi/exa";
import waitForCalls from "../../utils/waitForCalls";
import Footer from "../shared/Footer";
import Header from "../shared/Header";
import SafeView from "../shared/SafeView";
import Skeleton from "../shared/Skeleton";
import ExaSpinner from "../shared/Spinner";
import Button from "../shared/StyledButton";
import Term from "../shared/Term";
import Text from "../shared/Text";

export default function RollDebt() {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { address } = useAccount();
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
  const repayLabel = formatDate(Number(repayMaturity) * 1000, language, { month: "long", day: "numeric" });
  const borrowLabel = formatDate(Number(borrowMaturity) * 1000, language, { month: "long", day: "numeric" });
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
  const money = (value: bigint) => usd(Number(value) / 1e18, language);
  return (
    <SafeView className="size-full bg-background">
      <Header
        title={t("Move your installment")}
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.dismissTo("/(main)/(home)");
        }}
      />
      <ScrollView
        className="flex-1"
        contentContainerClassName="gap-4 px-5 pt-7 pb-4"
        showsVerticalScrollIndicator={false}
      >
        <View className="items-center gap-1 pb-4">
          <Text subHeadline>{t("New total")}</Text>
          {borrowPreview ? (
            <Text sensitive emphasized className="text-[42px] leading-[48px] tracking-[-0.02em] tabular-nums">
              {money(existingDebtPreviewValue + rolloverPreviewValue)}
            </Text>
          ) : (
            <Skeleton width={190} height={46} radius={12} />
          )}
          <Text footnote className="text-muted">
            {t("Due {{date}}", { date: borrowLabel })}
          </Text>
        </View>
        <View>
          <Term label={t("Installment due {{date}}", { date: repayLabel })} sensitive value={money(previewValue)} />
          <Term
            label={t("Interest, {{rate}} yearly", {
              rate: borrowPreview
                ? (
                    Number(
                      ((borrowPreview.assets - borrow.previewValue) * WAD * 31_536_000n) /
                        (borrow.previewValue * (borrowPreview.maturity - timestamp)),
                    ) / 1e18
                  ).toLocaleString(language, { style: "percent", maximumFractionDigits: 2 })
                : "—",
            })}
            loading={!borrowPreview}
            sensitive
            value={money(rolloverPreviewValue - previewValue)}
          />
          {existingDebtPreviewValue > 0n && (
            <Term label={t("You already owed that day")} sensitive value={money(existingDebtPreviewValue)} />
          )}
        </View>
        <Text footnote className="text-muted">
          {t("You get 4 more weeks and avoid the late payment fee.")}
        </Text>
      </ScrollView>
      <Footer>
        <RolloverButton repayMaturity={repayMaturity} borrowMaturity={borrowMaturity} borrow={borrow} />
      </Footer>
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
    <Button disabled={disabled} loading={isProposeRollDebtPending} onPress={() => proposeRollDebt()}>
      <Button.Label>{t("Move installment")}</Button.Label>
    </Button>
  );
}

const interval = BigInt(MATURITY_INTERVAL);
