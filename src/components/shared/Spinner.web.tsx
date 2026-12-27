import React from "react";

import { Spinner as HeroSpinner } from "@heroui/react/spinner";

export default function Spinner({
  className = "text-link",
  size = "sm",
}: {
  className?: string;
  size?: "lg" | "md" | "sm";
}) {
  return <HeroSpinner size={size} color="current" className={className} />;
}
