import type { ComponentRef, ComponentType, RefObject } from "react";
import type { View } from "react-native";

import type { IconProperties } from "../components/shared/icon";

export type ToastOptions = {
  action?: { label: string; onPress: () => void };
  icon?: ComponentType<IconProperties>;
};
type Show = (label: string, options: ToastOptions & { failed: boolean }) => void;

export const BOTTOM = 132;

const manager: { current?: Show } = {};

export function register(next: Show) {
  manager.current = next;
  return () => {
    if (manager.current === next) manager.current = undefined;
  };
}

function show(failed: boolean) {
  return (label: string, options: ToastOptions = {}) => {
    manager.current?.(label, { ...options, failed });
  };
}

const bars: { keypad: boolean; view: RefObject<ComponentRef<typeof View> | null> }[] = [];

export function avoid(view: RefObject<ComponentRef<typeof View> | null>, keypad = false) {
  const bar = { keypad, view };
  bars.push(bar);
  for (const place of notices) place();
  return () => {
    bars.splice(bars.indexOf(bar), 1);
  };
}

const notices = new Set<() => void>();

export function follow(place: () => void) {
  notices.add(place);
  return () => {
    notices.delete(place);
  };
}

export function clear(place: (top: number) => void) {
  const last = bars.at(-1);
  const previous = bars.at(-2);
  const view = (last && !last.keypad && previous?.keypad ? previous : last)?.view.current;
  if (!view) {
    place(Infinity);
    return;
  }
  view.measureInWindow((_x, y, _width, height) => {
    place(height > 0 ? y : Infinity);
  });
}

export const toast = { error: show(true), success: show(false), warning: show(true) };
