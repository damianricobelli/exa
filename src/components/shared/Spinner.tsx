import React from "react";

import { Spinner as HeroSpinner } from "heroui-native/spinner";
import { useResolveClassNames } from "uniwind";

export default function Spinner({
  className = "text-link",
  size = "sm",
}: {
  className?: string;
  size?: "lg" | "md" | "sm";
}) {
  const { color } = useResolveClassNames(className);
  return <HeroSpinner size={size} color={typeof color === "string" ? color : "default"} />;
}
