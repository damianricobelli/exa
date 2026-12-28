import React from "react";
import { View } from "react-native";

import Text from "./text";
import { CircleAlert } from "../../generated/icons/circle-alert";
import { TriangleAlert } from "../../generated/icons/triangle-alert";

export default function Warning({ children, danger = false }: { children: string; danger?: boolean }) {
  const Icon = danger ? CircleAlert : TriangleAlert;
  const color = danger ? "text-danger" : "text-warning";
  return (
    <View role="alert" className="flex-row items-start gap-2">
      <Icon size={18} className={color} />
      <Text footnote className={`flex-1 ${color}`}>
        {children}
      </Text>
    </View>
  );
}
