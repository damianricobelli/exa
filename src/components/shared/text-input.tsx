import React, { type ComponentProps } from "react";

import Input from "./input";

export default function TextInput(properties: ComponentProps<typeof Input>) {
  return <Input autoComplete="off" autoCorrect={false} spellCheck={false} {...properties} />;
}
