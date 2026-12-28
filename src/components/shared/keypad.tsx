import React, { useEffect, useEffectEvent, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, useWindowDimensions, View } from "react-native";

import { selectionAsync } from "expo-haptics";
import { useIsFocused } from "expo-router";

import Text from "./text";
import { Delete } from "../../generated/icons/delete";
import cn from "../../utils/cn";
import reportError from "../../utils/report-error";
import separatorOf from "../../utils/separator-of";
import { avoid } from "../../utils/toast";

export default function Keypad({
  decimals,
  onChange,
  value,
}: {
  decimals: number;
  onChange: (value: string) => void;
  value: string;
}) {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const focused = useIsFocused();
  const { height } = useWindowDimensions();
  const latestRef = useRef({ time: 0, value });
  function change(next: string) {
    latestRef.current = { time: Date.now(), value: next };
    onChange(next);
  }
  function press(key: string) {
    // fast taps can arrive before the previous digit renders
    const current = Date.now() - latestRef.current.time < 500 ? latestRef.current.value : value;
    const next = typed(current, key, decimals);
    if (next !== current) change(next);
  }
  const type = useEffectEvent((event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
    const key = event.key === "," ? "." : event.key;
    if (!/^(?:\d|\.|Backspace)$/.test(key)) return;
    event.preventDefault();
    press(key);
  });
  useEffect(() => {
    if (Platform.OS !== "web" || !focused) return;
    document.addEventListener("keydown", type);
    return () => document.removeEventListener("keydown", type);
  }, [focused]);
  const viewRef = useRef<React.ComponentRef<typeof View>>(null);
  useEffect(() => (Platform.OS === "web" ? undefined : avoid(viewRef, true)), []);
  return (
    <View ref={viewRef} className="page-keypad">
      {rows.map((row) => (
        <View key={row.join("")} className="flex-row">
          {row.map((key) => (
            <Key
              key={key}
              label={key === "Backspace" ? t("Delete") : key === "." ? t("Decimal separator") : key}
              short={height < 700}
              onLongPress={
                key === "Backspace"
                  ? () => {
                      change("");
                    }
                  : undefined
              }
              onType={() => {
                press(key);
              }}
            >
              {key === "Backspace" ? (
                <Delete size={24} />
              ) : (
                <Text title2 maxFontSizeMultiplier={1.2}>
                  {key === "." ? separatorOf(language) : key}
                </Text>
              )}
            </Key>
          ))}
        </View>
      ))}
    </View>
  );
}

function Key({
  children,
  label,
  onLongPress,
  onType,
  short,
}: {
  children: ReactNode;
  label: string;
  onLongPress?: () => void;
  onType: () => void;
  short: boolean;
}) {
  const touchesRef = useRef(0);
  function start() {
    touchesRef.current += 1;
    selectionAsync().catch(reportError);
    onType();
  }
  function end() {
    setTimeout(() => {
      touchesRef.current -= 1;
    }, 500);
  }
  return (
    <Pressable
      role="button"
      aria-label={label}
      className={cn(
        "h-14 flex-1 items-center justify-center rounded-2xl transition-transform active:scale-[0.97] active:bg-surface web:hover:bg-surface",
        short && "h-11",
      )}
      // touch events reach every finger, press events only the first one
      {...(Platform.OS === "web"
        ? { delayPressIn: 0, onPressIn: start, onPressOut: end }
        : { onTouchStart: start, onTouchEnd: end, onTouchCancel: end })}
      // screen readers press without touching
      onPress={() => {
        if (touchesRef.current === 0) onType();
      }}
      onLongPress={onLongPress}
    >
      {children}
    </Pressable>
  );
}

function typed(value: string, key: string, decimals: number) {
  if (key === "Backspace") return value.slice(0, -1);
  if (key === ".") return decimals === 0 || value.includes(".") ? value : `${value || "0"}.`;
  const [, fraction] = value.split(".");
  if ((fraction?.length ?? 0) >= decimals && fraction !== undefined) return value;
  if (fraction === undefined && value.length >= 12) return value;
  return value === "0" ? key : `${value}${key}`;
}

const rows = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
  [".", "0", "Backspace"],
] as const;
