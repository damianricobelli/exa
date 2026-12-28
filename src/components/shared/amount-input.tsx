import React, { useRef, type ComponentProps } from "react";
import { Platform } from "react-native";

import { useLocales } from "expo-localization";

import Input from "./input";
import cn from "../../utils/cn";

export default function AmountInput({
  className,
  decimals,
  onChangeText,
  value,
  ...properties
}: Omit<ComponentProps<typeof Input>, "inputMode" | "keyboardType" | "onChange" | "onChangeText" | "value"> & {
  decimals: number;
  onChangeText: (value: string) => void;
  value: string;
}) {
  const separator = useLocales()[0].decimalSeparator ?? ".";
  const endRef = useRef(value.length);
  return (
    <Input
      className={cn(
        "h-auto min-h-0 bg-transparent px-0 focus-visible:ring-0",
        Platform.OS !== "web" && "text-[1rem]",
        className,
      )}
      {...properties}
      autoComplete="off"
      inputMode="decimal"
      value={value.replace(".", separator)}
      onSelectionChange={({ nativeEvent: { selection } }) => {
        endRef.current = selection.end;
      }}
      onChange={({ nativeEvent: { text }, target }) => {
        const raw = text.trim().replaceAll(separator, ".").replaceAll(",", ".");
        const atEnd =
          Platform.OS === "web"
            ? (target as unknown as HTMLInputElement).selectionEnd === text.length
            : endRef.current >= value.length;
        const next = !value.startsWith(raw) && atEnd ? raw.replace(/^0+(?=\d)/, "") : raw;
        if (!/^\d*(?:\.\d*)?$/.test(next)) return;
        const fraction = next.split(".")[1]?.length ?? 0;
        if (fraction > decimals && fraction > (value.split(".")[1]?.length ?? 0)) return;
        onChangeText(next === "." ? "0." : next);
      }}
    />
  );
}
