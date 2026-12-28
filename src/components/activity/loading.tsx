import React from "react";
import { View } from "react-native";

import LoadingRow from "./loading-row";
import Skeleton from "../shared/skeleton";

export default function Loading({ dateHeight }: { dateHeight: number }) {
  return (
    <View className="flex-1">
      {groups.map((rows) => (
        <View key={rows}>
          <View className="justify-end bg-background px-5 pb-0.5" style={{ height: dateHeight }}>
            <Skeleton width={84} height={14} />
          </View>
          {Array.from({ length: rows }, (_, index) => (
            <LoadingRow key={index} />
          ))}
        </View>
      ))}
    </View>
  );
}

const groups = [3, 5];
