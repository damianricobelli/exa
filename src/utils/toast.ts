import type { ComponentType } from "react";

import type { IconProperties } from "../components/shared/icon";

export type ToastOptions = {
  action?: { label: string; onPress: () => void };
  icon?: ComponentType<IconProperties>;
};
type Show = (label: string, options: ToastOptions & { failed: boolean }) => void;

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

export const toast = { error: show(true), success: show(false), warning: show(true) };
