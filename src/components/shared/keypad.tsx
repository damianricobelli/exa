import React, { useEffect, useEffectEvent } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Pressable, useWindowDimensions, View } from "react-native";

import { selectionAsync } from "expo-haptics";
import { useIsFocused } from "expo-router";

import Text from "./text";
import { Delete } from "../../generated/icons/delete";
import cn from "../../utils/cn";
import reportError from "../../utils/report-error";
import separatorOf from "../../utils/separator-of";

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
  function press(key: string) {
    const next = typed(value, key, decimals);
    if (next !== value) onChange(next);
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
  return (
    <View>
      {rows.map((row) => (
        <View key={row.join("")} className="flex-row">
          {row.map((key) => (
            <Pressable
              key={key}
              role="button"
              aria-label={key === "Backspace" ? t("Delete") : key === "." ? t("Decimal separator") : key}
              className={cn(
                "h-14 flex-1 items-center justify-center rounded-2xl transition-transform active:scale-[0.97] active:bg-surface web:hover:bg-surface",
                height < 700 && "h-12",
              )}
              onPressIn={() => {
                selectionAsync().catch(reportError);
              }}
              onPress={() => {
                press(key);
              }}
              onLongPress={
                key === "Backspace"
                  ? () => {
                      onChange("");
                    }
                  : undefined
              }
            >
              {key === "Backspace" ? (
                <Delete size={24} />
              ) : (
                <Text title2 maxFontSizeMultiplier={1.2}>
                  {key === "." ? separatorOf(language) : key}
                </Text>
              )}
            </Pressable>
          ))}
        </View>
      ))}
    </View>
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
