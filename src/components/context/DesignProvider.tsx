import React, { type ReactNode } from "react";

import { HeroUINativeProvider } from "heroui-native/provider";

import Toaster from "../shared/Toast";

export default function DesignProvider({ children }: { children: ReactNode }) {
  return (
    <HeroUINativeProvider config={config}>
      {children}
      <Toaster />
    </HeroUINativeProvider>
  );
}

const config = {
  devInfo: { stylingPrinciples: false },
  toast: { defaultProps: { placement: "top" }, insets: { left: 16, right: 16 } },
} as const;
