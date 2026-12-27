import React from "react";
import { PixelRatio, useWindowDimensions, View } from "react-native";

import Skeleton from "../shared/Skeleton";

export default function LoadingRow() {
  const { fontScale } = useWindowDimensions();
  return (
    <View
      className="flex-row items-center gap-3 px-5"
      style={{ height: Math.max(60, PixelRatio.roundToNearestPixel(60 * fontScale)) }}
    >
      <Skeleton width={40} height={40} radius="round" />
      <View className="flex-1">
        <Skeleton width="45%" height={16} />
      </View>
      <Skeleton width={72} height={16} />
    </View>
  );
}
