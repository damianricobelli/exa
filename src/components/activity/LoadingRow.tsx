import React from "react";
import { PixelRatio, useWindowDimensions, View } from "react-native";

import cn from "../../utils/cn";
import Skeleton from "../shared/Skeleton";

export default function LoadingRow({ isLast = false }: { isLast?: boolean }) {
  const { fontScale } = useWindowDimensions();
  return (
    <View
      className={cn("flex-row gap-3 items-center px-4 pt-2", isLast ? "pb-4" : "pb-2")}
      style={{ height: PixelRatio.roundToNearestPixel(Math.max(40, 38 * fontScale + 4)) + (isLast ? 24 : 16) }}
    >
      <Skeleton width={40} height={40} radius="round" />
      <View className="flex-1 gap-1">
        <Skeleton width="45%" height={14} />
        <Skeleton width="30%" height={12} />
      </View>
      <View className="gap-1 items-end">
        <Skeleton width={64} height={14} />
        <Skeleton width={40} height={12} />
      </View>
    </View>
  );
}
