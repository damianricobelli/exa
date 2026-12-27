import React, { type ComponentProps } from "react";

import Input from "./Input";

export default function SearchInput(properties: ComponentProps<typeof Input>) {
  return (
    <Input
      role="searchbox"
      enterKeyHint="search"
      autoComplete="off"
      autoCapitalize="none"
      autoCorrect={false}
      {...properties}
    />
  );
}
