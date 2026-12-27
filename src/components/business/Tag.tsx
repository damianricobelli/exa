import React from "react";

import cn from "../../utils/cn";
import Text from "../shared/Text";

export default function Tag({ label, variant }: { label: string; variant: "error" | "success" | "warning" }) {
  return (
    <Text className={cn("self-start overflow-hidden rounded-full px-2 py-0.5 font-semibold", colors[variant])} caption2>
      {label}
    </Text>
  );
}

const colors = {
  error: "bg-danger-soft text-danger-soft-foreground",
  success: "bg-success-soft text-success-soft-foreground",
  warning: "bg-warning-soft text-warning-soft-foreground",
} as const;
