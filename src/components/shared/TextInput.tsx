import React, { type ComponentProps } from "react";

import Input from "./Input";

export default function TextInput(properties: ComponentProps<typeof Input>) {
  return <Input autoComplete="off" autoCorrect={false} spellCheck={false} {...properties} />;
}
