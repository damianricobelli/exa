import React from "react";
import { View } from "react-native";

import Row from "./row";
import Text from "./text";
import cn from "../../utils/cn";

export default function Group({
  bare = false,
  children,
  className,
  note,
  title,
}: {
  bare?: boolean;
  children: React.ReactNode;
  className?: string;
  note?: string;
  title?: string;
}) {
  return (
    <View className={cn("mt-7", className)}>
      {title && (
        <Text
          footnote
          emphasized
          role="heading"
          className="mb-2 ml-4 text-muted web:desktop:ml-0 web:desktop:text-[1rem]"
        >
          {title}
        </Text>
      )}
      {bare ? children : <View className="rounded-3xl bg-surface p-1 web:desktop:rounded-panel">{children}</View>}
      {note && (
        <Text footnote className="mx-4 mt-2.5 text-muted web:desktop:mx-0">
          {note}
        </Text>
      )}
    </View>
  );
}

export function GroupRow({
  icon: Icon,
  ...properties
}: Omit<React.ComponentProps<typeof Row>, "className" | "leading">) {
  return (
    <Row
      className={cn(
        "mx-0 web:desktop:mx-0 web:desktop:my-0 web:desktop:rounded-inner",
        properties.onPress && "active:bg-surface-secondary web:hover:bg-surface-secondary",
      )}
      leading={
        Icon && (
          <View className="size-7 items-center justify-center">
            <Icon size={20} />
          </View>
        )
      }
      {...properties}
    />
  );
}
