import React from "react";
import { View } from "react-native";

import Skeleton from "./skeleton";

export default function RowSkeleton({ trailing = true }: { trailing?: boolean }) {
  return (
    <View className="min-h-15 flex-row items-center gap-3 px-5">
      <Skeleton width={40} height={40} radius="round" />
      <View className="flex-1 gap-1.5">
        <Skeleton width={120} height={16} />
        <Skeleton width={72} height={12} />
      </View>
      {trailing && <Skeleton width={72} height={16} />}
    </View>
  );
}
