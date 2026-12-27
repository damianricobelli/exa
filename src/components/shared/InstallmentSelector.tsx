import React from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import chain, { previewerAddress } from "@exactly/common/generated/chain";
import { useReadPreviewerPreviewBorrowAtMaturity } from "@exactly/common/generated/hooks";

import AssetLogo from "./AssetLogo";
import Skeleton from "./Skeleton";
import Text from "./Text";
import { Check } from "../../generated/icons/Check";
import useAsset from "../../utils/useAsset";
import useInstallments from "../../utils/useInstallments";
import cn from "../../utils/cn";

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
    <View className="gap-2">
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
  const hasInstallments = installment > 0;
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
  return (
    <Pressable
      key={installment}
      className={cn(
        "flex-row min-h-18 rounded-xl gap-2 items-center p-4 flex-1",
        selected ? "bg-accent-soft" : "bg-surface",
        unavailable && "opacity-50",
      )}
      aria-disabled={!selectable}
      onPress={
        selectable
          ? () => {
              onSelect(installment);
            }
          : undefined
      }
    >
      <View className="flex-row gap-3 items-center flex-1">
        <View
          className={cn(
            "flex-row w-4 h-4 p-1 rounded-full items-center justify-center",
            selected ? "bg-accent" : "bg-surface-secondary",
          )}
        >
          {selected && <Check size={12} className="text-accent-foreground" />}
        </View>
        <Text headline className={hasInstallments ? "text-muted" : "text-foreground"}>
          {hasInstallments ? t("{{count}} installments of", { count: installment }) : t("Pay Now")}
        </Text>
      </View>
      {unavailable ? (
        <Text footnote className="text-muted text-right flex-1">
          {tooSmall ? t("Amount too small") : t("Not available")}
        </Text>
      ) : (
        <View className="flex-row gap-1 items-center justify-end flex-1">
          <AssetLogo height={16} symbol={symbol} width={16} />
          <View>
            {hasInstallments &&
              (isInstallmentsPending || (isBorrow && isBorrowPending) ? (
                <Skeleton height={18} />
              ) : (
                <Text headline numberOfLines={1}>
                  {(Number(installmentAmount) / 10 ** (market?.decimals ?? 6)).toLocaleString(language, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </Text>
              ))}
          </View>
        </View>
      )}
    </Pressable>
  );
}
