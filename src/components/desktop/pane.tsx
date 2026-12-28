import React from "react";
import { View } from "react-native";

import cn from "../../utils/cn";
import PaneContext from "../context/pane-context";
import Text from "../shared/text";

export default function Pane({
  children,
  className,
  title,
}: {
  children: React.ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <View className={cn("rounded-[22px] bg-surface", className)}>
      <View className="pane-scope gap-3 px-6 pt-5.5 pb-6">
        {!!title && (
          <Text headline emphasized role="heading" className="-mb-1">
            {title}
          </Text>
        )}
        <PaneContext value="inner">{children}</PaneContext>
      </View>
    </View>
  );
}
