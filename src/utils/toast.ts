import type { ToastManager } from "heroui-native/toast";

export type ToastOptions = { duration?: number };

const manager: { current?: ToastManager } = {};

export function register(next: ToastManager) {
  manager.current = next;
  return () => {
    if (manager.current === next) manager.current = undefined;
  };
}

function show(variant: "danger" | "success" | "warning") {
  return (label: string, { duration = 3000 }: ToastOptions = {}) => {
    manager.current?.show({ label, variant, duration });
  };
}

export const toast = { error: show("danger"), success: show("success"), warning: show("warning") };
