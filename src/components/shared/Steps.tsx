import React from "react";
import { View } from "react-native";

import Spinner from "./Spinner";
import Text from "./Text";
import { Check } from "../../generated/icons/Check";
import { X } from "../../generated/icons/X";
import cn from "../../utils/cn";

export default function Steps({
  steps,
}: {
  steps: { detail?: string; state: "active" | "done" | "failed" | "todo"; title: string; value?: string }[];
}) {
  return (
    <View role="list" className="gap-5 rounded-3xl bg-surface p-5">
      {steps.map(({ detail, state, title, value }) => (
        <View
          key={title}
          role="listitem"
          aria-current={state === "active" ? "step" : undefined}
          className="flex-row gap-3"
        >
          <View
            className={cn(
              "size-6 items-center justify-center rounded-full",
              state === "done"
                ? "bg-success-soft"
                : state === "failed"
                  ? "bg-danger-soft"
                  : state === "todo" && "bg-surface-secondary",
            )}
          >
            {state === "done" && <Check size={14} className="text-success" />}
            {state === "failed" && <X size={14} className="text-danger" />}
            {state === "active" && <Spinner size="sm" className="size-5 text-foreground" />}
          </View>
          <View className="flex-1 gap-0.5">
            <Text subHeadline className={state === "todo" ? "text-muted" : "text-foreground"}>
              {title}
            </Text>
            {!!detail && (
              <Text footnote className="text-muted">
                {detail}
              </Text>
            )}
          </View>
          {!!value && (
            <Text subHeadline role="timer" className="tabular-nums">
              {value}
            </Text>
          )}
        </View>
      ))}
    </View>
  );
}
