import TextButton from "../shared/TextButton";
import Slider from "../shared/Slider";
import React, { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, View } from "react-native";

import { formatUnits } from "viem";

import { min } from "@exactly/lib";

import parseAmount from "../../utils/parseAmount";
import AmountInput from "../shared/AmountInput";
import AssetLogo from "../shared/AssetLogo";
import Text from "../shared/Text";
import cn from "../../utils/cn";
import Separator from "../shared/Separator";

export default function RepayAmountSelector({
  value,
  onChange,
  maxRepayInput,
  totalPositionRepay,
  balancerBalance,
  positionValue,
}: {
  balancerBalance: bigint | undefined;
  maxRepayInput: bigint;
  onChange: (value?: bigint) => void;
  positionValue: bigint;
  totalPositionRepay: bigint;
  value: bigint;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const [focused, setFocused] = useState(false);
  const [editingValue, setEditingValue] = useState<string | undefined>();

  const canPayFullDebt = maxRepayInput >= totalPositionRepay && totalPositionRepay > 0n;
  const effectiveMax = canPayFullDebt ? totalPositionRepay : maxRepayInput;
  const displayValue =
    editingValue !== undefined && (effectiveMax === 0n || parseAmount(editingValue, 6) <= effectiveMax)
      ? editingValue
      : formatUnits(value, 6);
  const clampedValue = min(value, effectiveMax);
  const maxReached = clampedValue >= effectiveMax && effectiveMax > 0n;

  const sliderStep = useMemo(() => {
    const maxValue = Number(totalPositionRepay) / 1e6;
    const step = maxValue / 100;
    return Math.max(0.01, Math.round(step * 100) / 100);
  }, [totalPositionRepay]);

  const handleAmountChange = useCallback(
    (input: string) => {
      setEditingValue(input);
      onChange(parseAmount(input, 6));
    },
    [onChange],
  );

  const handleSliderChange = useCallback(
    (value: number) => {
      const sliderValue = Math.round(value * 1e6) / 1e6;
      setEditingValue(undefined);
      if (
        sliderValue > 0 &&
        (sliderValue >= Number(effectiveMax) / 1e6 || sliderValue + sliderStep / 2 > Number(totalPositionRepay) / 1e6)
      ) {
        onChange();
      } else {
        const sliderAmount = parseAmount(sliderValue.toFixed(6), 6);
        onChange(sliderAmount);
      }
    },
    [onChange, effectiveMax, sliderStep, totalPositionRepay],
  );

  const handleMaxPress = useCallback(() => {
    setEditingValue(undefined);
    onChange();
  }, [onChange]);

  return (
    <View className="gap-2 rounded-xl bg-surface pt-2 pb-2 px-4">
      <View className="flex-row justify-end items-center">
        <TextButton subHeadline onPress={handleMaxPress} aria-label={t("Set maximum repay amount")} hitSlop={15}>
          {t("Max")}
        </TextButton>
      </View>
      <View className="gap-4">
        <View className="max-w-[80%] min-w-[60%] self-center">
          <View className="flex-row justify-center self-center items-center shrink gap-1 max-w-[80%] h-15">
            <AssetLogo symbol="USDC" width={32} height={32} />
            <AmountInput
              aria-label={t("Repay amount")}
              className="self-center bg-background rounded-bl-none rounded-br-none border-0 text-foreground cursor-pointer flex-1 text-[34px] font-normal tracking-[-0.2px] text-center"
              decimals={6}
              onBlur={() => {
                setFocused(false);
                setEditingValue(undefined);
              }}
              onChangeText={handleAmountChange}
              onFocus={() => {
                setFocused(true);
              }}
              placeholder="0"
              selectTextOnFocus
              value={displayValue}
            />
          </View>
          <Separator className={cn("h-px", focused ? "border-accent" : "border-border")} />
        </View>
        <View className="justify-between flex-wrap items-start gap-2">
          <Slider
            label={t("Repay amount slider")}
            value={Number(clampedValue) / 1e6}
            max={Number(totalPositionRepay) / 1e6}
            step={sliderStep}
            onChange={handleSliderChange}
          />
          {maxReached && (
            <Text caption className="text-muted" aria-live="polite">
              {canPayFullDebt ? t("Full repayment selected.") : t("Maximum amount selected.")}
            </Text>
          )}
        </View>
        {balancerBalance !== undefined && positionValue > balancerBalance && (
          <Text caption className="text-subtle" aria-live="polite">
            {t("Limit {{amount}} per repay. Please split larger amounts into smaller payments.", {
              amount: `$${(Number(balancerBalance) / 1e6).toLocaleString(language, { style: "decimal", minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
            })}
          </Text>
        )}
      </View>
    </View>
  );
}
