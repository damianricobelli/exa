import React from "react";
import { View, type ViewProps } from "react-native";

import cn from "../../utils/cn";

export default function Footer({ className, ...properties }: ViewProps & { className?: string }) {
  return <View className={cn("page-footer gap-2 px-5 pt-3 pb-6 web:desktop:pt-6", className)} {...properties} />;
}
