import { toast as heroToast } from "@heroui/react/toast";

import type { ToastOptions } from "./toast";

function show(variant: "danger" | "success" | "warning") {
  return (label: string, { action, duration = 3000 }: ToastOptions = {}) => {
    const id = heroToast(label, {
      variant,
      timeout: duration,
      ...(action && {
        actionProps: {
          children: action.label,
          onPress: () => {
            heroToast.close(id);
            action.onPress();
          },
        },
      }),
    });
  };
}

// eslint-disable-next-line import/prefer-default-export -- mirrors the native module
export const toast = { error: show("danger"), success: show("success"), warning: show("warning") };
