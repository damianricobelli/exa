import React, { type ReactNode } from "react";

import Toaster from "../shared/Toast";

export default function DesignProvider({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <Toaster />
    </>
  );
}
