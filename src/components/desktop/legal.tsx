import React from "react";
import { Pressable, View } from "react-native";

import Text from "../shared/text";

export default function Legal({
  children,
  links,
}: {
  children: React.ReactNode;
  links: { label: string; onPress: () => void }[];
}) {
  return (
    <View
      role="contentinfo"
      className="gap-x-12 gap-y-3 border-t border-separator pt-5 web:split:flex-row web:split:justify-between web:max-[1560px]:pr-14"
    >
      <Text caption2 className="max-w-180 shrink text-muted web:text-balance">
        {children}
      </Text>
      <View className="shrink-0 flex-row flex-wrap items-start gap-x-6 gap-y-2">
        {links.map(({ label, onPress }) => (
          <Pressable key={label} role="link" className="group rounded-sm" hitSlop={8} onPress={onPress}>
            <Text
              caption2
              className="text-muted web:group-hover:text-foreground web:group-hover:underline web:group-focus-visible:underline"
            >
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
