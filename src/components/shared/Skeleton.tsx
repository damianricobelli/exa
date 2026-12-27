import React from "react";

import { Skeleton as HeroSkeleton } from "heroui-native/skeleton";

export default function Skeleton({
  height = 32,
  radius = 8,
  width = 32,
}: {
  height?: number | `${number}%`;
  radius?: "round" | number;
  width?: number | `${number}%`;
}) {
  return <HeroSkeleton style={{ height, width, borderRadius: radius === "round" ? 9999 : radius }} />;
}
