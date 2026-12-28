import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

import { Spinner as HeroSpinner } from "heroui-native/spinner";
import { useCSSVariable, useResolveClassNames } from "uniwind";

export default function Spinner({
  className = "text-link",
  size = "sm",
}: {
  className?: string;
  size?: "lg" | "md" | "sm";
}) {
  const { color } = useResolveClassNames(className);
  const foreground = useCSSVariable("--foreground");
  const box = sizes[size];
  const radius = box / 2 - 1;
  const arc = (Math.PI * radius) / 2;
  const circle = {
    cx: box / 2,
    cy: box / 2,
    r: radius,
    fill: "none",
    stroke: color ?? String(foreground),
    strokeWidth: 2,
  };
  return (
    <View style={{ width: box, height: box }}>
      <Svg width={box} height={box} style={StyleSheet.absoluteFill}>
        <Circle {...circle} opacity={0.25} />
      </Svg>
      <HeroSpinner className="size-full">
        <HeroSpinner.Indicator animation={{ rotation: { speed: 1.43 } }}>
          <Svg width={box} height={box}>
            <Circle {...circle} strokeDasharray={[arc, arc * 3]} />
          </Svg>
        </HeroSpinner.Indicator>
      </HeroSpinner>
    </View>
  );
}

const sizes = { lg: 30, md: 20, sm: 16 };
