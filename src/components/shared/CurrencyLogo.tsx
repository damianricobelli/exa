import React from "react";
import { View } from "react-native";

import Text from "./Text";
import Argentina from "../../assets/images/flags/ar.svg";
import Bolivia from "../../assets/images/flags/bo.svg";
import Brazil from "../../assets/images/flags/br.svg";
import Chile from "../../assets/images/flags/cl.svg";
import Colombia from "../../assets/images/flags/co.svg";
import CostaRica from "../../assets/images/flags/cr.svg";
import Europe from "../../assets/images/flags/eu.svg";
import UnitedKingdom from "../../assets/images/flags/gb.svg";
import Guatemala from "../../assets/images/flags/gt.svg";
import Mexico from "../../assets/images/flags/mx.svg";
import Panama from "../../assets/images/flags/pa.svg";
import Peru from "../../assets/images/flags/pe.svg";
import Philippines from "../../assets/images/flags/ph.svg";
import Paraguay from "../../assets/images/flags/py.svg";
import UnitedStates from "../../assets/images/flags/us.svg";
import Venezuela from "../../assets/images/flags/ve.svg";
import USDC from "../../assets/images/usdc.svg";

export default function CurrencyLogo({ currency, size = 40 }: { currency: string; size?: number }) {
  const Logo = currency in logos ? logos[currency as keyof typeof logos] : undefined;
  return (
    <View
      className="items-center justify-center overflow-hidden rounded-full bg-surface-secondary"
      style={{ width: size, height: size }}
    >
      {Logo ? (
        <View className="size-full">
          <Logo width="100%" height="100%" />
          <View className="absolute inset-0 rounded-full border border-foreground/8" />
        </View>
      ) : currency === "USDC" ? (
        <View className="shrink-0" style={{ width: size * scale, height: size * scale }}>
          <USDC width="100%" height="100%" />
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
  ARS: Argentina,
  BOB: Bolivia,
  BRL: Brazil,
  CLP: Chile,
  COP: Colombia,
  CRC: CostaRica,
  EUR: Europe,
  GBP: UnitedKingdom,
  GTQ: Guatemala,
  MXN: Mexico,
  PAB: Panama,
  PEN: Peru,
  PHP: Philippines,
  PUSD: Panama,
  PYG: Paraguay,
  USD: UnitedStates,
  VES: Venezuela,
};

const scale = 390 / 168;
