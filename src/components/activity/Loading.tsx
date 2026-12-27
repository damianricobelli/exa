import React from "react";
import { View } from "react-native";

import LoadingRow from "./LoadingRow";
import Skeleton from "../shared/Skeleton";

export default function Loading({ dateHeight }: { dateHeight: number }) {
  return (
    <View className="flex-1">
      {groups.map((rows, group) => (
        <View key={rows}>
          <View className="px-4 justify-center bg-background" style={{ height: dateHeight }}>
            <Skeleton width={84} height={14} />
          </View>
          {Array.from({ length: rows }, (_, index) => (
            <LoadingRow key={index} isLast={group === groups.length - 1 && index === rows - 1} />
          ))}
        </View>
      ))}
    </View>
  );
}

const groups = [3, 5];
