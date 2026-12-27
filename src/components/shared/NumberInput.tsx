import React, { type ComponentProps } from "react";

import Input from "./Input";

export default function NumberInput(properties: ComponentProps<typeof Input>) {
  return <Input inputMode="numeric" autoComplete="off" {...properties} />;
}
