import React, { use, useEffect, useEffectEvent, type ComponentType } from "react";
import { BackHandler, Platform, Pressable, type PressableProps } from "react-native";

import { useIsFocused, useRouter } from "expo-router";

import cn from "../../utils/cn";
import SheetContext from "../context/sheet-context";

import type { IconProperties } from "./icon";

export default function IconButton({
  className,
  disabled,
  icon: Icon,
  onBack,
  onClose,
  onPress,
  size = 22,
  ...properties
}: Omit<PressableProps, "children" | "style"> & {
  "aria-label": string;
  className?: string;
  icon: ComponentType<IconProperties>;
  onBack?: () => void;
  onClose?: () => void;
  size?: number;
}) {
  return (
    <Pressable
      role="button"
      aria-disabled={!!disabled}
      disabled={disabled}
      hitSlop={size === 22 ? 4 : 12}
      className={cn(
        "items-center justify-center rounded-full transition-transform web:cursor-pointer web:focus-visible:outline-2 web:focus-visible:outline-offset-2 web:focus-visible:outline-focus",
        size === 22
          ? use(SheetContext)
            ? "size-11 bg-surface"
            : "size-11 border border-rim bg-glass active:bg-surface-secondary web:desktop:size-10 web:desktop:border-0 web:desktop:bg-transparent web:hover:bg-surface"
          : "min-h-6 min-w-6 web:hit-area",
        disabled && "opacity-50",
        className,
      )}
      onPress={onBack ?? onClose ?? onPress}
      {...properties}
    >
      <Icon size={size} className={className?.match(/text-\S+/)?.[0]} />
      {Platform.OS === "android" && onBack && <HardwareBack onBack={onBack} />}
      {Platform.OS === "android" && onClose && <HardwareBack onBack={onClose} local />}
    </Pressable>
  );
}

let handlers = 0;

export function handlesBack() {
  return handlers > 0;
}

function HardwareBack({ onBack, local = false }: { local?: boolean; onBack: () => void }) {
  const router = useRouter();
  const focused = useIsFocused();
  const back = useEffectEvent(onBack);
  useEffect(() => {
    if (!focused) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!local && router.canGoBack()) return false;
      back();
      return true;
    });
    handlers += 1;
    return () => {
      handlers -= 1;
      subscription.remove();
    };
  }, [focused, local, router]);
  return null;
}
