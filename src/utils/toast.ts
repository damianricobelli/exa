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

const footers: RefObject<ComponentRef<typeof View> | null>[] = [];

export function avoid(footer: RefObject<ComponentRef<typeof View> | null>) {
  footers.push(footer);
  return () => {
    footers.splice(footers.indexOf(footer), 1);
  };
}

export function clear(place: (top: number) => void) {
  const footer = footers.at(-1)?.current;
  if (!footer) {
    place(Infinity);
    return;
  }
  footer.measureInWindow((_x, y, _width, height) => {
    place(height > 0 ? y : Infinity);
  });
}

export const toast = { error: show(true), success: show(false), warning: show(true) };
