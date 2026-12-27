import type { ToastManager } from "heroui-native/toast";

export type ToastOptions = { action?: { label: string; onPress: () => void }; duration?: number };

const manager: { current?: ToastManager } = {};

export function register(next: ToastManager) {
  manager.current = next;
  return () => {
    if (manager.current === next) manager.current = undefined;
  };
}

function show(variant: "danger" | "success" | "warning") {
  return (label: string, { action, duration = 3000 }: ToastOptions = {}) => {
    manager.current?.show({
      label,
      variant,
      duration,
      ...(action && {
        actionLabel: action.label,
        onActionPress: ({ hide }) => {
          hide();
          action.onPress();
        },
      }),
    });
  };
}

export const toast = { error: show("danger"), success: show("success"), warning: show("warning") };
