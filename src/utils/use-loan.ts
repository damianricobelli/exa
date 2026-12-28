import chain, { previewerAddress } from "@exactly/common/generated/chain";
import { useReadPreviewerPreviewBorrowAtMaturity } from "@exactly/common/generated/hooks";
import { WAD } from "@exactly/lib";

import useAsset from "./use-asset";
import useInstallments from "./use-installments";

import type { Hex } from "@exactly/common/validation";

export default function useLoan({
  amount,
  installments,
  market,
  maturity,
  refetchInterval,
}: {
  amount: bigint;
  installments: number;
  market?: Hex;
  maturity: bigint;
  refetchInterval?: number;
}) {
  const { timestamp } = useAsset(market);
  const single = installments === 1;
  const {
    data: borrow,
    isError,
    isLoading,
  } = useReadPreviewerPreviewBorrowAtMaturity({
    address: previewerAddress,
    chainId: chain.id,
    args: market ? [market, maturity, amount] : undefined,
    query: { enabled: single && !!market && amount > 0n && maturity > 0n, refetchInterval },
  });
  const {
    data: split,
    isFetching,
    tooSmall,
  } = useInstallments({ totalAmount: amount, installments, marketAddress: market, maturity });
  const total = single ? borrow?.assets : split?.installments.reduce((sum, value) => sum + value, 0n);
  const fee = total ? total - amount : 0n;
  return {
    borrow,
    fee,
    installment: total === undefined ? undefined : total / BigInt(installments),
    pending: single ? isLoading : isFetching,
    rate: single
      ? borrow && amount > 0n && borrow.maturity > timestamp
        ? Number((fee * WAD * 31_536_000n) / (amount * (borrow.maturity - timestamp))) / 1e18
        : undefined
      : split && Number(split.effectiveRate) / 1e18,
    split,
    tooSmall: !single && tooSmall,
    total,
    unavailable: single ? isError : tooSmall || !split,
  };
}
