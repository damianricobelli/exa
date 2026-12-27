import React from "react";
import { View } from "react-native";

import Text from "./Text";
import Pesos from "../../assets/images/ars.svg";
import Reals from "../../assets/images/brl.svg";
import ColombianPesos from "../../assets/images/cop.svg";
import Euros from "../../assets/images/euro.svg";
import MexicanPesos from "../../assets/images/mxn.svg";
import Pounds from "../../assets/images/pounds.svg";
import Dollars from "../../assets/images/usd.svg";
import USDC from "../../assets/images/usdc.svg";

export default function CurrencyLogo({ currency, size = 40 }: { currency: string; size?: number }) {
  const Logo = currency in logos ? logos[currency as keyof typeof logos] : undefined;
  return (
    <View
      className="items-center justify-center overflow-hidden rounded-full bg-surface-secondary"
      style={{ width: size, height: size }}
    >
      {Logo ? (
        <View className="shrink-0" style={{ width: size * scale, height: size * scale }}>
          <Logo width="100%" height="100%" />
        </View>
      ) : (
        <Text emphasized className="text-muted" style={{ fontSize: size * 0.35 }}>
          {currency.slice(0, 2)}
        </Text>
      )}
    </View>
  );
}

const logos = {
  ARS: Pesos,
  BRL: Reals,
  COP: ColombianPesos,
  EUR: Euros,
  GBP: Pounds,
  MXN: MexicanPesos,
  USD: Dollars,
  USDC,
};

const scale = 390 / 168;
