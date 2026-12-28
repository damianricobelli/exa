import React from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";

import { MATURITY_INTERVAL, min } from "@exactly/lib";

import Row from "./row";
import Skeleton from "./skeleton";
import { Check } from "../../generated/icons/check";
import useAsset from "../../utils/use-asset";
import useLoan from "../../utils/use-loan";

import type { Hex } from "@exactly/common/validation";

export default function InstallmentSelector({
  count,
  format,
  market,
  maturity,
  onSelect,
  totalAmount,
  value,
}: {
  count: number;
  format: (amount: bigint) => string;
  market: Hex;
  maturity: bigint;
  onSelect: (installments: number) => void;
  totalAmount: bigint;
  value: number;
}) {
  const { firstMaturity } = useAsset(market);
  return (
    <View role="radiogroup" className="-mx-5">
      {Array.from({ length: count }, (_, index) => {
        const last = BigInt(firstMaturity + (count - index - 1) * MATURITY_INTERVAL);
        return (
          <Installment
            key={index}
            format={format}
            installments={index + 1}
            market={market}
            maturity={min(maturity, last)}
            onSelect={onSelect}
            selected={value === index + 1}
            totalAmount={totalAmount}
          />
        );
      })}
    </View>
  );
}

function Installment({
  format,
  installments,
  market,
  maturity,
  onSelect,
  selected,
  totalAmount,
}: {
  format: (amount: bigint) => string;
  installments: number;
  market: Hex;
  maturity: bigint;
  onSelect: (value: number) => void;
  selected: boolean;
  totalAmount: bigint;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const { installment, pending, rate, tooSmall, total, unavailable } = useLoan({
    amount: totalAmount,
    installments,
    market,
    maturity,
  });
  const empty = totalAmount === 0n;
  const rejected = !empty && !pending && unavailable;
  return (
    <Row
      role="radio"
      aria-checked={selected}
      disabled={rejected}
      title={
        installment && !empty
          ? t("{{count}} installments of {{amount}}", { count: installments, amount: format(installment) })
          : t("{{count}} installments", { count: installments })
      }
      subtitle={
        rejected
          ? tooSmall
            ? t("Amount too small")
            : t("Not available")
          : rate !== undefined && !empty
            ? t("{{rate}} yearly", {
                rate: rate.toLocaleString(language, {
                  style: "percent",
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                }),
              })
            : undefined
      }
      value={total && !empty ? format(total) : undefined}
      detail={selected ? t("Chosen") : undefined}
      trailing={
        pending && !empty && !total ? (
          <Skeleton width={72} height={18} />
        ) : empty && selected ? (
          <Check size={20} className="text-link" />
        ) : null
      }
      onPress={() => {
        onSelect(installments);
      }}
    />
  );
}
