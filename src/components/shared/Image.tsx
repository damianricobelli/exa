import React from "react";
import { View, type ViewProps } from "react-native";

import { Image as ExpoImage, type ImageProps } from "expo-image";

import cn from "../../utils/cn";

export default function Image({
  className,
  contentFit,
  recyclingKey,
  source,
  ...properties
}: Omit<ViewProps, "children"> & Pick<ImageProps, "contentFit" | "recyclingKey" | "source"> & { className?: string }) {
  return (
    <View className={cn("overflow-hidden", className)} {...properties}>
      <ExpoImage
        source={source}
        contentFit={contentFit}
        recyclingKey={recyclingKey}
        style={{ width: "100%", height: "100%" }}
      />
    </View>
  );
}
