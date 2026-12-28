import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { useRouter } from "expo-router";

import { encodeFunctionData } from "viem";
import { useSendCalls } from "wagmi";

import { useReadPreviewerPreviewBorrowAtMaturity } from "@exactly/common/generated/hooks";
import ProposalType from "@exactly/common/proposal-type";
import { MATURITY_INTERVAL, WAD } from "@exactly/lib";

import { network } from "../../utils/network-options";
import reportError from "../../utils/report-error";
import usd from "../../utils/usd";
import useAccount from "../../utils/use-account";
import useAsset from "../../utils/use-asset";
import usePendingOperations from "../../utils/use-pending-operations";
import useSimulateProposal from "../../utils/use-simulate-proposal";
import useSingleMutation from "../../utils/use-single-mutation";
import exa from "../../utils/wagmi/exa";
import waitForCalls from "../../utils/wait-for-calls";
import Button from "../shared/styled-button";
import Term from "../shared/term";
import Text from "../shared/text";
import Warning from "../shared/warning";

export default function RollDebt({
  chainId,
  maturity,
  onBack,
  onClose,
}: {
  chainId: number;
  maturity: bigint;
  onBack: () => void;
  onClose: () => void;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { address } = useAccount();
  const { marketUSDC, previewer } = network(chainId);
  const { market: exaUSDC, timestamp } = useAsset(marketUSDC, chainId);
  const borrowMaturity = rolloverMaturity(maturity, timestamp);
  const borrow = exaUSDC?.fixedBorrowPositions.find((position) => position.maturity === maturity);
  const existing = exaUSDC?.fixedBorrowPositions.find((position) => position.maturity === borrowMaturity);
  const { data: preview } = useReadPreviewerPreviewBorrowAtMaturity({
    address: previewer,
    chainId,
    args: [marketUSDC, borrowMaturity, borrow?.previewValue ?? 0n],
    query: { enabled: !!exaUSDC && !!borrow && !!address },
  });
  const money = (assets: bigint) =>
    exaUSDC ? usd(Number((assets * exaUSDC.usdPrice) / 10n ** BigInt(exaUSDC.decimals)) / 1e18, language) : "";
  const current = borrow?.previewValue ?? 0n;
  const next = preview?.assets ?? 0n;
  const added = existing ? existing.position.principal + existing.position.fee : 0n;
  return (
    <>
      <View>
        <Term label={t("Current installment")} loading={!borrow} sensitive value={money(current)} />
        <Term
          label={
            preview && current > 0n
              ? t("Interest, {{rate}} yearly", {
                  rate: (
                    Number(((next - current) * WAD * 31_536_000n) / (current * (preview.maturity - timestamp))) / 1e18
                  ).toLocaleString(language, { style: "percent", maximumFractionDigits: 2 }),
                })
              : t("Interest")
          }
          loading={!preview}
          sensitive
          value={money(next - current)}
        />
        {added > 0n && <Term label={t("You already owed that day")} sensitive value={money(added)} />}
        <Term emphasized label={t("New total")} loading={!preview} sensitive value={money(next + added)} />
      </View>
      <Text footnote className="text-muted">
        {t("You get 4 more weeks and avoid the late payment fee.")}
      </Text>
      {borrow && (
        <RolloverButton
          borrow={borrow}
          borrowMaturity={borrowMaturity}
          chainId={chainId}
          repayMaturity={maturity}
          onClose={onClose}
        />
      )}
      <Button variant="secondary" className="-mt-2" onPress={onBack}>
        <Button.Label>{t("Go back")}</Button.Label>
      </Button>
    </>
  );
}

export function rolloverMaturity(maturity: bigint, timestamp: bigint) {
  return maturity < timestamp ? timestamp - (timestamp % interval) + interval : maturity + interval;
}

function RolloverButton({
  borrow,
  borrowMaturity,
  chainId,
  onClose,
  repayMaturity,
}: {
  borrow: {
    maturity: bigint;
    position: { fee: bigint; principal: bigint };
    previewValue: bigint;
  };
  borrowMaturity: bigint;
  chainId: number;
  onClose: () => void;
  repayMaturity: bigint;
}) {
  const { t } = useTranslation();
  const { address } = useAccount();
  const router = useRouter();
  const { marketUSDC } = network(chainId);

  const slippage = (WAD * 105n) / 100n;
  const maxRepayAssets = (borrow.previewValue * slippage) / WAD;
  const percentage = WAD;

  const {
    request: proposeSimulation,
    error: executeProposalError,
    queued,
  } = useSimulateProposal({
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
      refetchPendingProposals().catch(reportError);
      onClose();
      router.navigate("/pending-proposals");
    },
    onError(error) {
      if (reportError(error).authKnown) resetProposeRollDebt();
      else refetchPendingProposals().catch(reportError);
    },
  });

  const hasProposed = pendingProposals.some(
    ({ chainId: proposalChainId, proposal }) =>
      proposalChainId === chainId &&
      proposal.market === marketUSDC &&
      proposal.proposalType === (ProposalType.RollDebt as number) &&
      proposal.amount === maxRepayAssets,
  );

  const waiting = queued || hasProposed || isProposalsPendingOn(chainId);
  const problem = waiting
    ? t("You can move it as soon as your previous operation finishes.")
    : executeProposalError
      ? t("This installment can't be moved right now. You can pay it or try again later.")
      : isError
        ? t("It didn't go through. Your installment is still the same.")
        : undefined;
  return (
    <>
      {!!problem && <Warning danger={!waiting}>{problem}</Warning>}
      <Button
        disabled={waiting || !proposeSimulation}
        loading={isProposeRollDebtPending}
        onPress={() => {
          proposeRollDebt();
        }}
      >
        <Button.Label>{isError ? t("Try again") : t("Move installment")}</Button.Label>
      </Button>
    </>
  );
}

const interval = BigInt(MATURITY_INTERVAL);
