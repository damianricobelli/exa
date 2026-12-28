import React, { type ReactNode } from "react";

import { HeroUINativeProvider } from "heroui-native/provider";

import { BOTTOM } from "../../utils/toast";
import Toaster from "../shared/toast";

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
  toast: { insets: { bottom: BOTTOM, left: 20, right: 20 } },
} as const;
