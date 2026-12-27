import React from "react";
import { View } from "react-native";

import Spinner from "./Spinner";
import Text from "./Text";
import { Check } from "../../generated/icons/Check";
import { X } from "../../generated/icons/X";

export default function Steps({
  steps,
}: {
  steps: { detail?: string; state: "active" | "done" | "failed" | "todo"; title: string; value?: string }[];
}) {
  return (
    <View role="list">
      {steps.map(({ detail, state, title, value }) => (
        <View
          key={title}
          role="listitem"
          aria-current={state === "active" ? "step" : undefined}
          className="min-h-12 flex-row items-center gap-3.5 py-1.5"
        >
          <View className="size-6 items-center justify-center">
            {state === "done" && <Check size={20} className="text-link" />}
            {state === "failed" && <X size={20} className="text-danger" />}
            {state === "active" && <Spinner className="text-foreground" />}
            {state === "todo" && <View className="size-2 rounded-full bg-surface-secondary" />}
          </View>
          <View className="flex-1">
            <Text
              subHeadline
              className={state === "todo" ? "text-subtle" : state === "failed" ? "text-danger" : "text-foreground"}
            >
              {title}
            </Text>
            {!!detail && (
              <Text footnote className="text-muted">
                {detail}
              </Text>
            )}
          </View>
          {!!value && (
            <Text subHeadline role="timer" className="text-muted tabular-nums">
              {value}
            </Text>
          )}
        </View>
      ))}
    </View>
  );
}
