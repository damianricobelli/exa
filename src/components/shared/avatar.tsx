import React from "react";
import { View } from "react-native";

import CurrencyLogo from "./currency-logo";
import Text from "./text";
import { Wallet } from "../../generated/icons/wallet";

export default function Avatar({ currency, name, size = 40 }: { currency?: string; name: string; size?: number }) {
  const initials = name.startsWith("0x")
    ? ""
    : name
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => word.charAt(0).toUpperCase())
        .join("");
  const badge = Math.round(size * 0.36);
  return (
    <View style={{ width: size, height: size }}>
      <View className="size-full items-center justify-center rounded-full bg-surface-secondary">
        {initials ? (
          <Text emphasized maxFontSizeMultiplier={1} style={{ fontSize: size * 0.36 }}>
            {initials}
          </Text>
        ) : (
          <Wallet size={size * 0.45} />
        )}
      </View>
      {currency && (
        <View className="absolute -right-0.5 -bottom-0.5 rounded-full border-2 border-background">
          <CurrencyLogo currency={currency} size={badge} />
        </View>
      )}
    </View>
  );
}
