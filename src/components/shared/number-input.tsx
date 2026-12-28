import React, { type ComponentProps } from "react";

import Input from "./input";

export default function NumberInput(properties: ComponentProps<typeof Input>) {
  return <Input inputMode="numeric" autoComplete="off" {...properties} />;
}
