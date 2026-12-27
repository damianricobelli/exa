import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";

import { formatUnits } from "viem";

import parseAmount from "../../utils/parseAmount";
import useAsset from "../../utils/useAsset";
import AmountInput from "../shared/AmountInput";
import AssetLogo from "../shared/AssetLogo";
import Text from "../shared/Text";
import cn from "../../utils/cn";
import Separator from "../shared/Separator";

import type { Hex } from "@exactly/common/validation";

export default function AmountSelector({
  value,
  warning,
  onChange,
  market,
}: {
  market: Hex;
  onChange: (value: bigint) => void;
  value: bigint;
  warning: boolean;
}) {
  const { t } = useTranslation();
  const { market: selectedMarket, borrowAvailable } = useAsset(market);
  const [input, setInput] = useState<string>();
  const [focused, setFocused] = useState(false);

  return (
    <View className="gap-2 rounded-xl bg-surface pt-8 pb-6 px-4">
      <View className="gap-8">
        <View className="max-w-[80%] min-w-[60%] self-center">
          <View className="flex-row justify-center self-center items-center shrink gap-1 max-w-[80%] h-15" hitSlop={15}>
            <AssetLogo
              symbol={selectedMarket?.symbol.slice(3) === "WETH" ? "ETH" : (selectedMarket?.symbol.slice(3) ?? "")}
              width={32}
              height={32}
            />
            <AmountInput
              aria-label={t("Amount")}
              decimals={selectedMarket?.decimals ?? 18}
              onChangeText={(text) => {
                setInput(text);
                if (!selectedMarket) return;
                onChange(parseAmount(text, selectedMarket.decimals));
              }}
              placeholder="0"
              onFocus={() => {
                setFocused(true);
              }}
              onBlur={() => {
                setFocused(false);
              }}
              value={input ?? (value > 0n && selectedMarket ? formatUnits(value, selectedMarket.decimals) : "")}
              className={cn(
                "self-center border-0 text-[34px] font-normal tracking-[-0.2px] cursor-pointer text-center bg-background rounded-bl-none rounded-br-none flex-1",
                warning ? "text-danger" : "text-foreground",
              )}
            />
          </View>
          <Separator className={cn("h-px", warning ? "border-danger" : focused ? "border-accent" : "border-border")} />
        </View>
        <View className="flex-row gap-4 justify-center flex-wrap items-center">
          {Array.from({ length: 4 }).map((_, index) => {
            const percentage = index === 0 ? 5 : index * 25;
            const amount = (borrowAvailable * BigInt(percentage)) / 100n;
            const selected = value > 0n && value === amount;
            const danger = selected && index === 3;
            return (
              <Pressable
                key={percentage}
                className={cn(
                  "flex-row border rounded-full items-center justify-center py-1 px-4",
                  selected ? (danger ? "border-danger" : "border-accent") : "border-border",
                  selected ? (danger ? "bg-danger-soft" : "bg-accent-soft") : "bg-surface",
                )}
                onPress={() => {
                  if (!selectedMarket) return;
                  setInput(formatUnits(amount, selectedMarket.decimals));
                  onChange(amount);
                }}
              >
                <Text
                  className={cn(
                    "text-center",
                    selected ? (danger ? "text-danger-soft-foreground" : "text-accent-soft-foreground") : "text-muted",
                  )}
                  footnote
                >{`${percentage}%`}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}
