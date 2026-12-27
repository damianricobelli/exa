import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import chain, { previewerAddress } from "@exactly/common/generated/chain";
import { useReadPreviewerPreviewBorrowAtMaturity } from "@exactly/common/generated/hooks";

import Row from "./Row";
import Skeleton from "./Skeleton";
import Text from "./Text";
import { Check } from "../../generated/icons/Check";
import usd from "../../utils/usd";
import useAsset from "../../utils/useAsset";
import useInstallments from "../../utils/useInstallments";

import type { Hex } from "@exactly/common/validation";

export default function InstallmentSelector({
  value,
  onSelect,
  market,
  totalAmount,
}: {
  market: Hex;
  onSelect: (installments: number) => void;
  totalAmount: bigint;
  value: number;
}) {
  const { market: assetMarket, account, maxInstallments } = useAsset(market);
  return (
    <View role="radiogroup" className="-mx-5">
      {Array.from({ length: maxInstallments }, (_, index) => index + 1).map((installment) => (
        <Installment
          key={installment}
          installment={installment}
          market={assetMarket}
          account={account}
          totalAmount={totalAmount}
          onSelect={onSelect}
          selected={value === installment}
        />
      ))}
    </View>
  );
}

function Installment({
  installment,
  market,
  account,
  totalAmount,
  onSelect,
  selected,
}: {
  account: Awaited<ReturnType<typeof useAsset>>["account"];
  installment: number;
  market: Awaited<ReturnType<typeof useAsset>>["market"];
  onSelect: (value: number) => void;
  selected: boolean;
  totalAmount: bigint;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const isBorrow = installment === 1;
  const symbol = market?.symbol.slice(3) === "WETH" ? "ETH" : market?.symbol.slice(3);

  const {
    data: installments,
    firstMaturity,
    isFetching: isInstallmentsPending,
    tooSmall,
  } = useInstallments({ totalAmount, installments: installment, marketAddress: market?.market });

  const { data: borrow, isFetching: isBorrowPending } = useReadPreviewerPreviewBorrowAtMaturity({
    address: previewerAddress,
    chainId: chain.id,
    args: market ? [market.market, BigInt(firstMaturity), totalAmount] : undefined,
    query: { enabled: isBorrow && totalAmount > 0n && !!market && !!account && !!firstMaturity },
  });

  const installmentAmount = !isBorrow && installments ? (installments.installments[0] ?? 0n) : (borrow?.assets ?? 0n);
  const unavailable = !isBorrow && !isInstallmentsPending && !installments;
  const selectable = isBorrow || !!installments;
  const amount = Number(installmentAmount) / 10 ** (market?.decimals ?? 6);
  return (
    <Row
      role="radio"
      aria-checked={selected}
      disabled={!selectable}
      title={t("{{count}} installments", { count: installment })}
      trailing={
        <View className="flex-row items-center gap-2">
          {unavailable ? (
            <Text footnote className="text-muted">
              {tooSmall ? t("Amount too small") : t("Not available")}
            </Text>
          ) : isInstallmentsPending || (isBorrow && isBorrowPending) ? (
            <Skeleton width={72} height={18} />
          ) : (
            totalAmount > 0n && (
              <Text subHeadline className="tabular-nums">
                {symbol === "USDC"
                  ? usd(amount, language)
                  : `${amount.toLocaleString(language, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${symbol ?? ""}`}
              </Text>
            )
          )}
          <View className="w-5">{selected && <Check size={20} className="text-link" />}</View>
        </View>
      }
      onPress={() => {
        onSelect(installment);
      }}
    />
  );
}
