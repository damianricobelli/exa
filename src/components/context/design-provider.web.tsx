import React, { type ReactNode } from "react";

import Toaster from "../shared/toast";

export default function DesignProvider({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <Toaster />
    </>
  );
}
