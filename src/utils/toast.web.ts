import { toast as heroToast } from "@heroui/react/toast";

import type { ToastOptions } from "./toast";

function show(variant: "danger" | "success" | "warning") {
  return (label: string, { duration = 3000 }: ToastOptions = {}) => {
    heroToast(label, { variant, timeout: duration });
  };
}

// eslint-disable-next-line import/prefer-default-export -- mirrors the native module
export const toast = { error: show("danger"), success: show("success"), warning: show("warning") };
