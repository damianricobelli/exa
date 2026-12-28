import React, { useState, type ComponentProps, type RefObject } from "react";
import { Platform, Pressable, View, type TextInput } from "react-native";

import { useLocales } from "expo-localization";

import AmountInput from "./amount-input";
import Text from "./text";
import cn from "../../utils/cn";

export default function AmountField({
  className,
  ref,
  suffix = false,
  symbol,
  value,
  ...properties
}: Omit<ComponentProps<typeof AmountInput>, "ref"> & {
  ref: RefObject<null | React.ComponentRef<typeof TextInput>>;
  suffix?: boolean;
  symbol?: string;
}) {
  const separator = useLocales()[0].decimalSeparator ?? ".";
  const [room, setRoom] = useState(0);
  const [digits, setDigits] = useState(0);
  const [unit, setUnit] = useState(0);
  const [line, setLine] = useState(0);
  const size = room && digits ? Math.min(46, Math.max(20, Math.floor((probe * room * 0.9) / (digits + unit)))) : 46;
  const label = !!symbol && (
    <Text style={{ fontSize: size }} className={className} maxFontSizeMultiplier={1}>
      {symbol}
    </Text>
  );
  return (
    <View
      className="self-stretch items-center"
      onLayout={({ nativeEvent }) => {
        setRoom(nativeEvent.layout.width);
      }}
    >
      <Text
        aria-hidden
        className={cn("absolute opacity-0", className)}
        style={{ fontSize: probe }}
        numberOfLines={1}
        maxFontSizeMultiplier={1}
        onLayout={({ nativeEvent }) => {
          setDigits(nativeEvent.layout.width);
        }}
      >
        {value.replace(".", separator) || "0"}
      </Text>
      <Text
        aria-hidden
        className={cn("absolute opacity-0", className)}
        style={{ fontSize: probe }}
        numberOfLines={1}
        maxFontSizeMultiplier={1}
        onLayout={({ nativeEvent }) => {
          setUnit(nativeEvent.layout.width);
        }}
      >
        {symbol ?? ""}
      </Text>
      {Platform.OS === "ios" && (
        <Text
          aria-hidden
          className="absolute opacity-0"
          style={{ fontSize: size }}
          numberOfLines={1}
          maxFontSizeMultiplier={1}
          onLayout={({ nativeEvent }) => {
            setLine(nativeEvent.layout.height / size);
          }}
        >
          0
        </Text>
      )}
      <Pressable
        className="min-h-[7px] max-w-full justify-center"
        hitSlop={12}
        onPress={() => {
          ref.current?.focus();
        }}
      >
        <View className="flex-row gap-1 items-baseline justify-center border-b-2 border-surface-secondary">
          {!suffix && label}
          <AmountInput
            ref={ref}
            placeholder="0"
            value={value}
            className={cn("p-0 border-0 bg-transparent text-center max-w-full", className)}
            style={{ fontSize: size, width: (digits * size) / probe, height: line ? line * size : "auto" }}
            maxFontSizeMultiplier={1}
            {...properties}
          />
          {suffix && label}
        </View>
      </Pressable>
    </View>
  );
}

const probe = 12;
