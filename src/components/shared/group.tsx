import React from "react";
import { View } from "react-native";

import Row from "./row";
import Text from "./text";
import cn from "../../utils/cn";

export default function Group({
  children,
  className,
  note,
  title,
}: {
  children: React.ReactNode;
  className?: string;
  note?: string;
  title?: string;
}) {
  return (
    <View className={cn("mt-7", className)}>
      {title && (
        <Text footnote emphasized role="heading" className="mb-2 ml-4 text-muted web:desktop:text-[1rem]">
          {title}
        </Text>
      )}
      <View className="rounded-3xl bg-surface p-1">{children}</View>
      {note && (
        <Text footnote className="mx-4 mt-2.5 text-muted">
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
        "mx-0 web:desktop:mx-0 web:desktop:my-0 web:desktop:rounded-[20px]",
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
